import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Award,
  BadgeCheck,
  BookOpen,
  Briefcase,
  Calendar,
  Clock,
  ExternalLink,
  Globe2,
  GraduationCap,
  Languages,
  MapPin,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react';
import { useAuthStore } from '@/stores/auth.store';
import { ecoFetch } from '@/features/teacher-ecosystem/api/ecosystemClient';
import { formatMoney } from '@/features/teacher-ecosystem/components/EcosystemUiPrimitives';
import { discountLabel, teachingPackageQuote } from '@/features/teacher-ecosystem/teachingPackagePrice';

export interface SystemLecturerItem {
  id: string;
  userId: string;
  fullName: string;
  displayName?: string;
  avatarUrl: string;
  country: string;
  timezone: string;
  languages: string[];
  teachingLanguages: string[];
  professionalTitle: string;
  shortIntroduction?: string;
  bio: string;
  yearsOfExperience: number;
  qualifications: Array<{ degree?: string; institution?: string; year?: number | string }>;
  certificates: Array<{ name?: string; issuer?: string; year?: number | string }>;
  teachingMethods: string[];
  supportedCourses: string[];
  supportedCourseDetails: Array<{ courseId: string; title: string }>;
  packagesCount: number;
  startingPrice: number;
  currency: string;
  availableWeekdays: number[];
  isVerified: boolean;
  ratingAverage: number;
  ratingCount: number;
  activeStudentsCount: number;
  completedStudentsCount: number;
  livePresence: string;
  isDemoSeed?: boolean;
}

export interface SystemLecturersListResponse {
  items: SystemLecturerItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  totalSystemLecturers: number;
  countries: string[];
  enabledCourses: Array<{ courseId: string; title: string }>;
}

interface SystemLecturerDetailResponse {
  teacher: SystemLecturerItem & {
    faqs?: Array<{ question?: string; answer?: string }>;
  };
  schedule: {
    timezone?: string;
    sessionDurationMinutes?: number;
    weekdays?: Array<{
      dayOfWeek: number;
      enabled: boolean;
      windows?: Array<{ startTime: string; endTime: string }>;
    }>;
  } | null;
  packages: Array<{
    id: string;
    name: string;
    description: string;
    courseId: string;
    courseTitle: string;
    price: number;
    listPrice?: number;
    salePrice?: number;
    discountEnabled?: boolean;
    discountType?: string;
    discountValue?: number;
    currency: string;
    durationDays: number;
    liveClassesCount: number;
    classDurationMinutes: number;
    assignmentsCount: number;
    mockExamAccess: boolean;
    maxStudents?: number;
    features: string[];
  }>;
  reviews: Array<{
    id: string;
    studentName: string;
    courseTitle: string;
    overallRating: number;
    comment: string;
    teacherResponse: string;
  }>;
}

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function LecturerCard({
  lecturer,
  onViewDetails: _onViewDetails,
  realDataOnly = false,
}: {
  lecturer: SystemLecturerItem;
  onViewDetails: (lecturer: SystemLecturerItem) => void;
  realDataOnly?: boolean;
}) {
  const user = useAuthStore((s) => s.user);
  const hireProfileUrl = user
    ? `/${user.id}/teachers/${lecturer.userId}`
    : `/teachers/${lecturer.userId}`;

  const displayLanguages =
    lecturer.teachingLanguages.length > 0 ? lecturer.teachingLanguages : lecturer.languages;

  return (
    <article className="group flex flex-col justify-between rounded-[28px] border border-slate-200/80 bg-white p-6 shadow-md shadow-black/5 transition hover:-translate-y-1 hover:border-[#7CB518] hover:shadow-xl">
      <div>
        {/* Top Row: Country Pill + Verified Status */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#11183C] px-3 py-1 text-[11px] font-extrabold text-white">
            <MapPin className="h-3 w-3 text-[#ADFF2F]" />
            {lecturer.country || (realDataOnly ? '' : 'Global')}
          </span>

          {lecturer.isVerified ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#F6FDE8] px-2.5 py-1 text-[11px] font-extrabold text-[#2E7D1B]">
              <BadgeCheck className="h-3.5 w-3.5 text-[#539E1C]" />
              Verified Lecturer
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600">
              Registered Educator
            </span>
          )}
        </div>

        {/* Identity Row */}
        <div className="mt-4 flex items-center gap-3.5">
          <div className="relative shrink-0">
            <img
              src={lecturer.avatarUrl || '/images_hero/Graduation Dog Reading Mascot.png'}
              alt={lecturer.displayName || lecturer.fullName}
              className="h-16 w-16 rounded-2xl border border-lime-200 bg-[#F6FDE8] object-cover p-1"
            />
            <span
              title={`Status: ${lecturer.livePresence || 'ONLINE'}`}
              className={`absolute -right-1 -bottom-1 h-3.5 w-3.5 rounded-full border-2 border-white ${
                lecturer.livePresence === 'ONLINE' ? 'bg-emerald-500' : 'bg-amber-400'
              }`}
            />
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-lg font-black text-[#11183C]">
              {lecturer.displayName || lecturer.fullName}
            </h3>
            {(lecturer.professionalTitle || !realDataOnly) && (
              <p className="line-clamp-2 text-xs font-bold text-slate-500">
                {lecturer.professionalTitle || 'Knowmili Global Subject Lecturer'}
              </p>
            )}
          </div>
        </div>

        {/* Rating, Experience & Languages */}
        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-2xl bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-slate-700">
          <span className="inline-flex items-center gap-1 text-amber-600">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
            {lecturer.ratingCount > 0
              ? `${lecturer.ratingAverage.toFixed(1)} (${lecturer.ratingCount})`
              : 'New'}
          </span>
          {(!realDataOnly || lecturer.yearsOfExperience > 0) && (
            <>
              <span className="text-slate-300">•</span>
              <span className="inline-flex items-center gap-1">
                <Briefcase className="h-3.5 w-3.5 text-[#539E1C]" />
                {lecturer.yearsOfExperience}+ yrs exp
              </span>
            </>
          )}
          {displayLanguages.length > 0 && (
            <>
              <span className="text-slate-300">•</span>
              <span className="inline-flex items-center gap-1 truncate">
                <Languages className="h-3.5 w-3.5 text-[#11183C]" />
                {displayLanguages.slice(0, 3).join(', ')}
              </span>
            </>
          )}
        </div>

        {/* Bio Summary */}
        {(lecturer.shortIntroduction || lecturer.bio || !realDataOnly) && (
          <p className="mt-3.5 line-clamp-3 text-xs leading-relaxed text-slate-600">
            {lecturer.shortIntroduction ||
              lecturer.bio ||
              'Delivering interactive lectures, personalized study plans, and exam coaching to students worldwide on Knowmili.'}
          </p>
        )}

        {/* Supported Courses / Subjects */}
        {lecturer.supportedCourseDetails.length > 0 && (
          <div className="mt-3.5 flex flex-wrap gap-1.5">
            {lecturer.supportedCourseDetails.slice(0, 4).map((course) => (
              <span
                key={course.courseId}
                className="rounded-full bg-[#F6FDE8] px-2.5 py-0.5 text-[10px] font-extrabold text-[#2E7D1B]"
              >
                {course.title}
              </span>
            ))}
            {lecturer.supportedCourseDetails.length > 4 && (
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-extrabold text-slate-600">
                +{lecturer.supportedCourseDetails.length - 4} more
              </span>
            )}
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="mt-5 border-t border-slate-100 pt-4">
        <div className="mb-3 flex items-center justify-between text-xs">
          {lecturer.startingPrice > 0 ? (
            <div>
              <span className="block text-[10px] font-bold text-slate-400">Packages from</span>
              <span className="text-base font-black text-[#11183C]">
                {formatMoney(lecturer.startingPrice, lecturer.currency)}
              </span>
            </div>
          ) : (
            <div>
              <span className="block text-[10px] font-bold text-slate-400">Time Zone</span>
              <span className="text-xs font-extrabold text-[#11183C]">{lecturer.timezone}</span>
            </div>
          )}

          {lecturer.availableWeekdays.length > 0 && (
            <div className="text-right">
              <span className="block text-[10px] font-bold text-slate-400">Available Days</span>
              <span className="text-[11px] font-extrabold text-slate-700">
                {lecturer.availableWeekdays
                  .slice(0, 4)
                  .map((d) => WEEKDAY_SHORT[d] ?? '')
                  .filter(Boolean)
                  .join(', ')}
                {lecturer.availableWeekdays.length > 4 ? '+' : ''}
              </span>
            </div>
          )}
        </div>

        <div className="flex gap-2">
          <Link
            to={hireProfileUrl}
            className="flex-1 rounded-full bg-[#11183C] py-2.5 text-center text-xs font-extrabold text-white transition hover:bg-black"
          >
            View Profile
          </Link>
          {lecturer.isVerified && (
            <Link
              to={hireProfileUrl}
              className="inline-flex items-center justify-center rounded-full bg-[#ADFF2F] px-4 py-2.5 text-xs font-extrabold text-black transition hover:bg-[#9BE629]"
            >
              Hire
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}

export function LecturerDetailModal({
  lecturer,
  onClose,
}: {
  lecturer: SystemLecturerItem | null;
  onClose: () => void;
}) {
  const user = useAuthStore((s) => s.user);

  useEffect(() => {
    if (!lecturer) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lecturer, onClose]);

  const { data, isLoading } = useQuery({
    queryKey: ['eco-public-lecturer-detail', lecturer?.userId],
    queryFn: () =>
      ecoFetch<SystemLecturerDetailResponse>(
        `/teacher-ecosystem/lecturers/${lecturer?.userId}`,
      ),
    enabled: Boolean(lecturer?.userId),
  });

  if (!lecturer) return null;

  const detail = data?.teacher ?? lecturer;
  const packages = data?.packages ?? [];
  const reviews = data?.reviews ?? [];
  const schedule = data?.schedule;
  const fullProfilePath = user
    ? `/${user.id}/teachers/${detail.userId}`
    : `/teachers/${detail.userId}`;

  const activeScheduleDays = (schedule?.weekdays ?? []).filter((d) => d.enabled);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lecturer-detail-modal-title"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-[32px] bg-white p-6 shadow-2xl sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-5">
          <div className="flex flex-wrap items-center gap-4">
            <img
              src={detail.avatarUrl || '/images_hero/Graduation Dog Reading Mascot.png'}
              alt={detail.displayName || detail.fullName}
              className="h-20 w-20 rounded-3xl border border-lime-200 bg-[#F6FDE8] object-cover p-1.5"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="lecturer-detail-modal-title"
                  className="text-2xl font-black text-[#11183C]"
                >
                  {detail.displayName || detail.fullName}
                </h2>
                {detail.isVerified && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#ADFF2F] px-3 py-0.5 text-[11px] font-extrabold text-black">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Verified
                  </span>
                )}
              </div>
              <p className="mt-1 text-sm font-bold text-slate-600">
                {detail.professionalTitle || 'Knowmili Global Subject Lecturer'}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-3 text-xs font-bold text-slate-500">
                <span className="inline-flex items-center gap-1 text-[#11183C]">
                  <Globe2 className="h-3.5 w-3.5 text-[#539E1C]" />
                  {detail.country} ({detail.timezone})
                </span>
                <span>• {detail.yearsOfExperience}+ years experience</span>
                <span className="text-amber-600">
                  • ★ {detail.ratingCount > 0 ? detail.ratingAverage.toFixed(1) : 'New'} (
                  {detail.ratingCount} reviews)
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close lecturer details"
            className="rounded-full bg-slate-100 p-2 text-slate-600 transition hover:bg-slate-200 hover:text-black"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="mt-6 space-y-6">
          {/* Biography */}
          <div>
            <h3 className="text-xs font-extrabold tracking-[0.14em] text-slate-400 uppercase">
              About Lecturer
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-700">
              {detail.shortIntroduction ||
                detail.bio ||
                'Experienced educator guiding Knowmili students through structured lessons, interactive practice, and targeted exam preparation.'}
            </p>
          </div>

          {/* Key Metadata Cards */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl bg-[#F6FDE8] p-4">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#11183C]">
                <Languages className="h-4 w-4 text-[#539E1C]" />
                Teaching Languages
              </div>
              <p className="mt-1.5 text-xs font-bold text-slate-700">
                {(detail.teachingLanguages.length > 0
                  ? detail.teachingLanguages
                  : detail.languages
                ).join(', ') || 'Japanese, English'}
              </p>
            </div>

            <div className="rounded-2xl bg-slate-50 p-4">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#11183C]">
                <Clock className="h-4 w-4 text-[#539E1C]" />
                Session Format
              </div>
              <p className="mt-1.5 text-xs font-bold text-slate-700">
                {schedule?.sessionDurationMinutes ?? 60} mins • 1-on-1 & Guided Study
              </p>
            </div>

            <div className="rounded-2xl bg-slate-50 p-4">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#11183C]">
                <GraduationCap className="h-4 w-4 text-[#539E1C]" />
                Students Mentored
              </div>
              <p className="mt-1.5 text-xs font-bold text-slate-700">
                {detail.completedStudentsCount} completed • {detail.activeStudentsCount} active
              </p>
            </div>
          </div>

          {/* Supported Courses */}
          {detail.supportedCourseDetails.length > 0 && (
            <div>
              <h3 className="flex items-center gap-1.5 text-xs font-extrabold tracking-[0.14em] text-slate-400 uppercase">
                <BookOpen className="h-3.5 w-3.5" />
                Courses & Exam Tracks Taught
              </h3>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {detail.supportedCourseDetails.map((c) => (
                  <span
                    key={c.courseId}
                    className="rounded-full border border-lime-300 bg-[#F6FDE8] px-3.5 py-1 text-xs font-extrabold text-[#11183C]"
                  >
                    {c.title}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Qualifications & Certificates */}
          {(detail.qualifications.length > 0 || detail.certificates.length > 0) && (
            <div className="grid gap-4 sm:grid-cols-2">
              {detail.qualifications.length > 0 && (
                <div className="rounded-2xl border border-slate-200 p-4">
                  <h4 className="flex items-center gap-1.5 text-xs font-extrabold text-[#11183C]">
                    <GraduationCap className="h-4 w-4 text-[#539E1C]" />
                    Academic Qualifications
                  </h4>
                  <ul className="mt-2.5 space-y-2 text-xs text-slate-600">
                    {detail.qualifications.map((q, idx) => (
                      <li key={idx}>
                        <strong className="block text-slate-900">{q.degree}</strong>
                        <span>
                          {q.institution}
                          {q.year ? ` (${q.year})` : ''}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {detail.certificates.length > 0 && (
                <div className="rounded-2xl border border-slate-200 p-4">
                  <h4 className="flex items-center gap-1.5 text-xs font-extrabold text-[#11183C]">
                    <Award className="h-4 w-4 text-[#539E1C]" />
                    Certifications
                  </h4>
                  <ul className="mt-2.5 space-y-2 text-xs text-slate-600">
                    {detail.certificates.map((c, idx) => (
                      <li key={idx}>
                        <strong className="block text-slate-900">{c.name}</strong>
                        <span>
                          {c.issuer}
                          {c.year ? ` (${c.year})` : ''}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* Teaching Methods */}
          {detail.teachingMethods.length > 0 && (
            <div>
              <h3 className="text-xs font-extrabold tracking-[0.14em] text-slate-400 uppercase">
                Teaching Approach
              </h3>
              <ul className="mt-2.5 grid gap-2 sm:grid-cols-2">
                {detail.teachingMethods.map((method, idx) => (
                  <li
                    key={idx}
                    className="rounded-2xl bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-700"
                  >
                    • {method}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Weekly Schedule */}
          {activeScheduleDays.length > 0 && (
            <div>
              <h3 className="flex items-center gap-1.5 text-xs font-extrabold tracking-[0.14em] text-slate-400 uppercase">
                <Calendar className="h-3.5 w-3.5" />
                Weekly Availability ({schedule?.timezone ?? detail.timezone})
              </h3>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {activeScheduleDays.map((d) => (
                  <div
                    key={d.dayOfWeek}
                    className="rounded-2xl border border-slate-200 px-3 py-2 text-xs"
                  >
                    <span className="font-extrabold text-[#11183C]">
                      {WEEKDAY_SHORT[d.dayOfWeek]}
                    </span>
                    {d.windows && d.windows.length > 0 && (
                      <span className="ml-1.5 text-slate-500">
                        {d.windows.map((w) => `${w.startTime}–${w.endTime}`).join(', ')}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Published Teaching Packages */}
          {isLoading ? (
            <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />
          ) : (
            packages.length > 0 && (
              <div>
                <h3 className="text-xs font-extrabold tracking-[0.14em] text-slate-400 uppercase">
                  Teaching Packages ({packages.length})
                </h3>
                <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
                  {packages.map((pkg) => (
                    <div
                      key={pkg.id}
                      className="rounded-2xl border border-slate-200 p-4 transition hover:border-[#7CB518]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-[#F6FDE8] px-2.5 py-0.5 text-[10px] font-extrabold text-[#2E7D1B]">
                          {pkg.courseTitle}
                        </span>
                        <span className="text-right">
                          {teachingPackageQuote(pkg).hasDiscount && (
                            <span className="block text-[10px] font-bold text-slate-400 line-through">
                              {formatMoney(teachingPackageQuote(pkg).listPrice, pkg.currency)}
                            </span>
                          )}
                          <span className="block text-base font-black text-[#11183C]">
                            {formatMoney(teachingPackageQuote(pkg).salePrice, pkg.currency)}
                          </span>
                          {teachingPackageQuote(pkg).hasDiscount && (
                            <span className="block text-[10px] font-extrabold text-emerald-700">
                              {discountLabel(teachingPackageQuote(pkg), pkg.currency, formatMoney)}
                            </span>
                          )}
                        </span>
                      </div>
                      <p className="mt-2 text-xs font-extrabold text-[#11183C]">{pkg.name}</p>
                      <p className="mt-1 line-clamp-2 text-[11px] text-slate-500">
                        {pkg.description}
                      </p>
                      <p className="mt-2 text-[11px] font-bold text-slate-600">
                        {pkg.liveClassesCount} live classes • {pkg.assignmentsCount} assignments •{' '}
                        {pkg.durationDays} days
                        {pkg.maxStudents ? ` • ${pkg.maxStudents} student${pkg.maxStudents === 1 ? '' : 's'}` : ''}
                      </p>
                      {pkg.features?.length > 0 && (
                        <p className="mt-1 line-clamp-2 text-[11px] text-slate-500">
                          {pkg.features.slice(0, 3).join(' • ')}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )
          )}

          {/* Verified Reviews */}
          {reviews.length > 0 && (
            <div>
              <h3 className="text-xs font-extrabold tracking-[0.14em] text-slate-400 uppercase">
                Verified Student Reviews
              </h3>
              <div className="mt-2.5 space-y-2.5">
                {reviews.slice(0, 3).map((rev) => (
                  <div key={rev.id} className="rounded-2xl bg-slate-50 p-3.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-[#11183C]">
                        {rev.studentName} • {rev.courseTitle}
                      </span>
                      <span className="font-black text-amber-600">★ {rev.overallRating}/5</span>
                    </div>
                    <p className="mt-1 text-slate-600">{rev.comment}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer CTA */}
        <div className="mt-7 flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-slate-200 px-5 py-2.5 text-xs font-extrabold text-slate-700 hover:bg-slate-50"
          >
            Close
          </button>
          {detail.isVerified && (
            <Link
              to={fullProfilePath}
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#ADFF2F] px-6 py-2.5 text-xs font-extrabold text-black shadow-sm hover:bg-[#9BE629]"
            >
              Open Full Profile & Hire
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
