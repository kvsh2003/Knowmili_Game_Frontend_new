import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Flame,
  Gem,
  Headphones,
  Heart,
  Lock,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ExamAdGate } from '@/features/marketing/marketingShared';
import { formatStudyTime, localDayKey } from '@/features/courses/studyTime';
import { env } from '@/config/env';
import { HeartsGemShopModal } from '@/features/economy/HeartsGemShopModal';
import {
  deductEconomyHeart,
  formatCountdownMmSs,
  rewardEconomyGems,
  spendQuestionDiamonds,
  useEconomyWallet,
  type UserEconomyWallet,
} from '@/features/economy/economyShared';
import { useAuthStore } from '@/stores/auth.store';
import { useFreeCoursePathLock } from '@/features/learning-guide/freeCoursePathLock';
import { LearningPathLockScreen } from '@/features/learning-guide/LearningPathLockScreen';
import { SkipExamOfferDialog } from '@/features/learning-guide/SkipExamOfferDialog';
import { useSkipExamOffer } from '@/features/learning-guide/useSkipExamOffer';
import { recordQuestionTime } from '@/features/activity/siteActivity';
import {
  pathStepCompletionLabel,
  readPassedSkipNodeIds,
} from '@/features/learning-guide/learningPathShared';

type QuestionStructure =
  | 'MULTIPLE_CHOICE'
  | 'LISTENING'
  | 'SENTENCE_BUILDER'
  | 'FILL_BLANK'
  | 'MATCHING_PAIRS'
  | 'TRUE_FALSE';

type TheoryBlock =
  | {
      id: string;
      type: 'paragraph';
      heading?: string;
      text: string;
    }
  | {
      id: string;
      type: 'table';
      title?: string;
      headers: string[];
      rows: string[][];
    }
  | {
      id: string;
      type: 'callout';
      label?: string;
      text: string;
    };

interface QuestionTheory {
  title?: string;
  summary?: string;
  blocks?: TheoryBlock[];
}

interface ExamQuestion {
  id: string;
  structure: QuestionStructure;
  prompt: string;
  japaneseText?: string;
  audioText?: string;
  imageDataUrl?: string;
  imageUrl?: string;
  options: string[];
  correctOptionIndex: number;
  wordTiles: string[];
  correctSentenceOrder: string[];
  pairs: Array<{ left: string; right: string }>;
  correctBoolean: boolean;
  explanation?: string;
  explanationFontSize?: number;
  theory?: QuestionTheory;
}

interface PublishedExamLevel {
  id: string;
  subCategoryId: string;
  subCategoryTitle: string;
  categoryPageRoute: string;
  examPath: string;
  levelNumber: number;
  levelTitle: string;
  xpReward: number;
  questions: ExamQuestion[];
}

interface LevelProgressStat {
  levelNumber: number;
  questionCount: number;
  questionsDone: number;
  repracticeCount: number;
}

function speakJapanese(text: string) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'ja-JP';
  utterance.rate = 0.92;
  window.speechSynthesis.speak(utterance);
}

function shuffleArray<T>(items: T[], seed: string): T[] {
  const arr = [...items];
  if (arr.length <= 1) return arr;
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  for (let i = arr.length - 1; i > 0; i -= 1) {
    hash = (hash * 1664525 + 1013904223) | 0;
    const j = Math.abs(hash) % (i + 1);
    const tmp = arr[i];
    const swap = arr[j];
    if (tmp !== undefined && swap !== undefined) {
      arr[i] = swap;
      arr[j] = tmp;
    }
  }
  if (arr.every((val, idx) => val === items[idx])) {
    const first = arr.shift();
    if (first !== undefined) arr.push(first);
  }
  return arr;
}

function hasQuestionTheory(question: ExamQuestion | null | undefined): boolean {
  const theory = question?.theory;
  if (!theory) return false;
  return Boolean(
    theory.title?.trim() ||
      theory.summary?.trim() ||
      (Array.isArray(theory.blocks) && theory.blocks.length > 0),
  );
}

function TheoryDocumentCard({
  theory,
  fallbackText,
}: {
  theory?: QuestionTheory;
  fallbackText?: string;
}) {
  const hasContent =
    theory &&
    (Boolean(theory.title?.trim()) ||
      Boolean(theory.summary?.trim()) ||
      (theory.blocks?.length ?? 0) > 0);
  if (!hasContent) {
    return (
      <div className="space-y-2 rounded-2xl border border-slate-200 bg-[#F6FDE8] p-5">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#000000]">
          <BookOpen className="h-3.5 w-3.5" />
          Theory Guide
        </div>
        <p className="text-xs leading-relaxed text-slate-700">
          {fallbackText || 'Review this question carefully and try again.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-[#F6FDE8]/75 p-5">
      <div>
        <div className="inline-flex items-center gap-1.5 rounded-full bg-black px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#ADFF2F]">
          <BookOpen className="h-3.5 w-3.5" />
          Theory Guide
        </div>
        {theory.title && (
          <h3 className="mt-2.5 text-lg font-extrabold text-[#11183C]">{theory.title}</h3>
        )}
        {theory.summary && (
          <p className="mt-1 text-xs leading-relaxed text-[#5A6282] sm:text-sm">{theory.summary}</p>
        )}
      </div>

      {(theory.blocks ?? []).map((block) => {
        if (block.type === 'paragraph') {
          return (
            <div
              key={block.id}
              className="space-y-1.5 rounded-2xl border border-slate-200/70 bg-white p-4"
            >
              {block.heading && (
                <h4 className="text-sm font-extrabold text-[#11183C]">{block.heading}</h4>
              )}
              <p className="whitespace-pre-line text-xs leading-relaxed text-slate-700 sm:text-sm">
                {block.text}
              </p>
            </div>
          );
        }
        if (block.type === 'callout') {
          return (
            <div
              key={block.id}
              className="space-y-1 rounded-2xl border border-[#58CC02]/40 bg-white p-4 shadow-2xs"
            >
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#2E7D1B]">
                {block.label || 'Key Tip'}
              </p>
              <p className="whitespace-pre-line text-xs font-semibold text-[#11183C] sm:text-sm">
                {block.text}
              </p>
            </div>
          );
        }
        return (
          <div key={block.id} className="space-y-2">
            {block.title && (
              <h4 className="text-xs font-extrabold uppercase tracking-wide text-[#11183C]">
                {block.title}
              </h4>
            )}
            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-[#ADFF2F] text-[#11183C]">
                  <tr>
                    {block.headers.map((h, i) => (
                      <th key={i} className="px-3.5 py-2.5 font-extrabold">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {block.rows.map((row, rIdx) => (
                    <tr key={rIdx}>
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="px-3.5 py-2.5 text-slate-700">
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function CourseClock({
  userId,
  subCategoryId,
  finished,
}: {
  userId: string;
  subCategoryId: string;
  finished: boolean;
}) {
  const finishedRef = useRef(finished);
  finishedRef.current = finished;
  const [tick, setTick] = useState(0);
  const [clock, setClock] = useState<{
    courseSpanMs: number;
    todayMs: number;
    courseFinishedAt: string | null;
    receivedAt: number;
  } | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setTick((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!userId || !subCategoryId) return;
    let stopped = false;
    const post = (action: 'enter' | 'leave' | 'heartbeat', keepalive = false) =>
      fetch(`${env.VITE_API_BASE_URL}/catalog/course-time`, {
        method: 'POST',
        keepalive,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          subCategoryId,
          action,
          dayKey: localDayKey(),
          finished: finishedRef.current,
        }),
      })
        .then(async (res) => (res.ok ? ((await res.json()) as {
          courseSpanMs: number;
          todayMs: number;
          courseFinishedAt: string | null;
        }) : null))
        .then((body) => {
          if (!stopped && body && action !== 'leave') {
            setClock({
              courseSpanMs: body.courseSpanMs,
              todayMs: body.todayMs,
              courseFinishedAt: body.courseFinishedAt,
              receivedAt: Date.now(),
            });
          }
        })
        .catch(() => undefined);

    void post('enter');
    const beat = window.setInterval(() => void post('heartbeat'), 15000);
    const leave = () => {
      void post('leave', true);
    };
    window.addEventListener('pagehide', leave);
    return () => {
      stopped = true;
      window.clearInterval(beat);
      window.removeEventListener('pagehide', leave);
      void post('leave', true);
    };
  }, [subCategoryId, userId]);

  const extra = clock && !clock.courseFinishedAt ? Date.now() - clock.receivedAt : 0;
  const courseMs = (clock?.courseSpanMs ?? 0) + extra;
  const todayMs = (clock?.todayMs ?? 0) + (clock ? Date.now() - clock.receivedAt : 0);
  void tick;

  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <div className="rounded-2xl bg-black px-4 py-3 text-white">
        <p className="text-[11px] font-extrabold tracking-wide text-[#ADFF2F]">COURSE TIME</p>
        <p className="mt-1 font-mono text-2xl font-black">{formatStudyTime(courseMs)}</p>
        <p className="text-[11px] text-white/60">
          {clock?.courseFinishedAt ? 'Stopped when the course was finished' : 'Running from the moment this course started'}
        </p>
      </div>
      <div className="rounded-2xl bg-white px-4 py-3 shadow-sm">
        <p className="text-[11px] font-extrabold tracking-wide text-slate-500">TODAY IN THIS COURSE</p>
        <p className="mt-1 font-mono text-2xl font-black text-[#11183C]">{formatStudyTime(todayMs)}</p>
        <p className="text-[11px] text-slate-500">From when you entered until you leave, counted every day</p>
      </div>
    </div>
  );
}

export function StudentExamPage() {
  const { subCategoryId = '' } = useParams();
  const [searchParams] = useSearchParams();
  const requestedLevel = Number(searchParams.get('level') ?? '0');
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const storageUserId = user?.id ?? '';

  const { data: courseAccess, isError: accessError } = useQuery({
    queryKey: ['free-course-access', storageUserId],
    enabled: Boolean(storageUserId),
    queryFn: async () => {
      const res = await fetch(
        `${env.VITE_API_BASE_URL}/catalog/course-access?userId=${encodeURIComponent(storageUserId)}`,
        { cache: 'no-store' },
      );
      if (!res.ok) throw new Error('Failed to load course access');
      return (await res.json()) as {
        planId: string;
        unlimitedCourses: boolean;
        freeCourseId: string | null;
        freeCourseTitle: string | null;
        subscribedCourseIds: string[];
        durations?: Array<{
          subCategoryId: string;
          label: string;
          months: number;
          pace: string;
          expiresAt: string | null;
        }>;
        dailyGemGift: { enabled: boolean; amount: number; claimedToday: boolean };
      };
    },
  });
  const courseAllowed =
    accessError ||
    Boolean(
      courseAccess &&
        (courseAccess.unlimitedCourses ||
          courseAccess.subscribedCourseIds.includes(subCategoryId) ||
          !courseAccess.freeCourseId ||
          courseAccess.freeCourseId === subCategoryId),
    );
  const purchasedDuration = courseAccess?.durations?.find((item) => item.subCategoryId === subCategoryId) ?? null;

  type DailyPracticeRewardState = {
    enabled: boolean;
    monthKey: string;
    days: Array<{
      day: number;
      rewardType: 'GEMS' | 'DIAMONDS' | 'XP' | 'HEARTS';
      amount: number;
      status: 'CLAIMED' | 'AVAILABLE' | 'COOLDOWN' | 'LOCKED';
      claimedAt: string | null;
    }>;
    nextDay: number | null;
    canClaimNow: boolean;
    cooldownRemainingSeconds: number;
    nextUnlockAt: string | null;
    claimedCount: number;
    totalDays: number;
  };

  const { data: practiceRewards, refetch: refetchPracticeRewards } =
    useQuery<DailyPracticeRewardState>({
      queryKey: ['daily-practice-rewards', storageUserId],
      enabled: Boolean(courseAllowed && storageUserId && storageUserId !== 'guest'),
      queryFn: async () => {
        const res = await fetch(
          `${env.VITE_API_BASE_URL}/catalog/daily-practice-rewards?userId=${encodeURIComponent(storageUserId)}`,
          { cache: 'no-store' },
        );
        if (!res.ok) throw new Error('Could not load practice rewards');
        return (await res.json()) as DailyPracticeRewardState;
      },
    });

  const [rewardCooldownSec, setRewardCooldownSec] = useState(0);
  useEffect(() => {
    setRewardCooldownSec(practiceRewards?.cooldownRemainingSeconds ?? 0);
  }, [practiceRewards?.cooldownRemainingSeconds]);

  useEffect(() => {
    if (rewardCooldownSec <= 0) return;
    const timer = window.setInterval(() => {
      setRewardCooldownSec((prev) => {
        if (prev <= 1) {
          void refetchPracticeRewards();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [rewardCooldownSec, refetchPracticeRewards]);

  const formatCooldownHms = (totalSec: number) => {
    const s = Math.max(0, Math.floor(totalSec));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  };

  const dailyGiftAvailable = Boolean(courseAllowed && practiceRewards?.enabled);

  const { data: pathLock } = useFreeCoursePathLock(storageUserId, subCategoryId);
  const pathLockPending = Boolean(storageUserId && subCategoryId) && !pathLock;

  const { data: courseLevelsSeparate = false } = useQuery({
    queryKey: ['course-subscription-access', storageUserId, subCategoryId],
    enabled: Boolean(storageUserId && subCategoryId),
    queryFn: async () => {
      const res = await fetch(
        `${env.VITE_API_BASE_URL}/catalog/course-subscriptions?userId=${encodeURIComponent(storageUserId)}`,
        { cache: 'no-store' },
      );
      if (!res.ok) return false;
      const body = (await res.json()) as { items?: Array<{ subCategoryId?: string }> };
      return (body.items ?? []).some((item) => item.subCategoryId === subCategoryId);
    },
  });

  const { data: levels = [], isLoading } = useQuery<PublishedExamLevel[]>({
    queryKey: ['catalog-exam-levels', subCategoryId],
    queryFn: async () => {
      const res = await fetch(
        `${env.VITE_API_BASE_URL}/catalog/exam-levels?subCategoryId=${encodeURIComponent(subCategoryId)}`,
      );
      if (!res.ok) throw new Error('Failed to load exam levels');
      return (await res.json()) as PublishedExamLevel[];
    },
    enabled: Boolean(subCategoryId && user),
  });

  const { data: savedCourse, isFetched: savedCourseFetched } = useQuery<{
    completedLevelNumbers?: number[];
    lastLevelNumber?: number;
    levelProgress?: LevelProgressStat[];
    xpEarned?: number;
  } | null>({
    queryKey: ['exam-course-progress', storageUserId, subCategoryId],
    enabled: Boolean(storageUserId && subCategoryId),
    queryFn: async () => {
      const res = await fetch(
        `${env.VITE_API_BASE_URL}/catalog/user-courses?userId=${encodeURIComponent(storageUserId)}`,
        { cache: 'no-store' },
      );
      if (!res.ok) return null;
      const list = (await res.json()) as Array<{
        subCategoryId: string;
        completedLevelNumbers?: number[];
        lastLevelNumber?: number;
        levelProgress?: LevelProgressStat[];
        xpEarned?: number;
      }>;
      return list.find((item) => item.subCategoryId === subCategoryId) ?? null;
    },
  });

  const [activeLevelIdx, setActiveLevelIdx] = useState(0);
  const [phase, setPhase] = useState<'main' | 'theory_review' | 'blind_retry'>('main');
  const [guidedStep, setGuidedStep] = useState<'read_theory' | 'answer'>('read_theory');
  const [queueIds, setQueueIds] = useState<string[]>([]);
  const [wrongIds, setWrongIds] = useState<string[]>([]);
  const [completedLevelNums, setCompletedLevelNums] = useState<number[]>(() => {
    try {
      const userKey = `knowmili_completed_levels_${storageUserId}_${subCategoryId}`;
      const raw =
        localStorage.getItem(userKey) ??
        localStorage.getItem(`knowmili_completed_levels_${subCategoryId}`);
      return raw ? (JSON.parse(raw) as number[]) : [];
    } catch {
      return [];
    }
  });
  const [questionIdx, setQuestionIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | boolean | null>(null);
  const [pickedTiles, setPickedTiles] = useState<string[]>([]);
  const [matchedPairs, setMatchedPairs] = useState<Record<number, string>>({});
  const [checkedResult, setCheckedResult] = useState<'correct' | 'wrong' | null>(null);
  const [xp, setXp] = useState(0);
  const [levelCompleted, setLevelCompleted] = useState(false);
  const [hadAnyMistakeInLevel, setHadAnyMistakeInLevel] = useState(false);
  const [lastEarnedGems, setLastEarnedGems] = useState(0);
  const [lastEarnedHearts, setLastEarnedHearts] = useState(0);
  const [levelStats, setLevelStats] = useState<LevelProgressStat[]>([]);
  const [progressReady, setProgressReady] = useState(false);
  const [lastLevelRestored, setLastLevelRestored] = useState(false);
  const resumedLevelKeyRef = useRef('');
  const [repracticeSaved, setRepracticeSaved] = useState(false);
  const [shopModalOpen, setShopModalOpen] = useState(false);
  const [diamondNotice, setDiamondNotice] = useState<string | null>(null);
  const [mistakeReplaySplashCount, setMistakeReplaySplashCount] = useState<number | null>(null);
  const [attemptNonce, setAttemptNonce] = useState(0);
  const [giftOpen, setGiftOpen] = useState(false);
  const rewardAutoOpenedRef = useRef(false);
  useEffect(() => {
    if (rewardAutoOpenedRef.current) return;
    if (practiceRewards?.enabled && practiceRewards.canClaimNow) {
      rewardAutoOpenedRef.current = true;
      setGiftOpen(true);
    }
  }, [practiceRewards?.enabled, practiceRewards?.canClaimNow]);
  const [claimingGift, setClaimingGift] = useState(false);
  const [giftNote, setGiftNote] = useState<string | null>(null);
  const [theoryPopupOpen, setTheoryPopupOpen] = useState(false);
  const [theoryPopupSource, setTheoryPopupSource] = useState<'auto' | 'manual'>('auto');
  const {
    wallet: economyWallet,
    countdownSeconds,
    isLoaded: isWalletLoaded,
    applyWallet,
  } = useEconomyWallet(storageUserId);

  const navigate = useNavigate();
  const activeLevel = levels[activeLevelIdx] ?? null;
  const allQuestions = useMemo(() => activeLevel?.questions ?? [], [activeLevel]);
  const skipOffer = useSkipExamOffer({
    userId: storageUserId,
    subCategoryId,
    levelNumber: activeLevel?.levelNumber,
    alreadyCompleted: Boolean(
      activeLevel && completedLevelNums.includes(activeLevel.levelNumber),
    ),
    enabled: Boolean(storageUserId && subCategoryId && activeLevel),
  });
  const skippedNodeIds = useMemo(() => readPassedSkipNodeIds(skipOffer.skips), [skipOffer.skips]);

  const isLevelUnlocked = (idx: number) => {
    if (courseLevelsSeparate) return true;
    if (pathLock?.sequentialRequired && pathLock.path) {
      return pathLock.isExamLevelUnlocked(levels[idx]?.levelNumber ?? 0);
    }
    return idx === 0 || completedLevelNums.includes(levels[idx - 1]?.levelNumber ?? -1);
  };

  useEffect(() => {
    if (!requestedLevel || levels.length === 0 || pathLockPending) return;
    const idx = levels.findIndex((l) => l.levelNumber === requestedLevel);
    if (idx >= 0 && isLevelUnlocked(idx)) {
      setActiveLevelIdx(idx);
    }
  }, [completedLevelNums, courseLevelsSeparate, levels, pathLock, pathLockPending, requestedLevel]);

  useEffect(() => {
    if (!savedCourseFetched || progressReady) return;
    if (savedCourse) {
      const savedDone = savedCourse.completedLevelNumbers ?? [];
      if (savedDone.length > 0) {
        setCompletedLevelNums((prev) => Array.from(new Set([...prev, ...savedDone])));
      }
      if (savedCourse.levelProgress && savedCourse.levelProgress.length > 0) {
        setLevelStats((prev) => {
          const byLevel = new Map(savedCourse.levelProgress?.map((item) => [item.levelNumber, item]));
          for (const item of prev) {
            const saved = byLevel.get(item.levelNumber);
            byLevel.set(item.levelNumber, {
              levelNumber: item.levelNumber,
              questionCount: Math.max(item.questionCount, saved?.questionCount ?? 0),
              questionsDone: Math.max(item.questionsDone, saved?.questionsDone ?? 0),
              repracticeCount: Math.max(item.repracticeCount, saved?.repracticeCount ?? 0),
            });
          }
          return Array.from(byLevel.values()).sort((a, b) => a.levelNumber - b.levelNumber);
        });
      }
      if ((savedCourse.xpEarned ?? 0) > 0) setXp(savedCourse.xpEarned ?? 0);
    }
    setProgressReady(true);
  }, [progressReady, savedCourse, savedCourseFetched]);

  useEffect(() => {
    if (!progressReady || lastLevelRestored || levels.length === 0 || pathLockPending) return;
    if (!requestedLevel) {
      const last = savedCourse?.lastLevelNumber ?? 1;
      const idx = levels.findIndex((level) => level.levelNumber === last);
      if (idx >= 0 && isLevelUnlocked(idx)) {
        setActiveLevelIdx(idx);
      } else {
        const firstOpen = levels.findIndex((_, levelIdx) => isLevelUnlocked(levelIdx));
        if (firstOpen >= 0) setActiveLevelIdx(firstOpen);
      }
    }
    setLastLevelRestored(true);
  }, [
    lastLevelRestored,
    levels,
    progressReady,
    requestedLevel,
    savedCourse?.lastLevelNumber,
    pathLock,
    pathLockPending,
    courseLevelsSeparate,
    completedLevelNums,
  ]);

  useEffect(() => {
    if (!progressReady || !lastLevelRestored || !activeLevel || levelCompleted || phase !== 'main') return;
    const resumeKey = `${subCategoryId}:${activeLevel.levelNumber}`;
    if (resumedLevelKeyRef.current === resumeKey) return;
    resumedLevelKeyRef.current = resumeKey;
    if (completedLevelNums.includes(activeLevel.levelNumber)) return;
    const savedDone =
      levelStats.find((item) => item.levelNumber === activeLevel.levelNumber)?.questionsDone ?? 0;
    const total = activeLevel.questions.length;
    if (savedDone > 0 && total > 0) {
      setQuestionIdx(Math.min(savedDone, Math.max(0, total - 1)));
    }
  }, [
    activeLevel,
    completedLevelNums,
    lastLevelRestored,
    levelCompleted,
    levelStats,
    phase,
    progressReady,
    subCategoryId,
  ]);

  useEffect(() => {
    if (
      !progressReady ||
      !lastLevelRestored ||
      !courseAllowed ||
      !activeLevel ||
      !subCategoryId ||
      !storageUserId
    )
      return;
    const entry = {
      userId: storageUserId,
      subCategoryId,
      subCategoryTitle: activeLevel.subCategoryTitle || 'Course',
      categoryPageRoute: activeLevel.categoryPageRoute || '/courses',
      examPath: `/${storageUserId}/exam/${subCategoryId}`,
      totalLevels: levels.length,
      completedLevelNumbers: completedLevelNums,
      lastLevelNumber: activeLevel.levelNumber,
      xpEarned: xp,
      levelProgress: levelStats,
    };
    try {
      const key = `knowmili_started_courses_${storageUserId}`;
      const existingRaw = localStorage.getItem(key);
      const existing = existingRaw ? (JSON.parse(existingRaw) as Array<typeof entry>) : [];
      const filtered = existing.filter((c) => c.subCategoryId !== subCategoryId);
      localStorage.setItem(key, JSON.stringify([entry, ...filtered]));
    } catch {
      // ignore storage errors
    }
    void fetch(`${env.VITE_API_BASE_URL}/catalog/user-courses`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entry),
    })
      .then(() =>
        queryClient.invalidateQueries({ queryKey: ['user-started-courses', storageUserId] }),
      )
      .catch(() => undefined);
  }, [
    activeLevel,
    completedLevelNums,
    courseAllowed,
    levelStats,
    lastLevelRestored,
    levels.length,
    progressReady,
    queryClient,
    storageUserId,
    subCategoryId,
    xp,
  ]);
  const activeQuestions = useMemo(() => {
    if (phase === 'main') return allQuestions;
    return queueIds
      .map((id) => allQuestions.find((q) => q.id === id))
      .filter((q): q is ExamQuestion => Boolean(q));
  }, [allQuestions, phase, queueIds]);
  const currentQ = activeQuestions[questionIdx] ?? null;
  const questionStartedAtRef = useRef(Date.now());
  const currentQHasOwnTheory = hasQuestionTheory(currentQ);
  const levelFallbackTheory = useMemo(
    () => allQuestions.find((q) => hasQuestionTheory(q))?.theory,
    [allQuestions],
  );
  const effectiveTheory = currentQHasOwnTheory ? currentQ?.theory : levelFallbackTheory;
  const hasAccessibleTheory = Boolean(
    effectiveTheory &&
      (effectiveTheory.title?.trim() ||
        effectiveTheory.summary?.trim() ||
        (effectiveTheory.blocks?.length ?? 0) > 0),
  );

  // Automatically pop up the Theory Modal FIRST whenever entering a question that has attached theory
  const questionInstanceKey = `${activeLevel?.id ?? ''}:${attemptNonce}:${phase}:${questionIdx}:${currentQ?.id ?? ''}`;
  useEffect(() => {
    questionStartedAtRef.current = Date.now();
  }, [questionInstanceKey]);
  useEffect(() => {
    if (
      !levelCompleted &&
      phase === 'main' &&
      currentQ &&
      hasQuestionTheory(currentQ)
    ) {
      setTheoryPopupSource('auto');
      setTheoryPopupOpen(true);
    } else {
      setTheoryPopupOpen(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [levelCompleted, questionInstanceKey]);

  const shuffledPairs = useMemo(() => {
    if (!currentQ || currentQ.structure !== 'MATCHING_PAIRS') return [];
    return shuffleArray(currentQ.pairs ?? [], `${currentQ.id}-pairs`);
  }, [currentQ]);

  const rightOptions = useMemo(() => {
    if (!currentQ || currentQ.structure !== 'MATCHING_PAIRS') return [];
    return shuffleArray(
      (currentQ.pairs ?? []).map((p) => p.right),
      `${currentQ.id}-right`,
    );
  }, [currentQ]);

  const shuffledWordTiles = useMemo(() => {
    if (!currentQ || currentQ.structure !== 'SENTENCE_BUILDER') return [];
    return shuffleArray(currentQ.wordTiles ?? [], currentQ.id);
  }, [currentQ]);

  const resetQuestionState = () => {
    setSelectedOption(null);
    setPickedTiles([]);
    setMatchedPairs({});
    setCheckedResult(null);
  };

  const selectLevel = (idx: number) => {
    if (!isLevelUnlocked(idx)) return;
    const nextLevel = levels[idx];
    const savedDone =
      nextLevel && !completedLevelNums.includes(nextLevel.levelNumber)
        ? (levelStats.find((item) => item.levelNumber === nextLevel.levelNumber)?.questionsDone ?? 0)
        : 0;
    const resumeIdx =
      nextLevel && savedDone > 0
        ? Math.min(savedDone, Math.max(0, nextLevel.questions.length - 1))
        : 0;
    resumedLevelKeyRef.current = nextLevel ? `${subCategoryId}:${nextLevel.levelNumber}` : '';
    setActiveLevelIdx(idx);
    setPhase('main');
    setGuidedStep('read_theory');
    setQueueIds([]);
    setWrongIds([]);
    setQuestionIdx(resumeIdx);
    setLevelCompleted(false);
    setHadAnyMistakeInLevel(false);
    setLastEarnedGems(0);
    setLastEarnedHearts(0);
    setRepracticeSaved(false);
    setMistakeReplaySplashCount(null);
    setAttemptNonce((n) => n + 1);
    resetQuestionState();
  };

  const rememberLevel = (stats: LevelProgressStat[], levelNumber: number, patch: Partial<LevelProgressStat>) => {
    const current = stats.find((item) => item.levelNumber === levelNumber);
    const nextItem: LevelProgressStat = {
      levelNumber,
      questionCount: patch.questionCount ?? current?.questionCount ?? 0,
      questionsDone: patch.questionsDone ?? current?.questionsDone ?? 0,
      repracticeCount: patch.repracticeCount ?? current?.repracticeCount ?? 0,
    };
    return [...stats.filter((item) => item.levelNumber !== levelNumber), nextItem].sort(
      (a, b) => a.levelNumber - b.levelNumber,
    );
  };

  const markLevelCompleted = () => {
    const lvlNum = activeLevel?.levelNumber;
    const questionCount = allQuestions.length;
    if (lvlNum !== undefined && completedLevelNums.includes(lvlNum)) {
      setLevelStats((prev) =>
        rememberLevel(prev, lvlNum, {
          questionCount,
          questionsDone: Math.max(
            prev.find((item) => item.levelNumber === lvlNum)?.questionsDone ?? 0,
            questionCount,
          ),
          repracticeCount: (prev.find((item) => item.levelNumber === lvlNum)?.repracticeCount ?? 0) + 1,
        }),
      );
      setLastEarnedGems(0);
      setLastEarnedHearts(0);
      setRepracticeSaved(true);
      setLevelCompleted(true);
      return;
    }
    if (lvlNum !== undefined) {
      const next = [...completedLevelNums, lvlNum];
      setCompletedLevelNums(next);
      setLevelStats((prev) =>
        rememberLevel(prev, lvlNum, { questionCount, questionsDone: questionCount }),
      );
      try {
        localStorage.setItem(
          `knowmili_completed_levels_${storageUserId}_${subCategoryId}`,
          JSON.stringify(next),
        );
      } catch {
        // ignore storage error
      }
    }
    setRepracticeSaved(false);
    setXp((prev) => prev + (activeLevel?.xpReward ?? 15));
    setLevelCompleted(true);
    if (storageUserId && lvlNum !== undefined) {
      void rewardEconomyGems(
        storageUserId,
        hadAnyMistakeInLevel ? 'LESSON_COMPLETE' : 'PERFECT_LESSON',
        `course-level:${subCategoryId}:${lvlNum}`,
        activeLevel?.xpReward ?? 15,
      ).then((res) => {
        applyWallet(res.wallet);
        setLastEarnedGems(res.gemsAdded);
        setLastEarnedHearts(res.heartsAdded);
      });
    }
  };

  const handleCheck = async () => {
    if (!currentQ || checkedResult) return;
    const courseIsCovered = Boolean(purchasedDuration);
    const levelNumber = activeLevel?.levelNumber ?? 0;
    const repractice = levelNumber > 0 && completedLevelNums.includes(levelNumber);
    if (
      isWalletLoaded &&
      !courseIsCovered &&
      !repractice &&
      !economyWallet.hasUnlimitedHearts &&
      economyWallet.hearts <= 0
    ) {
      return;
    }
    let questionIsRepractice = repractice;
    if (storageUserId) {
      try {
        const spent = await spendQuestionDiamonds(storageUserId, false, subCategoryId, levelNumber);
        applyWallet(spent.wallet);
        questionIsRepractice = spent.repractice;
        const gemLine = spent.chargedGems > 0 ? `Spent ${spent.chargedGems} Gems. Balance: ${spent.wallet.gems}.` : '';
        setDiamondNotice(
          spent.repractice
            ? 'Repractice. Gems, hearts, and diamonds stay the same.'
            : spent.coveredByCourse
            ? 'Included with your course. No Diamonds, hearts, or gems are used.'
            : spent.lessonFreeTime
            ? `Lesson free time. No Gems are used.${spent.chargedDiamonds > 0 ? ` Spent ${spent.chargedDiamonds} Diamonds.` : ''}`
            : [
                gemLine,
                spent.usedFreeQuestion
                  ? `Welcome question used. ${spent.wallet.subscription?.freeQuestionsRemaining ?? 0} free questions left.`
                  : spent.chargedDiamonds > 0
                    ? `Spent ${spent.chargedDiamonds} Diamonds. Balance: ${spent.wallet.subscription?.diamonds ?? 0}.`
                    : '',
              ]
                .filter(Boolean)
                .join(' '),
        );
      } catch (err) {
        setDiamondNotice(err instanceof Error ? err.message : 'Not enough Diamonds or Gems for this question.');
        return;
      }
    }
    if (!questionIsRepractice && phase === 'main' && levelNumber > 0 && currentQ) {
      const questionCount = allQuestions.length;
      setLevelStats((prev) => {
        const current = prev.find((item) => item.levelNumber === levelNumber);
        const done = Math.min(
          questionCount,
          Math.max(current?.questionsDone ?? 0, questionIdx + 1),
        );
        return rememberLevel(prev, levelNumber, { questionCount, questionsDone: done });
      });
    }
    let isCorrect = false;
    if (currentQ.structure === 'TRUE_FALSE') {
      isCorrect = selectedOption === currentQ.correctBoolean;
    } else if (currentQ.structure === 'SENTENCE_BUILDER') {
      isCorrect = pickedTiles.join(' ') === (currentQ.correctSentenceOrder ?? []).join(' ');
    } else if (currentQ.structure === 'MATCHING_PAIRS') {
      isCorrect = shuffledPairs.every((pair, idx) => matchedPairs[idx] === pair.right);
    } else {
      isCorrect = selectedOption === currentQ.correctOptionIndex;
    }

    if (storageUserId && currentQ) {
      recordQuestionTime({
        userId: storageUserId,
        questionId: currentQ.id,
        prompt: currentQ.prompt,
        subCategoryId,
        levelNumber,
        timeMs: Math.max(0, Date.now() - questionStartedAtRef.current),
        correct: isCorrect,
        source: phase === 'main' ? 'course-exam' : 'course-replay',
      });
    }
    if (isCorrect) {
      setCheckedResult('correct');
    } else {
      setCheckedResult('wrong');
      setHadAnyMistakeInLevel(true);
      setWrongIds((prev) => (prev.includes(currentQ.id) ? prev : [...prev, currentQ.id]));
      if (storageUserId && !questionIsRepractice) {
        void deductEconomyHeart(storageUserId, {
          questionId: currentQ.id,
          levelNumber,
          structure: currentQ.structure,
          subCategoryId,
          subCategoryTitle: activeLevel?.subCategoryTitle || 'Course Exam',
          prompt: currentQ.prompt,
          japaneseText: currentQ.japaneseText,
          audioText: currentQ.audioText,
          options:
            currentQ.options && currentQ.options.length >= 2
              ? currentQ.options
              : currentQ.structure === 'TRUE_FALSE'
                ? ['True', 'False']
                : undefined,
          correctOptionIndex:
            currentQ.structure === 'TRUE_FALSE'
              ? currentQ.correctBoolean
                ? 0
                : 1
              : currentQ.correctOptionIndex,
          wordTiles: currentQ.wordTiles,
          correctSentenceOrder: currentQ.correctSentenceOrder,
          pairs: currentQ.pairs,
          correctBoolean: currentQ.correctBoolean,
          explanation: currentQ.explanation,
          explanationFontSize: currentQ.explanationFontSize,
          isReplayPhase: phase !== 'main',
        }).then((updated) => applyWallet(updated));
      }
    }
  };

  const handleNext = () => {
    if (questionIdx + 1 < activeQuestions.length) {
      setQuestionIdx((i) => i + 1);
      if (phase === 'theory_review') {
        setGuidedStep('read_theory');
      }
      resetQuestionState();
      return;
    }

    if (phase === 'main') {
      if (wrongIds.length > 0) {
        const countToFix = wrongIds.length;
        setPhase('theory_review');
        setQueueIds(wrongIds);
        setWrongIds([]);
        setQuestionIdx(0);
        setGuidedStep('read_theory');
        setMistakeReplaySplashCount(countToFix);
        resetQuestionState();
      } else {
        markLevelCompleted();
      }
      return;
    }

    if (phase === 'theory_review') {
      setPhase('blind_retry');
      setWrongIds([]);
      setQuestionIdx(0);
      resetQuestionState();
      return;
    }

    // phase === 'blind_retry'
    if (wrongIds.length > 0) {
      const countToFix = wrongIds.length;
      setPhase('theory_review');
      setQueueIds(wrongIds);
      setWrongIds([]);
      setQuestionIdx(0);
      setGuidedStep('read_theory');
      setMistakeReplaySplashCount(countToFix);
      resetQuestionState();
    } else {
      markLevelCompleted();
    }
  };

  const claimDailyGift = async () => {
    if (!storageUserId || !subCategoryId || claimingGift) return;
    setClaimingGift(true);
    try {
      const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/daily-practice-rewards/claim`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: storageUserId, subCategoryId }),
      });
      const body = (await res.json()) as {
        message?: string | string[];
        wallet?: UserEconomyWallet;
        claimed?: { day: number; rewardType: string; amount: number };
      };
      if (!res.ok) {
        const raw = body.message;
        throw new Error(Array.isArray(raw) ? raw.join(', ') : raw || 'Could not claim the reward.');
      }
      if (body.wallet) applyWallet(body.wallet);
      if (body.claimed) {
        setGiftNote(
          `Day ${body.claimed.day} claimed: +${body.claimed.amount} ${body.claimed.rewardType.toLowerCase()}.`,
        );
      }
      setGiftOpen(false);
      await refetchPracticeRewards();
      void queryClient.invalidateQueries({ queryKey: ['free-course-access', storageUserId] });
    } catch (err) {
      setGiftNote(err instanceof Error ? err.message : 'Could not claim the reward.');
    } finally {
      setClaimingGift(false);
    }
  };

  const dismissDailyGift = async () => {
    setGiftOpen(false);
    if (!storageUserId || !subCategoryId || !practiceRewards?.canClaimNow) return;
    try {
      await fetch(`${env.VITE_API_BASE_URL}/catalog/daily-practice-rewards/dismiss`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: storageUserId, subCategoryId }),
      });
      await refetchPracticeRewards();
    } catch {
      // ignore
    }
  };

  if (!user) {
    return (
      <Navigate to={`/login?redirect=${encodeURIComponent(`/exam/${subCategoryId}`)}`} replace />
    );
  }

  if (courseAccess && !courseAllowed) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-[28px] bg-white p-8 shadow-md shadow-black/5">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F6FDE8]">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-[#11183C]">One course on the Free plan</h1>
          <p className="mt-2 text-sm text-slate-600">
            You are already studying {courseAccess.freeCourseTitle || 'another course'}. A paid Knowmili
            plan opens more courses. You can also buy this course on its own.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              to="/checkout?kind=knowmili&plan=PRO&billing=month"
              className="inline-flex h-11 items-center rounded-full bg-black px-5 text-sm font-extrabold text-[#ADFF2F]"
            >
              See paid plans
            </Link>
            <Link
              to={`/checkout?kind=course&billing=month&course=${encodeURIComponent(subCategoryId)}`}
              className="inline-flex h-11 items-center rounded-full bg-[#F6FDE8] px-5 text-sm font-extrabold text-black"
            >
              Buy this course
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (isLoading || pathLockPending || (!courseAccess && !accessError)) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center text-sm text-slate-500">
        Loading exam levels...
      </div>
    );
  }

  if (
    pathLock?.sequentialRequired &&
    pathLock.path &&
    activeLevel &&
    !pathLock.isExamLevelUnlocked(activeLevel.levelNumber)
  ) {
    return <LearningPathLockScreen lock={pathLock} />;
  }

  if (levels.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-extrabold text-[#11183C]">No Published Exam Levels Yet</h1>
        <p className="text-sm text-[#5A6282]">
          Add and publish levels for this sub-category in Admin &rarr; Exam Management.
        </p>
        <Link
          to="/courses"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#000000] px-4 py-2 text-xs font-bold text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Courses
        </Link>
      </div>
    );
  }

  const progressPct =
    activeQuestions.length > 0
      ? Math.round(
          ((questionIdx + (checkedResult === 'correct' ? 1 : 0)) / activeQuestions.length) * 100,
        )
      : 0;

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#F6FDE8] via-white to-white py-10 px-4">
      {dailyGiftAvailable && giftOpen && practiceRewards && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/45 p-4 sm:items-center">
          <div className="w-full max-w-lg rounded-[28px] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-extrabold tracking-[0.16em] text-slate-500 uppercase">
                Monthly Practice Rewards · {practiceRewards.monthKey}
              </p>
              <span className="rounded-full bg-[#F6FDE8] px-2.5 py-0.5 text-[11px] font-black text-[#2E7D1B]">
                {practiceRewards.claimedCount} / {practiceRewards.totalDays} Days
              </span>
            </div>
            <h2 className="mt-2 text-2xl font-black text-[#11183C]">
              10-Day Study Rewards
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Each time you enter a level to practice, claim the next unlocked day. After claiming or
              closing, a 24-hour timer runs before the next day opens. Resets every month.
            </p>

            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
              {practiceRewards.days.map((d) => {
                const isClaimed = d.status === 'CLAIMED';
                const isAvail = d.status === 'AVAILABLE';
                const isCooldown = d.status === 'COOLDOWN';
                const rewardLabel =
                  d.rewardType === 'DIAMONDS'
                    ? 'Diamonds'
                    : d.rewardType === 'XP'
                      ? 'XP'
                      : d.rewardType === 'HEARTS'
                        ? 'Hearts'
                        : 'Gems';
                return (
                  <button
                    key={d.day}
                    type="button"
                    disabled={!isAvail || claimingGift}
                    onClick={() => {
                      if (isAvail) void claimDailyGift();
                    }}
                    className={`flex flex-col items-center justify-center rounded-2xl border p-2.5 text-center transition ${
                      isClaimed
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                        : isAvail
                          ? 'border-black bg-[#ADFF2F] text-black shadow-sm hover:brightness-95'
                          : isCooldown
                            ? 'border-amber-200 bg-amber-50 text-amber-900'
                            : 'border-slate-200 bg-slate-50 text-slate-400'
                    }`}
                  >
                    <span className="text-[10px] font-black uppercase">Day {d.day}</span>
                    <span className="mt-1 text-sm font-black">+{d.amount}</span>
                    <span className="text-[10px] font-bold">{rewardLabel}</span>
                    <span className="mt-1 text-[9px] font-extrabold uppercase">
                      {isClaimed
                        ? '✓ Claimed'
                        : isAvail
                          ? 'Claim'
                          : isCooldown
                            ? '24h Wait'
                            : 'Locked'}
                    </span>
                  </button>
                );
              })}
            </div>

            {rewardCooldownSec > 0 && (
              <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-center text-xs font-extrabold text-amber-900">
                Next day unlocks in {formatCooldownHms(rewardCooldownSec)}
              </p>
            )}
            {giftNote && <p className="mt-3 text-sm font-bold text-slate-800">{giftNote}</p>}

            <div className="mt-5 flex gap-3">
              {practiceRewards.canClaimNow && practiceRewards.nextDay !== null && (
                <button
                  type="button"
                  disabled={claimingGift}
                  onClick={() => void claimDailyGift()}
                  className="inline-flex h-11 flex-1 items-center justify-center rounded-full bg-black text-sm font-extrabold text-[#ADFF2F] disabled:opacity-60"
                >
                  {claimingGift ? 'Claiming…' : `Claim Day ${practiceRewards.nextDay}`}
                </button>
              )}
              <button
                type="button"
                onClick={() => void dismissDailyGift()}
                className="inline-flex h-11 flex-1 items-center justify-center rounded-full bg-slate-100 px-4 text-sm font-extrabold text-slate-700"
              >
                {practiceRewards.canClaimNow ? 'Not now' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}
      <div className="mx-auto max-w-3xl space-y-6">
        {purchasedDuration && (
          <div className="rounded-2xl bg-black px-4 py-3 text-white">
            <p className="text-xs font-extrabold tracking-wide text-[#ADFF2F]">YOUR COURSE DURATION</p>
            <p className="mt-1 text-sm font-black">
              {purchasedDuration.label || `${purchasedDuration.months} months`}
              {purchasedDuration.expiresAt
                ? ` · open until ${new Date(purchasedDuration.expiresAt).toLocaleDateString()}`
                : ''}
            </p>
            <p className="mt-1 text-xs text-white/70">
              Diamonds, hearts, and gems stay with you while this plan is active.
            </p>
          </div>
        )}
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to={
              activeLevel?.categoryPageRoute
                ? `/${storageUserId}${activeLevel.categoryPageRoute}`
                : `/${storageUserId}/courses`
            }
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#000000] hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to {activeLevel?.subCategoryTitle || 'Sub-Categories'}
          </Link>

          <div className="flex items-center gap-2.5 text-xs font-extrabold">
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-[#FF7A00]">
              <Flame className="h-4 w-4" />
              {xp} XP
            </span>
            {dailyGiftAvailable && practiceRewards && (
              <button
                type="button"
                onClick={() => setGiftOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#ADFF2F] px-3 py-1 text-black shadow-2xs"
              >
                <Gem className="h-3.5 w-3.5" />
                {practiceRewards.canClaimNow && practiceRewards.nextDay !== null ? (
                  <span>Day {practiceRewards.nextDay}/10 Ready</span>
                ) : rewardCooldownSec > 0 ? (
                  <span>
                    Day {practiceRewards.claimedCount}/10 · {formatCooldownHms(rewardCooldownSec)}
                  </span>
                ) : (
                  <span>
                    {practiceRewards.claimedCount}/{practiceRewards.totalDays} Days
                  </span>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => setShopModalOpen(true)}
              className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-sky-800 transition hover:bg-sky-100"
              title="Gems & Heart Refill Shop"
            >
              <Gem className="h-3.5 w-3.5 text-sky-600" />
              <span>{economyWallet.gems}</span>
            </button>
            <button
              type="button"
              onClick={() => setShopModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-[#EA596F] transition hover:bg-rose-100"
              title="Hearts & Auto-Refill Timer"
            >
              <Heart className="h-4 w-4 fill-[#EA596F]" />
              <span>{economyWallet.hasUnlimitedHearts ? '∞' : economyWallet.hearts}</span>
              {!economyWallet.hasUnlimitedHearts &&
                economyWallet.rawHearts < economyWallet.maxHearts &&
                countdownSeconds > 0 && (
                  <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-black text-rose-700">
                    {formatCountdownMmSs(countdownSeconds)}
                  </span>
                )}
            </button>
          </div>
        </div>

        <CourseClock userId={storageUserId} subCategoryId={subCategoryId} finished={levels.length > 0 && completedLevelNums.length >= levels.length} />
        <ExamAdGate
          enabled={courseAccess?.planId === 'FREE' && !levelCompleted}
          levelNumber={activeLevel?.levelNumber ?? 0}
          questionIdx={questionIdx}
        />
        {activeLevel && completedLevelNums.includes(activeLevel.levelNumber) && !levelCompleted && (
          <div className="rounded-2xl bg-[#F6FDE8] px-4 py-3 text-sm font-bold text-[#11183C]">
            Repractice. This level is already finished, so gems, hearts, and diamonds stay the same. The session is saved on your progress.
            {pathStepCompletionLabel(
              true,
              Boolean(
                skipOffer.path?.nodes.some(
                  (node) =>
                    node.levelNumber === activeLevel.levelNumber && skippedNodeIds.has(node.id),
                ),
              ),
            )
              ? ` ${pathStepCompletionLabel(
                  true,
                  Boolean(
                    skipOffer.path?.nodes.some(
                      (node) =>
                        node.levelNumber === activeLevel.levelNumber && skippedNodeIds.has(node.id),
                    ),
                  ),
                )}.`
              : ''}
          </div>
        )}

        {/* Level Selector */}
        <div className="flex flex-wrap items-center gap-2">
          {levels.map((lvl, idx) => {
            const isUnlocked = isLevelUnlocked(idx);
            const isDone = completedLevelNums.includes(lvl.levelNumber);
            return (
              <button
                key={lvl.id}
                type="button"
                disabled={!isUnlocked}
                onClick={() => selectLevel(idx)}
                title={
                  isUnlocked ? undefined : 'Complete the previous level with full marks to unlock'
                }
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-extrabold transition ${
                  idx === activeLevelIdx
                    ? 'bg-[#000000] text-white shadow-md shadow-black/5'
                    : isUnlocked
                      ? ' -slate-200 bg-white text-slate-700 hover:'
                      : 'cursor-not-allowed  -slate-200 bg-slate-100 text-slate-400'
                }`}
              >
                {!isUnlocked ? (
                  <Lock className="h-3.5 w-3.5" />
                ) : isDone ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#58CC02]" />
                ) : null}
                <span>
                  Level {lvl.levelNumber}: {lvl.levelTitle}
                  {isDone
                    ? ` · ${pathStepCompletionLabel(
                        true,
                        Boolean(
                          skipOffer.path?.nodes.some(
                            (node) =>
                              node.levelNumber === lvl.levelNumber && skippedNodeIds.has(node.id),
                          ),
                        ),
                      )}`
                    : ''}
                </span>
              </button>
            );
          })}
        </div>

        {/* Phase Banner */}
        {!levelCompleted && phase === 'theory_review' && (
          <div className="flex items-center gap-2.5 rounded-2xl  -amber-200 bg-amber-50 px-4 py-3 text-xs font-bold text-amber-800">
            <BookOpen className="h-4 w-4 shrink-0" />
            <span>
              Guided Theory Review ({activeQuestions.length} missed question
              {activeQuestions.length > 1 ? 's' : ''}) — Read the theory first, then click
              &ldquo;Let&apos;s do the question&rdquo;.
            </span>
          </div>
        )}

        {!levelCompleted && phase === 'blind_retry' && (
          <div className="flex items-center gap-2.5 rounded-2xl  -black/15 bg-[#ADFF2F] px-4 py-3 text-xs font-bold text-[#6844BF]">
            <RotateCcw className="h-4 w-4 shrink-0" />
            <span>
              Final Mastery Check (No Theory) — Answer all {activeQuestions.length} question
              {activeQuestions.length > 1 ? 's' : ''} correctly without theory to unlock the next
              level!
            </span>
          </div>
        )}

        {!levelCompleted && phase === 'main' && activeLevel && (
          <p className="text-xs font-extrabold text-[#11183C]">
            {Math.min(
              levelStats.find((item) => item.levelNumber === activeLevel.levelNumber)?.questionsDone ??
                questionIdx,
              allQuestions.length,
            )}{' '}
            of {allQuestions.length} questions done. Continue from question{' '}
            {Math.min(questionIdx + 1 + (checkedResult ? 1 : 0), allQuestions.length)}.
          </p>
        )}

        {/* Progress Bar */}
        <div className="h-3 w-full overflow-hidden rounded-full bg-slate-200">
          <div
            className="h-full rounded-full bg-[#58CC02] transition-all duration-300"
            style={{ width: `${levelCompleted ? 100 : progressPct}%` }}
          />
        </div>

        {levelCompleted ? (
          <div className="rounded-3xl  -emerald-200 bg-white p-8 text-center shadow-md shadow-black/5 space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-[#58CC02]">
              <Trophy className="h-8 w-8" />
            </div>
            <h2 className="text-2xl font-extrabold text-[#11183C]">
              {repracticeSaved ? `Level ${activeLevel?.levelNumber} repractice saved` : `Level ${activeLevel?.levelNumber} Complete!`}
            </h2>
            {repracticeSaved ? (
              <p className="text-sm font-semibold text-slate-500">
                Practice {(levelStats.find((item) => item.levelNumber === activeLevel?.levelNumber)?.repracticeCount ?? 1)} time
                {(levelStats.find((item) => item.levelNumber === activeLevel?.levelNumber)?.repracticeCount ?? 1) === 1 ? '' : 's'}.
                Gems, hearts, and diamonds stayed the same.
              </p>
            ) : null}
            <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-extrabold">
              {!repracticeSaved && (
                <span className="rounded-full bg-amber-100 px-3.5 py-1 text-amber-900">
                  +{activeLevel?.xpReward ?? 15} XP
                </span>
              )}
              {lastEarnedHearts > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-3.5 py-1 text-rose-800">
                  <Heart className="h-3.5 w-3.5 fill-[#EA596F] text-[#EA596F]" />+{lastEarnedHearts} Hearts
                </span>
              )}
              {lastEarnedGems > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-3.5 py-1 text-sky-900">
                  <Gem className="h-3.5 w-3.5 text-sky-600" />+{lastEarnedGems} Gems
                  {!hadAnyMistakeInLevel ? ' (Perfect Bonus!)' : ''}
                </span>
              )}
            </div>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <Button variant="outline" onClick={() => selectLevel(activeLevelIdx)}>
                Replay Level
              </Button>
              {hadAnyMistakeInLevel && storageUserId && (
                <Button asChild variant="outline" className="border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100">
                  <Link to={`/${storageUserId}/dashboard/practice?tab=mistakes`}>
                    Review Mistakes Inbox
                  </Link>
                </Button>
              )}
              {activeLevelIdx + 1 < levels.length && (
                <Button
                  onClick={() => selectLevel(activeLevelIdx + 1)}
                  className="bg-[#58CC02] text-white hover:bg-[#4FB600]"
                >
                  Next Level &rarr;
                </Button>
              )}
            </div>
          </div>
        ) : mistakeReplaySplashCount !== null ? (
          <div className="space-y-5 rounded-3xl border-2 border-amber-300 bg-white p-8 text-center shadow-lg">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-amber-100 text-amber-700">
              <RotateCcw className="h-8 w-8" />
            </div>
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3.5 py-1 text-xs font-black uppercase tracking-wider text-amber-900">
                Mistake Replay Required
              </span>
              <h2 className="text-2xl font-black text-[#11183C]">
                Let&apos;s fix the ones you missed!
              </h2>
              <p className="mx-auto max-w-md text-sm font-semibold text-[#5A6282]">
                You missed{' '}
                <strong className="text-amber-700">
                  {mistakeReplaySplashCount} question{mistakeReplaySplashCount > 1 ? 's' : ''}
                </strong>
                . Answer {mistakeReplaySplashCount > 1 ? 'them' : 'it'} correctly now to complete
                Level {activeLevel?.levelNumber} — and we&apos;ve also saved{' '}
                {mistakeReplaySplashCount > 1 ? 'them' : 'it'} to your Personal Mistakes Inbox for
                Spaced Repetition review!
              </p>
            </div>
            <div className="pt-2">
              <Button
                type="button"
                onClick={() => setMistakeReplaySplashCount(null)}
                className="h-12 rounded-2xl bg-[#58CC02] px-8 text-sm font-black text-white shadow-md hover:bg-[#4FB600]"
              >
                Fix Missed Questions &rarr;
              </Button>
            </div>
          </div>
        ) : currentQ ? (
          <>
            {/* Theory Popup Modal — Opens automatically before a question with theory, or when clicking "View Theory" */}
            {theoryPopupOpen && phase !== 'blind_retry' && hasAccessibleTheory && (
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="exam-theory-modal-title"
                className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-4 backdrop-blur-xs"
              >
                <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
                  {/* Modal Header */}
                  <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-black px-6 py-4 text-white">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#ADFF2F] text-black">
                        <BookOpen className="h-5 w-5" />
                      </span>
                      <div>
                        <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#ADFF2F]">
                          Question {questionIdx + 1} of {activeQuestions.length} • Theory First
                        </p>
                        <h2
                          id="exam-theory-modal-title"
                          className="text-sm font-extrabold sm:text-base"
                        >
                          {effectiveTheory?.title || 'Read Theory Before Answering'}
                        </h2>
                      </div>
                    </div>

                    {theoryPopupSource === 'manual' && (
                      <button
                        type="button"
                        onClick={() => setTheoryPopupOpen(false)}
                        aria-label="Close theory popup"
                        className="rounded-xl bg-white/10 p-2 text-white/80 transition hover:bg-white/20 hover:text-white"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  {/* Scrollable Theory Content */}
                  <div className="flex-1 overflow-y-auto p-6">
                    <TheoryDocumentCard theory={effectiveTheory} />
                  </div>

                  {/* Sticky Modal Footer: "Skip" or "Yes, I Read the Theory" */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50 px-6 py-4">
                    <button
                      type="button"
                      onClick={() => setTheoryPopupOpen(false)}
                      className="inline-flex h-11 items-center justify-center rounded-2xl border border-slate-300 bg-white px-5 text-xs font-extrabold text-slate-700 transition hover:bg-slate-100"
                    >
                      Skip
                    </button>

                    <button
                      type="button"
                      onClick={() => setTheoryPopupOpen(false)}
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-[#58CC02] px-6 text-xs font-extrabold text-white shadow-md transition hover:bg-[#4FB600]"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Yes, I Read the Theory</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-6 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-md shadow-black/5 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-400">
                <span>
                  {phase === 'main'
                    ? `Question ${questionIdx + 1} of ${activeQuestions.length}`
                    : phase === 'theory_review'
                      ? `Theory Review ${questionIdx + 1} of ${activeQuestions.length}`
                      : `Mastery Check ${questionIdx + 1} of ${activeQuestions.length}`}
                </span>
                <span className="uppercase">{currentQ.structure.replace('_', ' ')}</span>
              </div>

              {phase === 'theory_review' && guidedStep === 'read_theory' ? (
                <div className="space-y-5">
                  <TheoryDocumentCard
                    theory={currentQ.theory}
                    fallbackText={currentQ.explanation || currentQ.prompt}
                  />
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      onClick={() => setGuidedStep('answer')}
                      className="rounded-xl bg-[#000000] px-6 text-xs font-extrabold uppercase text-white hover:bg-[#6844BF]"
                    >
                      Let&apos;s do the question &rarr;
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Prominent "View Theory" Banner & Button whenever this question/level has theory */}
                  {phase !== 'blind_retry' && hasAccessibleTheory && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[#58CC02]/35 bg-[#F6FDE8] px-4 py-3">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-black text-[#ADFF2F]">
                          <BookOpen className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#2E7D1B]">
                            Theory Guide Available
                          </p>
                          <p className="truncate text-xs font-extrabold text-[#11183C]">
                            {effectiveTheory?.title || 'Review grammar & tips for this question'}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setTheoryPopupSource('manual');
                          setTheoryPopupOpen(true);
                        }}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#000000] px-4 py-2.5 text-xs font-extrabold text-[#ADFF2F] shadow-sm transition hover:scale-[1.02] hover:bg-neutral-800"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        <span>View Theory</span>
                      </button>
                    </div>
                  )}

                  <h2 className="text-xl font-extrabold text-[#11183C]">{currentQ.prompt}</h2>

                {currentQ.japaneseText && (
                  <div className="rounded-2xl bg-[#F6FDE8]  -black/10 px-5 py-4 text-lg font-bold text-[#11183C]">
                    {currentQ.japaneseText}
                  </div>
                )}

                {(currentQ.imageDataUrl || currentQ.imageUrl) && (
                  <img
                    src={currentQ.imageDataUrl || currentQ.imageUrl}
                    alt="Listening scene"
                    className="max-h-[420px] w-full rounded-2xl border border-slate-200 bg-slate-50 object-contain"
                  />
                )}

                {currentQ.structure === 'LISTENING' && (
                  <button
                    type="button"
                    onClick={() => speakJapanese(currentQ.audioText || currentQ.japaneseText || '')}
                    className="inline-flex items-center gap-2 rounded-2xl -2 -[#1CB0F6] bg-[#E8F7FF] px-5 py-3 text-sm font-extrabold text-[#0B5FFF]"
                  >
                    <Headphones className="h-5 w-5" />
                    <Volume2 className="h-4 w-4" />
                    Tap to Listen
                  </button>
                )}

                {(currentQ.structure === 'MULTIPLE_CHOICE' ||
                  currentQ.structure === 'LISTENING' ||
                  currentQ.structure === 'FILL_BLANK') && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {currentQ.options.map((opt, idx) => (
                      <button
                        key={idx}
                        type="button"
                        disabled={checkedResult !== null}
                        onClick={() => setSelectedOption(idx)}
                        className={`rounded-2xl -2 p-4 text-left text-sm font-bold transition ${
                          selectedOption === idx
                            ? ' bg-[#F6FDE8] text-[#000000]'
                            : '-slate-200 bg-white text-[#11183C] hover:-slate-300'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                )}

                {currentQ.structure === 'SENTENCE_BUILDER' && (
                  <div className="space-y-4">
                    <div className="min-h-14 rounded-2xl -2 -dashed -slate-300 bg-slate-50 p-3 flex flex-wrap gap-2">
                      {pickedTiles.map((tile, idx) => (
                        <button
                          key={`${tile}-${idx}`}
                          type="button"
                          disabled={checkedResult !== null}
                          onClick={() => setPickedTiles(pickedTiles.filter((_, i) => i !== idx))}
                          className="rounded-xl   bg-white px-3 py-1.5 text-sm font-bold text-[#000000]"
                        >
                          {tile}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {shuffledWordTiles.map((tile, idx) => (
                        <button
                          key={`${tile}-${idx}`}
                          type="button"
                          disabled={checkedResult !== null}
                          onClick={() => setPickedTiles([...pickedTiles, tile])}
                          className="rounded-xl -2 -slate-200 bg-white px-3.5 py-2 text-sm font-bold text-[#11183C] hover:"
                        >
                          {tile}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {currentQ.structure === 'MATCHING_PAIRS' && (
                  <div className="space-y-2.5">
                    {shuffledPairs.map((pair, idx) => (
                      <div key={idx} className="grid grid-cols-2 gap-3 items-center">
                        <div className="rounded-xl  -slate-200 bg-slate-50 px-4 py-2.5 text-sm font-bold text-[#11183C]">
                          {pair.left}
                        </div>
                        <select
                          disabled={checkedResult !== null}
                          value={matchedPairs[idx] ?? ''}
                          onChange={(e) =>
                            setMatchedPairs({ ...matchedPairs, [idx]: e.target.value })
                          }
                          className="h-10 rounded-xl  -slate-200 px-3 text-sm font-semibold"
                        >
                          <option value="">-- Match meaning --</option>
                          {rightOptions.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                )}

                {currentQ.structure === 'TRUE_FALSE' && (
                  <div className="grid grid-cols-2 gap-3">
                    {[true, false].map((val) => (
                      <button
                        key={String(val)}
                        type="button"
                        disabled={checkedResult !== null}
                        onClick={() => setSelectedOption(val)}
                        className={`rounded-2xl -2 py-4 text-sm font-extrabold ${
                          selectedOption === val
                            ? ' bg-[#F6FDE8] text-[#000000]'
                            : '-slate-200 bg-white text-[#11183C]'
                        }`}
                      >
                        {val ? 'True' : 'False'}
                      </button>
                    ))}
                  </div>
                )}

                {checkedResult && (
                  <div
                    className={`flex items-start gap-2.5 rounded-2xl p-4 text-sm font-bold ${
                      checkedResult === 'correct'
                        ? 'bg-emerald-50 text-[#2E7D1B]'
                        : 'bg-rose-50 text-[#EA596F]'
                    }`}
                  >
                    {checkedResult === 'correct' ? (
                      <CheckCircle2 className="h-5 w-5 shrink-0" />
                    ) : (
                      <XCircle className="h-5 w-5 shrink-0" />
                    )}
                    <div>
                      <p>{checkedResult === 'correct' ? 'Great job!' : 'Not quite right.'}</p>
                      {currentQ.explanation && (
                        <p
                          className="mt-1 whitespace-pre-line font-medium"
                          style={{
                            fontSize: `${Math.min(
                              40,
                              Math.max(10, Number(currentQ.explanationFontSize) || 14),
                            )}px`,
                            lineHeight: 1.55,
                          }}
                        >
                          {currentQ.explanation}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {diamondNotice && (
                  <p className="rounded-xl bg-violet-50 px-3 py-2 text-xs font-bold text-violet-800">
                    {diamondNotice}
                  </p>
                )}
                <div className="flex justify-end pt-2">
                  {checkedResult === null ? (
                    <Button
                      type="button"
                      onClick={handleCheck}
                      className="rounded-xl bg-[#58CC02] px-6 text-xs font-extrabold uppercase text-white hover:bg-[#4FB600]"
                    >
                      <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                      Check
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      onClick={handleNext}
                      className="rounded-xl bg-[#000000] px-6 text-xs font-extrabold uppercase text-white hover:bg-[#6844BF]"
                    >
                      Continue &rarr;
                    </Button>
                  )}
                </div>
              </>
            )}
          </div>
          </>
        ) : null}

        {/* Out-of-Hearts Blocker OR Manual Hearts/Gems Refill Shop Modal */}
        <HeartsGemShopModal
          open={
            shopModalOpen ||
            (!purchasedDuration &&
              !levelCompleted &&
              isWalletLoaded &&
              !economyWallet.hasUnlimitedHearts &&
              economyWallet.hearts <= 0)
          }
          mode={
            !purchasedDuration &&
            !levelCompleted &&
            isWalletLoaded &&
            !economyWallet.hasUnlimitedHearts &&
            economyWallet.hearts <= 0
              ? 'out_of_hearts'
              : 'shop'
          }
          wallet={economyWallet}
          countdownSeconds={countdownSeconds}
          uid={storageUserId}
          returnToPath={`/${storageUserId}/exam/${subCategoryId}?level=${activeLevel?.levelNumber ?? 1}`}
          onWalletUpdated={applyWallet}
          onClose={() => setShopModalOpen(false)}
          quitHref={`/${storageUserId}/dashboard/guide`}
          quitLabel="Return to Learning Guide"
        />
        <SkipExamOfferDialog
          open={skipOffer.open}
          stepTitle={skipOffer.node?.title || activeLevel?.levelTitle || 'this level'}
          passingScore={skipOffer.skipNode?.passingScore ?? 60}
          onSkipExam={() => {
            if (!skipOffer.node) return;
            void navigate(
              `/${storageUserId}/learning-path/skip/${encodeURIComponent(subCategoryId)}/${encodeURIComponent(skipOffer.node.id)}`,
            );
          }}
          onContinue={skipOffer.continueLesson}
        />
      </div>
    </div>
  );
}
