import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Diamond,
  Gem,
  Heart,
  Layers,
  LayoutList,
  Lock,
  Sparkles,
  Trophy,
  Volume2,
  XCircle,
  Zap,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { env } from '@/config/env';
import '@/styles/studioWorkspaceTheme.css';
import { useEconomyWallet } from '@/features/economy/economyShared';
import { SiteActivityTracker } from '@/features/activity/SiteActivityTracker';
import { useAuthStore } from '@/stores/auth.store';
import { loadFreeCoursePathLock } from '@/features/learning-guide/freeCoursePathLock';
import {
  markLocalPathNodeCompleted,
  type LearningPathRecord,
  type LearningPathSkipNode,
} from '@/features/learning-guide/learningPathShared';
import { recordQuestionTime } from '@/features/activity/siteActivity';

interface SkipPaperQuestion {
  id: string;
  structure?: string;
  prompt: string;
  japaneseText?: string;
  audioText?: string;
  imageDataUrl?: string;
  imageUrl?: string;
  options?: string[];
  correctOptionIndex?: number;
  correctBoolean?: boolean;
  modelAnswer?: string;
  wordLimit?: number;
  spokenStimulus?: 'LISTENING' | 'IMAGE';
  marks?: number;
  explanation?: string;
}

interface SkipPaper {
  id: string;
  title: string;
  paperType?: string;
  instructions?: string;
  durationMinutes: number;
  passingScore: number;
  xpReward: number;
  shuffleQuestions?: boolean;
  showAnswersAfterSubmit?: boolean;
  questions: SkipPaperQuestion[];
}

function shuffleList<T>(items: T[]): T[] {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = next[i];
    const swap = next[j];
    if (tmp !== undefined && swap !== undefined) {
      next[i] = swap;
      next[j] = tmp;
    }
  }
  return next;
}

function questionMarks(question: SkipPaperQuestion): number {
  return Math.max(1, Number(question.marks) || 1);
}

function normalizeParagraph(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

function isParagraphQuestion(question: SkipPaperQuestion, paperType?: string) {
  return (
    paperType === 'SPOKEN' ||
    paperType === 'WRITING' ||
    question.structure === 'SPOKEN' ||
    question.structure === 'WRITING'
  );
}

function spokenStimulusOf(question: SkipPaperQuestion): 'LISTENING' | 'IMAGE' {
  if (question.spokenStimulus === 'IMAGE' || question.spokenStimulus === 'LISTENING') {
    return question.spokenStimulus;
  }
  if ((question.imageDataUrl || question.imageUrl) && !(question.audioText ?? '').trim()) {
    return 'IMAGE';
  }
  return 'LISTENING';
}

function speakText(text: string) {
  if (!text.trim() || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = /[\u3040-\u30ff\u4e00-\u9faf]/.test(text) ? 'ja-JP' : 'en-US';
  utterance.rate = 0.92;
  window.speechSynthesis.speak(utterance);
}

function isQuestionCorrect(
  question: SkipPaperQuestion,
  answer: string | undefined,
  paperType?: string,
): boolean {
  if (answer == null || answer === '') return false;
  if (question.structure === 'TRUE_FALSE') {
    return String(question.correctBoolean) === answer;
  }
  if (isParagraphQuestion(question, paperType)) {
    const given = normalizeParagraph(answer);
    if (!given) return false;
    const expected = normalizeParagraph(question.modelAnswer ?? '');
    if (!expected) return given.split(' ').length >= 3 || given.length >= 12;
    return given === expected || given.includes(expected) || expected.includes(given);
  }
  if ((question.options ?? []).length > 0) {
    return Number(answer) === Number(question.correctOptionIndex ?? -1);
  }
  const expected = (
    question.modelAnswer ||
    question.options?.[question.correctOptionIndex ?? 0] ||
    ''
  )
    .trim()
    .toLowerCase();
  return expected.length > 0 && answer.trim().toLowerCase() === expected;
}

export function StudentSkipExamPage() {
  const { userId = '', subCategoryId = '', nodeId = '' } = useParams();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const uid = user?.id ?? userId;
  const { wallet } = useEconomyWallet(uid);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lockedMessage, setLockedMessage] = useState<string | null>(null);
  const [skipNode, setSkipNode] = useState<LearningPathSkipNode | null>(null);
  const [stepTitle, setStepTitle] = useState('');
  const [paper, setPaper] = useState<SkipPaper | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [viewMode, setViewMode] = useState<'all' | 'focus'>('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  const questionStartedAtRef = useRef<Record<string, number>>({});
  const examStartedAtRef = useRef(Date.now());
  const markQuestionStart = (questionId: string) => {
    if (!questionStartedAtRef.current[questionId]) {
      questionStartedAtRef.current[questionId] = Date.now();
    }
  };
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{
    scorePercent: number;
    passed: boolean;
    passingScore: number;
  } | null>(null);

  const guideUrl = `/${uid}/dashboard/guide?subCategoryId=${encodeURIComponent(subCategoryId)}`;

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        if (!uid || !subCategoryId || !nodeId) {
          throw new Error('Skip exam details are missing.');
        }
        const pathRes = await fetch(
          `${env.VITE_API_BASE_URL}/catalog/learning-paths?subCategoryIds=${encodeURIComponent(subCategoryId)}`,
          { cache: 'no-store' },
        );
        if (!pathRes.ok) throw new Error('Could not load this learning path.');
        const paths = (await pathRes.json()) as LearningPathRecord[];
        const path = paths.find((item) => item.subCategoryId === subCategoryId) ?? null;
        const node = path?.nodes.find((item) => item.id === nodeId) ?? null;
        if (!node?.skipNode?.paperId) {
          throw new Error('This step does not have a skip exam.');
        }

        const lock = await loadFreeCoursePathLock(uid, subCategoryId);
        const evaluated = lock.nodes.find((item) => item.id === nodeId);
        if (lock.sequentialRequired && evaluated && !evaluated.unlocked && !evaluated.completed) {
          if (!cancelled) {
            setLockedMessage(
              'Finish the earlier learning path steps before taking this skip exam.',
            );
            setLoading(false);
          }
          return;
        }

        const paperRes = await fetch(
          `${env.VITE_API_BASE_URL}/catalog/public-exam-papers/${encodeURIComponent(node.skipNode.paperId)}`,
          { cache: 'no-store' },
        );
        if (!paperRes.ok) throw new Error('Could not load the skip exam paper.');
        const loaded = (await paperRes.json()) as SkipPaper | null;
        if (!loaded?.id || !Array.isArray(loaded.questions) || loaded.questions.length === 0) {
          throw new Error('This skip exam paper is not ready yet.');
        }
        const withIds = loaded.questions.map((question, index) => ({
          ...question,
          id: question.id || `skip-q-${index + 1}`,
        }));
        const questions = loaded.shuffleQuestions ? shuffleList(withIds) : withIds;
        if (!cancelled) {
          setSkipNode(node.skipNode);
          setStepTitle(node.title);
          setPaper({ ...loaded, questions });
          setSecondsLeft(
            Math.max(1, loaded.durationMinutes || node.skipNode.durationMinutes || 30) * 60,
          );
          examStartedAtRef.current = Date.now();
          questionStartedAtRef.current = {};
        }
      } catch (err) {
        if (!cancelled)
          setError(err instanceof Error ? err.message : 'Could not open this skip exam.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [nodeId, subCategoryId, uid]);

  useEffect(() => {
    if (!paper || result || secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((current) => Math.max(0, current - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [paper, result, secondsLeft]);

  const unanswered = useMemo(() => {
    if (!paper) return 0;
    return paper.questions.filter((question) => !(answers[question.id] ?? '').trim()).length;
  }, [answers, paper]);

  const answeredCount = paper ? paper.questions.length - unanswered : 0;
  const progressPercent = paper
    ? Math.round((answeredCount / Math.max(1, paper.questions.length)) * 100)
    : 0;

  const submitExam = async () => {
    if (!paper || !skipNode || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const totalMarks = paper.questions.reduce(
        (sum, question) => sum + questionMarks(question),
        0,
      );
      const earned = paper.questions.reduce((sum, question) => {
        return (
          sum +
          (isQuestionCorrect(question, answers[question.id], paper.paperType)
            ? questionMarks(question)
            : 0)
        );
      }, 0);
      const scorePercent = totalMarks > 0 ? Math.round((earned / totalMarks) * 100) : 0;
      const now = Date.now();
      paper.questions.forEach((question) => {
        const started = questionStartedAtRef.current[question.id] ?? examStartedAtRef.current;
        recordQuestionTime({
          userId: uid,
          questionId: question.id,
          prompt: question.prompt,
          subCategoryId,
          timeMs: Math.max(0, now - started),
          correct: isQuestionCorrect(question, answers[question.id], paper.paperType),
          source: 'skip-exam',
        });
      });
      const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/learning-path-skips`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: uid,
          subCategoryId,
          nodeId,
          paperId: skipNode.paperId,
          scorePercent,
        }),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(text || 'Could not save this skip exam result.');
      }
      const saved = (await res.json()) as {
        passed?: boolean;
        passingScore?: number;
        scorePercent?: number;
      };
      const passed = Boolean(saved.passed);
      if (passed) {
        markLocalPathNodeCompleted(uid, nodeId, subCategoryId);
        const contentType = String((saved as { contentType?: string }).contentType ?? '');
        const levelNumber = Number((saved as { levelNumber?: number }).levelNumber) || 0;
        if (contentType === 'exam_level' && levelNumber > 0) {
          try {
            const key = `knowmili_completed_levels_${uid}_${subCategoryId}`;
            const prev = JSON.parse(localStorage.getItem(key) || '[]') as number[];
            localStorage.setItem(key, JSON.stringify(Array.from(new Set([...prev, levelNumber]))));
          } catch {
            // ignore storage errors
          }
        }
      }
      setResult({
        scorePercent: Number(saved.scorePercent) || scorePercent,
        passed,
        passingScore: Number(saved.passingScore) || paper.passingScore,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save this skip exam result.');
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    if (paper && !result && secondsLeft === 0 && !loading) {
      void submitExam();
    }
    // Auto-submit only when the timer reaches zero.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft]);

  const handleShellPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = (e.target as HTMLElement | null)?.closest?.(
      '.sw-tactile-card',
    ) as HTMLElement | null;
    if (!target) return;
    const rect = target.getBoundingClientRect();
    target.style.setProperty('--sw-mx', `${e.clientX - rect.left}px`);
    target.style.setProperty('--sw-my', `${e.clientY - rect.top}px`);
  };

  const handleSpeak = (id: string, text: string) => {
    setSpeakingId(id);
    speakText(text);
    window.setTimeout(() => setSpeakingId((curr) => (curr === id ? null : curr)), 1600);
  };

  const jumpToQuestion = (idx: number) => {
    setActiveIndex(idx);
    if (viewMode === 'all') {
      const el = document.getElementById(`skip-q-card-${idx}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  if (!user) {
    return (
      <Navigate
        to={`/login?redirect=${encodeURIComponent(`/${userId}/learning-path/skip/${subCategoryId}/${nodeId}`)}`}
        replace
      />
    );
  }

  if (loading) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-[#F1F2F6] p-6">
        <div className="flex flex-col items-center gap-3 rounded-[28px] bg-white px-8 py-7 shadow-lg">
          <div className="h-9 w-9 animate-spin rounded-full border-4 border-violet-200 border-t-[#111111]" />
          <p className="text-sm font-extrabold text-[#111111]">Preparing your Skip Exam Arena…</p>
        </div>
      </div>
    );
  }

  if (lockedMessage) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-[#F1F2F6] p-6">
        <div className="w-full max-w-lg rounded-[28px] border border-black/[0.06] bg-white p-8 text-center shadow-xl">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F4F4F7] text-neutral-600">
            <Lock className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-xl font-black text-[#111111]">Skip exam locked</h1>
          <p className="mt-2 text-sm text-neutral-500">{lockedMessage}</p>
          <Link
            to={guideUrl}
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#111111] px-5 py-2.5 text-xs font-bold text-white hover:bg-neutral-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to learning path
          </Link>
        </div>
      </div>
    );
  }

  if (error && !paper) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-[#F1F2F6] p-6">
        <div className="w-full max-w-lg rounded-[28px] border border-black/[0.06] bg-white p-8 text-center shadow-xl">
          <h1 className="text-xl font-black text-[#111111]">Skip exam unavailable</h1>
          <p className="mt-2 text-sm text-neutral-500">{error}</p>
          <Link
            to={guideUrl}
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#111111] px-5 py-2.5 text-xs font-bold text-white hover:bg-neutral-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to learning path
          </Link>
        </div>
      </div>
    );
  }

  if (!paper || !skipNode) return null;

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = String(secondsLeft % 60).padStart(2, '0');
  const isLowTime = secondsLeft > 0 && secondsLeft <= 120;

  const visibleQuestions =
    viewMode === 'focus'
      ? paper.questions[activeIndex]
        ? [{ question: paper.questions[activeIndex]!, index: activeIndex }]
        : []
      : paper.questions.map((question, index) => ({ question, index }));

  return (
    <div
      onPointerMove={handleShellPointerMove}
      className="studio-workspace-shell relative min-h-screen w-full overflow-x-hidden bg-[#F1F2F6] text-[#111111] antialiased"
    >
      {/* Subtle Animated Ambient Background Orbs */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-24 -left-24 h-80 w-80 animate-pulse rounded-full bg-violet-200/40 blur-3xl" />
        <div className="absolute top-1/3 -right-24 h-96 w-96 animate-pulse rounded-full bg-sky-200/35 blur-3xl" />
        <div className="absolute -bottom-24 left-1/3 h-80 w-80 animate-pulse rounded-full bg-pink-200/30 blur-3xl" />
      </div>

      {/* Full-Width Sticky Top Exam HUD Bar */}
      <header className="sticky top-0 z-30 w-full border-b border-black/[0.06] bg-white/85 px-4 py-3 backdrop-blur-md sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              to={guideUrl}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#F4F4F7] px-3.5 text-xs font-extrabold text-[#111111] transition hover:bg-black/10"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Learning Map</span>
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-violet-100 px-2.5 py-0.5 text-[10px] font-black tracking-wider text-violet-800 uppercase">
                  Skip Exam
                </span>
                <span className="hidden text-xs font-bold text-neutral-400 sm:inline">
                  Pass {paper.passingScore}% to skip {stepTitle}
                </span>
              </div>
              <h1 className="text-sm font-black tracking-tight text-[#111111] sm:text-base">
                {paper.title}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Live Essential Credits / Economy HUD (since public navbar is hidden) */}
            <div className="hidden items-center gap-1.5 rounded-full border border-black/[0.06] bg-[#F8F8FA] px-2.5 py-1 text-xs font-extrabold md:flex">
              <SiteActivityTracker />
              <span
                title="Hearts"
                className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-rose-600 shadow-2xs"
              >
                <Heart className="h-3.5 w-3.5 fill-rose-500 text-rose-500" />
                {wallet.hasUnlimitedHearts ? '∞' : wallet.hearts}
              </span>
              <span
                title="Credits / Diamonds"
                className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-violet-700 shadow-2xs"
              >
                <Diamond className="h-3.5 w-3.5 text-violet-500" />
                {wallet.subscription?.diamonds ?? 0}
              </span>
              <span
                title="Gems"
                className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-sky-700 shadow-2xs"
              >
                <Gem className="h-3.5 w-3.5 text-sky-500" />
                {wallet.gems}
              </span>
              <span
                title="Today's XP"
                className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-emerald-700 shadow-2xs"
              >
                <Zap className="h-3.5 w-3.5 fill-emerald-500 text-emerald-600" />
                {wallet.streak.todayXp} XP
              </span>
            </div>

            {/* Focus / All Questions Segmented Switcher */}
            {!result && (
              <div className="flex items-center gap-1 rounded-full bg-[#F4F4F7] p-1">
                <button
                  type="button"
                  onClick={() => setViewMode('all')}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                    viewMode === 'all'
                      ? 'bg-white text-[#111111] shadow-xs'
                      : 'text-neutral-500 hover:text-[#111111]'
                  }`}
                >
                  <LayoutList className="h-3.5 w-3.5" />
                  <span>All</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('focus')}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                    viewMode === 'focus'
                      ? 'bg-white text-[#111111] shadow-xs'
                      : 'text-neutral-500 hover:text-[#111111]'
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>Focus 1-by-1</span>
                </button>
              </div>
            )}

            {/* Animated Live Countdown Timer Pill */}
            <div
              className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-black shadow-2xs transition ${
                isLowTime
                  ? 'animate-pulse bg-rose-500 text-white'
                  : 'border border-black/[0.06] bg-white text-[#111111]'
              }`}
            >
              <Clock3 className="h-3.5 w-3.5" />
              <span>
                {minutes}:{seconds}
              </span>
            </div>

            <div className="hidden h-9 items-center gap-1.5 rounded-full bg-[#111111] px-3.5 text-xs font-extrabold text-white sm:inline-flex">
              <span>
                {answeredCount}/{paper.questions.length}
              </span>
              <span className="text-white/60">({progressPercent}%)</span>
            </div>
          </div>
        </div>

        {/* Live Animated Progress Track */}
        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-black/[0.06]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-violet-600 via-pink-500 to-amber-400 transition-all duration-500 ease-out"
            style={{ width: `${Math.max(2, progressPercent)}%` }}
          />
        </div>
      </header>

      {/* Full-Width Main Workspace */}
      <main className="relative z-10 w-full px-4 py-6 sm:px-8">
        {result ? (
          <div className="mx-auto max-w-2xl">
            <div className="sw-tactile-card rounded-[32px] border border-black/[0.06] bg-white p-8 text-center shadow-2xl">
              <div
                className={`mx-auto flex h-20 w-20 items-center justify-center rounded-3xl shadow-lg ${
                  result.passed
                    ? 'animate-bounce bg-gradient-to-br from-emerald-400 to-teal-500 text-white'
                    : 'bg-rose-50 text-rose-500'
                }`}
              >
                {result.passed ? (
                  <Trophy className="h-10 w-10" />
                ) : (
                  <XCircle className="h-10 w-10" />
                )}
              </div>

              <span
                className={`mt-5 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-black uppercase ${
                  result.passed ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {result.passed ? 'Level Skipped Successfully!' : 'Keep Practicing'}
              </span>

              <h2 className="mt-3 text-2xl font-black tracking-tight text-[#111111] sm:text-3xl">
                {result.passed ? 'Passed. Level done by skip exam.' : 'Pass mark not reached'}
              </h2>

              <div className="mx-auto mt-5 flex max-w-sm items-center justify-center gap-4 rounded-2xl bg-[#F8F8FA] p-4">
                <div>
                  <p className="text-[10px] font-bold tracking-wider text-neutral-400 uppercase">
                    Your Score
                  </p>
                  <p className="text-3xl font-black text-[#111111]">{result.scorePercent}%</p>
                </div>
                <div className="h-10 w-px bg-black/10" />
                <div>
                  <p className="text-[10px] font-bold tracking-wider text-neutral-400 uppercase">
                    Pass Mark
                  </p>
                  <p className="text-3xl font-black text-violet-600">{result.passingScore}%</p>
                </div>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-neutral-500">
                {result.passed
                  ? 'This level is done by skip exam. You can continue to the next learning path step.'
                  : 'You can try the skip exam again, or complete the level itself.'}
              </p>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <Button
                  type="button"
                  onClick={() => navigate(guideUrl)}
                  className="h-11 rounded-full bg-[#111111] px-6 text-xs font-extrabold text-white shadow-sm hover:bg-neutral-800"
                >
                  Back to learning path
                </Button>
                {!result.passed && (
                  <Button
                    type="button"
                    onClick={() => {
                      setResult(null);
                      setAnswers({});
                      setActiveIndex(0);
                      setSecondsLeft(Math.max(1, paper.durationMinutes) * 60);
                    }}
                    className="h-11 rounded-full bg-[#F4F4F7] px-6 text-xs font-extrabold text-[#111111] hover:bg-black/10"
                  >
                    Try again
                  </Button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="grid w-full gap-6 lg:grid-cols-12">
            {/* LEFT / MAIN FULL-WIDTH QUESTION STREAM */}
            <div className="space-y-5 lg:col-span-8 xl:col-span-9">
              {paper.instructions && (
                <div className="sw-iridescent-card flex items-center gap-3 rounded-[22px] px-5 py-3.5 text-xs font-bold text-[#111111] sm:text-sm">
                  <Sparkles className="h-4 w-4 shrink-0 text-violet-700" />
                  <span>{paper.instructions}</span>
                </div>
              )}

              {visibleQuestions.map(({ question, index }) => {
                const isAnswered = Boolean((answers[question.id] ?? '').trim());
                return (
                  <div
                    key={question.id}
                    id={`skip-q-card-${index}`}
                    className={`sw-tactile-card rounded-[26px] border bg-white p-5 transition sm:p-7 ${
                      isAnswered ? 'border-emerald-300/80' : 'border-black/[0.06]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F4F7] px-3 py-1 text-[11px] font-extrabold tracking-wider text-neutral-600 uppercase">
                        Question {index + 1} of {paper.questions.length}
                      </span>
                      {isAnswered && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-extrabold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Answered
                        </span>
                      )}
                    </div>

                    <h2 className="mt-3 text-base font-black text-[#111111] sm:text-lg">
                      {question.prompt}
                    </h2>

                    {isParagraphQuestion(question, paper.paperType) && (
                      <p className="mt-2 text-xs font-semibold text-neutral-500">
                        {paper.paperType === 'SPOKEN' || question.structure === 'SPOKEN'
                          ? spokenStimulusOf(question) === 'IMAGE'
                            ? 'Look at the image, then write your answer as a paragraph.'
                            : 'Listen, then write your answer as a paragraph.'
                          : 'Write your answer as a paragraph.'}
                      </p>
                    )}

                    {question.japaneseText && (
                      <p className="mt-2.5 rounded-2xl bg-[#F8F8FA] px-4 py-3 text-lg font-bold text-[#111111]">
                        {question.japaneseText}
                      </p>
                    )}

                    {isParagraphQuestion(question, paper.paperType) &&
                      (paper.paperType === 'SPOKEN' || question.structure === 'SPOKEN') &&
                      spokenStimulusOf(question) === 'LISTENING' && (
                        <button
                          type="button"
                          onClick={() =>
                            handleSpeak(
                              question.id,
                              question.audioText || question.japaneseText || question.prompt,
                            )
                          }
                          className={`mt-3 inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-extrabold transition ${
                            speakingId === question.id
                              ? 'scale-105 bg-violet-600 text-white shadow-md'
                              : 'bg-sky-50 text-sky-700 hover:bg-sky-100'
                          }`}
                        >
                          <Volume2
                            className={`h-4 w-4 ${speakingId === question.id ? 'animate-bounce' : ''}`}
                          />
                          <span>Tap to Listen</span>
                        </button>
                      )}

                    {(question.imageDataUrl || question.imageUrl) &&
                      (!(paper.paperType === 'SPOKEN' || question.structure === 'SPOKEN') ||
                        spokenStimulusOf(question) === 'IMAGE') && (
                        <img
                          src={question.imageDataUrl || question.imageUrl}
                          alt={
                            isParagraphQuestion(question, paper.paperType)
                              ? `Question scene for question ${index + 1}`
                              : `Listening scene for question ${index + 1}`
                          }
                          className="mt-3 max-h-[420px] w-full rounded-2xl border border-black/[0.06] bg-[#F8F8FA] object-contain"
                        />
                      )}

                    {!isParagraphQuestion(question, paper.paperType) &&
                      (question.structure === 'LISTENING' || question.audioText) && (
                        <button
                          type="button"
                          onClick={() =>
                            handleSpeak(
                              question.id,
                              question.audioText || question.japaneseText || '',
                            )
                          }
                          className={`mt-3 inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-extrabold transition ${
                            speakingId === question.id
                              ? 'scale-105 bg-violet-600 text-white shadow-md'
                              : 'bg-sky-50 text-sky-700 hover:bg-sky-100'
                          }`}
                        >
                          <Volume2
                            className={`h-4 w-4 ${speakingId === question.id ? 'animate-bounce' : ''}`}
                          />
                          <span>Tap to Listen</span>
                        </button>
                      )}

                    {/* Answer Options Grid */}
                    <div className="mt-4">
                      {question.structure === 'TRUE_FALSE' ? (
                        <div className="grid gap-2.5 sm:grid-cols-2">
                          {['true', 'false'].map((value) => {
                            const selected = answers[question.id] === value;
                            return (
                              <button
                                key={value}
                                type="button"
                                onClick={() => {
                                  markQuestionStart(question.id);
                                  setAnswers((current) => ({ ...current, [question.id]: value }));
                                }}
                                className={`flex items-center justify-between rounded-2xl border px-4 py-3.5 text-left text-sm font-extrabold transition-all active:scale-[0.98] ${
                                  selected
                                    ? 'border-[#111111] bg-[#111111] text-white shadow-md'
                                    : 'border-black/[0.06] bg-[#F8F8FA] text-[#111111] hover:border-black/20 hover:bg-white'
                                }`}
                              >
                                <span>{value === 'true' ? 'True' : 'False'}</span>
                                {selected && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
                              </button>
                            );
                          })}
                        </div>
                      ) : isParagraphQuestion(question, paper.paperType) ? (
                        <div>
                          <textarea
                            value={answers[question.id] ?? ''}
                            onChange={(event) => {
                              markQuestionStart(question.id);
                              setAnswers((current) => ({
                                ...current,
                                [question.id]: event.target.value,
                              }));
                            }}
                            rows={6}
                            className="w-full rounded-2xl border border-black/[0.08] bg-[#F8F8FA] px-4 py-3 text-sm font-semibold text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
                            placeholder="Write your answer as a paragraph"
                          />
                          <p className="mt-1.5 text-[11px] font-semibold text-neutral-500">
                            {(answers[question.id] ?? '').trim()
                              ? `${(answers[question.id] ?? '').trim().split(/\s+/).length} words`
                              : 'Write a paragraph'}
                            {question.wordLimit ? ` · up to ${question.wordLimit} words` : ''}
                          </p>
                        </div>
                      ) : question.structure === 'LISTENING' ||
                        (question.options ?? []).length > 0 ? (
                        <div className="grid gap-2.5 sm:grid-cols-2">
                          {(question.options ?? []).map((option, optionIndex) => {
                            const selected = answers[question.id] === String(optionIndex);
                            const letter = String.fromCharCode(65 + optionIndex);
                            return (
                              <button
                                key={`${question.id}-${optionIndex}`}
                                type="button"
                                onClick={() => {
                                  markQuestionStart(question.id);
                                  setAnswers((current) => ({
                                    ...current,
                                    [question.id]: String(optionIndex),
                                  }));
                                }}
                                className={`group flex items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 text-left text-sm font-bold transition-all active:scale-[0.98] ${
                                  selected
                                    ? 'border-[#111111] bg-[#111111] text-white shadow-md'
                                    : 'border-black/[0.06] bg-[#F8F8FA] text-[#111111] hover:border-black/20 hover:bg-white'
                                }`}
                              >
                                <span className="flex items-center gap-3">
                                  <span
                                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl text-xs font-black ${
                                      selected
                                        ? 'bg-white/20 text-white'
                                        : 'bg-white text-neutral-500 shadow-2xs group-hover:text-[#111111]'
                                    }`}
                                  >
                                    {letter}
                                  </span>
                                  <span>{option}</span>
                                </span>
                                {selected && (
                                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <input
                          value={answers[question.id] ?? ''}
                          onChange={(event) => {
                            markQuestionStart(question.id);
                            setAnswers((current) => ({
                              ...current,
                              [question.id]: event.target.value,
                            }));
                          }}
                          className="h-12 w-full rounded-2xl border border-black/[0.08] bg-[#F8F8FA] px-4 text-sm font-semibold text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
                          placeholder="Type your answer"
                        />
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Focus Mode Prev / Next Navigation Bar */}
              {viewMode === 'focus' && (
                <div className="flex items-center justify-between gap-3 rounded-[24px] border border-black/[0.06] bg-white p-4 shadow-sm">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={activeIndex === 0}
                    onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
                    className="rounded-full px-5 text-xs font-extrabold"
                  >
                    <ChevronLeft className="mr-1 h-4 w-4" />
                    Previous
                  </Button>
                  <span className="text-xs font-black text-neutral-500">
                    {activeIndex + 1} / {paper.questions.length}
                  </span>
                  <Button
                    type="button"
                    disabled={activeIndex >= paper.questions.length - 1}
                    onClick={() =>
                      setActiveIndex((i) => Math.min(paper.questions.length - 1, i + 1))
                    }
                    className="rounded-full bg-[#111111] px-5 text-xs font-extrabold text-white hover:bg-neutral-800"
                  >
                    Next
                    <ChevronRight className="ml-1 h-4 w-4" />
                  </Button>
                </div>
              )}

              {error && (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">
                  {error}
                </div>
              )}

              {/* Bottom Submit Bar (Mobile & Desktop) */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[26px] border border-black/[0.06] bg-white p-5 shadow-sm">
                <p className="text-xs font-extrabold text-neutral-600">
                  {unanswered === 0
                    ? 'All questions answered! Ready to submit.'
                    : `${unanswered} question${unanswered === 1 ? '' : 's'} remaining.`}
                </p>
                <Button
                  type="button"
                  disabled={submitting || unanswered > 0}
                  onClick={() => void submitExam()}
                  className="h-11 rounded-full bg-[#111111] px-6 text-xs font-extrabold text-white shadow-sm hover:bg-neutral-800 disabled:opacity-45"
                >
                  {submitting ? 'Checking…' : 'Submit skip exam'}
                </Button>
              </div>
            </div>

            {/* RIGHT STICKY QUESTION NAVIGATOR PALETTE */}
            <aside className="lg:col-span-4 xl:col-span-3">
              <div className="sticky top-28 space-y-4">
                <div className="sw-tactile-card rounded-[26px] border border-black/[0.06] bg-white p-5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs font-extrabold tracking-wider text-[#111111] uppercase">
                      Question Navigator
                    </h2>
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-black text-emerald-700">
                      {answeredCount}/{paper.questions.length}
                    </span>
                  </div>

                  <div className="mt-4 grid max-h-[340px] grid-cols-6 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-8 lg:grid-cols-5 xl:grid-cols-6">
                    {paper.questions.map((q, idx) => {
                      const done = Boolean((answers[q.id] ?? '').trim());
                      const isCurr = viewMode === 'focus' && activeIndex === idx;
                      return (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => jumpToQuestion(idx)}
                          className={`flex h-9 items-center justify-center rounded-xl text-xs font-black transition active:scale-95 ${
                            isCurr
                              ? 'bg-[#111111] text-white ring-2 ring-violet-400'
                              : done
                                ? 'bg-emerald-500 text-white shadow-2xs hover:bg-emerald-600'
                                : 'bg-[#F4F4F7] text-neutral-600 hover:bg-black/10 hover:text-[#111111]'
                          }`}
                        >
                          {idx + 1}
                        </button>
                      );
                    })}
                  </div>

                  <Button
                    type="button"
                    disabled={submitting || unanswered > 0}
                    onClick={() => void submitExam()}
                    className="mt-5 h-10 w-full rounded-full bg-[#111111] text-xs font-extrabold text-white shadow-sm hover:bg-neutral-800 disabled:opacity-45"
                  >
                    {submitting ? 'Checking…' : 'Submit skip exam'}
                  </Button>
                </div>
              </div>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
