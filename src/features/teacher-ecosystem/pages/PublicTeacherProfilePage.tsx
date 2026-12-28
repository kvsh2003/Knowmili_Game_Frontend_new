import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Award, Check, Clock, Globe2, Lock, Play, ShieldCheck, Star, Users } from 'lucide-react';
import { useAuthStore } from '@/stores/auth.store';
import { ecoFetch } from '../api/ecosystemClient';
import { formatMoney } from '../components/EcosystemUiPrimitives';
import {
  CONDUCTING_MODE_META,
  TeacherPublicBookingCalendar,
  buildHireBookingSearchParams,
  formatReadableDateKey,
  parseSlotsFromSearchParams,
  sanitizeSlotsForLevelHire,
  type BookableTeacherSlot,
  type PublicAvailabilitySchedule,
  type PublicUpcomingSession,
} from '../components/TeacherPublicBookingSlots';
import {
  calculateMultiSlotPackagePricing,
  discountLabel,
  formatPackageHoursSummary,
  isCustomSlotBookingAllowed,
  teachingPackageQuote,
} from '../teachingPackagePrice';

type TeacherProfileResponse = {
  teacher: {
    userId: string;
    fullName: string;
    displayName?: string;
    avatarUrl: string;
    coverImageUrl?: string;
    professionalTitle: string;
    shortIntroduction?: string;
    bio: string;
    teachingPhilosophy?: string;
    teachingStyle?: string;
    introVideoUrl: string;
    yearsOfExperience: number;
    country?: string;
    city?: string;
    timezone?: string;
    languages: string[];
    teachingLanguages?: string[];
    teachingSubjects?: string[];
    specializations?: string[];
    supportedExamTypes?: string[];
    teachingLevels?: string[];
    studentLevels?: string[];
    offersIndividualClasses?: boolean;
    offersGroupClasses?: boolean;
    offersOnlineClasses?: boolean;
    offersPhysicalClasses?: boolean;
    qualifications: Array<{
      degree?: string;
      institution?: string;
      fieldOfStudy?: string;
      startYear?: string | number;
      graduationYear?: string | number;
      year?: number;
      certificateUrl?: string;
    }>;
    certificates?: Array<{ name?: string; issuer?: string; year?: string | number }>;
    professionalCertifications?: Array<{ name?: string; issuer?: string; year?: string | number }>;
    japaneseLanguageQualifications?: Array<{
      name?: string;
      issuer?: string;
      year?: string | number;
    }>;
    workExperience?: Array<{
      company?: string;
      jobTitle?: string;
      employmentType?: string;
      startDate?: string;
      endDate?: string;
      currentlyWorking?: boolean;
      description?: string;
    }>;
    teachingMethods: string[];
    hourlyRate?: number;
    monthlyPackagePrice?: number;
    coursePackagePrice?: number;
    pricingCurrency?: string;
    freeTrialLesson?: boolean;
    trialLessonDuration?: number;
    maxActiveStudents?: number;
    acceptingNewStudents?: boolean;
    faqs: Array<{ question?: string; answer?: string }>;
    ratingAverage: number;
    ratingCount: number;
    activeStudentsCount?: number;
    completedStudentsCount?: number;
    isVerified?: boolean;
    supportedCourseDetails: Array<{ courseId: string; title: string }>;
  };
  schedule?: {
    timezone?: string;
    sessionDurationMinutes?: number;
    bufferMinutes?: number;
    weekdays?: Array<{
      dayOfWeek: number;
      enabled: boolean;
      windows?: Array<{ startTime: string; endTime: string }>;
    }>;
  } | null;
  availabilitySchedules?: PublicAvailabilitySchedule[];
  upcomingSessions?: PublicUpcomingSession[];
  packages: Array<{
    id: string;
    name: string;
    description: string;
    packageType: string;
    courseId: string;
    courseTitle: string;
    levelNumber?: number;
    levelTitle?: string;
    price: number;
    listPrice?: number;
    salePrice?: number;
    discountEnabled?: boolean;
    discountType?: string;
    discountValue?: number;
    currency: string;
    durationDays: number;
    liveClassesCount: number;
    classDurationMinutes?: number;
    hourlyRate?: number;
    hoursPerDay?: number;
    daysPerWeek?: number;
    weeksPerMonth?: number;
    teachingDaysCount?: number;
    totalHours?: number;
    assignmentsCount: number;
    messagingSupport?: boolean;
    progressReviewFrequency?: string;
    mockExamAccess: boolean;
    maxStudents?: number;
    isGroup?: boolean;
    cancellationPolicy?: string;
    autoRenewEligible?: boolean;
    features: string[];
  }>;
  reviews: Array<{
    id: string;
    studentId?: string;
    studentName: string;
    courseTitle: string;
    overallRating: number;
    comment: string;
    teacherResponse: string;
  }>;
};

const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

function youtubeEmbedUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes('youtu.be')) {
      const id = parsed.pathname.replace('/', '');
      return id ? `https://www.youtube.com/embed/${id}` : null;
    }
    if (parsed.hostname.includes('youtube.com')) {
      const id = parsed.searchParams.get('v');
      if (id) return `https://www.youtube.com/embed/${id}`;
      if (parsed.pathname.startsWith('/embed/')) return url;
    }
  } catch {
    return null;
  }
  return null;
}

function uniqueItems(items: Array<string | undefined | false>): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of items) {
    const value = typeof item === 'string' ? item.trim() : '';
    if (!value || seen.has(value.toLowerCase())) continue;
    seen.add(value.toLowerCase());
    result.push(value);
  }
  return result;
}

async function loadTeacherProfile(teacherId: string): Promise<TeacherProfileResponse> {
  try {
    return await ecoFetch<TeacherProfileResponse>(`/teacher-ecosystem/lecturers/${teacherId}`);
  } catch {
    return ecoFetch<TeacherProfileResponse>(`/teacher-ecosystem/marketplace/teachers/${teacherId}`);
  }
}

export function PublicTeacherProfilePage() {
  const { teacherId = '', userId } = useParams();
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const [previewOpen, setPreviewOpen] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [reviewSaved, setReviewSaved] = useState(false);
  const [selectedSlots, setSelectedSlots] = useState<BookableTeacherSlot[]>(() =>
    parseSlotsFromSearchParams(searchParams),
  );
  const [activeBookingPkgId, setActiveBookingPkgId] = useState<string>(
    () => searchParams.get('packageId') ?? '',
  );

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['eco-public-teacher', teacherId],
    queryFn: () => loadTeacherProfile(teacherId),
    enabled: Boolean(teacherId),
  });

  const teacher = data?.teacher;
  const packages = data?.packages ?? [];
  const reviews = data?.reviews ?? [];

  const profilePackageLabel = (pkg: TeacherProfileResponse['packages'][number]) => {
    if (pkg.packageType === 'HOUR_HIRE') return '1 Hour';
    if (pkg.packageType === 'DAY_HIRE') return 'One day';
    if (pkg.packageType === 'LEVEL_HIRE') {
      return `${pkg.levelTitle || `Level ${pkg.levelNumber || 1}`} (${pkg.durationDays} day${pkg.durationDays === 1 ? '' : 's'})`;
    }
    if (pkg.packageType === 'MONTH_HIRE') return 'One month';
    if (pkg.packageType === 'FULL_COURSE_HIRE') return 'Full course';
    return pkg.name;
  };

  const firstUnlockedPackage = useMemo(
    () =>
      packages.find((pkg) => pkg.packageType === 'DAY_HIRE') ??
      packages.find((pkg) => pkg.packageType === 'LEVEL_HIRE'),
    [packages],
  );

  const activeBookingPackage = useMemo(() => {
    if (activeBookingPkgId) {
      const match = packages.find((pkg) => pkg.id === activeBookingPkgId);
      if (match) return match;
    }
    return firstUnlockedPackage ?? packages[0];
  }, [activeBookingPkgId, packages, firstUnlockedPackage]);

  const isBookingCalendarUnlocked = activeBookingPackage
    ? isCustomSlotBookingAllowed(activeBookingPackage.packageType)
    : true;

  const effectiveSelectedSlots = useMemo(() => {
    if (!isBookingCalendarUnlocked) return [];
    if (activeBookingPackage?.packageType === 'LEVEL_HIRE') {
      return sanitizeSlotsForLevelHire(
        selectedSlots,
        Math.max(1, activeBookingPackage.durationDays),
      );
    }
    return selectedSlots;
  }, [isBookingCalendarUnlocked, activeBookingPackage, selectedSlots]);

  const handleSelectBookingPackage = (pkg: TeacherProfileResponse['packages'][number]) => {
    setActiveBookingPkgId(pkg.id);
    if (!isCustomSlotBookingAllowed(pkg.packageType)) {
      setSelectedSlots([]);
    } else if (pkg.packageType === 'LEVEL_HIRE') {
      setSelectedSlots((prev) => sanitizeSlotsForLevelHire(prev, Math.max(1, pkg.durationDays)));
    }
  };

  const recommendedPackage = activeBookingPackage;
  const estimatedMultiPricing =
    recommendedPackage && (effectiveSelectedSlots.length > 0 || !isBookingCalendarUnlocked)
      ? calculateMultiSlotPackagePricing(recommendedPackage, effectiveSelectedSlots)
      : null;

  const hirePath = (pkgId?: string, slotsOverride?: BookableTeacherSlot[]) => {
    const base = userId ? `/${userId}/teachers/${teacherId}/hire` : `/teachers/${teacherId}/hire`;
    const targetPkg = pkgId
      ? packages.find((p) => p.id === pkgId)
      : (activeBookingPackage ?? packages[0]);
    const targetAllowsSlots = targetPkg ? isCustomSlotBookingAllowed(targetPkg.packageType) : true;
    const rawSlots = slotsOverride !== undefined ? slotsOverride : effectiveSelectedSlots;
    const slotsToUse = !targetAllowsSlots
      ? []
      : targetPkg?.packageType === 'LEVEL_HIRE'
        ? sanitizeSlotsForLevelHire(rawSlots, Math.max(1, targetPkg.durationDays))
        : rawSlots;
    const effectivePkgId = pkgId ?? targetPkg?.id;
    return `${base}${buildHireBookingSearchParams(slotsToUse, effectivePkgId)}`;
  };
  const alreadyReviewed = Boolean(user && reviews.some((review) => review.studentId === user.id));
  const canReview = Boolean(user && user.id !== teacherId && !alreadyReviewed);
  const profilePath = userId ? `/${userId}/teachers/${teacherId}` : `/teachers/${teacherId}`;

  const submitReview = useMutation({
    mutationFn: () =>
      ecoFetch('/teacher-ecosystem/student/reviews', {
        method: 'POST',
        body: JSON.stringify({
          teacherId,
          overallRating: reviewRating,
          teachingQualityRating: reviewRating,
          communicationRating: reviewRating,
          organizationRating: reviewRating,
          comment: reviewComment.trim(),
        }),
      }),
    onSuccess: () => {
      setReviewComment('');
      setReviewError('');
      setReviewSaved(true);
      void queryClient.invalidateQueries({ queryKey: ['eco-public-teacher', teacherId] });
    },
    onError: (err: Error) => {
      setReviewSaved(false);
      setReviewError(err.message || 'Could not save this review.');
    },
  });
  const schedule = data?.schedule;
  const publicName = teacher ? teacher.displayName || teacher.fullName : '';
  const availableDays = (schedule?.weekdays ?? []).filter((day) => day.enabled);
  const marketplacePath = userId ? `/${userId}/dashboard/find-teacher` : '/teachers';
  const embedUrl = teacher?.introVideoUrl ? youtubeEmbedUrl(teacher.introVideoUrl) : null;

  const learnItems = useMemo(() => {
    if (!teacher) return [];
    return uniqueItems([
      ...(teacher.teachingMethods ?? []),
      ...(teacher.supportedCourseDetails ?? []).map((course) => `Learn ${course.title}`),
      ...(teacher.specializations ?? []),
      ...(teacher.supportedExamTypes ?? []).map((exam) => `${exam} exam preparation`),
      ...(teacher.teachingLevels ?? []).map((level) => `${level} level lessons`),
      teacher.offersIndividualClasses ? 'Individual classes' : '',
      teacher.offersGroupClasses ? 'Group classes' : '',
      teacher.offersOnlineClasses ? 'Online classes' : '',
      teacher.offersPhysicalClasses ? 'Physical classes' : '',
    ]).slice(0, 8);
  }, [teacher]);

  const startingPrice = packages.length
    ? packages.reduce(
        (best, pkg) => {
          const amount = teachingPackageQuote(pkg).salePrice;
          if (!best || amount < best.amount) return { amount, currency: pkg.currency };
          return best;
        },
        null as { amount: number; currency: string } | null,
      )
    : null;

  const openHireWithPkg = (pkgId?: string, slotsOverride?: BookableTeacherSlot[]) => {
    const dest = hirePath(pkgId, slotsOverride);
    if (!user) {
      void navigate(`/login?redirect=${encodeURIComponent(dest)}`);
      return;
    }
    void navigate(dest);
  };

  useEffect(() => {
    if (searchParams.get('hire') === '1') {
      openHireWithPkg(searchParams.get('packageId') ?? undefined);
    }
    // Redirect old hire links to the checkout page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, teacherId, user?.id]);

  if (isLoading) {
    return <div className="mx-auto my-8 h-96 max-w-5xl animate-pulse rounded-3xl bg-slate-100" />;
  }

  if (isError || !data || !teacher) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 text-center">
        <p className="text-sm font-bold text-slate-600">
          {error instanceof Error ? error.message : 'This teacher profile is not available.'}
        </p>
        <Link
          to={marketplacePath}
          className="mt-4 inline-flex text-xs font-extrabold text-[#5624d0] hover:underline"
        >
          Back to teachers
        </Link>
      </div>
    );
  }

  const previewImage =
    teacher.coverImageUrl || teacher.avatarUrl || '/images_hero/Graduation Dog Reading Mascot.png';
  const studentCount = (teacher.activeStudentsCount ?? 0) + (teacher.completedStudentsCount ?? 0);
  const classIncludes = uniqueItems([
    packages[0] ? `${packages[0].liveClassesCount} live classes` : '',
    packages[0] ? `${packages[0].assignmentsCount} assignments` : '',
    packages[0]?.messagingSupport !== false ? 'Course messaging support' : '',
    packages[0]?.mockExamAccess ? 'Mock exam access' : '',
    teacher.freeTrialLesson ? `Free trial lesson · ${teacher.trialLessonDuration ?? 0} mins` : '',
    `${teacher.yearsOfExperience} years of teaching experience`,
    teacher.acceptingNewStudents === false ? '' : 'Accepting new students',
    schedule?.sessionDurationMinutes ? `${schedule.sessionDurationMinutes} minute sessions` : '',
  ]);

  return (
    <div className="bg-white pb-16">
      <section className="bg-[#1c1d1f] text-white">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 lg:grid-cols-1 lg:pr-[372px] lg:py-10">
          <div className="order-2 lg:order-1">
            <nav className="flex flex-wrap items-center gap-2 text-sm font-bold text-[#c0c4fc]">
              <Link to={marketplacePath} className="hover:underline">
                Teachers
              </Link>
              {(teacher.supportedCourseDetails[0] || teacher.country) && (
                <>
                  <span className="text-white/40">›</span>
                  <span>{teacher.supportedCourseDetails[0]?.title || teacher.country}</span>
                </>
              )}
              {teacher.teachingLevels?.[0] && (
                <>
                  <span className="text-white/40">›</span>
                  <span>{teacher.teachingLevels[0]}</span>
                </>
              )}
            </nav>

            <h1 className="mt-4 text-3xl font-black leading-tight sm:text-4xl">{publicName}</h1>
            <p className="mt-3 max-w-3xl text-base leading-relaxed text-white/90 sm:text-lg">
              {teacher.professionalTitle || teacher.shortIntroduction}
            </p>
            {teacher.shortIntroduction && teacher.professionalTitle && (
              <p className="mt-2 max-w-3xl text-sm leading-relaxed text-white/70">
                {teacher.shortIntroduction}
              </p>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-2">
              {teacher.isVerified ? (
                <span className="rounded-sm bg-[#eceb98] px-2 py-0.5 text-xs font-black text-[#3d3c0a]">
                  Verified
                </span>
              ) : (
                <span className="rounded-sm bg-white/15 px-2 py-0.5 text-xs font-black text-white">
                  Registered educator
                </span>
              )}
              {teacher.acceptingNewStudents !== false && (
                <span className="rounded-sm bg-[#c0c4fc] px-2 py-0.5 text-xs font-black text-[#21115c]">
                  Accepting students
                </span>
              )}
            </div>

            <p className="mt-4 text-sm">
              Taught by{' '}
              <span className="font-bold text-[#c0c4fc] underline decoration-[#c0c4fc]/40">
                {publicName}
              </span>
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-white/85">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-4 w-4" />
                {teacher.yearsOfExperience} years experience
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Globe2 className="h-4 w-4" />
                {(teacher.teachingLanguages?.length
                  ? teacher.teachingLanguages
                  : teacher.languages
                ).join(', ') || 'Languages not added'}
              </span>
              <span>
                {teacher.city && teacher.country && teacher.city.includes(teacher.country)
                  ? teacher.city
                  : [teacher.city, teacher.country].filter(Boolean).join(', ') ||
                    teacher.timezone ||
                    'Online'}
              </span>
            </div>
          </div>

          <div className="order-1 lg:hidden">
            <div className="overflow-hidden rounded-sm border border-white/10 bg-black shadow-2xl">
              <button
                type="button"
                onClick={() => {
                  if (teacher.introVideoUrl) setPreviewOpen(true);
                }}
                className="relative block aspect-video w-full overflow-hidden bg-[#2d2f31]"
              >
                <img
                  src={previewImage}
                  alt={`${publicName} preview`}
                  className="h-full w-full object-cover"
                />
                <span className="absolute inset-0 bg-black/35" />
                <span className="absolute inset-0 flex flex-col items-center justify-center gap-2">
                  <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-black shadow-lg">
                    <Play className="h-6 w-6 fill-black" />
                  </span>
                  <span className="text-sm font-black text-white">Preview this teacher</span>
                </span>
              </button>
              <div className="space-y-3 bg-white p-5 text-black">
                {estimatedMultiPricing &&
                recommendedPackage &&
                effectiveSelectedSlots.length > 0 ? (
                  <div>
                    <p className="text-xs font-extrabold text-[#5624d0] uppercase">
                      Total for {effectiveSelectedSlots.length} slot
                      {effectiveSelectedSlots.length === 1 ? '' : 's'}
                    </p>
                    <p className="text-3xl font-black">
                      {formatMoney(
                        estimatedMultiPricing.totalSalePrice,
                        recommendedPackage.currency,
                      )}
                    </p>
                  </div>
                ) : (
                  startingPrice && (
                    <p className="text-3xl font-black">
                      {formatMoney(startingPrice.amount, startingPrice.currency)}
                    </p>
                  )
                )}
                {effectiveSelectedSlots.length > 0 && (
                  <div className="rounded-sm border border-[#a435f0]/40 bg-[#faf5ff] p-2.5 text-xs">
                    <p className="font-black text-[#5624d0]">
                      {effectiveSelectedSlots.length} slot
                      {effectiveSelectedSlots.length === 1 ? '' : 's'} selected
                    </p>
                    <div className="mt-1 max-h-24 space-y-0.5 overflow-y-auto">
                      {effectiveSelectedSlots.map((slot) => (
                        <p key={slot.slotKey} className="font-bold text-slate-800">
                          {formatReadableDateKey(slot.dateKey)} · {slot.startTime}–{slot.endTime}
                        </p>
                      ))}
                    </div>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => openHireWithPkg()}
                  className="w-full rounded-sm bg-[#a435f0] py-3 text-sm font-black text-white hover:bg-[#8710d8]"
                >
                  {effectiveSelectedSlots.length > 0
                    ? `Hire & book ${effectiveSelectedSlots.length} slot${effectiveSelectedSlots.length === 1 ? '' : 's'}`
                    : 'Hire teacher'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-stretch gap-4 px-4 py-4 lg:pr-[372px]">
          <div className="flex min-w-[88px] flex-col items-center justify-center rounded-sm bg-[#a435f0] px-4 py-3 text-white">
            <ShieldCheck className="h-5 w-5" />
            <span className="mt-1 text-xs font-black">
              {teacher.isVerified ? 'Verified' : 'Educator'}
            </span>
          </div>
          <div className="flex flex-col justify-center">
            <p className="text-lg font-black text-[#b4690e]">
              {teacher.ratingCount > 0 ? teacher.ratingAverage.toFixed(1) : 'New'}
            </p>
            <p className="flex items-center gap-0.5 text-[#b4690e]">
              {Array.from({ length: 5 }).map((_, index) => (
                <Star
                  key={index}
                  className={`h-3.5 w-3.5 ${
                    index < Math.round(teacher.ratingAverage) ? 'fill-[#b4690e]' : ''
                  }`}
                />
              ))}
            </p>
            <p className="text-xs font-bold text-[#6a6f73] underline">
              {teacher.ratingCount} ratings
            </p>
          </div>
          <div className="flex flex-col justify-center">
            <p className="inline-flex items-center gap-1 text-lg font-black">
              <Users className="h-4 w-4" />
              {studentCount}
            </p>
            <p className="text-xs font-bold text-[#6a6f73]">Students</p>
          </div>
          <div className="flex flex-col justify-center">
            <p className="text-lg font-black">{teacher.supportedCourseDetails.length}</p>
            <p className="text-xs font-bold text-[#6a6f73]">Courses</p>
          </div>
        </div>
      </div>

      <div className="relative mx-auto grid max-w-6xl gap-8 px-4 py-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-8">
          <section className="rounded-sm border border-slate-300 p-6">
            <h2 className="text-2xl font-black">What you'll learn</h2>
            {learnItems.length === 0 ? (
              <p className="mt-4 text-sm text-slate-600">
                {teacher.shortIntroduction || teacher.bio}
              </p>
            ) : (
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {learnItems.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-sm text-slate-800">
                    <Check className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {teacher.supportedCourseDetails.length > 0 && (
            <section>
              <h2 className="text-2xl font-black">Courses taught</h2>
              <div className="mt-4 flex flex-wrap gap-2">
                {teacher.supportedCourseDetails.map((course) => (
                  <span
                    key={course.courseId}
                    className="rounded-full border border-slate-300 px-3 py-1 text-xs font-extrabold"
                  >
                    {course.title}
                  </span>
                ))}
              </div>
            </section>
          )}

          <section>
            <h2 className="text-2xl font-black">About this teacher</h2>
            <div className="mt-4 flex items-start gap-4">
              <img
                src={teacher.avatarUrl || '/images_hero/Graduation Dog Reading Mascot.png'}
                alt={publicName}
                className="h-16 w-16 rounded-full object-cover"
              />
              <div>
                <p className="text-lg font-black text-[#5624d0]">{publicName}</p>
                <p className="text-sm text-slate-600">{teacher.professionalTitle}</p>
              </div>
            </div>
            <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-slate-700">
              {teacher.bio}
            </p>
            {teacher.teachingPhilosophy && (
              <p className="mt-4 text-sm leading-relaxed text-slate-700">
                <strong className="block text-slate-900">Teaching philosophy</strong>
                {teacher.teachingPhilosophy}
              </p>
            )}
            {teacher.teachingStyle && (
              <p className="mt-4 text-sm leading-relaxed text-slate-700">
                <strong className="block text-slate-900">Teaching style</strong>
                {teacher.teachingStyle}
              </p>
            )}
          </section>

          <section>
            <h2 className="text-2xl font-black">Teaching information</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <InfoBlock
                label="Subjects"
                value={
                  (teacher.teachingSubjects ?? []).join(', ') ||
                  teacher.supportedCourseDetails.map((course) => course.title).join(', ')
                }
              />
              <InfoBlock
                label="Specializations"
                value={(teacher.specializations ?? []).join(', ')}
              />
              <InfoBlock label="Exam types" value={(teacher.supportedExamTypes ?? []).join(', ')} />
              <InfoBlock
                label="Teaching levels"
                value={(teacher.teachingLevels ?? []).join(', ')}
              />
              <InfoBlock label="Student levels" value={(teacher.studentLevels ?? []).join(', ')} />
              <InfoBlock
                label="Teaching languages"
                value={(teacher.teachingLanguages ?? []).join(', ')}
              />
              <InfoBlock
                label="Class options"
                value={[
                  teacher.offersIndividualClasses ? 'Individual' : '',
                  teacher.offersGroupClasses ? 'Group' : '',
                  teacher.offersOnlineClasses ? 'Online' : '',
                  teacher.offersPhysicalClasses ? 'Physical' : '',
                ]
                  .filter(Boolean)
                  .join(', ')}
              />
              <InfoBlock label="Time zone" value={teacher.timezone || schedule?.timezone || ''} />
            </div>
          </section>

          <section id="available-dates-section" className="scroll-mt-24">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="text-2xl font-black">Class booking dates & session times</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Date & session time selection is enabled for <strong>One day</strong> and{' '}
                  <strong>Course level</strong> hires (Individual 1-on-1 dates within the same
                  week). Other packages use fixed prices and fixed schedules.
                </p>
              </div>
            </div>

            {packages.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Booking package">
                {packages.map((pkg) => {
                  const unlocked = isCustomSlotBookingAllowed(pkg.packageType);
                  const isActive = activeBookingPackage?.id === pkg.id;
                  return (
                    <button
                      key={`booking-opt-${pkg.id}`}
                      type="button"
                      onClick={() => handleSelectBookingPackage(pkg)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-black transition ${
                        isActive
                          ? 'border-[#5624d0] bg-[#5624d0] text-white'
                          : unlocked
                            ? 'border-slate-300 bg-white text-slate-800 hover:border-[#5624d0]'
                            : 'border-slate-200 bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                      }`}
                    >
                      {!unlocked && <Lock className="h-3 w-3" />}
                      <span>{profilePackageLabel(pkg)}</span>
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                          isActive
                            ? 'bg-white/20 text-white'
                            : unlocked
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {unlocked ? 'Pick dates' : 'Fixed'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="mt-4">
              <TeacherPublicBookingCalendar
                availabilitySchedules={data.availabilitySchedules}
                upcomingSessions={data.upcomingSessions}
                legacySchedule={schedule}
                defaultTimezone={teacher.timezone || schedule?.timezone}
                offersGroupClasses={teacher.offersGroupClasses}
                supportedCourses={teacher.supportedCourseDetails}
                selectedSlots={effectiveSelectedSlots}
                onChangeSlots={setSelectedSlots}
                locked={!isBookingCalendarUnlocked}
                lockedPackageLabel={
                  activeBookingPackage ? profilePackageLabel(activeBookingPackage) : undefined
                }
                onUnlockSwitch={
                  firstUnlockedPackage
                    ? () => handleSelectBookingPackage(firstUnlockedPackage)
                    : undefined
                }
                unlockSwitchLabel={
                  firstUnlockedPackage
                    ? `Switch to ${profilePackageLabel(firstUnlockedPackage)} to pick dates`
                    : undefined
                }
                bookingRule={
                  activeBookingPackage?.packageType === 'LEVEL_HIRE'
                    ? {
                        kind: 'LEVEL_HIRE',
                        requiredDays: Math.max(1, activeBookingPackage.durationDays),
                        levelTitle:
                          activeBookingPackage.levelTitle ||
                          `Level ${activeBookingPackage.levelNumber || 1}`,
                      }
                    : { kind: 'DAY_HIRE' }
                }
                estimatedTotalLabel={
                  estimatedMultiPricing && recommendedPackage
                    ? formatMoney(estimatedMultiPricing.totalSalePrice, recommendedPackage.currency)
                    : undefined
                }
                onProceedToHire={(slots) => openHireWithPkg(activeBookingPackage?.id, slots)}
              />
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-black">Teaching packages</h2>
            {packages.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                {startingPrice
                  ? `Lessons start from ${formatMoney(startingPrice.amount, startingPrice.currency)}.`
                  : 'No published packages available right now.'}
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {packages.map((pkg) => {
                  const pkgAllowsCustomSlots = isCustomSlotBookingAllowed(pkg.packageType);
                  const pkgSlotsForCalc = !pkgAllowsCustomSlots
                    ? []
                    : pkg.packageType === 'LEVEL_HIRE'
                      ? sanitizeSlotsForLevelHire(
                          effectiveSelectedSlots,
                          Math.max(1, pkg.durationDays),
                        )
                      : effectiveSelectedSlots;
                  const pkgMulti = calculateMultiSlotPackagePricing(pkg, pkgSlotsForCalc);
                  const baseQuote = teachingPackageQuote(pkg);
                  return (
                    <div
                      key={pkg.id}
                      className="flex flex-col justify-between gap-3 rounded-sm border border-slate-300 p-4 sm:flex-row sm:items-center"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-xs font-extrabold text-[#5624d0]">{pkg.courseTitle}</p>
                          {pkgAllowsCustomSlots ? (
                            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-black text-emerald-800">
                              {pkg.packageType === 'LEVEL_HIRE'
                                ? `Individual · ${pkg.durationDays} date${pkg.durationDays === 1 ? '' : 's'} in same week`
                                : 'Custom date & slot selection'}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-black text-slate-700">
                              <Lock className="h-2.5 w-2.5" />
                              Fixed dates & fixed price
                            </span>
                          )}
                        </div>
                        <h3 className="mt-1 text-base font-black">{pkg.name}</h3>
                        <p className="mt-1 text-sm text-slate-600">{pkg.description}</p>
                        <p className="mt-2 inline-flex rounded-sm bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">
                          {formatPackageHoursSummary(pkg)}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        {pkgMulti.hasDiscount && (
                          <p className="text-xs font-bold text-slate-400 line-through">
                            {formatMoney(pkgMulti.totalListPrice, pkg.currency)}
                          </p>
                        )}
                        <p className="text-xl font-black">
                          {formatMoney(pkgMulti.totalSalePrice, pkg.currency)}
                        </p>
                        {pkgSlotsForCalc.length > 0 && pkgMulti.billingUnits !== 1 && (
                          <p className="text-[11px] font-bold text-[#5624d0]">
                            {formatMoney(baseQuote.salePrice, pkg.currency)} ×{' '}
                            {pkgMulti.billingUnits} ({pkgSlotsForCalc.length} slots)
                          </p>
                        )}
                        {baseQuote.hasDiscount && (
                          <p className="text-[11px] font-extrabold text-emerald-700">
                            {discountLabel(baseQuote, pkg.currency, formatMoney)}
                          </p>
                        )}
                        <button
                          type="button"
                          onClick={() => openHireWithPkg(pkg.id, pkgSlotsForCalc)}
                          className="mt-2 rounded-sm bg-[#a435f0] px-4 py-2 text-xs font-black text-white hover:bg-[#8710d8]"
                        >
                          {!pkgAllowsCustomSlots
                            ? 'Select fixed package'
                            : pkg.packageType === 'LEVEL_HIRE'
                              ? pkgSlotsForCalc.length === pkg.durationDays
                                ? `Book ${pkg.durationDays} level date${pkg.durationDays === 1 ? '' : 's'}`
                                : `Choose ${pkg.durationDays} level date${pkg.durationDays === 1 ? '' : 's'}`
                              : pkgSlotsForCalc.length > 0
                                ? `Book ${pkgSlotsForCalc.length} slot${pkgSlotsForCalc.length === 1 ? '' : 's'} with package`
                                : 'Select package'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section>
            <h2 className="text-2xl font-black">Education & qualifications</h2>
            <ul className="mt-4 space-y-3 text-sm text-slate-700">
              {teacher.qualifications.map((item, index) => (
                <li key={`qual-${index}`} className="flex items-start gap-2">
                  <Award className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    <strong className="block text-slate-900">{item.degree}</strong>
                    {item.institution}
                    {item.fieldOfStudy ? ` · ${item.fieldOfStudy}` : ''}
                    {item.graduationYear || item.year
                      ? ` (${item.graduationYear || item.year})`
                      : ''}
                  </span>
                </li>
              ))}
              {(teacher.professionalCertifications ?? teacher.certificates ?? []).map(
                (item, index) => (
                  <li key={`cert-${index}`}>
                    {item.name}
                    {item.issuer ? ` — ${item.issuer}` : ''}
                    {item.year ? ` (${item.year})` : ''}
                  </li>
                ),
              )}
              {(teacher.japaneseLanguageQualifications ?? []).map((item, index) => (
                <li key={`jp-${index}`}>
                  {item.name}
                  {item.issuer ? ` — ${item.issuer}` : ''}
                  {item.year ? ` (${item.year})` : ''}
                </li>
              ))}
              {teacher.qualifications.length === 0 &&
                (teacher.professionalCertifications ?? []).length === 0 &&
                (teacher.japaneseLanguageQualifications ?? []).length === 0 && (
                  <li className="text-slate-500">No qualifications added yet.</li>
                )}
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-black">Work experience</h2>
            {(teacher.workExperience ?? []).length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">No work experience added yet.</p>
            ) : (
              <ul className="mt-4 space-y-4 text-sm text-slate-700">
                {(teacher.workExperience ?? []).map((item, index) => (
                  <li key={`work-${index}`}>
                    <strong className="block text-slate-900">
                      {item.jobTitle} · {item.company}
                    </strong>
                    <span>
                      {item.employmentType}
                      {item.startDate ? ` · ${item.startDate}` : ''}
                      {item.currentlyWorking
                        ? ' – Present'
                        : item.endDate
                          ? ` – ${item.endDate}`
                          : ''}
                    </span>
                    {item.description && <p className="mt-1">{item.description}</p>}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {availableDays.length > 0 && (
            <section>
              <h2 className="text-xl font-black">Weekly hours overview</h2>
              <div className="mt-3 space-y-1.5 text-sm text-slate-700">
                {availableDays.map((day) => (
                  <p key={day.dayOfWeek}>
                    <strong>{WEEKDAY_NAMES[day.dayOfWeek]}</strong>
                    {day.windows && day.windows.length > 0
                      ? ` · ${day.windows.map((window) => `${window.startTime}–${window.endTime}`).join(', ')}`
                      : ''}
                  </p>
                ))}
              </div>
            </section>
          )}

          {(teacher.faqs ?? []).length > 0 && (
            <section>
              <h2 className="text-2xl font-black">Frequently asked questions</h2>
              <div className="mt-4 space-y-3">
                {(teacher.faqs ?? []).map((item, index) => (
                  <div key={`faq-${index}`} className="rounded-sm border border-slate-200 p-4">
                    <p className="font-black">{item.question}</p>
                    <p className="mt-1 text-sm text-slate-600">{item.answer}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section>
            <h2 className="text-2xl font-black">Student reviews</h2>
            {reviews.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">No student reviews published yet.</p>
            ) : (
              <div className="mt-4 space-y-3">
                {reviews.map((review) => (
                  <div key={review.id} className="rounded-sm border border-slate-200 p-4 text-sm">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-black">
                        {review.studentName} · {review.courseTitle}
                      </span>
                      <span className="font-black text-[#b4690e]">★ {review.overallRating}.0</span>
                    </div>
                    <p className="mt-2 text-slate-700">{review.comment}</p>
                    {review.teacherResponse && (
                      <p className="mt-2 border-l-2 border-[#a435f0] pl-3 text-slate-600">
                        <strong>Teacher reply:</strong> {review.teacherResponse}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="mt-5 rounded-sm border border-slate-200 bg-white p-4">
              <h3 className="text-base font-black">Leave a review</h3>
              {!user ? (
                <p className="mt-2 text-sm text-slate-600">
                  Only registered users can leave a review.{' '}
                  <Link
                    to={`/login?redirect=${encodeURIComponent(profilePath)}`}
                    className="font-black text-[#5624d0] hover:underline"
                  >
                    Sign in
                  </Link>
                </p>
              ) : user.id === teacherId ? (
                <p className="mt-2 text-sm text-slate-600">
                  You cannot review your own teacher profile.
                </p>
              ) : alreadyReviewed ? (
                <p className="mt-2 text-sm text-slate-600">You already reviewed this teacher.</p>
              ) : (
                <form
                  className="mt-3 space-y-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (reviewComment.trim().length < 10) {
                      setReviewError('Write at least 10 characters about this teacher.');
                      return;
                    }
                    setReviewError('');
                    submitReview.mutate();
                  }}
                >
                  <div>
                    <p className="text-xs font-bold text-slate-500">Your rating</p>
                    <div className="mt-2 flex gap-1">
                      {[1, 2, 3, 4, 5].map((value) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() => setReviewRating(value)}
                          className={`rounded-sm px-2 py-1 text-lg ${
                            value <= reviewRating ? 'text-[#b4690e]' : 'text-slate-300'
                          }`}
                          aria-label={`${value} star${value === 1 ? '' : 's'}`}
                        >
                          ★
                        </button>
                      ))}
                    </div>
                  </div>
                  <label className="block text-xs font-bold text-slate-500">
                    Your review
                    <textarea
                      value={reviewComment}
                      onChange={(event) => setReviewComment(event.target.value)}
                      rows={4}
                      maxLength={3000}
                      placeholder="Share how this teacher helped you learn."
                      className="mt-2 w-full rounded-sm border border-slate-300 px-3 py-2 text-sm font-medium text-slate-800 outline-none focus:border-[#5624d0]"
                    />
                  </label>
                  {reviewError && <p className="text-sm font-bold text-red-600">{reviewError}</p>}
                  {reviewSaved && (
                    <p className="text-sm font-bold text-emerald-700">
                      Your review is now published.
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={!canReview || submitReview.isPending}
                    className="rounded-sm bg-[#a435f0] px-4 py-2 text-sm font-black text-white hover:bg-[#8710d8] disabled:opacity-60"
                  >
                    {submitReview.isPending ? 'Publishing...' : 'Publish review'}
                  </button>
                </form>
              )}
            </div>
          </section>
        </div>

        <aside className="hidden lg:block">
          <div className="sticky top-[88px] -mt-[22rem] rounded-sm border border-slate-200 bg-white p-5 shadow-xl">
            <div className="overflow-hidden rounded-sm">
              <button
                type="button"
                onClick={() => {
                  if (teacher.introVideoUrl) setPreviewOpen(true);
                }}
                className="relative block aspect-video w-full overflow-hidden bg-[#2d2f31]"
              >
                <img
                  src={previewImage}
                  alt={`${publicName} preview`}
                  className="h-full w-full object-cover"
                />
                <span className="absolute inset-0 bg-black/35" />
                <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-black">
                    <Play className="h-5 w-5 fill-black" />
                  </span>
                  <span className="text-sm font-black">Preview this teacher</span>
                </span>
              </button>
            </div>
            {estimatedMultiPricing && recommendedPackage && effectiveSelectedSlots.length > 0 ? (
              <div className="mt-4">
                <p className="text-[11px] font-black text-[#5624d0] uppercase">
                  Total Payment ({effectiveSelectedSlots.length} slot
                  {effectiveSelectedSlots.length === 1 ? '' : 's'})
                </p>
                <p className="text-3xl font-black">
                  {formatMoney(estimatedMultiPricing.totalSalePrice, recommendedPackage.currency)}
                </p>
              </div>
            ) : (
              startingPrice && (
                <p className="mt-4 text-3xl font-black">
                  {formatMoney(startingPrice.amount, startingPrice.currency)}
                </p>
              )
            )}
            {effectiveSelectedSlots.length > 0 ? (
              <div className="mt-3 rounded-sm border border-[#a435f0]/40 bg-[#faf5ff] p-3 text-xs">
                <p className="font-black text-[#5624d0]">
                  {effectiveSelectedSlots.length} slot
                  {effectiveSelectedSlots.length === 1 ? '' : 's'} selected
                </p>
                <div className="mt-1.5 max-h-28 space-y-1 overflow-y-auto">
                  {effectiveSelectedSlots.map((slot) => (
                    <p key={slot.slotKey} className="font-semibold text-slate-800">
                      <span className="font-black">{formatReadableDateKey(slot.dateKey)}</span> ·{' '}
                      {slot.startTime}–{slot.endTime} ({CONDUCTING_MODE_META[slot.mode].shortLabel})
                    </p>
                  ))}
                </div>
              </div>
            ) : !isBookingCalendarUnlocked && activeBookingPackage ? (
              <div className="mt-3 rounded-sm border border-slate-300 bg-slate-100 p-2.5 text-center text-xs font-bold text-slate-700">
                <Lock className="mr-1 inline h-3 w-3" />
                {profilePackageLabel(activeBookingPackage)}: Fixed price & schedule
              </div>
            ) : (
              <a
                href="#available-dates-section"
                className="mt-3 block rounded-sm border border-slate-300 bg-slate-50 px-3 py-2 text-center text-xs font-extrabold text-[#5624d0] hover:bg-slate-100"
              >
                Choose available date(s) & time slots
              </a>
            )}
            <button
              type="button"
              onClick={() => openHireWithPkg()}
              className="mt-3 w-full rounded-sm bg-[#a435f0] py-3 text-sm font-black text-white hover:bg-[#8710d8]"
            >
              {effectiveSelectedSlots.length > 0
                ? `Hire & book ${effectiveSelectedSlots.length} slot${effectiveSelectedSlots.length === 1 ? '' : 's'}`
                : 'Hire teacher'}
            </button>
            <p className="mt-3 text-center text-xs text-slate-500">
              Guided learning with this teacher
            </p>
            <div className="mt-5">
              <p className="text-sm font-black">This teacher includes:</p>
              <ul className="mt-2 space-y-2 text-sm text-slate-700">
                {classIncludes.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </aside>
      </div>

      {previewOpen && teacher.introVideoUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setPreviewOpen(false)}
        >
          <div
            className="w-full max-w-3xl overflow-hidden rounded-sm bg-black"
            onClick={(event) => event.stopPropagation()}
          >
            {embedUrl ? (
              <iframe
                title={`${publicName} introduction video`}
                src={embedUrl}
                className="aspect-video w-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            ) : (
              <div className="p-8 text-center text-white">
                <a
                  href={teacher.introVideoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-black text-[#c0c4fc] underline"
                >
                  Watch introduction video
                </a>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function InfoBlock({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-black tracking-wide text-slate-500 uppercase">{label}</p>
      <p className="mt-1 text-sm text-slate-800">{value || 'Not added yet'}</p>
    </div>
  );
}
