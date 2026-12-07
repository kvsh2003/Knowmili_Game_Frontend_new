import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  BookOpen,
  Check,
  Clock,
  Dumbbell,
  Flame,
  Gem,
  GraduationCap,
  Headphones,
  Heart,
  Lock,
  MessageSquare,
  Sparkles,
  Star,
  Target,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { env } from '@/config/env';
import { useAuthStore } from '@/stores/auth.store';

interface CustomPathNode {
  id: string;
  levelNumber: number;
  title: string;
  nodeType: 'lesson' | 'theory' | 'listening' | 'kanji' | 'practice' | 'checkpoint';
  nodeIcon?: string;
  xp: number;
  nodeColor: string;
  offsetPx: number;
}

interface CustomLearningPath {
  id: string;
  title: string;
  description?: string;
  subCategoryId: string;
  subCategoryTitle: string;
  themeColor: string;
  accentColor: string;
  nodes: CustomPathNode[];
}

interface StartedCourseSummary {
  subCategoryId: string;
  subCategoryTitle: string;
  completedLevelNumbers: number[];
  xpEarned: number;
}

interface LevelNode {
  id: number;
  title: string;
  type: 'lesson' | 'theory' | 'listening' | 'kanji' | 'practice' | 'checkpoint';
  xp: number;
  offsetPx: number;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

const LEVEL_NODES: LevelNode[] = [
  {
    id: 1,
    title: 'Greetings & Introductions',
    type: 'lesson',
    xp: 15,
    offsetPx: 0,
    question: 'Which phrase means "Nice to meet you" in Japanese?',
    options: [
      'はじめまして (Hajimemashite)',
      'さようなら (Sayounara)',
      'いただきます (Itadakimasu)',
    ],
    correctIndex: 0,
    explanation: 'はじめまして (Hajimemashite) is used when meeting someone for the first time.',
  },
  {
    id: 2,
    title: 'Topic Particle は (wa)',
    type: 'theory',
    xp: 10,
    offsetPx: -44,
    question: 'Complete: わたし（　）学生です。',
    options: ['を (o)', 'は (wa)', 'に (ni)'],
    correctIndex: 1,
    explanation: 'Use は (wa) to mark the topic of a sentence.',
  },
  {
    id: 3,
    title: 'Listening: Store Greetings',
    type: 'listening',
    xp: 15,
    offsetPx: -68,
    question: 'What does いらっしゃいませ mean when entering a shop?',
    options: ['Welcome!', 'Thank you for waiting', 'The bill, please'],
    correctIndex: 0,
    explanation: 'Staff greet arriving customers with いらっしゃいませ (Welcome!).',
  },
  {
    id: 4,
    title: 'Kanji: 人・日・本',
    type: 'kanji',
    xp: 20,
    offsetPx: -36,
    question: 'What does 日本 (にほん) mean?',
    options: ['Bookstore', 'Japan', 'Today'],
    correctIndex: 1,
    explanation: '日本 combines 日 (sun/day) + 本 (origin) = Japan.',
  },
  {
    id: 5,
    title: 'Daily Conversation',
    type: 'lesson',
    xp: 15,
    offsetPx: 16,
    question: 'How do you say "Excuse me / I’m sorry" politely?',
    options: ['すみません (Sumimasen)', 'おはよう (Ohayou)', 'はい (Hai)'],
    correctIndex: 0,
    explanation: 'すみません (Sumimasen) works for both "Excuse me" and polite apologies.',
  },
  {
    id: 6,
    title: 'Particles に and で',
    type: 'theory',
    xp: 15,
    offsetPx: 54,
    question: 'Which particle marks the location where an action happens?',
    options: ['で (de)', 'と (to)', 'か (ka)'],
    correctIndex: 0,
    explanation: 'で (de) indicates the place where an action takes place.',
  },
  {
    id: 7,
    title: 'Listening: Numbers & Time',
    type: 'listening',
    xp: 15,
    offsetPx: 68,
    question: 'What time is 三時 (さんじ)?',
    options: ['2:00', '3:00', '6:00'],
    correctIndex: 1,
    explanation: '三 (san = 3) + 時 (ji = o’clock) = 3:00.',
  },
  {
    id: 8,
    title: 'Kanji: 食・飲・買',
    type: 'kanji',
    xp: 20,
    offsetPx: 32,
    question: 'Which Kanji means "to eat"?',
    options: ['飲む', '食べる', '買う'],
    correctIndex: 1,
    explanation: '食べる (たべる / taberu) means "to eat".',
  },
  {
    id: 9,
    title: 'Unit 1 Mastery Review',
    type: 'practice',
    xp: 30,
    offsetPx: 0,
    question: 'Translate: おつかれさまです',
    options: ['Good morning', 'Thank you for your hard work', 'See you tomorrow'],
    correctIndex: 1,
    explanation: 'おつかれさまです is the essential workplace greeting in Japan.',
  },
];

function NodeIcon({
  type,
  locked,
  nodeIcon,
}: {
  type: LevelNode['type'];
  locked: boolean;
  nodeIcon?: string;
}) {
  const cls = `h-6 w-6 ${locked ? 'text-slate-400' : 'text-white'}`;
  if (nodeIcon === 'book') return <BookOpen className={cls} />;
  if (nodeIcon === 'headphones') return <Headphones className={cls} />;
  if (nodeIcon === 'dumbbell') return <Dumbbell className={cls} />;
  if (nodeIcon === 'trophy') return <Trophy className={cls} />;
  if (nodeIcon === 'flame') return <Flame className={cls} />;
  if (nodeIcon === 'zap') return <Zap className={cls} />;
  if (nodeIcon === 'award') return <Award className={cls} />;
  if (nodeIcon === 'target') return <Target className={cls} />;
  if (nodeIcon === 'sparkles') return <Sparkles className={cls} />;
  if (nodeIcon === 'graduation') return <GraduationCap className={cls} />;
  if (nodeIcon === 'message') return <MessageSquare className={cls} />;
  if (nodeIcon === 'star') return <Star className={`${cls} ${locked ? '' : 'fill-white'}`} />;

  if (type === 'theory') return <BookOpen className={cls} />;
  if (type === 'listening') return <Headphones className={cls} />;
  if (type === 'kanji') {
    return (
      <span className={`text-xl font-extrabold ${locked ? 'text-slate-400' : 'text-white'}`}>
        字
      </span>
    );
  }
  if (type === 'practice') return <Dumbbell className={cls} />;
  if (type === 'checkpoint') return <Trophy className={cls} />;
  return <Star className={`${cls} ${locked ? '' : 'fill-white'}`} />;
}

export function GamifiedGuideDashboardPage() {
  const { userId } = useParams();
  const navigate = useNavigate();
  const authUser = useAuthStore((s) => s.user);
  const uid = authUser?.id ?? userId ?? 'userID';

  const [userPaths, setUserPaths] = useState<CustomLearningPath[]>([]);
  const [startedCourses, setStartedCourses] = useState<StartedCourseSummary[]>([]);
  const [activePathIdx, setActivePathIdx] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function loadUserPaths() {
      let courses: StartedCourseSummary[] = [];
      try {
        const res = await fetch(
          `${env.VITE_API_BASE_URL}/catalog/user-courses?userId=${encodeURIComponent(uid)}`,
        );
        if (res.ok) {
          courses = (await res.json()) as StartedCourseSummary[];
        }
      } catch {
        // ignore network errors in offline/test mode
      }
      if (courses.length === 0) {
        try {
          const raw = localStorage.getItem(`knowmili_started_courses_${uid}`);
          if (raw) courses = JSON.parse(raw) as StartedCourseSummary[];
        } catch {
          // ignore storage errors
        }
      }
      if (cancelled) return;
      setStartedCourses(courses);

      const ids = courses.map((c) => c.subCategoryId).filter(Boolean);
      if (ids.length === 0) return;

      try {
        const pathRes = await fetch(
          `${env.VITE_API_BASE_URL}/catalog/learning-paths?subCategoryIds=${encodeURIComponent(ids.join(','))}`,
        );
        if (pathRes.ok) {
          const paths = (await pathRes.json()) as CustomLearningPath[];
          if (!cancelled) setUserPaths(paths);
        }
      } catch {
        // ignore network errors in offline/test mode
      }
    }
    void loadUserPaths();
    return () => {
      cancelled = true;
    };
  }, [uid]);

  const activeCustomPath = userPaths[activePathIdx] ?? null;
  const activeStartedCourse = activeCustomPath
    ? (startedCourses.find((c) => c.subCategoryId === activeCustomPath.subCategoryId) ?? null)
    : null;

  const [completedLevels, setCompletedLevels] = useState<number[]>([]);
  const [activeTask, setActiveTask] = useState<LevelNode | null>(null);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [taskFeedback, setTaskFeedback] = useState<'correct' | 'wrong' | null>(null);
  const [guidebookOpen, setGuidebookOpen] = useState(false);

  const [xp, setXp] = useState(514);
  const [dailyXp, setDailyXp] = useState(10);
  const [streak, setStreak] = useState(1);
  const [hearts, setHearts] = useState(5);

  const currentUnlockedLevel = Math.min(LEVEL_NODES.length, completedLevels.length + 1);
  const lessonsLeftForLeaderboard = Math.max(0, 2 - completedLevels.length);

  const openLevelTask = (node: LevelNode) => {
    if (node.id > currentUnlockedLevel) return;
    setActiveTask(node);
    setSelectedOption(null);
    setTaskFeedback(null);
  };

  const submitLevelTask = () => {
    if (!activeTask || selectedOption === null) return;
    if (selectedOption === activeTask.correctIndex) {
      setTaskFeedback('correct');
      if (!completedLevels.includes(activeTask.id)) {
        setCompletedLevels((prev) => [...prev, activeTask.id]);
        setXp((v) => v + activeTask.xp);
        setDailyXp((v) => v + activeTask.xp);
        if (completedLevels.length === 0) setStreak((s) => s + 1);
      }
    } else {
      setTaskFeedback('wrong');
      setHearts((h) => Math.max(0, h - 1));
    }
  };

  return (
    <div className="mx-auto grid max-w-[1440px] gap-6 xl:grid-cols-12">
      {/* Center Winding Level Path */}
      <div className="rounded-3xl  -black/10/80 bg-white p-5 shadow-md shadow-black/5 sm:p-8 xl:col-span-8">
        <div className="mx-auto max-w-xl">
          {activeCustomPath ? (
            <>
              {userPaths.length > 1 && (
                <div className="mb-4 flex flex-wrap gap-2">
                  {userPaths.map((p, idx) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setActivePathIdx(idx)}
                      className={`rounded-full px-3.5 py-1 text-xs font-extrabold transition ${
                        idx === activePathIdx
                          ? 'text-white shadow-md shadow-black/5'
                          : ' -slate-200 bg-white text-slate-700'
                      }`}
                      style={
                        idx === activePathIdx
                          ? { backgroundColor: p.themeColor || '#000000' }
                          : undefined
                      }
                    >
                      {p.subCategoryTitle || p.title}
                    </button>
                  ))}
                </div>
              )}

              {/* Custom Colored Banner */}
              <div
                className="flex items-center justify-between gap-4 rounded-2xl p-5 text-white shadow-md"
                style={{ backgroundColor: activeCustomPath.themeColor || '#000000' }}
              >
                <div>
                  <Link
                    to={`/${uid}/dashboard`}
                    className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-white/80 hover:text-white"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>{activeCustomPath.subCategoryTitle || 'My Learning Path'}</span>
                  </Link>
                  <h1 className="mt-1 text-lg font-extrabold sm:text-xl">
                    {activeCustomPath.title}
                  </h1>
                </div>

                <Link
                  to={`/${uid}/exam/${activeCustomPath.subCategoryId}`}
                  className="inline-flex shrink-0 items-center gap-2 rounded-xl  -white/25 bg-white/15 px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider text-white backdrop-blur-xs transition hover:bg-white/25"
                >
                  <BookOpen className="h-4 w-4" />
                  <span>Play Exam</span>
                </Link>
              </div>

              {/* Custom Winding Path Nodes */}
              <div className="relative flex flex-col items-center gap-6 py-10">
                {activeCustomPath.nodes.map((node, idx) => {
                  const doneNums = activeStartedCourse?.completedLevelNumbers ?? [];
                  const isCompleted = doneNums.includes(node.levelNumber);
                  const prevNode = activeCustomPath.nodes[idx - 1];
                  const isUnlocked =
                    idx === 0 || (prevNode ? doneNums.includes(prevNode.levelNumber) : true);
                  const isActive = isUnlocked && !isCompleted;
                  const nodeBg = node.nodeColor || activeCustomPath.accentColor || '#58CC02';

                  return (
                    <div
                      key={node.id}
                      className="relative flex flex-col items-center"
                      style={{ transform: `translateX(${node.offsetPx ?? 0}px)` }}
                    >
                      {isActive && (
                        <div className="mb-2 animate-bounce rounded-xl  -black/15 bg-white px-3 py-1 text-[11px] font-extrabold tracking-wider text-[#000000] shadow-md shadow-black/5">
                          START
                        </div>
                      )}

                      <button
                        type="button"
                        disabled={!isUnlocked}
                        onClick={() =>
                          void navigate(
                            `/${uid}/exam/${activeCustomPath.subCategoryId}?level=${node.levelNumber}`,
                          )
                        }
                        aria-label={`Level ${node.levelNumber}: ${node.title}`}
                        className={`relative flex h-16 w-16 items-center justify-center rounded-full -b-4 transition active:translate-y-0.5 active:-b-0 ${
                          isCompleted
                            ? '-[#4D9B34] bg-[#63BF47] shadow-md hover:brightness-105'
                            : isActive
                              ? 'ring-8 ring-[#ADFF2F] shadow-lg hover:brightness-105'
                              : 'cursor-not-allowed -slate-300 bg-slate-200'
                        }`}
                        style={
                          !isCompleted && isUnlocked
                            ? { backgroundColor: nodeBg, borderColor: nodeBg }
                            : undefined
                        }
                      >
                        {isCompleted ? (
                          <Check className="h-7 w-7 stroke-[3] text-white" />
                        ) : !isUnlocked ? (
                          <Lock className="h-6 w-6 text-slate-400" />
                        ) : (
                          <NodeIcon type={node.nodeType} locked={false} nodeIcon={node.nodeIcon} />
                        )}
                      </button>

                      <span
                        className={`mt-1.5 text-[11px] font-bold ${
                          !isUnlocked ? 'text-slate-400' : 'text-[#11183C]'
                        }`}
                      >
                        L{node.levelNumber} · {node.title}
                      </span>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              {/* Unit Header Banner */}
              <div className="flex items-center justify-between gap-4 rounded-2xl bg-gradient-to-r from-[#0B5FFF] to-[#000000] p-5 text-white shadow-md shadow-purple-500/15">
                <div>
                  <Link
                    to={`/${uid}/dashboard`}
                    className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-blue-100 hover:text-white"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Section 1, Unit 1</span>
                  </Link>
                  <h1 className="mt-1 text-lg font-extrabold sm:text-xl">
                    Essential Japanese &amp; SSW Basics
                  </h1>
                </div>

                <button
                  type="button"
                  onClick={() => setGuidebookOpen(true)}
                  className="inline-flex shrink-0 items-center gap-2 rounded-xl  -white/25 bg-white/15 px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider text-white backdrop-blur-xs transition hover:bg-white/25"
                >
                  <BookOpen className="h-4 w-4" />
                  <span>Guidebook</span>
                </button>
              </div>

              {/* Level-by-Level Winding Path */}
              <div className="relative flex flex-col items-center gap-6 py-10">
                {LEVEL_NODES.map((node) => {
                  const isCompleted = completedLevels.includes(node.id);
                  const isActive = node.id === currentUnlockedLevel && !isCompleted;
                  const isLocked = node.id > currentUnlockedLevel;

                  return (
                    <div
                      key={node.id}
                      className="relative flex flex-col items-center"
                      style={{ transform: `translateX(${node.offsetPx}px)` }}
                    >
                      {isActive && (
                        <div className="mb-2 animate-bounce rounded-xl  -black/15 bg-white px-3 py-1 text-[11px] font-extrabold tracking-wider text-[#000000] shadow-md shadow-black/5">
                          START
                        </div>
                      )}

                      <button
                        type="button"
                        disabled={isLocked}
                        onClick={() => openLevelTask(node)}
                        aria-label={`Level ${node.id}: ${node.title}`}
                        className={`relative flex h-16 w-16 items-center justify-center rounded-full -b-4 transition active:translate-y-0.5 active:-b-0 ${
                          isCompleted
                            ? '-[#4D9B34] bg-[#63BF47] shadow-md shadow-emerald-500/20 hover:brightness-105'
                            : isActive
                              ? '-[#5B3BA8] bg-[#000000] ring-8 ring-[#ADFF2F] shadow-lg shadow-black/15 hover:brightness-105'
                              : 'cursor-not-allowed -slate-300 bg-slate-200'
                        }`}
                      >
                        {isCompleted ? (
                          <Check className="h-7 w-7 stroke-[3] text-white" />
                        ) : (
                          <NodeIcon type={node.type} locked={isLocked} />
                        )}
                      </button>

                      <span
                        className={`mt-1.5 text-[11px] font-bold ${
                          isLocked ? 'text-slate-400' : 'text-[#11183C]'
                        }`}
                      >
                        L{node.id} · {node.title}
                      </span>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Right Rail: Stats, Pro Card, Leaderboards & Daily Quests (Zero Images) */}
      <div className="space-y-5 xl:col-span-4">
        <div className="flex items-center justify-between rounded-2xl  -black/10/80 bg-white px-4 py-3 text-xs font-extrabold shadow-md shadow-black/5">
          <div className="flex items-center gap-1.5 text-[#11183C]">
            <span className="rounded bg-[#0B5FFF] px-1.5 py-0.5 text-[10px] text-white">JP</span>
            <span>{completedLevels.length}/9</span>
          </div>
          <div className="flex items-center gap-1 text-[#FF7A00]">
            <Flame className="h-4 w-4 fill-[#FF7A00]" />
            <span>{streak}</span>
          </div>
          <div className="flex items-center gap-1 text-[#0B5FFF]">
            <Gem className="h-4 w-4 fill-[#0B5FFF]/20" />
            <span>{xp}</span>
          </div>
          <div className="flex items-center gap-1 text-[#EA596F]">
            <Heart className="h-4 w-4 fill-[#EA596F]" />
            <span>{hearts}</span>
          </div>
        </div>

        <div className="rounded-2xl  -black/10/80 bg-white p-5 shadow-md shadow-black/5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="inline-block rounded-md bg-gradient-to-r from-[#000000] to-[#0B5FFF] px-2 py-0.5 text-[10px] font-extrabold tracking-wider text-white">
                KNOWMILI PRO
              </span>
              <h2 className="mt-2 text-base font-extrabold text-[#11183C]">Try Pro for free</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                No ads, personalized practice, and unlimited SSW &amp; JLPT mock tests!
              </p>
            </div>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#F6FDE8] text-[#000000]">
              <Sparkles className="h-5 w-5" />
            </div>
          </div>
          <Button
            asChild
            className="mt-4 h-10 w-full rounded-xl bg-[#4F46E5] text-xs font-extrabold tracking-wider text-white hover:bg-[#4338CA]"
          >
            <Link to="/courses">START MY FREE MONTH</Link>
          </Button>
        </div>

        <div className="rounded-2xl  -black/10/80 bg-white p-5 shadow-md shadow-black/5">
          <h2 className="text-sm font-extrabold text-[#11183C]">
            {lessonsLeftForLeaderboard === 0 ? 'Leaderboards Unlocked!' : 'Unlock Leaderboards!'}
          </h2>
          <div className="mt-3 flex items-center gap-3">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                lessonsLeftForLeaderboard === 0
                  ? 'bg-amber-50 text-[#FFBD45]'
                  : 'bg-slate-100 text-slate-400'
              }`}
            >
              {lessonsLeftForLeaderboard === 0 ? (
                <Trophy className="h-5 w-5" />
              ) : (
                <Lock className="h-5 w-5" />
              )}
            </div>
            <p className="text-xs leading-relaxed text-slate-500">
              {lessonsLeftForLeaderboard === 0
                ? 'You are now competing in this week’s Knowmili League!'
                : `Complete ${lessonsLeftForLeaderboard} more lesson(s) to start competing`}
            </p>
          </div>
        </div>

        <div className="rounded-2xl  -black/10/80 bg-white p-5 shadow-md shadow-black/5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-[#11183C]">Daily Quests</h2>
            <Link
              to={`/${uid}/dashboard/progress`}
              className="text-[11px] font-extrabold text-[#0B5FFF]"
            >
              VIEW ALL
            </Link>
          </div>

          <div className="mt-4 space-y-4">
            <div className="flex items-center gap-3">
              <Zap className="h-5 w-5 shrink-0 fill-[#FFBD45] text-[#FFBD45]" />
              <div className="flex-1">
                <div className="flex justify-between text-xs font-bold">
                  <span>Earn 30 XP</span>
                  <span className="text-slate-500">{Math.min(30, dailyXp)} / 30</span>
                </div>
                <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-[#FFBD45] transition-all"
                    style={{ width: `${Math.min(100, Math.round((dailyXp / 30) * 100))}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Clock className="h-5 w-5 shrink-0 text-[#0B5FFF]" />
              <div className="flex-1">
                <div className="flex justify-between text-xs font-bold">
                  <span>Spend 3 minutes learning</span>
                  <span className="text-slate-500">3 / 3</span>
                </div>
                <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full w-full rounded-full bg-[#FFBD45]" />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Target className="h-5 w-5 shrink-0 text-[#63BF47]" />
              <div className="flex-1">
                <div className="flex justify-between text-xs font-bold">
                  <span>Complete 2 levels</span>
                  <span className="text-slate-500">{Math.min(2, completedLevels.length)} / 2</span>
                </div>
                <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-[#63BF47] transition-all"
                    style={{
                      width: `${Math.min(100, Math.round((completedLevels.length / 2) * 100))}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Level Task Modal */}
      {activeTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-3xl  -black/10 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between -b -slate-100 pb-4">
              <div>
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#000000]">
                  Level {activeTask.id} • +{activeTask.xp} XP
                </span>
                <h2 className="text-lg font-extrabold text-[#11183C]">{activeTask.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveTask(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="mt-5 text-base font-bold text-[#11183C]">{activeTask.question}</p>

            <div className="mt-4 space-y-2.5">
              {activeTask.options.map((opt, idx) => (
                <button
                  key={opt}
                  type="button"
                  disabled={taskFeedback === 'correct'}
                  onClick={() => {
                    setSelectedOption(idx);
                    setTaskFeedback(null);
                  }}
                  className={`flex w-full items-center justify-between rounded-2xl -2 p-3.5 text-left text-sm font-bold transition ${
                    selectedOption === idx
                      ? ' bg-[#F6FDE8] text-[#000000]'
                      : '-slate-200 bg-white text-[#11183C] hover:-slate-300'
                  }`}
                >
                  <span>{opt}</span>
                  <span className="text-xs text-slate-400">{idx + 1}</span>
                </button>
              ))}
            </div>

            {taskFeedback && (
              <div
                className={`mt-4 rounded-2xl p-4 text-xs font-semibold ${
                  taskFeedback === 'correct'
                    ? 'bg-[#63BF47]/15 text-[#2E7D1B]'
                    : 'bg-[#EA596F]/15 text-[#B91C1C]'
                }`}
              >
                <p className="font-extrabold">
                  {taskFeedback === 'correct'
                    ? `Correct! +${activeTask.xp} XP earned.`
                    : 'Not quite — try again!'}
                </p>
                <p className="mt-1">{activeTask.explanation}</p>
              </div>
            )}

            <div className="mt-6 flex justify-end gap-3">
              {taskFeedback === 'correct' ? (
                <Button
                  onClick={() => setActiveTask(null)}
                  className="h-11 rounded-2xl bg-[#63BF47] px-6 font-extrabold text-white hover:bg-[#52A839]"
                >
                  Continue Path
                </Button>
              ) : (
                <Button
                  onClick={submitLevelTask}
                  disabled={selectedOption === null}
                  className="h-11 rounded-2xl bg-[#000000] px-6 font-extrabold text-white hover:bg-[#6844BF]"
                >
                  Check Answer
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Guidebook Drawer */}
      {guidebookOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-xs">
          <div className="flex h-full w-full max-w-md flex-col justify-between bg-white p-6 shadow-2xl">
            <div>
              <div className="flex items-center justify-between -b -slate-100 pb-4">
                <h2 className="text-lg font-extrabold text-[#11183C]">Unit 1 Guidebook</h2>
                <button
                  type="button"
                  onClick={() => setGuidebookOpen(false)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="mt-4 space-y-4 text-sm text-[#475073]">
                <div className="rounded-2xl bg-[#F6FDE8] p-4">
                  <p className="font-extrabold text-[#000000]">Key Pattern: A は B です</p>
                  <p className="mt-1 text-xs">
                    Use は (pronounced &ldquo;wa&rdquo;) to introduce the topic of your sentence.
                  </p>
                </div>
                <div className="rounded-2xl bg-[#F6FDE8] p-4">
                  <p className="font-extrabold text-[#0B5FFF]">Essential Greetings</p>
                  <p className="mt-1 text-xs">
                    はじめまして (Nice to meet you) • いらっしゃいませ (Welcome) • おつかれさまです
                    (Thank you for your hard work)
                  </p>
                </div>
              </div>
            </div>
            <Button
              onClick={() => setGuidebookOpen(false)}
              className="h-11 w-full rounded-2xl bg-[#000000] font-bold text-white"
            >
              Back to Learning Path
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
