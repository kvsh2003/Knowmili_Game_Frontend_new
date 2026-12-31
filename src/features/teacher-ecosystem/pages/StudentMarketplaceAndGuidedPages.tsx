import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { env } from '@/config/env';
import {
  type SystemLecturerItem,
  type SystemLecturersListResponse,
} from '@/features/business/GlobalLecturersComponents';
import {
  ArrowLeft,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  FileText,
  Heart,
  Scale,
  Search,
  Send,
  ShieldCheck,
  Star,
  StickyNote,
  UserCheck,
  Video,
} from 'lucide-react';
import { useAuthStore } from '@/stores/auth.store';
import { ecoFetch } from '../api/ecosystemClient';
import {
  EmptyStateCard,
  ModalShell,
  RadialProgressRing,
  StatusBadge,
  formatMoney,
  useEcosystemToast,
} from '../components/EcosystemUiPrimitives';
import { formatPackageHoursSummary, teachingPackageQuote } from '../teachingPackagePrice';

// ============================================================================
// 8. STUDENT-FACING TEACHER MARKETPLACE (/teachers & /:userId/dashboard/find-teacher)
// ============================================================================

type MarketplaceTeacherCard = {
  userId: string;
  fullName: string;
  displayName?: string;
  avatarUrl: string;
  professionalTitle: string;
  shortIntroduction?: string;
  bio: string;
  isVerified: boolean;
  yearsOfExperience: number;
  languages: string[];
  ratingAverage: number;
  ratingCount: number;
  startingPrice: number;
  currency: string;
  availableWeekdays: number[];
  isFavorite: boolean;
  supportedCourseDetails: Array<{ courseId: string; title: string }>;
  packages: Array<{ id: string; name: string; price: number; currency: string }>;
};

export function TeacherMarketplacePage() {
  const user = useAuthStore((s) => s.user);
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { pushToast } = useEcosystemToast();
  const isDashboardFindTeacher = location.pathname.includes('/dashboard/find-teacher');
  const studentId = user?.id ?? '';

  const [q, setQ] = useState('');
  const [courseId, setCourseId] = useState('');
  const [language, setLanguage] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [weekday, setWeekday] = useState('');
  const [minRating, setMinRating] = useState('');
  const [minExperience, setMinExperience] = useState('');
  const [classType, setClassType] = useState('');
  const [sort, setSort] = useState('rating');

  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  const { data: startedCourses = [], isFetched: startedCoursesFetched } = useQuery<
    Array<{ subCategoryId: string; subCategoryTitle: string }>
  >({
    queryKey: ['user-started-courses', studentId],
    enabled: isDashboardFindTeacher && Boolean(studentId),
    queryFn: async () => {
      const res = await fetch(
        `${env.VITE_API_BASE_URL}/catalog/user-courses?userId=${encodeURIComponent(studentId)}`,
      );
      if (!res.ok) return [];
      return (await res.json()) as Array<{ subCategoryId: string; subCategoryTitle: string }>;
    },
  });

  const myCourses = useMemo(() => {
    const seen = new Set<string>();
    return startedCourses
      .map((course) => ({
        courseId: String(course.subCategoryId ?? '').trim(),
        title: String(course.subCategoryTitle ?? '').trim() || 'Course',
      }))
      .filter((course) => {
        if (!course.courseId || seen.has(course.courseId)) return false;
        seen.add(course.courseId);
        return true;
      });
  }, [startedCourses]);
  const myCourseIds = myCourses.map((course) => course.courseId);
  const myCourseKey = myCourseIds.join(',');
  const dashboardCourseIds = courseId && myCourseIds.includes(courseId) ? courseId : myCourseKey;

  const { data, isLoading } = useQuery({
    queryKey: [
      'eco-marketplace',
      isDashboardFindTeacher ? 'dashboard' : 'public',
      dashboardCourseIds,
      q,
      courseId,
      language,
      maxPrice,
      weekday,
      minRating,
      minExperience,
      classType,
      sort,
    ],
    enabled:
      !isDashboardFindTeacher ||
      (startedCoursesFetched && myCourseIds.length > 0 && Boolean(dashboardCourseIds)),
    queryFn: async () => {
      if (isDashboardFindTeacher) {
        const lecturerQs = new URLSearchParams();
        lecturerQs.set('realOnly', 'true');
        lecturerQs.set('limit', '50');
        lecturerQs.set('courseIds', dashboardCourseIds);
        if (q) lecturerQs.set('q', q);
        if (language) lecturerQs.set('language', language);
        if (sort) lecturerQs.set('sort', sort === 'rating' ? 'rating' : sort);
        const marketplaceQs = new URLSearchParams(lecturerQs);
        marketplaceQs.set('limit', '50');
        marketplaceQs.set('courseIds', dashboardCourseIds);
        if (maxPrice) marketplaceQs.set('maxPrice', maxPrice);
        if (weekday) marketplaceQs.set('weekday', weekday);
        if (minRating) marketplaceQs.set('minRating', minRating);
        if (minExperience) marketplaceQs.set('minExperience', minExperience);
        if (classType) marketplaceQs.set('classType', classType);
        const [lecturers, marketplace] = await Promise.all([
          ecoFetch<SystemLecturersListResponse>(
            `/teacher-ecosystem/lecturers?${lecturerQs.toString()}`,
          ),
          ecoFetch<{ items: MarketplaceTeacherCard[] }>(
            `/teacher-ecosystem/marketplace/teachers?${marketplaceQs.toString()}`,
          ),
        ]);
        const allowed = new Set(
          dashboardCourseIds
            .split(',')
            .map((id) => id.trim())
            .filter(Boolean),
        );
        const byId = new Map<string, MarketplaceTeacherCard>();
        for (const teacher of marketplace.items ?? []) {
          const details = (teacher.supportedCourseDetails ?? []).filter((course) =>
            allowed.has(course.courseId),
          );
          if (details.length === 0) continue;
          byId.set(teacher.userId, { ...teacher, supportedCourseDetails: details });
        }
        for (const lecturer of lecturers.items ?? []) {
          if (byId.has(lecturer.userId)) continue;
          const details = (lecturer.supportedCourseDetails ?? []).filter((course) =>
            allowed.has(course.courseId),
          );
          if (details.length === 0) continue;
          if (minRating && lecturer.ratingAverage < Number(minRating)) continue;
          if (minExperience && lecturer.yearsOfExperience < Number(minExperience)) continue;
          if (maxPrice && lecturer.startingPrice > Number(maxPrice)) continue;
          if (
            weekday &&
            lecturer.availableWeekdays.length > 0 &&
            !lecturer.availableWeekdays.includes(Number(weekday))
          ) {
            continue;
          }
          byId.set(lecturer.userId, {
            userId: lecturer.userId,
            fullName: lecturer.fullName,
            displayName: lecturer.displayName,
            avatarUrl: lecturer.avatarUrl,
            professionalTitle: lecturer.professionalTitle,
            shortIntroduction: lecturer.shortIntroduction,
            bio: lecturer.bio,
            isVerified: lecturer.isVerified,
            yearsOfExperience: lecturer.yearsOfExperience,
            languages: lecturer.languages,
            ratingAverage: lecturer.ratingAverage,
            ratingCount: lecturer.ratingCount,
            startingPrice: lecturer.startingPrice,
            currency: lecturer.currency,
            availableWeekdays: lecturer.availableWeekdays,
            isFavorite: false,
            supportedCourseDetails: details,
            packages: [],
          });
        }
        return {
          items: Array.from(byId.values()),
          enabledCourses: myCourses,
          lecturers: lecturers.items ?? [],
        };
      }

      const qs = new URLSearchParams();
      if (q) qs.set('q', q);
      if (courseId) qs.set('courseId', courseId);
      if (language) qs.set('language', language);
      if (maxPrice) qs.set('maxPrice', maxPrice);
      if (weekday) qs.set('weekday', weekday);
      if (minRating) qs.set('minRating', minRating);
      if (minExperience) qs.set('minExperience', minExperience);
      if (classType) qs.set('classType', classType);
      if (sort) qs.set('sort', sort);
      return ecoFetch<{
        items: MarketplaceTeacherCard[];
        enabledCourses: Array<{ courseId: string; title: string }>;
        lecturers?: SystemLecturerItem[];
      }>(`/teacher-ecosystem/marketplace/teachers?${qs.toString()}`);
    },
  });

  const { data: compareData } = useQuery({
    queryKey: ['eco-compare', compareIds.join(',')],
    queryFn: () =>
      ecoFetch<{
        teachers: Array<{
          teacher: {
            userId: string;
            fullName: string;
            yearsOfExperience: number;
            ratingAverage: number;
            languages: string[];
          };
          packages: Array<{
            id: string;
            name: string;
            price: number;
            currency: string;
            liveClassesCount: number;
          }>;
        }>;
      }>(`/teacher-ecosystem/marketplace/compare?teacherIds=${compareIds.join(',')}`),
    enabled: compareOpen && compareIds.length > 0,
  });

  const favMutation = useMutation({
    mutationFn: (teacherId: string) =>
      ecoFetch(`/teacher-ecosystem/student/favorites/${teacherId}`, { method: 'POST' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-marketplace'] });
    },
    onError: () => {
      pushToast({ title: 'Sign in as a student to save favorite teachers', tone: 'info' });
    },
  });

  const teachers = data?.items ?? [];
  const waitingForCourses = isDashboardFindTeacher && Boolean(studentId) && !startedCoursesFetched;
  const coursePills = isDashboardFindTeacher ? myCourses : (data?.enabledCourses ?? []);

  return (
    <div className="min-h-screen bg-[#FAF9F5]">
      <div className="w-full space-y-6 px-3 py-6 sm:px-5">
        {/* Marketplace Hero */}
        <div className="rounded-[36px] border border-black/6 bg-[#F4F1E8] p-6 sm:p-9">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-[11px] font-black text-[#111111] shadow-xs">
                <ShieldCheck className="h-3.5 w-3.5 text-[#4D73FF]" />
                {isDashboardFindTeacher
                  ? 'Teachers for your courses'
                  : 'Verified Personal Educators'}
              </span>
              <h1 className="mt-3 text-3xl font-black tracking-tight text-[#111111] sm:text-4xl">
                {isDashboardFindTeacher ? (
                  'Find a teacher for the courses you are studying'
                ) : (
                  <>
                    Find Your Personal{' '}
                    <span className="inline-block rounded-xl bg-[#7CE59B] px-2.5 py-0.5 text-[#111111]">
                      Japanese &amp; SSW
                    </span>{' '}
                    Teacher
                  </>
                )}
              </h1>
              <p className="mt-2 max-w-2xl text-xs leading-relaxed text-neutral-600 sm:text-sm">
                {isDashboardFindTeacher
                  ? 'Only teachers who teach the courses you have started are shown here.'
                  : 'Hire different certified teachers for different courses — receive 1-on-1 live classes, daily study roadmaps, graded homework, and continuous guidance until your target exam date.'}
              </p>
            </div>
            {compareIds.length > 0 && (
              <button
                type="button"
                onClick={() => setCompareOpen(true)}
                className="inline-flex items-center gap-2 rounded-full bg-[#111111] px-5 py-2.5 text-xs font-extrabold text-white shadow-lg"
              >
                <Scale className="h-4 w-4 text-[#FDE047]" />
                Compare Selected ({compareIds.length})
              </button>
            )}
          </div>

          {/* Course Quick Pills */}
          <div className="mt-5 flex gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setCourseId('')}
              className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-extrabold transition ${
                courseId === ''
                  ? 'bg-[#111111] text-white'
                  : 'border border-black/10 bg-white text-[#111111] hover:border-[#111111]'
              }`}
            >
              {isDashboardFindTeacher ? 'All my courses' : 'All Courses'}
            </button>
            {coursePills.map((c) => (
              <button
                key={c.courseId}
                type="button"
                onClick={() => setCourseId(c.courseId)}
                className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-extrabold transition ${
                  courseId === c.courseId
                    ? 'bg-[#111111] text-white'
                    : 'border border-black/10 bg-white text-[#111111] hover:border-[#111111]'
                }`}
              >
                {c.title}
              </button>
            ))}
          </div>

          {/* Advanced Filter Grid */}
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-7">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search name, JLPT, SSW..."
                className="h-9 w-full rounded-xl border border-slate-200 bg-white pr-3 pl-8 text-xs font-semibold"
              />
            </div>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold"
            >
              <option value="">Any Language</option>
              <option value="Japanese">Japanese</option>
              <option value="English">English</option>
              <option value="Sinhala">Sinhala</option>
              <option value="Vietnamese">Vietnamese</option>
            </select>
            <select
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold"
            >
              <option value="">Any Price</option>
              <option value="3000">Up to ¥3,000</option>
              <option value="12000">Up to ¥12,000</option>
              <option value="25000">Up to ¥25,000</option>
            </select>
            <select
              value={weekday}
              onChange={(e) => setWeekday(e.target.value)}
              className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold"
            >
              <option value="">Any Day</option>
              <option value="1">Monday</option>
              <option value="2">Tuesday</option>
              <option value="3">Wednesday</option>
              <option value="4">Thursday</option>
              <option value="5">Friday</option>
              <option value="6">Saturday</option>
              <option value="0">Sunday</option>
            </select>
            <select
              value={classType}
              onChange={(e) => setClassType(e.target.value)}
              className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold"
            >
              <option value="">1-on-1 & Group</option>
              <option value="private">Private 1-on-1</option>
              <option value="group">Group Classes</option>
            </select>
            <select
              value={minRating}
              onChange={(e) => setMinRating(e.target.value)}
              className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold"
            >
              <option value="">Any Rating</option>
              <option value="4">4.0+ ★</option>
              <option value="4.5">4.5+ ★</option>
            </select>
            <select
              value={minExperience}
              onChange={(e) => setMinExperience(e.target.value)}
              className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold"
            >
              <option value="">Any Experience</option>
              <option value="2">2+ Years Exp</option>
              <option value="5">5+ Years Exp</option>
            </select>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold"
            >
              <option value="rating">Top Rated</option>
              <option value="price_asc">Lowest Price</option>
              <option value="price_desc">Highest Price</option>
              <option value="experience">Most Experienced</option>
            </select>
          </div>
        </div>

        {/* Teacher Cards */}
        {waitingForCourses || isLoading ? (
          <div className="grid gap-4 md:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-64 animate-pulse rounded-3xl bg-slate-100" />
            ))}
          </div>
        ) : isDashboardFindTeacher && myCourses.length === 0 ? (
          <EmptyStateCard
            title="Start a course to find a teacher"
            description="Find a Teacher shows teachers for the courses you are studying. Open My Courses and start a course first."
            actionLabel="Open My Courses"
            onAction={() => {
              if (studentId) navigate(`/${studentId}/dashboard/courses`);
            }}
          />
        ) : teachers.length === 0 ? (
          <EmptyStateCard
            title={
              isDashboardFindTeacher
                ? 'No teacher has added your courses yet'
                : 'No verified teachers match these filters'
            }
            description={
              isDashboardFindTeacher
                ? 'When a teacher adds one of the courses you are studying, they will appear here.'
                : 'Try clearing a filter to see all verified Knowmili educators.'
            }
            actionLabel="Reset Filters"
            onAction={() => {
              setQ('');
              setCourseId('');
              setLanguage('');
              setMaxPrice('');
              setWeekday('');
              setClassType('');
            }}
          />
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {teachers.map((t) => {
              const profilePath = user
                ? `/${user.id}/teachers/${t.userId}`
                : `/teachers/${t.userId}`;
              const publicName = t.displayName || t.fullName;
              const isCompared = compareIds.includes(t.userId);
              return (
                <div
                  key={t.userId}
                  className="flex flex-col justify-between rounded-[28px] border border-black/8 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-[#111111]/30 hover:shadow-md"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={t.avatarUrl || '/images_hero/Graduation Dog Reading Mascot.png'}
                          alt={publicName}
                          className="h-14 w-14 rounded-2xl bg-[#F4F1E8] object-cover p-1"
                        />
                        <div>
                          <div className="flex items-center gap-1.5">
                            <h2 className="text-base font-black text-slate-900">{publicName}</h2>
                            {t.isVerified && (
                              <ShieldCheck
                                className="h-4 w-4 text-emerald-500"
                                aria-label="Verified Teacher"
                              />
                            )}
                          </div>
                          <p className="line-clamp-1 text-xs font-semibold text-slate-500">
                            {t.professionalTitle || 'Certified Japanese Educator'}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-label="Save favorite teacher"
                        onClick={() => favMutation.mutate(t.userId)}
                        className="rounded-full border border-slate-200 p-2 hover:bg-rose-50"
                      >
                        <Heart
                          className={`h-4 w-4 ${
                            t.isFavorite ? 'fill-rose-500 text-rose-500' : 'text-slate-400'
                          }`}
                        />
                      </button>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-3 text-xs font-bold text-slate-600">
                      <span className="inline-flex items-center gap-1 text-amber-600">
                        <Star className="h-3.5 w-3.5 fill-amber-400" />
                        {t.ratingCount > 0
                          ? `${t.ratingAverage.toFixed(1)} (${t.ratingCount})`
                          : 'New Verified'}
                      </span>
                      <span>• {t.yearsOfExperience} yrs exp</span>
                      <span>• {t.languages.join(', ')}</span>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {t.supportedCourseDetails.slice(0, 5).map((c) => (
                        <span
                          key={c.courseId}
                          className="rounded-full bg-[#F4F1E8] px-2.5 py-0.5 text-[10px] font-extrabold text-[#111111]"
                        >
                          {c.title}
                        </span>
                      ))}
                    </div>

                    <p className="mt-3 line-clamp-2 text-xs text-slate-500">
                      {t.shortIntroduction || t.bio}
                    </p>
                  </div>

                  <div className="mt-5 border-t border-slate-100 pt-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-[10px] font-bold text-slate-400">Starting from</span>
                        <p className="text-lg font-black text-slate-900">
                          {formatMoney(t.startingPrice, t.currency)}
                        </p>
                      </div>
                      <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
                        <input
                          type="checkbox"
                          checked={isCompared}
                          onChange={(e) =>
                            setCompareIds((prev) =>
                              e.target.checked
                                ? [...prev.slice(-3), t.userId]
                                : prev.filter((id) => id !== t.userId),
                            )
                          }
                        />
                        Compare
                      </label>
                    </div>

                    <div className="mt-3 flex gap-2">
                      <Link
                        to={profilePath}
                        className="flex-1 rounded-full border border-black/15 py-2.5 text-center text-xs font-extrabold text-[#111111] transition hover:border-[#111111] hover:bg-[#FAF9F5]"
                      >
                        View Profile
                      </Link>
                      {t.isVerified ? (
                        <Link
                          to={`${profilePath}/hire`}
                          className="flex-1 rounded-full bg-[#111111] py-2.5 text-center text-xs font-extrabold text-white transition hover:bg-neutral-800"
                        >
                          Hire Teacher
                        </Link>
                      ) : (
                        <Link
                          to={profilePath}
                          className="flex-1 rounded-full bg-[#111111] py-2.5 text-center text-xs font-extrabold text-white transition hover:bg-neutral-800"
                        >
                          View teacher
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Compare Teachers Modal */}
        <ModalShell
          open={compareOpen}
          title="Side-by-Side Teacher & Package Comparison"
          onClose={() => setCompareOpen(false)}
          maxWidthClass="max-w-4xl"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200">
                  <th className="py-2 pr-4 font-extrabold text-slate-400">Criteria</th>
                  {(compareData?.teachers ?? []).map((ct) => (
                    <th key={ct.teacher.userId} className="px-4 py-2 text-sm font-black">
                      {ct.teacher.fullName}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="py-3 pr-4 font-bold">Experience</td>
                  {(compareData?.teachers ?? []).map((ct) => (
                    <td key={ct.teacher.userId} className="px-4 py-3 font-bold">
                      {ct.teacher.yearsOfExperience} years
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-bold">Languages</td>
                  {(compareData?.teachers ?? []).map((ct) => (
                    <td key={ct.teacher.userId} className="px-4 py-3">
                      {ct.teacher.languages.join(', ')}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-bold">Packages</td>
                  {(compareData?.teachers ?? []).map((ct) => (
                    <td key={ct.teacher.userId} className="space-y-1.5 px-4 py-3">
                      {ct.packages.map((p) => (
                        <div key={p.id} className="rounded-xl bg-slate-50 p-2">
                          <p className="font-extrabold">{p.name}</p>
                          <p className="text-emerald-700">
                            {formatMoney(teachingPackageQuote(p).salePrice, p.currency)} (
                            {p.liveClassesCount} classes)
                          </p>
                        </div>
                      ))}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </ModalShell>
      </div>
    </div>
  );
}

export { PublicTeacherProfilePage } from './PublicTeacherProfilePage';

// ============================================================================
// 29. STUDENT MY TEACHERS, CHECKOUT & PERSONAL LEARNING WORKSPACE
// ============================================================================

export function StudentMyTeachersPage() {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { pushToast } = useEcosystemToast();

  const [checkoutTarget, setCheckoutTarget] = useState<{
    hireRequestId?: string;
    contractId?: string;
    paymentKind: 'INITIAL_HIRE' | 'RENEWAL';
    title: string;
    amount: number;
    currency: string;
  } | null>(null);
  const [cardLast4, setCardLast4] = useState('4242');

  const [reviewContractId, setReviewContractId] = useState<string | null>(null);
  const [rating, setRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  const [refundPayment, setRefundPayment] = useState<{
    id: string;
    grossAmount: number;
  } | null>(null);
  const [refundReason, setRefundReason] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['eco-my-teachers'],
    queryFn: () =>
      ecoFetch<{
        hireRequests: Array<{
          id: string;
          courseTitle: string;
          status: string;
          packageSnapshot: { name: string; price: number; currency: string };
          teacher: { userId: string; fullName: string } | null;
        }>;
        contracts: Array<{
          id: string;
          contractNumber: string;
          courseId: string;
          courseTitle: string;
          status: string;
          startDate?: string;
          endDate: string;
          learningGoals?: string;
          classesIncluded?: number;
          classesCompleted?: number;
          hasSubmittedReview: boolean;
          packageSnapshot: {
            name: string;
            packageType?: string;
            price: number;
            currency: string;
            durationDays?: number;
            hoursPerDay?: number;
            daysPerWeek?: number;
            weeksPerMonth?: number;
            teachingDaysCount?: number;
            totalHours?: number;
            breakdownLabel?: string;
          };
          teacher: {
            userId: string;
            fullName: string;
            avatarUrl?: string;
            professionalTitle?: string;
            languages?: string[];
            timezone?: string;
          } | null;
          bookedClasses?: Array<{
            id: string;
            title: string;
            classType: string;
            status: string;
            startTimeUtc: string;
            endTimeUtc: string;
            dateKey?: string;
            startTime?: string;
            endTime?: string;
            timezone?: string;
            meetingLink: string;
            presentationDriveUrl?: string;
            presentationTitle?: string;
            tuteLinks?: Array<{ id: string; title: string; driveUrl: string }>;
            instructions?: string;
            classNotes?: string;
            recordingUrl?: string;
            postClassSummary?: string;
          }>;
          studyMaterials?: Array<{
            id: string;
            title: string;
            description?: string;
            materialType: string;
            externalUrl?: string;
            fileUrl?: string;
            textContent?: string;
          }>;
          sharedNotes?: Array<{ id: string; content: string; createdAt?: string }>;
          tasksSummary?: { total: number; completed: number };
          assignmentsCount?: number;
          examsCount?: number;
          paymentSummary?: {
            totalPaid: number;
            latestAmount: number;
            currency: string;
            receiptNumber: string;
            paidAt: string;
          } | null;
        }>;
        payments: Array<{
          id: string;
          receiptNumber: string;
          courseTitle: string;
          grossAmount: number;
          currency: string;
          status: string;
          createdAt: string;
        }>;
      }>('/teacher-ecosystem/student/my-teachers'),
  });

  const checkoutMutation = useMutation({
    mutationFn: () =>
      ecoFetch<{ status: string; contractId?: string; failureReason?: string }>(
        '/teacher-ecosystem/student/payments/checkout',
        {
          method: 'POST',
          body: JSON.stringify({
            hireRequestId: checkoutTarget?.hireRequestId,
            contractId: checkoutTarget?.contractId,
            paymentKind: checkoutTarget?.paymentKind ?? 'INITIAL_HIRE',
            cardBrand: 'VISA',
            cardLast4,
            simulateFailure: cardLast4 === '0002',
            idempotencyKey: `pay_${checkoutTarget?.hireRequestId || checkoutTarget?.contractId}_${cardLast4}_${Date.now()}`,
          }),
        },
      ),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ['eco-my-teachers'] });
      void queryClient.invalidateQueries({ queryKey: ['eco-student-feed'] });
      if (res.status === 'FAILED') {
        pushToast({
          title: 'Payment declined',
          description: res.failureReason || 'Try another card (use 4242 for sandbox approval).',
          tone: 'error',
        });
        return;
      }
      pushToast({
        title: 'Payment verified via signed webhook!',
        description: 'Your personal learning workspace is now active.',
        tone: 'success',
      });
      setCheckoutTarget(null);
      if (res.contractId && user) {
        void navigate(`/${user.id}/dashboard/my-teachers/${res.contractId}`);
      }
    },
    onError: (err: Error) => {
      pushToast({ title: 'Checkout error', description: err.message, tone: 'error' });
    },
  });

  const submitReviewMutation = useMutation({
    mutationFn: () =>
      ecoFetch('/teacher-ecosystem/student/reviews', {
        method: 'POST',
        body: JSON.stringify({
          contractId: reviewContractId,
          overallRating: rating,
          teachingQualityRating: rating,
          communicationRating: rating,
          organizationRating: rating,
          comment: reviewComment,
        }),
      }),
    onSuccess: () => {
      setReviewContractId(null);
      setReviewComment('');
      void queryClient.invalidateQueries({ queryKey: ['eco-my-teachers'] });
      pushToast({ title: 'Verified teacher review published!', tone: 'success' });
    },
  });

  const refundMutation = useMutation({
    mutationFn: () =>
      ecoFetch('/teacher-ecosystem/student/payments/refunds', {
        method: 'POST',
        body: JSON.stringify({
          paymentId: refundPayment?.id,
          requestedAmount: refundPayment?.grossAmount,
          reason: refundReason,
        }),
      }),
    onSuccess: () => {
      setRefundPayment(null);
      setRefundReason('');
      pushToast({ title: 'Refund request submitted for review', tone: 'success' });
    },
    onError: (err: Error) => {
      pushToast({ title: 'Refund error', description: err.message, tone: 'error' });
    },
  });

  if (isLoading) {
    return <div className="h-64 animate-pulse rounded-3xl bg-white p-6" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black">My Personal Teachers & Contracts</h1>
          <p className="text-xs text-slate-500">
            Manage your course-specific teachers, complete accepted hire checkouts, open your
            personal learning workspaces, or renew packages.
          </p>
        </div>
        <Link
          to={user ? `/${user.id}/dashboard/find-teacher` : '/teachers'}
          className="inline-flex items-center gap-1.5 rounded-full bg-black px-5 py-2.5 text-xs font-extrabold text-[#ADFF2F]"
        >
          <UserCheck className="h-4 w-4" />
          Find a Teacher
        </Link>
      </div>

      {/* Active & Past Teaching Contracts */}
      <div className="space-y-3">
        <h2 className="text-sm font-extrabold">My Course Teaching Workspaces</h2>
        {(data?.contracts ?? []).length === 0 ? (
          <EmptyStateCard
            title="No active personal teachers yet"
            description="You can learn independently anytime or hire a verified personal teacher for any specific course."
            actionLabel="Browse Teacher Marketplace"
            onAction={() =>
              void navigate(user ? `/${user.id}/dashboard/find-teacher` : '/teachers')
            }
          />
        ) : (
          <div className="space-y-4">
            {(data?.contracts ?? []).map((c) => {
              const booked = c.bookedClasses ?? [];
              const sharedMaterials = c.studyMaterials ?? [];
              const sharedNotes = c.sharedNotes ?? [];
              return (
                <div
                  key={c.id}
                  className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs"
                >
                  {/* Header: Teacher Info, Course, Status, Receipt */}
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex items-start gap-3.5">
                      <img
                        src={
                          c.teacher?.avatarUrl || '/images_hero/Graduation Dog Reading Mascot.png'
                        }
                        alt={c.teacher?.fullName ?? 'Teacher'}
                        className="h-14 w-14 rounded-2xl object-cover"
                      />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-[#F6FDE8] px-2.5 py-0.5 text-[10px] font-extrabold text-[#2E7D1B]">
                            {c.courseTitle}
                          </span>
                          {c.contractNumber && (
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-600">
                              #{c.contractNumber}
                            </span>
                          )}
                          {c.paymentSummary && (
                            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-800">
                              Paid{' '}
                              {formatMoney(c.paymentSummary.totalPaid, c.paymentSummary.currency)}
                              {c.paymentSummary.receiptNumber
                                ? ` · ${c.paymentSummary.receiptNumber}`
                                : ''}
                            </span>
                          )}
                        </div>
                        <h3 className="mt-1.5 text-lg font-black">
                          {c.teacher?.fullName ?? 'Verified Teacher'}
                        </h3>
                        {c.teacher?.professionalTitle && (
                          <p className="text-xs text-slate-500">{c.teacher.professionalTitle}</p>
                        )}
                        <p className="mt-1 text-xs font-semibold text-slate-600">
                          {c.packageSnapshot?.name} ·{' '}
                          {c.packageSnapshot?.breakdownLabel ||
                            formatPackageHoursSummary(c.packageSnapshot ?? {})}{' '}
                          • Valid until {new Date(c.endDate).toLocaleDateString()}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <StatusBadge status={c.status} />
                    </div>
                  </div>

                  {/* Booked Live Class Sessions, Join Links & Session Drive Tutes */}
                  <div className="mt-5 rounded-2xl border border-emerald-200/80 bg-[#F6FDE8]/50 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="flex items-center gap-1.5 text-xs font-black text-slate-900 uppercase">
                        <CalendarDays className="h-4 w-4 text-emerald-700" />
                        Booked Class Sessions & Join Links ({booked.length})
                      </h4>
                      {c.teacher?.userId && (
                        <Link
                          to={`/${user?.id}/teachers/${c.teacher.userId}`}
                          className="text-[11px] font-extrabold text-[#5624d0] hover:underline"
                        >
                          + Book more dates
                        </Link>
                      )}
                    </div>

                    {booked.length === 0 ? (
                      <p className="mt-2 text-xs text-slate-500">
                        No class sessions scheduled yet. Open your Learning Workspace to book a
                        session date with your teacher.
                      </p>
                    ) : (
                      <div className="mt-3 grid gap-2.5 md:grid-cols-2">
                        {booked.map((cls) => (
                          <div
                            key={cls.id}
                            className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 text-xs"
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-extrabold text-slate-900">{cls.title}</span>
                                <StatusBadge status={cls.status} />
                              </div>
                              <p className="mt-1 font-bold text-slate-700">
                                {cls.dateKey && cls.startTime && cls.endTime
                                  ? `${cls.dateKey} · ${cls.startTime}–${cls.endTime} (${cls.timezone || 'Local'})`
                                  : cls.startTimeUtc
                                    ? new Date(cls.startTimeUtc).toLocaleString()
                                    : ''}
                              </p>

                              {/* Session Tutes / Drive Links / Slides */}
                              {(cls.tuteLinks ?? []).length > 0 && (
                                <div className="mt-2 space-y-1 border-t border-slate-100 pt-2">
                                  <p className="text-[10px] font-extrabold tracking-wide text-slate-500 uppercase">
                                    Session Tutes & Drive Links
                                  </p>
                                  <div className="flex flex-wrap gap-1.5">
                                    {(cls.tuteLinks ?? []).map((doc) => (
                                      <a
                                        key={doc.id || doc.driveUrl}
                                        href={doc.driveUrl}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-extrabold text-emerald-800 hover:bg-emerald-100"
                                      >
                                        <FileText className="h-3 w-3" />
                                        {doc.title}
                                        <ExternalLink className="h-2.5 w-2.5" />
                                      </a>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {(cls.classNotes || cls.instructions) && (
                                <p className="mt-2 rounded-xl bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-700">
                                  <strong>Teacher note:</strong>{' '}
                                  {cls.classNotes || cls.instructions}
                                </p>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              {cls.meetingLink ? (
                                <a
                                  href={cls.meetingLink}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1.5 rounded-full bg-[#ADFF2F] px-4 py-1.5 text-xs font-black text-black shadow-2xs"
                                >
                                  <Video className="h-3.5 w-3.5" />
                                  Join Class
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              ) : (
                                <span className="text-[11px] font-semibold text-slate-400">
                                  Join link will appear before class
                                </span>
                              )}
                              {cls.recordingUrl && (
                                <a
                                  href={cls.recordingUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                                >
                                  Recording <ExternalLink className="h-3 w-3" />
                                </a>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Extra Teacher-Added Study Materials & Shared Notes */}
                  {(sharedMaterials.length > 0 || sharedNotes.length > 0) && (
                    <div className="mt-4 grid gap-3 md:grid-cols-2">
                      {sharedMaterials.length > 0 && (
                        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs">
                          <p className="flex items-center gap-1.5 font-black text-slate-900">
                            <BookOpen className="h-3.5 w-3.5 text-[#5624d0]" />
                            Teacher Study Materials & Tutes ({sharedMaterials.length})
                          </p>
                          <div className="mt-2 space-y-1.5">
                            {sharedMaterials.slice(0, 5).map((mat) => {
                              const href = mat.externalUrl || mat.fileUrl || '';
                              return (
                                <div
                                  key={mat.id}
                                  className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2"
                                >
                                  <div className="min-w-0">
                                    <p className="truncate font-bold text-slate-800">{mat.title}</p>
                                    {(mat.description || mat.textContent) && (
                                      <p className="truncate text-[11px] text-slate-500">
                                        {mat.description || mat.textContent}
                                      </p>
                                    )}
                                  </div>
                                  {href && (
                                    <a
                                      href={href}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-purple-50 px-2.5 py-1 text-[11px] font-extrabold text-[#5624d0] hover:underline"
                                    >
                                      Open <ExternalLink className="h-2.5 w-2.5" />
                                    </a>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {sharedNotes.length > 0 && (
                        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs">
                          <p className="flex items-center gap-1.5 font-black text-slate-900">
                            <StickyNote className="h-3.5 w-3.5 text-amber-600" />
                            Notes from Your Teacher ({sharedNotes.length})
                          </p>
                          <div className="mt-2 space-y-1.5">
                            {sharedNotes.slice(0, 4).map((note) => (
                              <div key={note.id} className="rounded-xl bg-white px-3 py-2">
                                <p className="text-slate-700">{note.content}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Quick Activity Counters & Actions */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-slate-600">
                      <span className="rounded-full bg-slate-100 px-2.5 py-1">
                        Tasks: {c.tasksSummary?.completed ?? 0}/{c.tasksSummary?.total ?? 0}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-1">
                        Homework: {c.assignmentsCount ?? 0}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-1">
                        Mock Exams: {c.examsCount ?? 0}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Link
                        to={`/${user?.id}/dashboard/my-teachers/${c.id}`}
                        className="rounded-full bg-black px-4 py-1.5 text-xs font-extrabold text-[#ADFF2F]"
                      >
                        Open Learning Workspace
                      </Link>
                      <button
                        type="button"
                        onClick={() =>
                          setCheckoutTarget({
                            contractId: c.id,
                            paymentKind: 'RENEWAL',
                            title: `Renew ${c.packageSnapshot?.name}`,
                            amount: c.packageSnapshot?.price ?? 0,
                            currency: c.packageSnapshot?.currency ?? 'JPY',
                          })
                        }
                        className="rounded-full border border-slate-200 px-3.5 py-1.5 text-xs font-bold"
                      >
                        Renew Package
                      </button>
                      {!c.hasSubmittedReview && (
                        <button
                          type="button"
                          onClick={() => setReviewContractId(c.id)}
                          className="rounded-full border border-amber-200 bg-amber-50 px-3.5 py-1.5 text-xs font-bold text-amber-800"
                        >
                          ★ Leave Review
                        </button>
                      )}
                      <Link
                        to={`/${user?.id}/dashboard/find-teacher`}
                        className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-500"
                      >
                        Replace Teacher
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Hire Requests & Checkout Queue */}
      {(data?.hireRequests ?? []).length > 0 && (
        <div className="rounded-3xl border border-slate-200 bg-white p-6">
          <h2 className="text-sm font-extrabold">Hire Requests & Pending Payments</h2>
          <div className="mt-3 space-y-2.5">
            {(data?.hireRequests ?? []).map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-100 p-3.5 text-xs"
              >
                <div>
                  <span className="font-extrabold">
                    {r.courseTitle} — {r.teacher?.fullName ?? 'Teacher'}
                  </span>
                  <p className="text-slate-500">
                    {r.packageSnapshot?.name} (
                    {formatMoney(r.packageSnapshot?.price, r.packageSnapshot?.currency)})
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={r.status} />
                  {['ACCEPTED', 'AWAITING_PAYMENT', 'PAYMENT_FAILED'].includes(r.status) && (
                    <button
                      type="button"
                      onClick={() =>
                        setCheckoutTarget({
                          hireRequestId: r.id,
                          paymentKind: 'INITIAL_HIRE',
                          title: `${r.courseTitle} — ${r.packageSnapshot?.name}`,
                          amount: r.packageSnapshot?.price ?? 0,
                          currency: r.packageSnapshot?.currency ?? 'JPY',
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#ADFF2F] px-4 py-1.5 text-xs font-black text-black shadow-xs"
                    >
                      <CreditCard className="h-3.5 w-3.5" />
                      {r.status === 'PAYMENT_FAILED' ? 'Retry Payment' : 'Proceed to Checkout'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Payment Receipts */}
      {(data?.payments ?? []).length > 0 && (
        <div className="rounded-3xl border border-slate-200 bg-white p-6">
          <h2 className="text-sm font-extrabold">Marketplace Receipts & Payments</h2>
          <div className="mt-3 space-y-2">
            {(data?.payments ?? []).map((p) => (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-50 p-3 text-xs"
              >
                <div>
                  <span className="font-mono font-bold">{p.receiptNumber}</span> •{' '}
                  <span className="font-bold">{p.courseTitle}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-black">{formatMoney(p.grossAmount, p.currency)}</span>
                  <StatusBadge status={p.status} />
                  {p.status === 'SUCCEEDED' && (
                    <button
                      type="button"
                      onClick={() => setRefundPayment({ id: p.id, grossAmount: p.grossAmount })}
                      className="text-[11px] font-bold text-slate-500 underline"
                    >
                      Request Refund
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sandbox Checkout Modal */}
      <ModalShell
        open={Boolean(checkoutTarget)}
        title="Secure Teaching Service Checkout (Sandbox)"
        subtitle="Verified server-side via HMAC-SHA256 signed webhook. Raw card digits are never stored."
        onClose={() => setCheckoutTarget(null)}
        maxWidthClass="max-w-md"
      >
        {checkoutTarget && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#11183C] p-4 text-white">
              <p className="text-xs opacity-80">{checkoutTarget.title}</p>
              <p className="mt-1 text-2xl font-black text-[#ADFF2F]">
                {formatMoney(checkoutTarget.amount, checkoutTarget.currency)}
              </p>
            </div>
            <label className="block text-xs font-bold">
              Sandbox Test Card Last 4 (use 4242 for success, 0002 to simulate decline)
              <input
                maxLength={4}
                value={cardLast4}
                onChange={(e) => setCardLast4(e.target.value.replace(/\D/g, ''))}
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-sm"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={checkoutMutation.isPending}
                onClick={() => checkoutMutation.mutate()}
                className="w-full rounded-full bg-black py-2.5 text-xs font-extrabold text-[#ADFF2F]"
              >
                {checkoutMutation.isPending
                  ? 'Verifying Signed Payment...'
                  : `Pay ${formatMoney(checkoutTarget.amount, checkoutTarget.currency)}`}
              </button>
            </div>
          </div>
        )}
      </ModalShell>

      {/* Review Modal */}
      <ModalShell
        open={Boolean(reviewContractId)}
        title="Submit Verified Teacher Review"
        onClose={() => setReviewContractId(null)}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <label className="block text-xs font-bold">
            Star Rating (1–5)
            <select
              value={rating}
              onChange={(e) => setRating(Number(e.target.value))}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
            >
              <option value={5}>5 Stars — Outstanding</option>
              <option value={4}>4 Stars — Very Good</option>
              <option value={3}>3 Stars — Good</option>
              <option value={2}>2 Stars — Fair</option>
              <option value={1}>1 Star — Needs Improvement</option>
            </select>
          </label>
          <label className="block text-xs font-bold">
            Written Feedback (min 10 characters) *
            <textarea
              rows={3}
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm"
            />
          </label>
          <button
            type="button"
            disabled={reviewComment.trim().length < 10 || submitReviewMutation.isPending}
            onClick={() => submitReviewMutation.mutate()}
            className="w-full rounded-full bg-black py-2.5 text-xs font-extrabold text-[#ADFF2F] disabled:opacity-40"
          >
            Publish Verified Review
          </button>
        </div>
      </ModalShell>

      {/* Refund Request Modal */}
      <ModalShell
        open={Boolean(refundPayment)}
        title="Submit Refund Request"
        onClose={() => setRefundPayment(null)}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <textarea
            rows={3}
            value={refundReason}
            onChange={(e) => setRefundReason(e.target.value)}
            placeholder="Explain your reason for requesting a refund (min 10 chars)..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
          />
          <button
            type="button"
            disabled={refundReason.trim().length < 10 || refundMutation.isPending}
            onClick={() => refundMutation.mutate()}
            className="w-full rounded-full bg-black py-2.5 text-xs font-extrabold text-[#ADFF2F] disabled:opacity-40"
          >
            Submit Refund Request
          </button>
        </div>
      </ModalShell>
    </div>
  );
}

// ============================================================================
// STUDENT VIEW OF PERSONAL LEARNING WORKSPACE (/:userId/dashboard/my-teachers/:contractId)
// ============================================================================

export function StudentPersonalWorkspacePage() {
  const { contractId = '' } = useParams();
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const { pushToast } = useEcosystemToast();

  const [tab, setTab] = useState<
    'tasks' | 'classes' | 'homework' | 'exams' | 'materials' | 'reports' | 'chat'
  >('tasks');
  const [homeworkModal, setHomeworkModal] = useState<{ id: string; title: string } | null>(null);
  const [homeworkText, setHomeworkText] = useState('');
  const [activeExam, setActiveExam] = useState<Record<string, unknown> | null>(null);
  const [examAnswers, setExamAnswers] = useState<Record<string, string>>({});
  const [chatText, setChatText] = useState('');
  const [bookDate, setBookDate] = useState(new Date().toISOString().slice(0, 10));
  const [bookStart, setBookStart] = useState('18:00');
  const [bookEnd, setBookEnd] = useState('19:00');
  const [bookSection, setBookSection] = useState('');

  const { data: ws, isLoading } = useQuery({
    queryKey: ['eco-student-workspace', contractId],
    queryFn: () =>
      ecoFetch<Record<string, unknown>>(
        `/teacher-ecosystem/student/contracts/${contractId}/workspace`,
      ),
    enabled: Boolean(contractId),
  });

  const conversationId = String(
    (ws?.header as Record<string, unknown> | undefined)?.conversationId ?? '',
  );

  const { data: chatData } = useQuery({
    queryKey: ['eco-messages', conversationId],
    queryFn: () =>
      ecoFetch<{
        messages: Array<{ id: string; senderRole: string; content: string; createdAt: string }>;
      }>(`/teacher-ecosystem/messaging/conversations/${conversationId}/messages`),
    enabled: Boolean(conversationId && tab === 'chat'),
  });

  const completeTaskMutation = useMutation({
    mutationFn: (vars: { id: string; status: string }) =>
      ecoFetch(`/teacher-ecosystem/student/tasks/${vars.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: vars.status }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-student-workspace', contractId] });
      void queryClient.invalidateQueries({ queryKey: ['eco-student-feed'] });
      pushToast({ title: 'Task progress updated!', tone: 'success' });
    },
  });

  const submitHomeworkMutation = useMutation({
    mutationFn: () =>
      ecoFetch(`/teacher-ecosystem/student/assignments/${homeworkModal?.id}/submit`, {
        method: 'POST',
        body: JSON.stringify({ textAnswer: homeworkText }),
      }),
    onSuccess: () => {
      setHomeworkModal(null);
      setHomeworkText('');
      void queryClient.invalidateQueries({ queryKey: ['eco-student-workspace', contractId] });
      pushToast({ title: 'Assignment submitted to your teacher!', tone: 'success' });
    },
  });

  const submitExamMutation = useMutation({
    mutationFn: (examId: string) =>
      ecoFetch<{ percentage: number; passed: boolean }>(
        `/teacher-ecosystem/student/exams/${examId}/submit`,
        {
          method: 'POST',
          body: JSON.stringify({
            answers: Object.entries(examAnswers).map(([questionId, answer]) => ({
              questionId,
              answer,
            })),
          }),
        },
      ),
    onSuccess: (res) => {
      setActiveExam(null);
      setExamAnswers({});
      void queryClient.invalidateQueries({ queryKey: ['eco-student-workspace', contractId] });
      pushToast({
        title: `Exam Submitted — Score: ${res.percentage}%`,
        description: 'Zero Knowmili diamonds deducted under your active teacher contract.',
        tone: 'success',
      });
    },
  });

  const toggleMaterialMutation = useMutation({
    mutationFn: (materialId: string) =>
      ecoFetch(`/teacher-ecosystem/student/materials/${materialId}/complete`, {
        method: 'POST',
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-student-workspace', contractId] });
    },
  });

  const bookClassMutation = useMutation({
    mutationFn: () =>
      ecoFetch<{
        meetingLink?: string;
        sentDocuments?: Array<{ title: string; driveUrl: string }>;
      }>('/teacher-ecosystem/student/class-bookings', {
        method: 'POST',
        body: JSON.stringify({
          contractId,
          classDate: bookDate,
          startTime: bookStart,
          endTime: bookEnd,
          sectionTitle: bookSection,
          title: bookSection ? `${bookSection} class` : 'Booked class',
        }),
      }),
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: ['eco-student-workspace', contractId] });
      pushToast({
        title: 'Class booked',
        description: result.meetingLink
          ? `Google Meet: ${result.meetingLink}`
          : 'The class is now on the calendar.',
        tone: 'success',
      });
    },
    onError: (err: Error) => {
      pushToast({ title: 'Could not book this class', description: err.message, tone: 'error' });
    },
  });

  const sendChatMutation = useMutation({
    mutationFn: () =>
      ecoFetch('/teacher-ecosystem/messaging/messages', {
        method: 'POST',
        body: JSON.stringify({ conversationId, content: chatText }),
      }),
    onSuccess: () => {
      setChatText('');
      void queryClient.invalidateQueries({ queryKey: ['eco-messages', conversationId] });
    },
  });

  if (isLoading || !ws) {
    return <div className="h-72 animate-pulse rounded-3xl bg-white" />;
  }

  const header = ws.header as Record<string, unknown>;
  const teacher = (header.teacher as Record<string, unknown>) ?? {};
  const tabs = ws.tabs as Record<string, unknown>;
  const tasks = (tabs.learningTasks as Array<Record<string, unknown>>) ?? [];
  const classes = (tabs.liveClasses as Array<Record<string, unknown>>) ?? [];
  const assignments = (tabs.assignments as Array<Record<string, unknown>>) ?? [];
  const exams = (tabs.exams as Array<Record<string, unknown>>) ?? [];
  const materials = (tabs.studyMaterials as Array<Record<string, unknown>>) ?? [];
  const reports = (tabs.progressReports as Array<Record<string, unknown>>) ?? [];

  return (
    <div className="space-y-6">
      <Link
        to={`/${user?.id}/dashboard/my-teachers`}
        className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-black"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to My Teachers
      </Link>

      <div className="rounded-3xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <RadialProgressRing percentage={Number(header.courseCompletionPercentage ?? 0)} />
            <div>
              <span className="rounded-full bg-[#ADFF2F] px-3 py-0.5 text-[11px] font-black text-black">
                {String(header.courseTitle)}
              </span>
              <h1 className="mt-1.5 text-2xl font-black">
                Guided by {String(teacher.fullName ?? 'Personal Teacher')}
              </h1>
              {header.remainingDays !== null && (
                <p className="text-xs font-bold text-emerald-700">
                  {String(header.remainingDays)} days remaining to target examination
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setTab('chat')}
            className="rounded-full bg-black px-5 py-2.5 text-xs font-extrabold text-[#ADFF2F]"
          >
            Message Teacher
          </button>
        </div>

        <div className="mt-5 flex gap-2 overflow-x-auto border-t border-slate-100 pt-4">
          {(
            [
              ['tasks', 'Learning Plan & Tasks'],
              ['classes', 'Live Classes'],
              ['homework', 'Homework'],
              ['exams', 'Exams & Feedback'],
              ['materials', 'Study Materials'],
              ['reports', 'Progress Reports'],
              ['chat', 'Teacher Messages'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-extrabold ${
                tab === id ? 'bg-black text-[#ADFF2F]' : 'bg-slate-100 text-slate-600'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'tasks' && (
        <div className="rounded-3xl border border-slate-200 bg-white p-6">
          <h2 className="text-base font-extrabold">Assigned Daily & Weekly Study Tasks</h2>
          {tasks.length === 0 ? (
            <p className="mt-3 text-xs text-slate-400">
              Your teacher is preparing your personalized study roadmap.
            </p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {tasks.map((t) => {
                const done = t.status === 'COMPLETED';
                return (
                  <div
                    key={String(t.id)}
                    className="flex items-center justify-between rounded-2xl border border-slate-100 p-3.5 text-xs"
                  >
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          completeTaskMutation.mutate({
                            id: String(t.id),
                            status: done ? 'PENDING' : 'COMPLETED',
                          })
                        }
                        className={`flex h-6 w-6 items-center justify-center rounded-full border ${
                          done ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-slate-300'
                        }`}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                      </button>
                      <div>
                        <p className={`font-extrabold ${done ? 'line-through opacity-60' : ''}`}>
                          {String(t.title)}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {String(t.taskType).replace(/_/g, ' ')} • {String(t.dayKey)}
                        </p>
                      </div>
                    </div>
                    <StatusBadge status={String(t.status)} />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'classes' && (
        <div className="space-y-4">
          <div className="rounded-3xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-extrabold">Book a class</h2>
            <p className="mt-1 text-xs text-slate-500">
              After you book, the class appears on the calendar, the Google Meet link is created,
              and matching Drive notes are sent to you.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-bold">
                Date
                <input
                  type="date"
                  value={bookDate}
                  onChange={(event) => setBookDate(event.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
                />
              </label>
              <label className="block text-xs font-bold">
                Section
                <input
                  value={bookSection}
                  onChange={(event) => setBookSection(event.target.value)}
                  placeholder="e.g. N5 Grammar"
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
                />
              </label>
              <label className="block text-xs font-bold">
                Start
                <input
                  type="time"
                  value={bookStart}
                  onChange={(event) => setBookStart(event.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
                />
              </label>
              <label className="block text-xs font-bold">
                End
                <input
                  type="time"
                  value={bookEnd}
                  onChange={(event) => setBookEnd(event.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
                />
              </label>
            </div>
            <button
              type="button"
              onClick={() => bookClassMutation.mutate()}
              disabled={bookClassMutation.isPending}
              className="mt-4 rounded-full bg-black px-5 py-2 text-xs font-extrabold text-[#ADFF2F] disabled:opacity-40"
            >
              {bookClassMutation.isPending ? 'Booking...' : 'Book class'}
            </button>
          </div>
          <div className="rounded-3xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-extrabold">Upcoming & Past Classes</h2>
            {classes.length === 0 ? (
              <p className="mt-3 text-xs text-slate-400">No classes booked yet.</p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {classes.map((cls) => {
                  const sessionDocs = [
                    ...(cls.presentationDriveUrl
                      ? [
                          {
                            title: String(cls.presentationTitle || 'Lesson Slides'),
                            driveUrl: String(cls.presentationDriveUrl),
                          },
                        ]
                      : []),
                    ...(Array.isArray(cls.tuteLinks)
                      ? (cls.tuteLinks as Array<{ title?: string; driveUrl?: string }>)
                      : []),
                    ...(Array.isArray(cls.sentDocuments)
                      ? (cls.sentDocuments as Array<{ title?: string; driveUrl?: string }>)
                      : []),
                  ].filter((d) => Boolean(d.driveUrl));
                  const seenDocUrls = new Set<string>();
                  const uniqueDocs = sessionDocs.filter((d) => {
                    const u = String(d.driveUrl);
                    if (seenDocUrls.has(u)) return false;
                    seenDocUrls.add(u);
                    return true;
                  });

                  return (
                    <div
                      key={String(cls.id)}
                      className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-slate-100 p-4 text-xs"
                    >
                      <div>
                        <p className="flex items-center gap-1.5 font-extrabold">
                          <Video className="h-4 w-4 text-emerald-600" />
                          {String(cls.title)}
                        </p>
                        <p className="mt-0.5 text-slate-500">
                          {new Date(String(cls.startTimeUtc)).toLocaleString()}
                          {cls.endTimeUtc
                            ? ` – ${new Date(String(cls.endTimeUtc)).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}`
                            : ''}
                        </p>
                        {uniqueDocs.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {uniqueDocs.map((doc) => (
                              <a
                                key={String(doc.driveUrl)}
                                href={String(doc.driveUrl)}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 font-bold text-emerald-800 hover:underline"
                              >
                                <FileText className="h-3 w-3" />
                                {String(doc.title ?? 'Drive Tute')}
                                <ExternalLink className="h-2.5 w-2.5" />
                              </a>
                            ))}
                          </div>
                        )}
                        {Boolean(cls.classNotes || cls.instructions) && (
                          <p className="mt-2 rounded-xl bg-slate-50 px-3 py-1.5 text-slate-700">
                            <strong>Teacher note:</strong>{' '}
                            {String(cls.classNotes || cls.instructions)}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {Boolean(cls.meetingLink) && (
                          <a
                            href={String(cls.meetingLink)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-full bg-[#ADFF2F] px-4 py-1.5 font-black text-black"
                          >
                            Join Class <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                        {Boolean(cls.recordingUrl) && (
                          <a
                            href={String(cls.recordingUrl)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3 py-1.5 font-bold text-slate-700"
                          >
                            Recording <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'homework' && (
        <div className="rounded-3xl border border-slate-200 bg-white p-6">
          <h2 className="text-base font-extrabold">Assigned Homework</h2>
          {assignments.length === 0 ? (
            <p className="mt-3 text-xs text-slate-400">No homework assigned yet.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {assignments.map((a) => {
                const sub = a.submission as Record<string, unknown> | null;
                return (
                  <div
                    key={String(a.id)}
                    className="rounded-2xl border border-slate-100 p-4 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold">{String(a.title)}</span>
                      <StatusBadge status={String(sub?.status ?? 'PENDING')} />
                    </div>
                    <p className="mt-1 text-slate-600">{String(a.instructions)}</p>
                    {Boolean(sub?.teacherFeedback) && (
                      <p className="mt-2 rounded-xl bg-[#F6FDE8] p-3 font-semibold text-[#2E7D1B]">
                        Teacher Feedback ({String(sub?.marksAwarded)}/{String(a.maxMarks)}):{' '}
                        {String(sub?.teacherFeedback)}
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setHomeworkModal({ id: String(a.id), title: String(a.title) });
                        setHomeworkText(String(sub?.textAnswer ?? ''));
                      }}
                      className="mt-3 rounded-full bg-black px-4 py-1.5 font-extrabold text-[#ADFF2F]"
                    >
                      {sub?.status === 'SUBMITTED' || sub?.status === 'GRADED'
                        ? 'Resubmit Answer'
                        : 'Submit Homework'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'exams' && (
        <div className="rounded-3xl border border-slate-200 bg-white p-6">
          <h2 className="text-base font-extrabold">Teacher Mock Exams & Feedback</h2>
          {exams.length === 0 ? (
            <p className="mt-3 text-xs text-slate-400">No teacher mock exams assigned yet.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {exams.map((ex) => {
                const attempts = (ex.attempts as Array<Record<string, unknown>>) ?? [];
                const latest = attempts[0];
                return (
                  <div
                    key={String(ex.id)}
                    className="rounded-2xl border border-slate-100 p-4 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold">{String(ex.title)}</span>
                      <button
                        type="button"
                        onClick={() => setActiveExam(ex)}
                        className="rounded-full bg-black px-4 py-1.5 font-extrabold text-[#ADFF2F]"
                      >
                        Start Mock Exam
                      </button>
                    </div>
                    {latest && (
                      <p className="mt-2 font-bold text-emerald-700">
                        Latest Score: {String(latest.percentage)}%{' '}
                        {latest.teacherFeedback
                          ? `— Teacher Feedback: "${String(latest.teacherFeedback)}"`
                          : ''}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'materials' && (
        <div className="space-y-4">
          <div className="rounded-3xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-extrabold">Study Materials & Drive Tutes</h2>
            {materials.length === 0 ? (
              <p className="mt-3 text-xs text-slate-400">No materials shared yet.</p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {materials.map((m) => {
                  const linkHref = String(m.externalUrl ?? m.fileUrl ?? '').trim();
                  return (
                    <div
                      key={String(m.id)}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-100 p-4 text-xs"
                    >
                      <div>
                        <p className="font-extrabold">{String(m.title)}</p>
                        {Boolean(m.description) && (
                          <p className="mt-0.5 text-slate-500">{String(m.description)}</p>
                        )}
                        {Boolean(m.textContent) && (
                          <p className="mt-1 text-slate-600">{String(m.textContent)}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        {linkHref && (
                          <a
                            href={linkHref}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-full bg-purple-50 px-3.5 py-1.5 font-extrabold text-[#5624d0] hover:underline"
                          >
                            Open Link / Drive <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => toggleMaterialMutation.mutate(String(m.id))}
                          className={`rounded-full px-3.5 py-1.5 font-extrabold ${
                            m.isCompletedByStudent
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {m.isCompletedByStudent ? '✓ Completed' : 'Mark Completed'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {Array.isArray(tabs.teacherNotes) &&
            (tabs.teacherNotes as Array<Record<string, unknown>>).length > 0 && (
              <div className="rounded-3xl border border-slate-200 bg-white p-6">
                <h2 className="text-base font-extrabold">Notes Shared by Your Teacher</h2>
                <div className="mt-3 space-y-2">
                  {(tabs.teacherNotes as Array<Record<string, unknown>>).map((n, idx) => (
                    <div
                      key={String(n.id ?? idx)}
                      className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 text-xs"
                    >
                      <p className="text-slate-700">{String(n.content ?? '')}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
        </div>
      )}

      {tab === 'reports' && (
        <div className="rounded-3xl border border-slate-200 bg-white p-6">
          <h2 className="text-base font-extrabold">Progress Reports</h2>
          {reports.length === 0 ? (
            <p className="mt-3 text-xs text-slate-400">No progress reports published yet.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {reports.map((r) => (
                <div key={String(r.id)} className="rounded-2xl border border-slate-100 p-4 text-xs">
                  <span className="font-extrabold">{String(r.title)}</span>
                  <p className="mt-1 text-slate-600">{String(r.summary)}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'chat' && (
        <div className="rounded-3xl border border-slate-200 bg-white p-6">
          <h2 className="text-base font-extrabold">Course Direct Chat</h2>
          <div className="my-4 max-h-72 space-y-2 overflow-y-auto rounded-2xl bg-slate-50 p-4">
            {(chatData?.messages ?? []).map((m) => {
              const mine = m.senderRole === 'STUDENT';
              return (
                <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-md rounded-2xl px-4 py-2 text-xs ${
                      mine ? 'bg-black text-[#ADFF2F]' : 'border border-slate-200 bg-white'
                    }`}
                  >
                    {m.content}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex gap-2">
            <input
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && chatText.trim() && sendChatMutation.mutate()}
              placeholder="Ask your teacher a question..."
              className="h-10 flex-1 rounded-full border border-slate-200 bg-slate-50 px-4 text-xs"
            />
            <button
              type="button"
              disabled={!chatText.trim() || sendChatMutation.isPending}
              onClick={() => sendChatMutation.mutate()}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-black px-5 text-xs font-extrabold text-[#ADFF2F]"
            >
              <Send className="h-3.5 w-3.5" />
              Send
            </button>
          </div>
        </div>
      )}

      {/* Submit Homework Modal */}
      <ModalShell
        open={Boolean(homeworkModal)}
        title={`Submit: ${homeworkModal?.title ?? ''}`}
        onClose={() => setHomeworkModal(null)}
        maxWidthClass="max-w-lg"
      >
        <div className="space-y-4">
          <textarea
            rows={5}
            value={homeworkText}
            onChange={(e) => setHomeworkText(e.target.value)}
            placeholder="Write your Japanese sentences or answers here..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm"
          />
          <div className="flex justify-end">
            <button
              type="button"
              disabled={!homeworkText.trim() || submitHomeworkMutation.isPending}
              onClick={() => submitHomeworkMutation.mutate()}
              className="rounded-full bg-black px-6 py-2.5 text-xs font-extrabold text-[#ADFF2F]"
            >
              Submit Assignment
            </button>
          </div>
        </div>
      </ModalShell>

      {/* Interactive Teacher Exam Modal */}
      <ModalShell
        open={Boolean(activeExam)}
        title={String(activeExam?.title ?? 'Mock Exam')}
        onClose={() => setActiveExam(null)}
      >
        {activeExam && (
          <div className="space-y-4 text-xs">
            {(
              (activeExam.sections as Array<{
                id: string;
                title: string;
                questionsSnapshot: Array<{
                  id: string;
                  prompt: string;
                  options?: Array<{ key: string; text: string }>;
                }>;
              }>) ?? []
            ).map((sec) => (
              <div key={sec.id} className="space-y-3">
                <h3 className="font-extrabold">{sec.title}</h3>
                {(sec.questionsSnapshot ?? []).map((q, idx) => (
                  <div key={q.id} className="rounded-2xl border border-slate-200 p-3.5">
                    <p className="font-bold">
                      {idx + 1}. {q.prompt}
                    </p>
                    {q.options && q.options.length > 0 ? (
                      <div className="mt-2 space-y-1">
                        {q.options.map((o) => (
                          <label key={o.key} className="flex items-center gap-2">
                            <input
                              type="radio"
                              name={`q_${q.id}`}
                              checked={examAnswers[q.id] === o.key}
                              onChange={() =>
                                setExamAnswers((prev) => ({ ...prev, [q.id]: o.key }))
                              }
                            />
                            {o.key}. {o.text}
                          </label>
                        ))}
                      </div>
                    ) : (
                      <input
                        value={examAnswers[q.id] ?? ''}
                        onChange={(e) =>
                          setExamAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                        }
                        placeholder="Your answer..."
                        className="mt-2 h-9 w-full rounded-xl border border-slate-200 px-3"
                      />
                    )}
                  </div>
                ))}
              </div>
            ))}
            <button
              type="button"
              disabled={submitExamMutation.isPending}
              onClick={() => submitExamMutation.mutate(String(activeExam.id))}
              className="w-full rounded-full bg-black py-2.5 font-extrabold text-[#ADFF2F]"
            >
              Submit Mock Exam
            </button>
          </div>
        )}
      </ModalShell>
    </div>
  );
}
