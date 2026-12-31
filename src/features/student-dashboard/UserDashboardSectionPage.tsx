import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Bookmark,
  ClipboardCheck,
  Gamepad2,
  GraduationCap,
  HelpCircle,
  Layers,
  Settings,
} from 'lucide-react';
import { env } from '@/config/env';
import { useCourseBookmarks, type CourseBookmark } from '@/features/courses/CourseBookmarkButton';
import { formatStudyTime, localDayKey } from '@/features/courses/studyTime';
import { useEconomyWallet } from '@/features/economy/economyShared';
import { PlayStoreGamesHub } from '@/features/admin-game-studio/AdminGameStudioPage';
import { useAuthStore } from '@/stores/auth.store';
import { SkipExamOfferDialog } from '@/features/learning-guide/SkipExamOfferDialog';
import { findCurrentSkipOffer } from '@/features/learning-guide/useSkipExamOffer';
import {
  pathStepCompletionLabel,
  type LearningPathSkipProgress,
} from '@/features/learning-guide/learningPathShared';
import { SiteActivityDailyReport } from '@/features/activity/SiteActivityDailyReport';
import { loadSiteActivity, type SiteActivityReport } from '@/features/activity/siteActivity';
import { ProgressDateCalendar } from '@/features/student-dashboard/ProgressDateCalendar';
import {
  TeacherIssuedExamList,
  useTeacherIssuedExamPapers,
} from '@/features/courses/TeacherIssuedExamList';

interface StartedCourseItem {
  userId: string;
  subCategoryId: string;
  subCategoryTitle: string;
  categoryPageRoute: string;
  examPath: string;
  totalLevels: number;
  completedLevelNumbers: number[];
  lastLevelNumber: number;
  xpEarned: number;
  levelProgress?: Array<{
    levelNumber: number;
    questionCount: number;
    questionsDone: number;
    repracticeCount: number;
  }>;
}

export type DashboardSectionKey =
  | 'courses'
  | 'practice'
  | 'theory'
  | 'mocks'
  | 'progress'
  | 'bookmarks'
  | 'settings'
  | 'help';

const SECTION_CONFIG: Record<
  DashboardSectionKey,
  {
    title: string;
    subtitle: string;
    Icon: typeof GraduationCap;
    ctaLabel: string;
    ctaTo: string;
    cards: Array<{ title: string; detail: string; tag: string }>;
  }
> = {
  courses: {
    title: 'My Courses',
    subtitle: 'Courses you have started practicing — continue right where you left off.',
    Icon: GraduationCap,
    ctaLabel: 'Browse All Courses',
    ctaTo: '/courses',
    cards: [],
  },
  practice: {
    title: 'Interactive Practice',
    subtitle: 'Jump into quick drills across listening, sentence building, and vocabulary.',
    Icon: Gamepad2,
    ctaLabel: 'Launch Game Player',
    ctaTo: '/play/n4-lesson-08',
    cards: [
      { title: 'Quick 5-Min Grammar Drill', detail: 'Particles は, が, を, に, で', tag: '+15 XP' },
      { title: 'Mistake Review Session', detail: 'Spaced repetition queue', tag: 'Review' },
      {
        title: 'Listening Comprehension',
        detail: 'Daily conversation & store audio',
        tag: 'Audio',
      },
    ],
  },
  theory: {
    title: 'Theory Library',
    subtitle: 'Structured grammar, kana, kanji, and SSW workplace reference notes.',
    Icon: Layers,
    ctaLabel: 'Open Reference Guide',
    ctaTo: '/userID/dashboard/guide',
    cards: [
      { title: '〜ています (Continuous Form)', detail: 'Ongoing actions & states', tag: 'Grammar' },
      { title: 'Topic Particle は (wa)', detail: 'Sentence structure foundation', tag: 'N5' },
      { title: 'SSW Hygiene & Safety Terms', detail: 'Food Service & Nursing Care', tag: 'SSW' },
    ],
  },
  mocks: {
    title: 'Mock Examinations',
    subtitle: 'Timed exam simulations for JLPT N5–N1, JFT-Basic, and SSW Skill Tests.',
    Icon: ClipboardCheck,
    ctaLabel: 'Start Practice Test',
    ctaTo: '/play/mock-jft',
    cards: [
      {
        title: 'JFT-Basic Full Mock (60 mins)',
        detail: 'Script, Vocab, Conversation, Listening',
        tag: 'A2 Level',
      },
      { title: 'JLPT N4 Practice Exam', detail: 'Grammar, Reading & Listening', tag: 'Timed' },
      { title: 'SSW Nursing Care Mock', detail: 'Industry scenario questions', tag: 'SSW' },
    ],
  },
  progress: {
    title: 'Progress & Reports',
    subtitle: 'Use the side calendar or the year, month, and date filters to see that day’s progress.',
    Icon: BarChart3,
    ctaLabel: 'Browse Courses',
    ctaTo: '/courses',
    cards: [
      { title: 'Average Accuracy: 87%', detail: '1,240 questions practiced', tag: 'Strong' },
      { title: 'Current Streak: 23 Days', detail: 'Longest streak: 23 days', tag: 'Active' },
      { title: 'Total XP: 4,320 XP', detail: '680 XP to Level 13', tag: 'Level 12' },
    ],
  },
  bookmarks: {
    title: 'Bookmarks',
    subtitle: 'Courses, alphabet sets, and theory chapters you saved. Up to 30 bookmarks.',
    Icon: Bookmark,
    ctaLabel: 'Browse Courses',
    ctaTo: '/courses',
    cards: [
      { title: '〜てみる (Try doing)', detail: 'Saved from JLPT N4 Lesson 06', tag: 'Grammar' },
      { title: 'いらっしゃいませ', detail: 'Saved from SSW Food Service', tag: 'Phrase' },
    ],
  },
  settings: {
    title: 'Account Settings',
    subtitle: 'Manage your profile, target exam track, and explanation language.',
    Icon: Settings,
    ctaLabel: 'Back to Dashboard',
    ctaTo: '/dashboard',
    cards: [
      { title: 'Explanation Language', detail: 'English / Sinhala (සිංහල)', tag: 'Preference' },
      { title: 'Daily Study Goal', detail: '15 minutes / 30 XP per day', tag: 'Active' },
    ],
  },
  help: {
    title: 'Help & Support',
    subtitle: 'Guides for JLPT, JFT-Basic, SSW preparation, and account support.',
    Icon: HelpCircle,
    ctaLabel: 'Browse Courses',
    ctaTo: '/courses',
    cards: [
      {
        title: 'How Knowmili Scoring Works',
        detail: 'Server-verified answers & smart feedback',
        tag: 'FAQ',
      },
      {
        title: 'Switching Exam Tracks',
        detail: 'Switch between JLPT and SSW anytime',
        tag: 'Guide',
      },
    ],
  },
};

function UserProgressPanel({ uid }: { uid: string }) {
  const { wallet } = useEconomyWallet(uid || undefined);
  const [selectedDay, setSelectedDay] = useState(localDayKey());
  const { data, isLoading } = useQuery({
    queryKey: ['user-progress', uid, localDayKey()],
    enabled: Boolean(uid),
    refetchInterval: 15000,
    queryFn: async () => {
      const [coursesRes, timeRes, alphabetRes, skipRes, siteActivity] = await Promise.all([
        fetch(`${env.VITE_API_BASE_URL}/catalog/user-courses?userId=${encodeURIComponent(uid)}`),
        fetch(
          `${env.VITE_API_BASE_URL}/catalog/course-time?userId=${encodeURIComponent(uid)}&dayKey=${localDayKey()}`,
        ),
        fetch(`${env.VITE_API_BASE_URL}/catalog/foundation/alphabet-progress?userId=${encodeURIComponent(uid)}`),
        fetch(`${env.VITE_API_BASE_URL}/catalog/learning-path-skips?userId=${encodeURIComponent(uid)}`),
        loadSiteActivity(uid),
      ]);
      const courses = coursesRes.ok ? ((await coursesRes.json()) as StartedCourseItem[]) : [];
      const alphabetProgress = alphabetRes.ok
        ? ((await alphabetRes.json()) as Array<{
            practiceId: string;
            completedCharacterIds?: string[];
            xpEarned?: number;
          }>)
        : [];
      const timeBody = timeRes.ok
        ? ((await timeRes.json()) as {
            courses: Array<{
              subCategoryId: string;
              title: string;
              courseStartedAt: string;
              courseFinishedAt: string | null;
              courseSpanMs: number;
              activeMs: number;
              todayMs: number;
              todayVisits: number;
              days: Array<{ day: string; activeMs: number; visits: number }>;
            }>;
          })
        : { courses: [] };
      const skips = skipRes.ok ? ((await skipRes.json()) as LearningPathSkipProgress[]) : [];
      return { courses, times: timeBody.courses, alphabetProgress, skips, siteActivity };
    },
  });

  const courses = data?.courses ?? [];
  const times = data?.times ?? [];
  const alphabetProgress = data?.alphabetProgress ?? [];
  const skips = data?.skips ?? [];
  const siteActivity = (data?.siteActivity ?? null) as SiteActivityReport | null;
  const finishedLetters = alphabetProgress.reduce(
    (sum, row) => sum + (row.completedCharacterIds?.length ?? 0),
    0,
  );
  const ids = Array.from(new Set([...courses.map((course) => course.subCategoryId), ...times.map((row) => row.subCategoryId)]));
  const totalSpan = times.reduce((sum, row) => sum + row.courseSpanMs, 0);
  const selectedCourseMs = times.reduce(
    (sum, row) => sum + (row.days.find((day) => day.day === selectedDay)?.activeMs ?? 0),
    0,
  );
  const selectedSiteDay = siteActivity?.days.find((day) => day.day === selectedDay) ?? null;
  const selectedQuestionMs =
    selectedSiteDay?.questions.reduce((sum, question) => sum + Number(question.timeMs ?? 0), 0) ?? 0;
  const activityDays = Array.from(
    new Set([
      ...(siteActivity?.days ?? []).filter((day) => day.activeMs > 0 || day.visits > 0 || day.loggedIn).map((day) => day.day),
      ...times.flatMap((row) => row.days.filter((day) => day.activeMs > 0 || day.visits > 0).map((day) => day.day)),
    ]),
  );
  const selectedDayLabel = new Date(`${selectedDay}T00:00:00`).toLocaleDateString(undefined, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  if (isLoading) return <p className="text-sm font-bold text-slate-500">Loading your progress…</p>;

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
      <aside className="lg:sticky lg:top-4">
        <ProgressDateCalendar
          selectedDay={selectedDay}
          activityDays={activityDays}
          onSelectDay={setSelectedDay}
        />
      </aside>
      <div className="space-y-4">
      <div className="rounded-[28px] bg-white p-5 shadow-md shadow-black/5">
        <p className="text-[11px] font-extrabold tracking-wide text-slate-500">SELECTED DATE</p>
        <h2 className="mt-1 text-xl font-black">{selectedDayLabel}</h2>
        <p className="mt-1 text-xs text-slate-500">
          {selectedSiteDay
            ? `${selectedSiteDay.visits} website visit${selectedSiteDay.visits === 1 ? '' : 's'} · ${selectedSiteDay.questions.length} question${selectedSiteDay.questions.length === 1 ? '' : 's'}`
            : 'No website activity recorded for this date.'}
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ['Course time', formatStudyTime(totalSpan)],
          ['Inside courses this day', formatStudyTime(selectedCourseMs)],
          ['Time on questions this day', formatStudyTime(selectedQuestionMs)],
          ['Today XP', String(wallet.streak.todayXp)],
          ['Website time', formatStudyTime(siteActivity?.totalActiveMs ?? 0)],
          ['Website this day', formatStudyTime(selectedSiteDay?.activeMs ?? 0)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl bg-white p-4 shadow-md shadow-black/5">
            <p className="text-[11px] font-extrabold tracking-wide text-slate-500">{label}</p>
            <p className="mt-1 font-mono text-xl font-black">{value}</p>
          </div>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-4">
        {[
          ['Hearts', wallet.hasUnlimitedHearts ? '∞' : String(wallet.hearts)],
          ['Diamonds', String(wallet.subscription?.diamonds ?? 0)],
          ['Gems', String(wallet.gems)],
          ['Streak', `${wallet.streak.currentStreak} days`],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl bg-[#11183C] p-4 text-white">
            <p className="text-[11px] font-extrabold text-[#ADFF2F]">{label}</p>
            <p className="mt-1 text-lg font-black">{value}</p>
          </div>
        ))}
      </div>
      {finishedLetters > 0 && (
        <div className="rounded-2xl bg-white p-4 shadow-md shadow-black/5">
          <p className="text-[11px] font-extrabold tracking-wide text-slate-500">Alphabet letters</p>
          <p className="mt-1 text-lg font-black">{finishedLetters} finished</p>
          <p className="mt-1 text-xs text-slate-500">
            Finished letters stay saved after logout. Open a finished letter and press Redo to practice it again.
          </p>
        </div>
      )}
      <div>
        <h2 className="mb-3 text-lg font-black">Progress for {selectedDay}</h2>
        <SiteActivityDailyReport
          report={siteActivity}
          selectedDay={selectedDay}
          emptyLabel="Open the website while signed in and your daily pages, sections, questions, and login days will show here."
        />
      </div>
      {ids.length === 0 ? (
        <div className="rounded-2xl bg-white p-8 text-center text-sm text-slate-500">
          Start a course and your full progress, course time, and daily time will show here.
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {ids.map((id) => {
            const course = courses.find((item) => item.subCategoryId === id);
            const time = times.find((item) => item.subCategoryId === id);
            const selectedCourseDay = time?.days.find((day) => day.day === selectedDay);
            const completed = course?.completedLevelNumbers?.length ?? 0;
            const total = Math.max(course?.totalLevels ?? 0, completed);
            const pct = total > 0 ? Math.min(100, Math.round((completed / total) * 100)) : 0;
            return (
              <article key={id} className="rounded-[28px] bg-white p-5 shadow-md shadow-black/5">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-lg font-black">{course?.subCategoryTitle || time?.title || 'Course'}</h2>
                  <span className="rounded-full bg-[#F6FDE8] px-2.5 py-1 text-[11px] font-extrabold">
                    {pct === 100 || time?.courseFinishedAt ? 'Finished' : 'In progress'}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {completed} of {total || '—'} levels · {course?.xpEarned ?? 0} XP
                </p>
                {skips.filter((skip) => skip.passed && skip.subCategoryId === id).length > 0 && (
                  <div className="mt-3 space-y-1">
                    {skips
                      .filter((skip) => skip.passed && skip.subCategoryId === id)
                      .map((skip) => (
                        <p key={skip.nodeId} className="text-[11px] font-bold text-[#2E7D1B]">
                          {skip.nodeTitle || 'Step'}: Done by skip exam
                        </p>
                      ))}
                  </div>
                )}
                {(course?.levelProgress?.length ?? 0) > 0 && (
                  <div className="mt-3 space-y-2">
                    {course?.levelProgress?.map((level) => (
                      <div key={level.levelNumber} className="rounded-2xl bg-slate-50 px-3 py-2 text-xs">
                        <div className="flex items-center justify-between gap-2 font-extrabold">
                          <span>Level {level.levelNumber}</span>
                          <span>
                            {level.questionsDone}/{level.questionCount || level.questionsDone} questions
                          </span>
                        </div>
                        <p className="mt-1 text-slate-500">
                          {course.completedLevelNumbers?.includes(level.levelNumber)
                            ? pathStepCompletionLabel(
                                true,
                                skips.some(
                                  (skip) =>
                                    skip.passed &&
                                    skip.subCategoryId === id &&
                                    skip.levelNumber === level.levelNumber,
                                ),
                              )
                            : 'In progress'}
                          {level.repracticeCount > 0
                            ? ` · Repractice ${level.repracticeCount} time${level.repracticeCount === 1 ? '' : 's'}`
                            : ''}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-[#58CC02]" style={{ width: `${pct}%` }} />
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2 text-sm">
                  <p><span className="block text-[11px] font-extrabold text-slate-400">Course time</span><span className="font-mono font-black">{formatStudyTime(time?.courseSpanMs ?? 0)}</span></p>
                  <p><span className="block text-[11px] font-extrabold text-slate-400">This day</span><span className="font-mono font-black">{formatStudyTime(selectedCourseDay?.activeMs ?? 0)}</span></p>
                  <p><span className="block text-[11px] font-extrabold text-slate-400">Started</span><span className="font-bold">{time?.courseStartedAt ? new Date(time.courseStartedAt).toLocaleString() : 'Clock starts when you enter'}</span></p>
                  <p><span className="block text-[11px] font-extrabold text-slate-400">Finished</span><span className="font-bold">{time?.courseFinishedAt ? new Date(time.courseFinishedAt).toLocaleString() : 'Still running'}</span></p>
                </div>
                <p className="mt-3 text-xs text-slate-500">
                  {selectedCourseDay?.visits ?? 0} visit{(selectedCourseDay?.visits ?? 0) === 1 ? '' : 's'} on this day · {time?.days.length ?? 0} study day{(time?.days.length ?? 0) === 1 ? '' : 's'}
                </p>
                <Link to={`/${uid}/exam/${id}`} className="mt-3 inline-flex items-center gap-1 text-xs font-extrabold">
                  Open course <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </article>
            );
          })}
        </div>
      )}
      </div>
    </div>
  );
}

function UserBookmarksPanel({ uid }: { uid: string }) {
  const queryClient = useQueryClient();
  const { data: bookmarks = [], isLoading } = useCourseBookmarks(uid);

  const removeBookmark = async (bookmark: CourseBookmark) => {
    const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/course-bookmarks`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: uid,
        courseId: bookmark.courseId,
        kind: bookmark.kind,
      }),
    });
    if (!res.ok) return;
    queryClient.setQueryData(['course-bookmarks', uid], (await res.json()) as CourseBookmark[]);
  };

  if (isLoading) return <p className="text-sm font-bold text-slate-500">Loading your bookmarks…</p>;
  if (bookmarks.length === 0) {
    return (
      <div className="rounded-2xl bg-white p-10 text-center">
        <h2 className="text-lg font-extrabold text-black">No bookmarks yet</h2>
        <p className="mt-2 text-sm text-[#5A6282]">
          Bookmark a course, alphabet set, or theory chapter. You can save up to 30.
        </p>
        <Link
          to="/courses"
          className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#ADFF2F] px-4 py-2 text-xs font-bold text-black"
        >
          Browse Courses <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    );
  }

  const kindLabel = (kind: CourseBookmark['kind']) => {
    if (kind === 'alphabet') return 'Alphabet set';
    if (kind === 'theory') return 'Theory chapter';
    if (kind === 'category') return 'Course category';
    if (kind === 'subcategory') return 'Course level';
    return 'Saved course';
  };
  const openLabel = (kind: CourseBookmark['kind']) => {
    if (kind === 'alphabet') return 'Open alphabet';
    if (kind === 'theory') return 'Open theory';
    return 'Open course';
  };

  return (
    <div className="space-y-4">
      <p className="text-xs font-bold text-slate-500">{bookmarks.length} of 30 bookmarks</p>
      <div className="grid gap-4 md:grid-cols-3">
      {bookmarks.map((bookmark) => (
        <article key={`${bookmark.kind}-${bookmark.courseId}`} className="flex flex-col justify-between rounded-2xl bg-white p-5 shadow-md shadow-black/5">
          <div>
            <span className="rounded-full bg-[#F6FDE8] px-2.5 py-0.5 text-[11px] font-bold text-black">
              {kindLabel(bookmark.kind)}
            </span>
            <h2 className="mt-3 text-base font-extrabold text-black">{bookmark.title}</h2>
            {bookmark.description && (
              <p className="mt-1 text-xs text-[#5A6282]">{bookmark.description}</p>
            )}
          </div>
          <div className="mt-4 flex items-center justify-between gap-2">
            <Link to={bookmark.path} className="inline-flex items-center gap-1 text-xs font-extrabold text-black">
              {openLabel(bookmark.kind)} <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              onClick={() => void removeBookmark(bookmark)}
              className="text-[11px] font-extrabold text-slate-500"
            >
              Remove
            </button>
          </div>
        </article>
      ))}
      </div>
    </div>
  );
}

export function UserDashboardSectionPage({ section }: { section: DashboardSectionKey }) {
  const { userId } = useParams();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const uid = user?.id ?? userId ?? '';
  const [skipOffer, setSkipOffer] = useState<{
    subCategoryId: string;
    nodeId: string;
    title: string;
    passingScore: number;
    continueTo: string;
  } | null>(null);

  const startCourse = async (subCategoryId: string, continueTo: string) => {
    const offer = await findCurrentSkipOffer(uid, subCategoryId);
    if (offer.node?.skipNode?.paperId) {
      setSkipOffer({
        subCategoryId,
        nodeId: offer.node.id,
        title: offer.node.title,
        passingScore: offer.node.skipNode.passingScore || 60,
        continueTo,
      });
      return;
    }
    void navigate(continueTo);
  };
  const cfg = SECTION_CONFIG[section];
  const Icon = cfg.Icon;

  const resolvedCtaTo = cfg.ctaTo.replace('/userID/', `/${uid}/`);

  const { data: apiStartedCourses = [] } = useQuery<StartedCourseItem[]>({
    queryKey: ['user-started-courses', uid],
    queryFn: async () => {
      const res = await fetch(
        `${env.VITE_API_BASE_URL}/catalog/user-courses?userId=${encodeURIComponent(uid)}`,
      );
      if (!res.ok) return [];
      return (await res.json()) as StartedCourseItem[];
    },
    enabled: section === 'courses',
  });
  const { data: teacherExamPapers = [] } = useTeacherIssuedExamPapers();
  const { data: courseSkips = [] } = useQuery<LearningPathSkipProgress[]>({
    queryKey: ['learning-path-skips', uid],
    enabled: section === 'courses' && Boolean(uid),
    queryFn: async () => {
      const res = await fetch(
        `${env.VITE_API_BASE_URL}/catalog/learning-path-skips?userId=${encodeURIComponent(uid)}`,
      );
      if (!res.ok) return [];
      return (await res.json()) as LearningPathSkipProgress[];
    },
  });

  const startedCourses: StartedCourseItem[] = (() => {
    if (section !== 'courses') return [];
    if (apiStartedCourses.length > 0) return apiStartedCourses;
    try {
      const raw = localStorage.getItem(`knowmili_started_courses_${uid}`);
      return raw ? (JSON.parse(raw) as StartedCourseItem[]) : [];
    } catch {
      return [];
    }
  })();

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="sw-tactile-card flex flex-wrap items-center justify-between gap-4 rounded-[26px] border border-black/[0.06] bg-white p-6">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-50 text-violet-700">
            <Icon className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tight text-[#111111]">{cfg.title}</h1>
            <p className="text-xs font-medium text-neutral-500 sm:text-sm">{cfg.subtitle}</p>
          </div>
        </div>

        <Link
          to={resolvedCtaTo}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#111111] px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-neutral-800"
        >
          <span>{cfg.ctaLabel}</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {section === 'practice' ? (
        <PlayStoreGamesHub />
      ) : section === 'courses' ? (
        startedCourses.length === 0 ? (
          <div className="sw-tactile-card space-y-3 rounded-[26px] border border-dashed border-black/15 bg-white p-10 text-center">
            <h2 className="text-lg font-black text-[#111111]">
              You haven&apos;t started any courses yet
            </h2>
            <p className="text-xs text-neutral-500">
              Pick a course from the Courses catalog and start Level 1 to see your active courses
              here.
            </p>
            <Link
              to="/courses"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#111111] px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-neutral-800"
            >
              <span>Explore Courses</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-3">
            {startedCourses.map((course) => {
              const completedCount = course.completedLevelNumbers?.length ?? 0;
              const total = Math.max(1, course.totalLevels ?? 1);
              const pct = Math.min(100, Math.round((completedCount / total) * 100));
              return (
                <div
                  key={course.subCategoryId}
                  className="sw-tactile-card flex flex-col justify-between space-y-4 rounded-[24px] border border-black/[0.06] bg-white p-5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-violet-50 px-2.5 py-0.5 text-[11px] font-bold text-violet-700">
                        {pct === 100 ? 'Completed' : `Level ${course.lastLevelNumber} Active`}
                      </span>
                      <span className="text-[11px] font-extrabold text-[#FF7A00]">
                        {course.xpEarned ?? 0} XP
                      </span>
                    </div>
                    <h2 className="mt-3 text-base font-black text-[#111111]">
                      {course.subCategoryTitle || 'Course'}
                    </h2>
                    <p className="mt-1 text-xs text-neutral-500">
                      {completedCount} of {total} level{total > 1 ? 's' : ''} completed ({pct}%)
                    </p>
                    {(course.levelProgress?.length ?? 0) > 0 && (
                      <div className="mt-2 space-y-1">
                        {course.levelProgress?.map((level) => (
                          <p key={level.levelNumber} className="text-[11px] font-bold text-neutral-600">
                            Level {level.levelNumber}: {level.questionsDone} of{' '}
                            {level.questionCount || level.questionsDone} questions done
                            {course.completedLevelNumbers?.includes(level.levelNumber)
                              ? ` · ${pathStepCompletionLabel(
                                  true,
                                  courseSkips.some(
                                    (skip) =>
                                      skip.passed &&
                                      skip.subCategoryId === course.subCategoryId &&
                                      skip.levelNumber === level.levelNumber,
                                  ),
                                )}`
                              : ''}
                          </p>
                        ))}
                      </div>
                    )}
                    <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-black/[0.07]">
                      <div
                        className="h-full rounded-full bg-[#111111]"
                        style={{ width: `${Math.max(4, pct)}%` }}
                      />
                    </div>
                    <TeacherIssuedExamList papers={teacherExamPapers} subCategoryId={course.subCategoryId} />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        void startCourse(course.subCategoryId, `/${uid}/exam/${course.subCategoryId}`)
                      }
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#111111] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-neutral-800"
                    >
                      <span>Continue Course</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                    <Link
                      to={`/${uid}/dashboard/guide?subCategoryId=${encodeURIComponent(course.subCategoryId)}`}
                      className="inline-flex items-center gap-1 rounded-full bg-[#F4F4F7] px-3 py-1.5 text-[11px] font-bold text-[#111111] hover:bg-black/10"
                    >
                      <span>Learning Path</span>
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : section === 'progress' ? (
        <UserProgressPanel uid={uid} />
      ) : section === 'bookmarks' ? (
        <UserBookmarksPanel uid={uid} />
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {cfg.cards.map((card) => (
            <div
              key={card.title}
              className="sw-tactile-card rounded-[24px] border border-black/[0.06] bg-white p-5"
            >
              <span className="rounded-full bg-violet-50 px-2.5 py-0.5 text-[11px] font-bold text-violet-700">
                {card.tag}
              </span>
              <h2 className="mt-3 text-base font-black text-[#111111]">{card.title}</h2>
              <p className="mt-1 text-xs text-neutral-500">{card.detail}</p>
            </div>
          ))}
        </div>
      )}
      <SkipExamOfferDialog
        open={Boolean(skipOffer)}
        stepTitle={skipOffer?.title ?? ''}
        passingScore={skipOffer?.passingScore ?? 60}
        onSkipExam={() => {
          if (!skipOffer) return;
          void navigate(
            `/${uid}/learning-path/skip/${encodeURIComponent(skipOffer.subCategoryId)}/${encodeURIComponent(skipOffer.nodeId)}`,
          );
          setSkipOffer(null);
        }}
        onContinue={() => {
          if (!skipOffer) return;
          void navigate(skipOffer.continueTo);
          setSkipOffer(null);
        }}
      />
    </div>
  );
}
