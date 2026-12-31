import { useCallback, useEffect, useState } from 'react';
import { env } from '@/config/env';

export type DailyGoalTierKey = 'CASUAL' | 'REGULAR' | 'SERIOUS' | 'INTENSE';

export const DAILY_GOAL_TIERS: ReadonlyArray<{
  tier: DailyGoalTierKey;
  label: string;
  xp: number;
  subtitle: string;
}> = [
  { tier: 'CASUAL', label: 'Casual', xp: 10, subtitle: '5 mins / day • Gentle daily habit' },
  { tier: 'REGULAR', label: 'Regular', xp: 20, subtitle: '10 mins / day • Steady JLPT/SSW progress' },
  { tier: 'SERIOUS', label: 'Serious', xp: 50, subtitle: '20 mins / day • Fast exam mastery' },
  { tier: 'INTENSE', label: 'Intense', xp: 100, subtitle: '35 mins / day • Immersion sprint' },
];

export type DailyPracticeRewardType = 'GEMS' | 'DIAMONDS' | 'XP' | 'HEARTS';

export interface DailyPracticeRewardConfigItem {
  day: number;
  rewardType: DailyPracticeRewardType;
  amount: number;
}

export const DEFAULT_DAILY_PRACTICE_REWARDS: DailyPracticeRewardConfigItem[] = [
  { day: 1, rewardType: 'GEMS', amount: 20 },
  { day: 2, rewardType: 'GEMS', amount: 25 },
  { day: 3, rewardType: 'XP', amount: 30 },
  { day: 4, rewardType: 'GEMS', amount: 35 },
  { day: 5, rewardType: 'DIAMONDS', amount: 1 },
  { day: 6, rewardType: 'HEARTS', amount: 2 },
  { day: 7, rewardType: 'GEMS', amount: 50 },
  { day: 8, rewardType: 'XP', amount: 60 },
  { day: 9, rewardType: 'GEMS', amount: 75 },
  { day: 10, rewardType: 'DIAMONDS', amount: 5 },
];

export interface EconomyConfigRecord {
  maxHearts: number;
  refillMinutesPerHeart: number;
  welcomeGems: number;
  gemCostOneHeart: number;
  gemCostFullRefill: number;
  gemCostUnlimited24h: number;
  gemRewardLessonComplete: number;
  gemRewardPerfectBonus: number;
  gemRewardChest: number;
  practiceQuestionsPerHeart: number;
  gemCostStreakFreeze: number;
  maxStreakFreezes: number;
  gemRewardDailyGoalMet: number;
  gemRewardStreakMilestone7: number;
  dailyGemGiftEnabled: boolean;
  dailyGemGiftAmount: number;
  heartsOnLevelComplete: number;
  dailyPracticeRewards?: DailyPracticeRewardConfigItem[];
  updatedAt?: string;
}

export interface UserStreakState {
  currentStreak: number;
  longestStreak: number;
  completedToday: boolean;
  frozenYesterday: boolean;
  streakFreezes: number;
  maxStreakFreezes: number;
  todayKey: string;
  todayXp: number;
  todayCompletions: number;
  dailyCompletionsByDate: Record<string, number>;
  dailyGoalTier: DailyGoalTierKey;
  dailyGoalXp: number;
  dailyGoalMetToday: boolean;
  activeDates: string[];
  frozenDates: string[];
  dailyXpByDate: Record<string, number>;
}

export type SubscriptionPlanId = 'FREE' | 'PRO' | 'MAX' | 'SUPREME';

export interface WalletSubscriptionState {
  planId: SubscriptionPlanId;
  planName: string;
  priceMonthlyUsd: number;
  diamonds: number;
  freeQuestionsRemaining: number;
  diamondCostPerQuestion: number;
  dailyDiamonds: number;
  welcomeDiamonds: number;
  welcomeFreeQuestions: number;
  unlimitedQuestions: boolean;
  unlimitedHearts: boolean;
  enforceDiamondQuestionCost: boolean;
  chargeDiamondsOnMistakeReplay: boolean;
  allowInstantStudentPlanSwitch: boolean;
  totalQuestionsAnswered: number;
  lastDailyDiamondsDate: string | null;
  dailyDiamondsGranted: number;
}

export interface UserEconomyWallet {
  userId: string;
  hearts: number;
  rawHearts: number;
  maxHearts: number;
  gems: number;
  hasUnlimitedHearts: boolean;
  unlimitedHeartsUntil: string | null;
  nextHeartInSeconds: number;
  heartRegen?: 'every_3h' | 'wait_1_day' | 'idle';
  mistakesCount: number;
  streak: UserStreakState;
  config: EconomyConfigRecord;
  subscription?: WalletSubscriptionState;
}

export interface HeartPracticeQuestion {
  id: string;
  mistakeDocId?: string;
  source: 'mistake' | 'course_review';
  subCategoryTitle: string;
  prompt: string;
  japaneseText?: string;
  options: string[];
  correctOptionIndex: number;
  explanation?: string;
  explanationFontSize?: number;
}

export interface WrongAnswerConfigRecord {
  enableEndLessonMistakeReplay: boolean;
  deductHeartDuringReplay: boolean;
  autoSaveToMistakesInbox: boolean;
  scheduleSpacedRepetition: boolean;
  srsBox1Hours: number;
  srsBox2Hours: number;
  srsBox3Hours: number;
  masteryStreakTarget: number;
  updatedAt?: string;
}

export const DEFAULT_WRONG_ANSWER_CONFIG: WrongAnswerConfigRecord = {
  enableEndLessonMistakeReplay: true,
  deductHeartDuringReplay: false,
  autoSaveToMistakesInbox: true,
  scheduleSpacedRepetition: true,
  srsBox1Hours: 4,
  srsBox2Hours: 24,
  srsBox3Hours: 72,
  masteryStreakTarget: 3,
};

export interface MistakeInboxItem {
  id: string;
  structure: string;
  subCategoryId: string;
  subCategoryTitle: string;
  prompt: string;
  japaneseText: string;
  audioText: string;
  options: string[];
  correctOptionIndex: number;
  wordTiles: string[];
  correctSentenceOrder: string[];
  pairs: Array<{ left: string; right: string }>;
  correctBoolean: boolean;
  weakTerm: string;
  correctAnswerDisplay: string;
  explanation: string;
  explanationFontSize?: number;
  wrongCount: number;
  srsBox: number;
  correctStreak: number;
  masteryTarget: number;
  status: string;
  nextReviewAt: string;
  isDueNow: boolean;
}

export interface WeakWordSummaryItem {
  term: string;
  correctAnswerDisplay: string;
  prompt: string;
  subCategoryTitle: string;
  totalMisses: number;
  status: string;
  mistakeId: string;
}

export interface MistakesInboxResponse {
  items: MistakeInboxItem[];
  weakWords: WeakWordSummaryItem[];
  summary: {
    total: number;
    activeCount: number;
    dueNowCount: number;
    masteredCount: number;
  };
  wrongAnswerConfig: WrongAnswerConfigRecord;
}

export const DEFAULT_ECONOMY_CONFIG: EconomyConfigRecord = {
  maxHearts: 5,
  refillMinutesPerHeart: 30,
  welcomeGems: 250,
  gemCostOneHeart: 100,
  gemCostFullRefill: 350,
  gemCostUnlimited24h: 600,
  gemRewardLessonComplete: 15,
  gemRewardPerfectBonus: 10,
  gemRewardChest: 50,
  practiceQuestionsPerHeart: 5,
  gemCostStreakFreeze: 200,
  maxStreakFreezes: 2,
  gemRewardDailyGoalMet: 20,
  gemRewardStreakMilestone7: 50,
  dailyGemGiftEnabled: true,
  dailyGemGiftAmount: 20,
  heartsOnLevelComplete: 4,
};

function getLocalTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export interface DailyQuestProgress {
  id: string;
  title: string;
  current: number;
  target: number;
  progress: number;
  done: boolean;
}

export function buildDailyQuests(streak: UserStreakState): DailyQuestProgress[] {
  const xpTarget = Math.max(1, Number(streak.dailyGoalXp) || 20);
  const lessonTarget = 2;
  const todayXp = Math.max(0, Number(streak.todayXp) || 0);
  const lessonsToday = Math.max(
    0,
    Number(streak.todayCompletions ?? streak.dailyCompletionsByDate?.[streak.todayKey] ?? 0) || 0,
  );
  const studiedToday = streak.completedToday ? 1 : 0;
  const rows = [
    { id: 'xp', title: `Earn ${xpTarget} XP`, current: todayXp, target: xpTarget },
    { id: 'lessons', title: 'Complete 2 lessons', current: lessonsToday, target: lessonTarget },
    { id: 'study', title: 'Study today', current: studiedToday, target: 1 },
  ];
  return rows.map((row) => {
    const current = Math.min(row.current, row.target);
    return {
      ...row,
      current,
      progress: Math.min(100, Math.round((current / row.target) * 100)),
      done: row.current >= row.target,
    };
  });
}

export function createFallbackWallet(userId: string): UserEconomyWallet {
  return {
    userId,
    hearts: DEFAULT_ECONOMY_CONFIG.maxHearts,
    rawHearts: DEFAULT_ECONOMY_CONFIG.maxHearts,
    maxHearts: DEFAULT_ECONOMY_CONFIG.maxHearts,
    gems: DEFAULT_ECONOMY_CONFIG.welcomeGems,
    hasUnlimitedHearts: false,
    unlimitedHeartsUntil: null,
    nextHeartInSeconds: 0,
    mistakesCount: 0,
    streak: {
      currentStreak: 0,
      longestStreak: 0,
      completedToday: false,
      frozenYesterday: false,
      streakFreezes: 0,
      maxStreakFreezes: DEFAULT_ECONOMY_CONFIG.maxStreakFreezes,
      todayKey: getLocalTodayKey(),
      todayXp: 0,
      todayCompletions: 0,
      dailyCompletionsByDate: {},
      dailyGoalTier: 'REGULAR',
      dailyGoalXp: 20,
      dailyGoalMetToday: false,
      activeDates: [],
      frozenDates: [],
      dailyXpByDate: {},
    },
    config: DEFAULT_ECONOMY_CONFIG,
    subscription: {
      planId: 'FREE',
      planName: 'Knowmili Free',
      priceMonthlyUsd: 0,
      diamonds: 100,
      freeQuestionsRemaining: 20,
      diamondCostPerQuestion: 5,
      dailyDiamonds: 10,
      welcomeDiamonds: 100,
      welcomeFreeQuestions: 20,
      unlimitedQuestions: false,
      unlimitedHearts: false,
      enforceDiamondQuestionCost: true,
      chargeDiamondsOnMistakeReplay: false,
      allowInstantStudentPlanSwitch: true,
      totalQuestionsAnswered: 0,
      lastDailyDiamondsDate: null,
      dailyDiamondsGranted: 0,
    },
  };
}

export function formatCountdownMmSs(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hours > 0) {
    return `${hours}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

const ECONOMY_SYNC_CHANNEL = 'knowmili-economy-sync';
const ECONOMY_SYNC_KEY = 'knowmili_economy_updated_at';
const ECONOMY_SYNC_EVENT = 'knowmili:economy-updated';

export function broadcastEconomyUpdate(): void {
  const payload = { updatedAt: Date.now() };
  try {
    localStorage.setItem(ECONOMY_SYNC_KEY, JSON.stringify(payload));
  } catch {
    // ignore
  }
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(ECONOMY_SYNC_CHANNEL);
      ch.postMessage(payload);
      ch.close();
    }
  } catch {
    // ignore
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(ECONOMY_SYNC_EVENT, { detail: payload }));
  }
}

export function subscribeEconomyUpdates(onUpdate: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined;

  let ch: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      ch = new BroadcastChannel(ECONOMY_SYNC_CHANNEL);
      ch.onmessage = () => onUpdate();
    }
  } catch {
    ch = null;
  }

  const onStorage = (e: StorageEvent) => {
    if (e.key === ECONOMY_SYNC_KEY) onUpdate();
  };
  const onCustom = () => onUpdate();

  window.addEventListener('storage', onStorage);
  window.addEventListener(ECONOMY_SYNC_EVENT, onCustom);

  return () => {
    if (ch) ch.close();
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(ECONOMY_SYNC_EVENT, onCustom);
  };
}

export async function fetchEconomyWallet(userId: string): Promise<UserEconomyWallet> {
  if (!userId || typeof fetch !== 'function') {
    return createFallbackWallet(userId || 'guest');
  }
  try {
    const res = await fetch(
      `${env.VITE_API_BASE_URL}/catalog/economy/wallet?userId=${encodeURIComponent(userId)}`,
      { cache: 'no-store' },
    );
    if (!res.ok) return createFallbackWallet(userId);
    return (await res.json()) as UserEconomyWallet;
  } catch {
    return createFallbackWallet(userId);
  }
}

export async function spendQuestionDiamonds(
  userId: string,
  isReplayPhase = false,
  subCategoryId = '',
  levelNumber = 0,
): Promise<{
  allowed: boolean;
  chargedDiamonds: number;
  chargedGems: number;
  usedFreeQuestion: boolean;
  coveredByCourse: boolean;
  repractice: boolean;
  lessonFreeTime: boolean;
  wallet: UserEconomyWallet;
}> {
  const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/economy/spend-question`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      userId,
      isReplayPhase,
      subCategoryId: subCategoryId || undefined,
      levelNumber: levelNumber > 0 ? levelNumber : undefined,
    }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    message?: string | string[];
    wallet?: UserEconomyWallet;
    chargedDiamonds?: number;
    chargedGems?: number;
    usedFreeQuestion?: boolean;
    coveredByCourse?: boolean;
    repractice?: boolean;
    lessonFreeTime?: boolean;
    allowed?: boolean;
  };
  if (!res.ok || !data.wallet) {
    const raw = data.message;
    const message = Array.isArray(raw) ? raw.join(', ') : raw || 'Not enough Diamonds for this question.';
    throw new Error(message);
  }
  broadcastEconomyUpdate();
  return {
    allowed: data.allowed !== false,
    chargedDiamonds: data.chargedDiamonds ?? 0,
    chargedGems: data.chargedGems ?? 0,
    usedFreeQuestion: Boolean(data.usedFreeQuestion),
    coveredByCourse: Boolean(data.coveredByCourse),
    repractice: Boolean(data.repractice),
    lessonFreeTime: Boolean(data.lessonFreeTime),
    wallet: data.wallet,
  };
}

export async function switchSubscriptionPlan(
  userId: string,
  planId: SubscriptionPlanId,
): Promise<{ status: 'ACTIVE' | 'PENDING' | 'UNCHANGED'; wallet: UserEconomyWallet }> {
  const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/subscriptions/switch`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId, planId }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    message?: string | string[];
    status?: 'ACTIVE' | 'PENDING' | 'UNCHANGED';
    wallet?: UserEconomyWallet;
  };
  if (!res.ok || !data.wallet || !data.status) {
    const raw = data.message;
    const message = Array.isArray(raw) ? raw.join(', ') : raw || 'Could not update the subscription plan.';
    throw new Error(message);
  }
  broadcastEconomyUpdate();
  return { status: data.status, wallet: data.wallet };
}

export async function deductEconomyHeart(
  userId: string,
  mistake?: {
    questionId?: string;
    levelNumber?: number;
    structure?: string;
    subCategoryId?: string;
    subCategoryTitle?: string;
    prompt?: string;
    japaneseText?: string;
    audioText?: string;
    options?: string[];
    correctOptionIndex?: number;
    wordTiles?: string[];
    correctSentenceOrder?: string[];
    pairs?: Array<{ left: string; right: string }>;
    correctBoolean?: boolean;
    explanation?: string;
    explanationFontSize?: number;
    isReplayPhase?: boolean;
  },
): Promise<UserEconomyWallet> {
  const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/economy/deduct-heart`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId, mistake }),
  });
  if (!res.ok) {
    return fetchEconomyWallet(userId);
  }
  const updated = (await res.json()) as UserEconomyWallet;
  broadcastEconomyUpdate();
  return updated;
}

export async function buyEconomyHearts(
  userId: string,
  item: 'ONE_HEART' | 'FULL_REFILL' | 'UNLIMITED_24H' | 'STREAK_FREEZE',
): Promise<UserEconomyWallet> {
  const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/economy/buy-hearts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId, item }),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { message?: string | string[] };
    const msg = Array.isArray(err.message)
      ? err.message.join(', ')
      : err.message || 'Unable to complete Gem purchase.';
    throw new Error(msg);
  }
  const updated = (await res.json()) as UserEconomyWallet;
  broadcastEconomyUpdate();
  return updated;
}

export async function updateEconomyDailyGoal(
  userId: string,
  dailyGoalTier: DailyGoalTierKey,
  dailyGoalXp: number,
): Promise<UserEconomyWallet> {
  const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/economy/daily-goal`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId, dailyGoalTier, dailyGoalXp }),
  });
  if (!res.ok) {
    return fetchEconomyWallet(userId);
  }
  const updated = (await res.json()) as UserEconomyWallet;
  broadcastEconomyUpdate();
  return updated;
}

export async function rewardEconomyGems(
  userId: string,
  reason:
    | 'LESSON_COMPLETE'
    | 'PERFECT_LESSON'
    | 'CHEST_CLAIM'
    | 'ALPHABET_COMPLETE'
    | 'READING_COMPLETE',
  claimKey?: string,
  xpEarned?: number,
): Promise<{ wallet: UserEconomyWallet; gemsAdded: number; heartsAdded: number; alreadyClaimed: boolean }> {
  const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/economy/reward-gems`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId, reason, claimKey, xpEarned }),
  });
  if (!res.ok) {
    const fallback = await fetchEconomyWallet(userId);
    return { wallet: fallback, gemsAdded: 0, heartsAdded: 0, alreadyClaimed: false };
  }
  const result = (await res.json()) as {
    wallet: UserEconomyWallet;
    gemsAdded: number;
    heartsAdded?: number;
    alreadyClaimed: boolean;
  };
  broadcastEconomyUpdate();
  return { ...result, heartsAdded: result.heartsAdded ?? 0 };
}

export async function fetchHeartPracticeQuestions(userId: string): Promise<{
  targetCount: number;
  questions: HeartPracticeQuestion[];
}> {
  const res = await fetch(
    `${env.VITE_API_BASE_URL}/catalog/economy/practice-questions?userId=${encodeURIComponent(userId)}`,
    { cache: 'no-store' },
  );
  if (!res.ok) {
    throw new Error('Failed to load practice questions.');
  }
  return (await res.json()) as {
    targetCount: number;
    questions: HeartPracticeQuestion[];
  };
}

export async function completeHeartPractice(
  userId: string,
  resolvedMistakeIds: string[],
): Promise<{ wallet: UserEconomyWallet; heartEarned: number; bonusGems: number }> {
  const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/economy/complete-practice`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId, resolvedMistakeIds }),
  });
  if (!res.ok) {
    throw new Error('Failed to record practice reward.');
  }
  const result = (await res.json()) as {
    wallet: UserEconomyWallet;
    heartEarned: number;
    bonusGems: number;
  };
  broadcastEconomyUpdate();
  return result;
}

export async function fetchMistakesInbox(userId: string): Promise<MistakesInboxResponse> {
  const fallback: MistakesInboxResponse = {
    items: [],
    weakWords: [],
    summary: { total: 0, activeCount: 0, dueNowCount: 0, masteredCount: 0 },
    wrongAnswerConfig: DEFAULT_WRONG_ANSWER_CONFIG,
  };
  if (!userId || typeof fetch !== 'function') return fallback;
  try {
    const res = await fetch(
      `${env.VITE_API_BASE_URL}/catalog/economy/mistakes-inbox?userId=${encodeURIComponent(userId)}`,
      { cache: 'no-store' },
    );
    if (!res.ok) return fallback;
    return (await res.json()) as MistakesInboxResponse;
  } catch {
    return fallback;
  }
}

export async function reviewMistakeSrsItem(
  userId: string,
  mistakeId: string,
  isCorrect: boolean,
): Promise<MistakesInboxResponse> {
  const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/economy/review-mistake`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId, mistakeId, isCorrect }),
  });
  if (!res.ok) {
    return fetchMistakesInbox(userId);
  }
  const data = (await res.json()) as MistakesInboxResponse;
  broadcastEconomyUpdate();
  return data;
}

export async function dismissMistakeInboxItem(
  userId: string,
  mistakeId: string,
): Promise<MistakesInboxResponse> {
  const res = await fetch(
    `${env.VITE_API_BASE_URL}/catalog/economy/mistakes-inbox/${encodeURIComponent(mistakeId)}?userId=${encodeURIComponent(userId)}`,
    { method: 'DELETE' },
  );
  if (!res.ok) {
    return fetchMistakesInbox(userId);
  }
  const data = (await res.json()) as MistakesInboxResponse;
  broadcastEconomyUpdate();
  return data;
}

/**
 * Live Economy Wallet hook with 1-second auto-refill countdown ticker.
 * Uses standard React state/effect (no QueryClient dependency) so it works safely in all layouts & unit tests.
 */
export function useEconomyWallet(userId: string | undefined) {
  const safeUid = userId ?? '';
  const [wallet, setWallet] = useState<UserEconomyWallet>(() =>
    createFallbackWallet(safeUid || 'guest'),
  );
  const [countdownSeconds, setCountdownSeconds] = useState<number>(0);
  const [isLoaded, setIsLoaded] = useState<boolean>(false);

  const refresh = useCallback(async () => {
    if (!safeUid || typeof fetch !== 'function') return;
    const data = await fetchEconomyWallet(safeUid);
    setWallet(data);
    setCountdownSeconds(data.nextHeartInSeconds || 0);
    setIsLoaded(true);
  }, [safeUid]);

  useEffect(() => {
    if (!safeUid) return;
    void refresh();
    return subscribeEconomyUpdates(() => {
      void refresh();
    });
  }, [refresh, safeUid]);

  useEffect(() => {
    if (countdownSeconds <= 0 || wallet.rawHearts >= wallet.maxHearts) return;
    const timer = window.setInterval(() => {
      setCountdownSeconds((prev) => {
        if (prev <= 1) {
          void refresh();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [countdownSeconds, refresh, wallet.maxHearts, wallet.rawHearts]);

  const applyWallet = useCallback((next: UserEconomyWallet) => {
    setWallet(next);
    setCountdownSeconds(next.nextHeartInSeconds || 0);
    setIsLoaded(true);
  }, []);

  return {
    wallet,
    countdownSeconds,
    isLoaded,
    refresh,
    applyWallet,
  };
}
