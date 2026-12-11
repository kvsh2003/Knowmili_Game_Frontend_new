import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Award,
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
import { HeartPracticeHub } from '@/features/economy/HeartPracticeHub';
import { useAuthStore } from '@/stores/auth.store';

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
}

export type DashboardSectionKey =
  | 'courses'
  | 'practice'
  | 'theory'
  | 'mocks'
  | 'progress'
  | 'bookmarks'
  | 'achievements'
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
    ctaTo: '/guide',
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
    subtitle: 'Detailed accuracy, XP history, streak calendar, and subject mastery.',
    Icon: BarChart3,
    ctaLabel: 'Continue Learning',
    ctaTo: '/play/n4-lesson-08',
    cards: [
      { title: 'Average Accuracy: 87%', detail: '1,240 questions practiced', tag: 'Strong' },
      { title: 'Current Streak: 23 Days', detail: 'Longest streak: 23 days', tag: 'Active' },
      { title: 'Total XP: 4,320 XP', detail: '680 XP to Level 13', tag: 'Level 12' },
    ],
  },
  bookmarks: {
    title: 'Bookmarks',
    subtitle: 'Your saved theory notes, grammar patterns, and tricky questions.',
    Icon: Bookmark,
    ctaLabel: 'Explore Theory',
    ctaTo: '/guide',
    cards: [
      { title: '〜てみる (Try doing)', detail: 'Saved from JLPT N4 Lesson 06', tag: 'Grammar' },
      { title: 'いらっしゃいませ', detail: 'Saved from SSW Food Service', tag: 'Phrase' },
    ],
  },
  achievements: {
    title: 'Achievements & Badges',
    subtitle: 'Milestones earned across streaks, accuracy, and course completions.',
    Icon: Award,
    ctaLabel: 'View Learning Path',
    ctaTo: '/userID/dashboard/guide',
    cards: [
      { title: '21-Day Streak Master', detail: 'Studied 21 consecutive days', tag: 'Unlocked' },
      { title: 'JLPT N5 Graduate', detail: 'Completed all N5 chapters', tag: 'Unlocked' },
      { title: '1,000 Questions Club', detail: 'Practiced 1,000+ questions', tag: 'Unlocked' },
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

export function UserDashboardSectionPage({ section }: { section: DashboardSectionKey }) {
  const { userId } = useParams();
  const user = useAuthStore((s) => s.user);
  const uid = user?.id ?? userId ?? '';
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
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl  -neutral-200/70/80 bg-white p-6 shadow-md shadow-black/5">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#ADFF2F]/30 text-black">
            <Icon className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-black">{cfg.title}</h1>
            <p className="text-sm text-[#5A6282]">{cfg.subtitle}</p>
          </div>
        </div>

        <Link
          to={resolvedCtaTo}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#ADFF2F] text-black px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-black/5 hover:bg-[#171717]"
        >
          <span>{cfg.ctaLabel}</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {section === 'practice' ? (
        <HeartPracticeHub uid={uid} />
      ) : section === 'courses' ? (
        startedCourses.length === 0 ? (
          <div className="rounded-2xl  -dashed -neutral-200 bg-white p-10 text-center space-y-3">
            <h2 className="text-lg font-extrabold text-black">
              You haven&apos;t started any courses yet
            </h2>
            <p className="text-xs text-[#5A6282]">
              Pick a course from the Courses catalog and start Level 1 to see your active courses
              here.
            </p>
            <Link
              to="/courses"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#ADFF2F] text-black px-4 py-2 text-xs font-bold text-white hover:bg-[#171717]"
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
                  className="flex flex-col justify-between rounded-2xl  -neutral-200/70/80 bg-white p-5 shadow-md shadow-black/5 space-y-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-[#F6FDE8] px-2.5 py-0.5 text-[11px] font-bold text-black">
                        {pct === 100 ? 'Completed' : `Level ${course.lastLevelNumber} Active`}
                      </span>
                      <span className="text-[11px] font-extrabold text-[#FF7A00]">
                        {course.xpEarned ?? 0} XP
                      </span>
                    </div>
                    <h2 className="mt-3 text-base font-extrabold text-black">
                      {course.subCategoryTitle || 'Course'}
                    </h2>
                    <p className="mt-1 text-xs text-[#5A6282]">
                      {completedCount} of {total} level{total > 1 ? 's' : ''} completed ({pct}%)
                    </p>
                    <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-[#58CC02]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <Link
                      to={`/${uid}/exam/${course.subCategoryId}`}
                      className="inline-flex items-center gap-1.5 text-xs font-extrabold text-black hover:underline"
                    >
                      <span>Continue Course</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                    <Link
                      to={`/${uid}/dashboard/guide?subCategoryId=${encodeURIComponent(course.subCategoryId)}`}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#F6FDE8] px-2.5 py-1 text-[11px] font-extrabold text-black hover:bg-[#ADFF2F]/50"
                    >
                      <span>Learning Path</span>
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {cfg.cards.map((card) => (
            <div
              key={card.title}
              className="rounded-2xl  -neutral-200/70/80 bg-white p-5 shadow-md shadow-black/5"
            >
              <span className="rounded-full bg-[#F6FDE8] px-2.5 py-0.5 text-[11px] font-bold text-black">
                {card.tag}
              </span>
              <h2 className="mt-3 text-base font-extrabold text-black">{card.title}</h2>
              <p className="mt-1 text-xs text-[#5A6282]">{card.detail}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
