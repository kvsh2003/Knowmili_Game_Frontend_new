import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Brain,
  CheckCircle2,
  Clock,
  Eye,
  Gem,
  Heart,
  Inbox,
  Languages,
  Play,
  RotateCcw,
  ShieldCheck,
  Target,
  Trash2,
  Volume2,
  XCircle,
} from 'lucide-react';
import { GeminiIcon as Sparkles } from '@/components/ui/GeminiIcon';
import { Button } from '@/components/ui/button';
import { env } from '@/config/env';
import { HeartsGemShopModal } from './HeartsGemShopModal';
import {
  DEFAULT_WRONG_ANSWER_CONFIG,
  completeHeartPractice,
  dismissMistakeInboxItem,
  fetchHeartPracticeQuestions,
  fetchMistakesInbox,
  formatCountdownMmSs,
  reviewMistakeSrsItem,
  rewardEconomyGems,
  subscribeEconomyUpdates,
  useEconomyWallet,
  type HeartPracticeQuestion,
  type MistakeInboxItem,
  type MistakesInboxResponse,
} from './economyShared';

function speakPracticeJapanese(text: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.trim());
    u.lang = 'ja-JP';
    u.rate = 0.88;
    window.speechSynthesis.speak(u);
  } catch {
    // ignore
  }
}

function formatNextReviewLabel(iso: string, status: string, isDueNow: boolean): string {
  if (status === 'MASTERED') return 'Mastered';
  if (isDueNow) return 'Due Now';
  const target = new Date(iso).getTime();
  const diffMs = target - Date.now();
  if (diffMs <= 0) return 'Due Now';
  const hours = Math.ceil(diffMs / (1000 * 60 * 60));
  if (hours < 24) return `Next review in ${hours}h`;
  const days = Math.ceil(hours / 24);
  return `Next review in ${days}d`;
}

interface UnifiedDrillItem {
  key: string;
  mistakeId?: string;
  structure: string;
  sourceLabel: string;
  prompt: string;
  japaneseText?: string;
  audioText?: string;
  options: string[];
  correctOptionIndex: number;
  wordTiles?: string[];
  correctSentenceOrder?: string[];
  pairs?: Array<{ left: string; right: string }>;
  correctBoolean?: boolean;
  explanation?: string;
  explanationFontSize?: number;
  isReplay?: boolean;
}

function mistakeToDrillItem(item: MistakeInboxItem): UnifiedDrillItem {
  return {
    key: item.id,
    mistakeId: item.id,
    structure: item.structure || 'MULTIPLE_CHOICE',
    sourceLabel: item.subCategoryTitle || 'Mistakes Inbox',
    prompt: item.prompt,
    japaneseText: item.japaneseText,
    audioText: item.audioText,
    options: item.options,
    correctOptionIndex: item.correctOptionIndex,
    wordTiles:
      item.wordTiles && item.wordTiles.length > 0
        ? item.wordTiles
        : item.correctSentenceOrder,
    correctSentenceOrder: item.correctSentenceOrder,
    pairs: item.pairs,
    correctBoolean: item.correctBoolean,
    explanation: item.explanation,
    explanationFontSize: item.explanationFontSize,
  };
}

function heartQuestionToDrillItem(q: HeartPracticeQuestion): UnifiedDrillItem {
  return {
    key: q.id,
    mistakeId: q.mistakeDocId,
    structure: 'MULTIPLE_CHOICE',
    sourceLabel: q.subCategoryTitle,
    prompt: q.prompt,
    japaneseText: q.japaneseText,
    options: q.options,
    correctOptionIndex: q.correctOptionIndex,
    explanation: q.explanation,
    explanationFontSize: q.explanationFontSize,
  };
}

export function HeartPracticeHub({ uid }: { uid: string }) {
  const [searchParams] = useSearchParams();
  const autoStartHeart = searchParams.get('mode') === 'earn-heart';
  const initialTabParam = searchParams.get('tab');
  const returnTo = searchParams.get('returnTo') || '';

  const { wallet, countdownSeconds, applyWallet, refresh: refreshWallet } = useEconomyWallet(uid);
  const [practiceConfig, setPracticeConfig] = useState<{
    enabled: boolean;
    title: string;
    subtitle: string;
    heartCard?: {
      visible: boolean;
      badge: string;
      title: string;
      description: string;
      ctaLabel: string;
    };
    srsCard?: {
      visible: boolean;
      badge: string;
      title: string;
      description: string;
      ctaLabel: string;
    };
    gemShopCard?: {
      visible: boolean;
      badge: string;
      title: string;
      description: string;
      ctaLabel: string;
    };
    customDrills: Array<{
      id: string;
      title: string;
      description: string;
      tag: string;
      targetRoute: string;
      xpReward: number;
      active: boolean;
    }>;
  } | null>(null);

  useEffect(() => {
    void fetch(`${env.VITE_API_BASE_URL}/catalog/practice-config`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setPracticeConfig(data);
      })
      .catch(() => undefined);
  }, []);
  const [activeTab, setActiveTab] = useState<'hub' | 'mistakes' | 'weak-words'>(() => {
    if (initialTabParam === 'mistakes') return 'mistakes';
    if (initialTabParam === 'weak-words') return 'weak-words';
    return 'hub';
  });
  const [inboxFilter, setInboxFilter] = useState<'ALL' | 'DUE' | 'LEARNING' | 'MASTERED'>('ALL');
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [shopOpen, setShopOpen] = useState(false);

  const [inboxData, setInboxData] = useState<MistakesInboxResponse>({
    items: [],
    weakWords: [],
    summary: { total: 0, activeCount: 0, dueNowCount: 0, masteredCount: 0 },
    wrongAnswerConfig: DEFAULT_WRONG_ANSWER_CONFIG,
  });

  // Unified Interactive Drill State (supports BOTH "Earn +1 Heart" and "Spaced Repetition SRS Review")
  const [drillMode, setDrillMode] = useState<'heart' | 'srs' | null>(null);
  const [loadingDrill, setLoadingDrill] = useState(false);
  const [queue, setQueue] = useState<UnifiedDrillItem[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [replayQueue, setReplayQueue] = useState<UnifiedDrillItem[]>([]);
  const [replaySplashCount, setReplaySplashCount] = useState<number | null>(null);

  // Per-question answer states across structures
  const [selectedOptionIdx, setSelectedOptionIdx] = useState<number | null>(null);
  const [selectedBool, setSelectedBool] = useState<boolean | null>(null);
  const [pickedTiles, setPickedTiles] = useState<string[]>([]);
  const [matchedPairs, setMatchedPairs] = useState<Record<number, string>>({});
  const [checkedState, setCheckedState] = useState<'correct' | 'wrong' | null>(null);
  const [firstTryPassedMistakeIds, setFirstTryPassedMistakeIds] = useState<string[]>([]);

  const [sessionDone, setSessionDone] = useState<{
    mode: 'heart' | 'srs';
    heartEarned: number;
    bonusGems: number;
    reviewedCount: number;
  } | null>(null);

  const loadInbox = useCallback(async () => {
    if (!uid) return;
    const data = await fetchMistakesInbox(uid);
    setInboxData(data);
  }, [uid]);

  useEffect(() => {
    void loadInbox();
    return subscribeEconomyUpdates(() => {
      void loadInbox();
    });
  }, [loadInbox]);

  const resetQuestionInputs = () => {
    setSelectedOptionIdx(null);
    setSelectedBool(null);
    setPickedTiles([]);
    setMatchedPairs({});
    setCheckedState(null);
  };

  const startHeartPracticeSession = useCallback(async () => {
    if (!uid) return;
    setLoadingDrill(true);
    setSessionDone(null);
    try {
      const data = await fetchHeartPracticeQuestions(uid);
      setQueue(data.questions.map(heartQuestionToDrillItem));
      setReplayQueue([]);
      setReplaySplashCount(null);
      setCurrentIdx(0);
      setFirstTryPassedMistakeIds([]);
      resetQuestionInputs();
      setDrillMode('heart');
    } finally {
      setLoadingDrill(false);
    }
  }, [uid]);

  const startSrsReviewSession = useCallback(
    (customItems?: MistakeInboxItem[]) => {
      const pool =
        customItems && customItems.length > 0
          ? customItems
          : inboxData.items.filter((i) => i.isDueNow).length > 0
            ? inboxData.items.filter((i) => i.isDueNow)
            : inboxData.items.filter((i) => i.status !== 'MASTERED');

      if (pool.length === 0) {
        void startHeartPracticeSession();
        return;
      }

      setSessionDone(null);
      setQueue(pool.slice(0, 10).map(mistakeToDrillItem));
      setReplayQueue([]);
      setReplaySplashCount(null);
      setCurrentIdx(0);
      setFirstTryPassedMistakeIds([]);
      resetQuestionInputs();
      setDrillMode('srs');
    },
    [inboxData.items, startHeartPracticeSession],
  );

  useEffect(() => {
    if (autoStartHeart && drillMode === null && !sessionDone) {
      void startHeartPracticeSession();
    }
  }, [autoStartHeart, drillMode, sessionDone, startHeartPracticeSession]);

  const currentQuestion = queue[currentIdx] ?? null;

  // Deterministic tile/pair presentation for Sentence Builder & Matching Pairs
  const effectiveStructure = useMemo(() => {
    if (!currentQuestion) return 'MULTIPLE_CHOICE';
    if (
      currentQuestion.structure === 'SENTENCE_BUILDER' &&
      (currentQuestion.correctSentenceOrder?.length ?? 0) > 0
    ) {
      return 'SENTENCE_BUILDER';
    }
    if (
      currentQuestion.structure === 'MATCHING_PAIRS' &&
      (currentQuestion.pairs?.length ?? 0) > 0
    ) {
      return 'MATCHING_PAIRS';
    }
    if (currentQuestion.structure === 'TRUE_FALSE' && currentQuestion.options.length < 2) {
      return 'TRUE_FALSE';
    }
    return 'MULTIPLE_CHOICE';
  }, [currentQuestion]);

  const sentencePoolTiles = useMemo(() => {
    if (!currentQuestion || effectiveStructure !== 'SENTENCE_BUILDER') return [];
    const base =
      currentQuestion.wordTiles && currentQuestion.wordTiles.length > 0
        ? [...currentQuestion.wordTiles]
        : [...(currentQuestion.correctSentenceOrder ?? [])];
    return [...base].reverse();
  }, [currentQuestion, effectiveStructure]);

  const canCheckCurrent = useMemo(() => {
    if (!currentQuestion) return false;
    if (effectiveStructure === 'SENTENCE_BUILDER') return pickedTiles.length > 0;
    if (effectiveStructure === 'MATCHING_PAIRS') {
      const pairLen = currentQuestion.pairs?.length ?? 0;
      return pairLen > 0 && Object.keys(matchedPairs).length >= pairLen;
    }
    if (effectiveStructure === 'TRUE_FALSE') return selectedBool !== null;
    return selectedOptionIdx !== null;
  }, [
    currentQuestion,
    effectiveStructure,
    matchedPairs,
    pickedTiles.length,
    selectedBool,
    selectedOptionIdx,
  ]);

  const handleCheckAnswer = () => {
    if (!currentQuestion || !canCheckCurrent) return;
    let isCorrect = false;
    if (effectiveStructure === 'SENTENCE_BUILDER') {
      isCorrect =
        pickedTiles.join(' ') === (currentQuestion.correctSentenceOrder ?? []).join(' ');
    } else if (effectiveStructure === 'MATCHING_PAIRS') {
      isCorrect = (currentQuestion.pairs ?? []).every(
        (pair, idx) => matchedPairs[idx] === pair.right,
      );
    } else if (effectiveStructure === 'TRUE_FALSE') {
      isCorrect = selectedBool === Boolean(currentQuestion.correctBoolean);
    } else {
      isCorrect = selectedOptionIdx === currentQuestion.correctOptionIndex;
    }

    if (isCorrect) {
      setCheckedState('correct');
      if (!currentQuestion.isReplay && currentQuestion.mistakeId) {
        setFirstTryPassedMistakeIds((prev) =>
          prev.includes(currentQuestion.mistakeId!)
            ? prev
            : [...prev, currentQuestion.mistakeId!],
        );
        if (drillMode === 'srs') {
          void reviewMistakeSrsItem(uid, currentQuestion.mistakeId, true).then(setInboxData);
        }
      }
    } else {
      setCheckedState('wrong');
      if (!currentQuestion.isReplay && currentQuestion.mistakeId && drillMode === 'srs') {
        void reviewMistakeSrsItem(uid, currentQuestion.mistakeId, false).then(setInboxData);
      }
      // Queue for End-of-Round Mistake Replay ("Let's fix the ones you missed!")
      setReplayQueue((prev) => [
        ...prev,
        {
          ...currentQuestion,
          key: `${currentQuestion.key}-replay-${Date.now()}`,
          isReplay: true,
        },
      ]);
    }
  };

  const handleContinue = async () => {
    if (currentIdx + 1 < queue.length) {
      setCurrentIdx((i) => i + 1);
      resetQuestionInputs();
      return;
    }

    // End of current pass — if any question was missed, trigger "Let's fix the ones you missed!" Replay!
    if (replayQueue.length > 0) {
      const nextReplay = [...replayQueue];
      setReplayQueue([]);
      setQueue(nextReplay);
      setCurrentIdx(0);
      setReplaySplashCount(nextReplay.length);
      resetQuestionInputs();
      return;
    }

    // All questions (including Mistake Replay) answered 100% right!
    if (drillMode === 'heart') {
      const result = await completeHeartPractice(uid, firstTryPassedMistakeIds);
      applyWallet(result.wallet);
      await loadInbox();
      setDrillMode(null);
      setSessionDone({
        mode: 'heart',
        heartEarned: result.heartEarned,
        bonusGems: result.bonusGems,
        reviewedCount: firstTryPassedMistakeIds.length,
      });
    } else {
      const gemRes = await rewardEconomyGems(uid, 'ALPHABET_COMPLETE');
      applyWallet(gemRes.wallet);
      await Promise.all([loadInbox(), refreshWallet()]);
      setDrillMode(null);
      setSessionDone({
        mode: 'srs',
        heartEarned: 0,
        bonusGems: gemRes.gemsAdded,
        reviewedCount: queue.length,
      });
    }
  };

  const filteredInboxItems = useMemo(() => {
    return inboxData.items.filter((item) => {
      if (inboxFilter === 'DUE') return item.isDueNow;
      if (inboxFilter === 'LEARNING') return item.status !== 'MASTERED';
      if (inboxFilter === 'MASTERED') return item.status === 'MASTERED';
      return true;
    });
  }, [inboxData.items, inboxFilter]);

  const progressPct =
    queue.length > 0
      ? Math.min(
          100,
          Math.round(((currentIdx + (checkedState === 'correct' ? 1 : 0)) / queue.length) * 100),
        )
      : 0;

  return (
    <div className="space-y-6">
      {practiceConfig && practiceConfig.customDrills.some((d) => d.active) && (
        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-black text-[#11183C]">{practiceConfig.title}</h2>
              <p className="text-xs text-slate-600">{practiceConfig.subtitle}</p>
            </div>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {practiceConfig.customDrills
              .filter((d) => d.active)
              .map((drill) => (
                <Link
                  key={drill.id}
                  to={
                    drill.targetRoute.startsWith('/')
                      ? `/${uid}${drill.targetRoute}`
                      : `/${uid}/${drill.targetRoute}`
                  }
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/70 p-4 transition hover:border-black hover:bg-[#F6FDE8]"
                >
                  <div>
                    <span className="inline-flex rounded-full bg-black px-2.5 py-0.5 text-[10px] font-extrabold text-[#ADFF2F]">
                      {drill.tag || 'Practice'}
                    </span>
                    <h3 className="mt-2 text-sm font-extrabold text-[#11183C]">{drill.title}</h3>
                    <p className="mt-1 text-xs text-slate-600">{drill.description}</p>
                  </div>
                  <span className="mt-3 inline-flex items-center gap-1 text-xs font-black text-[#0B5FFF]">
                    Start Practice <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </Link>
              ))}
          </div>
        </section>
      )}
      {/* Top Status Banner */}
      <section className="rounded-3xl border border-neutral-200 bg-gradient-to-br from-[#11183C] via-[#1B2559] to-[#0B5FFF] p-6 text-white shadow-lg">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-xs font-extrabold text-[#ADFF2F]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>PRACTICE HUB • MISTAKES INBOX &amp; SPACED REPETITION</span>
            </div>
            <h2 className="text-xl font-black sm:text-2xl">
              Fix Past Mistakes, Master Weak Words &amp; Earn Free Hearts
            </h2>
            <p className="max-w-2xl text-xs font-medium text-white/85 sm:text-sm">
              Every missed exam question automatically enters your Personal Mistakes Inbox and
              Spaced Repetition schedule until you master it across consecutive reviews.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 rounded-2xl bg-white/15 px-4 py-2.5">
              <div className="flex items-center gap-1">
                {Array.from({ length: wallet.maxHearts }).map((_, idx) => {
                  const filled = wallet.hasUnlimitedHearts || idx < wallet.rawHearts;
                  return (
                    <Heart
                      key={idx}
                      className={`h-5 w-5 ${
                        filled ? 'fill-[#ADFF2F] text-[#ADFF2F]' : 'fill-white/15 text-white/35'
                      }`}
                    />
                  );
                })}
              </div>
              {!wallet.hasUnlimitedHearts &&
                wallet.rawHearts < wallet.maxHearts &&
                countdownSeconds > 0 && (
                  <span className="ml-1 inline-flex items-center gap-1 rounded-lg bg-black/30 px-2 py-0.5 text-[11px] font-black text-[#ADFF2F]">
                    <Clock className="h-3 w-3" />
                    {formatCountdownMmSs(countdownSeconds)}
                  </span>
                )}
              {wallet.hasUnlimitedHearts && (
                <span className="ml-1 inline-flex items-center gap-1 rounded-lg bg-[#ADFF2F] px-2 py-0.5 text-[10px] font-black text-black">
                  <ShieldCheck className="h-3 w-3" />
                  24h Shield
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShopOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-white px-4 py-2.5 text-xs font-black text-slate-900 shadow-sm transition hover:bg-[#ADFF2F]"
            >
              <Gem className="h-4 w-4 text-sky-600" />
              <span>{wallet.gems} Gems • Shop</span>
            </button>
          </div>
        </div>

        {/* 3 Sub-Navigation Tabs inside Practice Hub */}
        {drillMode === null && (
          <div className="mt-5 flex flex-wrap gap-2 border-t border-white/15 pt-4">
            <button
              type="button"
              onClick={() => setActiveTab('hub')}
              className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-xs font-extrabold transition ${
                activeTab === 'hub'
                  ? 'bg-[#ADFF2F] text-black shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Target className="h-3.5 w-3.5" />
              <span>Quick Drills &amp; Earn Hearts</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('mistakes')}
              className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-xs font-extrabold transition ${
                activeTab === 'mistakes'
                  ? 'bg-[#ADFF2F] text-black shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Inbox className="h-3.5 w-3.5" />
              <span>Personal Mistakes Inbox</span>
              <span className="rounded-full bg-black/20 px-2 py-0.5 text-[10px]">
                {inboxData.summary.activeCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('weak-words')}
              className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-xs font-extrabold transition ${
                activeTab === 'weak-words'
                  ? 'bg-[#ADFF2F] text-black shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Languages className="h-3.5 w-3.5" />
              <span>Weak Words &amp; Phrases</span>
              <span className="rounded-full bg-black/20 px-2 py-0.5 text-[10px]">
                {inboxData.weakWords.length}
              </span>
            </button>
          </div>
        )}
      </section>

      {/* Completion Celebration Card */}
      {sessionDone && drillMode === null && (
        <section className="rounded-3xl border-2 border-[#58CC02] bg-white p-8 text-center shadow-md">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-emerald-100 text-[#58CC02]">
            {sessionDone.mode === 'heart' ? (
              <Heart className="h-9 w-9 fill-rose-500 text-rose-500" />
            ) : (
              <Brain className="h-9 w-9" />
            )}
          </div>
          <h2 className="mt-4 text-2xl font-black text-neutral-900">
            {sessionDone.mode === 'heart'
              ? sessionDone.heartEarned > 0
                ? 'Awesome! You Earned +1 Heart!'
                : 'Practice Complete! (Hearts Full)'
              : 'Spaced Repetition Review Complete!'}
          </h2>
          <p className="mt-1.5 text-sm font-semibold text-neutral-600">
            Hearts:{' '}
            <strong className="text-rose-600">
              {wallet.hearts} / {wallet.maxHearts} ❤️
            </strong>{' '}
            • Bonus Earned:{' '}
            <strong className="text-sky-700">+{sessionDone.bonusGems} 💎 Gems</strong> • SRS Queue
            Updated!
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {returnTo && (
              <Link
                to={returnTo}
                className="inline-flex items-center gap-2 rounded-2xl bg-[#58CC02] px-6 py-3 text-xs font-black text-white shadow-md hover:bg-[#4ab300]"
              >
                <span>Return &amp; Continue Lesson</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            )}
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setSessionDone(null);
                setActiveTab('mistakes');
              }}
              className="rounded-2xl text-xs font-extrabold"
            >
              View Mistakes Inbox ({inboxData.summary.activeCount})
            </Button>
            <Button
              type="button"
              onClick={() => void startHeartPracticeSession()}
              className="rounded-2xl bg-black px-5 text-xs font-extrabold text-white hover:bg-neutral-800"
            >
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
              Practice Again
            </Button>
          </div>
        </section>
      )}

      {/* ACTIVE INTERACTIVE DRILL PLAYER (Supports Mistake Replay Splash + All Structures!) */}
      {drillMode !== null && replaySplashCount !== null ? (
        <section className="space-y-4 rounded-3xl border-2 border-amber-300 bg-white p-8 text-center shadow-lg">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
            <RotateCcw className="h-7 w-7" />
          </div>
          <span className="inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-black uppercase text-amber-900">
            Mistake Replay
          </span>
          <h3 className="text-2xl font-black text-neutral-900">
            Let&apos;s fix the ones you missed!
          </h3>
          <p className="mx-auto max-w-md text-sm font-semibold text-neutral-600">
            Answer the {replaySplashCount} missed question{replaySplashCount > 1 ? 's' : ''}{' '}
            correctly now to finish this review round and claim your reward.
          </p>
          <Button
            type="button"
            onClick={() => setReplaySplashCount(null)}
            className="rounded-2xl bg-[#58CC02] px-8 text-xs font-black text-white hover:bg-[#4ab300]"
          >
            Fix Missed Questions &rarr;
          </Button>
        </section>
      ) : drillMode !== null && currentQuestion ? (
        <section className="rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="mb-6 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
              <span className="inline-flex items-center gap-1.5 text-[#58CC02]">
                {drillMode === 'srs' ? (
                  <Brain className="h-4 w-4 text-[#7C3AED]" />
                ) : (
                  <Target className="h-4 w-4" />
                )}
                <span>
                  {currentQuestion.isReplay
                    ? `Mistake Replay • ${currentQuestion.sourceLabel}`
                    : drillMode === 'srs'
                      ? `Spaced Repetition • ${currentQuestion.sourceLabel}`
                      : `Heart Practice • ${currentQuestion.sourceLabel}`}
                </span>
              </span>
              <span className="text-neutral-500">
                Question {currentIdx + 1} of {queue.length} (Zero Heart Risk)
              </span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-neutral-100">
              <div
                className="h-full rounded-full bg-[#58CC02] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-lg font-black text-neutral-900 sm:text-xl">
              {currentQuestion.prompt}
            </h3>
            {(currentQuestion.japaneseText || currentQuestion.audioText) && (
              <div className="inline-flex items-center gap-3 rounded-2xl border border-neutral-200 bg-[#F6FDE8] px-4 py-2.5">
                <span className="text-base font-black text-neutral-900">
                  {currentQuestion.japaneseText || currentQuestion.audioText}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    speakPracticeJapanese(
                      currentQuestion.audioText || currentQuestion.japaneseText || '',
                    )
                  }
                  className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-white text-[#2E7D1B] shadow-2xs hover:bg-[#ADFF2F]"
                  title="Listen pronunciation"
                >
                  <Volume2 className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>

          {/* Structure 1: Sentence Builder */}
          {effectiveStructure === 'SENTENCE_BUILDER' && (
            <div className="mt-5 space-y-4">
              <div className="flex min-h-14 flex-wrap gap-2 rounded-2xl border-2 border-dashed border-neutral-300 bg-neutral-50 p-3">
                {pickedTiles.map((tile, idx) => (
                  <button
                    key={`${tile}-${idx}`}
                    type="button"
                    disabled={checkedState !== null}
                    onClick={() => setPickedTiles(pickedTiles.filter((_, i) => i !== idx))}
                    className="rounded-xl border border-neutral-300 bg-white px-3 py-1.5 text-sm font-extrabold text-black shadow-2xs"
                  >
                    {tile}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                {sentencePoolTiles.map((tile, idx) => (
                  <button
                    key={`pool-${tile}-${idx}`}
                    type="button"
                    disabled={checkedState !== null}
                    onClick={() => setPickedTiles([...pickedTiles, tile])}
                    className="rounded-xl border border-neutral-200 bg-[#F6FDE8] px-3.5 py-2 text-sm font-extrabold text-neutral-900 hover:bg-[#ADFF2F]"
                  >
                    {tile}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Structure 2: Matching Pairs */}
          {effectiveStructure === 'MATCHING_PAIRS' && (
            <div className="mt-5 space-y-3">
              {(currentQuestion.pairs ?? []).map((pair, idx) => (
                <div
                  key={`${pair.left}-${idx}`}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-neutral-50 p-3.5"
                >
                  <span className="text-sm font-black text-neutral-900">{pair.left}</span>
                  <select
                    disabled={checkedState !== null}
                    value={matchedPairs[idx] ?? ''}
                    onChange={(e) =>
                      setMatchedPairs((prev) => ({ ...prev, [idx]: e.target.value }))
                    }
                    className="rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs font-extrabold text-neutral-900 outline-none focus:border-black"
                  >
                    <option value="">Select match...</option>
                    {(currentQuestion.pairs ?? []).map((p, rIdx) => (
                      <option key={`${p.right}-${rIdx}`} value={p.right}>
                        {p.right}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          )}

          {/* Structure 3: True / False */}
          {effectiveStructure === 'TRUE_FALSE' && (
            <div className="mt-5 grid grid-cols-2 gap-3">
              {([true, false] as const).map((val) => (
                <button
                  key={String(val)}
                  type="button"
                  disabled={checkedState !== null}
                  onClick={() => setSelectedBool(val)}
                  className={`rounded-2xl border-2 p-4 text-center text-sm font-black transition ${
                    selectedBool === val
                      ? 'border-black bg-[#F6FDE8] text-black'
                      : 'border-neutral-200 bg-neutral-50 text-neutral-800 hover:bg-white'
                  }`}
                >
                  {val ? 'True' : 'False'}
                </button>
              ))}
            </div>
          )}

          {/* Structure 4: Multiple Choice / Listening / Fill Blank */}
          {effectiveStructure === 'MULTIPLE_CHOICE' && (
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {currentQuestion.options.map((opt, idx) => {
                const isSelected = selectedOptionIdx === idx;
                const isCorrect = idx === currentQuestion.correctOptionIndex;

                let style =
                  'border-neutral-200 bg-neutral-50 text-neutral-800 hover:border-black hover:bg-white';
                if (checkedState !== null) {
                  if (isCorrect) {
                    style = 'border-[#58CC02] bg-emerald-50 text-emerald-900';
                  } else if (isSelected) {
                    style = 'border-rose-500 bg-rose-50 text-rose-800';
                  }
                } else if (isSelected) {
                  style = 'border-black bg-[#F6FDE8] text-black ring-2 ring-black/10';
                }

                return (
                  <button
                    key={`${opt}-${idx}`}
                    type="button"
                    disabled={checkedState !== null}
                    onClick={() => setSelectedOptionIdx(idx)}
                    className={`rounded-2xl border-2 p-4 text-left text-sm font-extrabold transition ${style}`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          )}

          {checkedState !== null && (
            <div
              className={`mt-5 flex items-start gap-3 rounded-2xl p-4 text-xs font-bold ${
                checkedState === 'correct'
                  ? 'bg-emerald-50 text-emerald-900'
                  : 'bg-rose-50 text-rose-800'
              }`}
            >
              {checkedState === 'correct' ? (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#58CC02]" />
              ) : (
                <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              )}
              <div>
                <p className="text-sm font-black">
                  {checkedState === 'correct'
                    ? 'Great job! Spaced Repetition progress updated.'
                    : 'Not quite — we’ll replay this one at the end of this round!'}
                </p>
                {currentQuestion.explanation && (
                  <p
                    className="mt-1 whitespace-pre-line font-semibold opacity-90"
                    style={{
                      fontSize: `${Math.min(
                        40,
                        Math.max(10, Number(currentQuestion.explanationFontSize) || 14),
                      )}px`,
                      lineHeight: 1.5,
                    }}
                  >
                    {currentQuestion.explanation}
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="mt-6 flex items-center justify-between border-t border-neutral-100 pt-4">
            <button
              type="button"
              onClick={() => setDrillMode(null)}
              className="text-xs font-extrabold text-neutral-400 hover:text-neutral-800"
            >
              Exit Practice
            </button>

            {checkedState === null ? (
              <Button
                type="button"
                disabled={!canCheckCurrent}
                onClick={handleCheckAnswer}
                className="rounded-2xl bg-[#58CC02] px-6 text-xs font-black text-white hover:bg-[#4ab300]"
              >
                Check Answer
              </Button>
            ) : (
              <Button
                type="button"
                onClick={() => void handleContinue()}
                className="rounded-2xl bg-black px-6 text-xs font-black text-white hover:bg-neutral-800"
              >
                Continue →
              </Button>
            )}
          </div>
        </section>
      ) : null}

      {/* TAB 1: QUICK DRILLS & EARN HEARTS */}
      {drillMode === null && !sessionDone && activeTab === 'hub' && (
        <div className="grid gap-4 md:grid-cols-3">
          {/* Card 1: Practice to Earn +1 Heart */}
          {practiceConfig?.heartCard?.visible !== false && (
            <div className="flex flex-col justify-between rounded-3xl border-2 border-[#58CC02] bg-[#F6FDE8] p-6 shadow-xs">
              <div className="space-y-2.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#58CC02] px-3 py-1 text-[11px] font-black text-white">
                  <Heart className="h-3 w-3 fill-white" />
                  {practiceConfig?.heartCard?.badge || 'FREE +1 HEART'}
                </span>
                <h3 className="text-lg font-black text-neutral-900">
                  {practiceConfig?.heartCard?.title || 'Practice to Earn +1 Heart'}
                </h3>
                <p className="text-xs font-semibold leading-relaxed text-neutral-700">
                  {practiceConfig?.heartCard?.description ||
                    (inboxData.summary.activeCount > 0
                      ? `Fix ${Math.min(
                          inboxData.summary.activeCount,
                          wallet.config.practiceQuestionsPerHeart,
                        )} questions from your Mistakes Inbox (${inboxData.summary.activeCount} active) to restore +1 Heart!`
                      : `Complete ${wallet.config.practiceQuestionsPerHeart} quick review questions with zero Heart risk to earn +1 Heart & +5 Gems.`)}
                </p>
              </div>
              <Button
                type="button"
                disabled={loadingDrill}
                onClick={() => void startHeartPracticeSession()}
                className="mt-5 w-full rounded-2xl bg-[#58CC02] text-xs font-black text-white hover:bg-[#4ab300]"
              >
                {loadingDrill
                  ? 'Loading...'
                  : `${practiceConfig?.heartCard?.ctaLabel || 'Start Heart Practice'} →`}
              </Button>
            </div>
          )}

          {/* Card 2: Spaced Repetition Review */}
          {practiceConfig?.srsCard?.visible !== false && (
            <div className="flex flex-col justify-between rounded-3xl border-2 border-purple-200 bg-purple-50/40 p-6 shadow-xs">
              <div className="space-y-2.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#7C3AED] px-3 py-1 text-[11px] font-black text-white">
                  <Brain className="h-3 w-3" />
                  {inboxData.summary.dueNowCount}{' '}
                  {practiceConfig?.srsCard?.badge || 'DUE FOR SRS REVIEW'}
                </span>
                <h3 className="text-lg font-black text-neutral-900">
                  {practiceConfig?.srsCard?.title || 'Spaced Repetition (SRS) Session'}
                </h3>
                <p className="text-xs font-semibold leading-relaxed text-neutral-600">
                  {practiceConfig?.srsCard?.description ||
                    'Advance missed questions across Box 1 → Box 2 → Box 3 until permanently Mastered. Includes Sentence Builder, Matching Pairs & Audio!'}
                </p>
              </div>
              <Button
                type="button"
                onClick={() => startSrsReviewSession()}
                className="mt-5 w-full rounded-2xl bg-[#7C3AED] text-xs font-black text-white hover:bg-[#6D28D9]"
              >
                {practiceConfig?.srsCard?.ctaLabel || 'Launch SRS Review'} (
                {inboxData.summary.dueNowCount || inboxData.summary.activeCount}) →
              </Button>
            </div>
          )}

          {/* Card 3: Gem Refill Shop */}
          {practiceConfig?.gemShopCard?.visible !== false && (
            <div className="flex flex-col justify-between rounded-3xl border border-neutral-200 bg-white p-6 shadow-xs">
              <div className="space-y-2.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-3 py-1 text-[11px] font-black text-sky-900">
                  <Gem className="h-3 w-3 text-sky-600" />
                  {wallet.gems} {practiceConfig?.gemShopCard?.badge || 'GEMS AVAILABLE'}
                </span>
                <h3 className="text-lg font-black text-neutral-900">
                  {practiceConfig?.gemShopCard?.title || 'Refill Hearts with Gems'}
                </h3>
                <p className="text-xs font-semibold leading-relaxed text-neutral-600">
                  {practiceConfig?.gemShopCard?.description ||
                    `Instant +1 Heart (${wallet.config.gemCostOneHeart} Gems), Full Refill (${wallet.config.gemCostFullRefill} Gems), or 24-Hour Unlimited Hearts Shield.`}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => setShopOpen(true)}
                className="mt-5 w-full rounded-2xl border-neutral-300 text-xs font-black text-neutral-900 hover:bg-neutral-50"
              >
                {practiceConfig?.gemShopCard?.ctaLabel || 'Open Gem Refill Shop'}
              </Button>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: PERSONAL MISTAKES INBOX & SRS TRACKER */}
      {drillMode === null && activeTab === 'mistakes' && (
        <section className="space-y-4 rounded-3xl border border-neutral-200 bg-white p-6 shadow-xs">
          <div className="flex flex-col gap-3 border-b border-neutral-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'ALL', label: `All (${inboxData.summary.total})` },
                  { id: 'DUE', label: `Due Now (${inboxData.summary.dueNowCount})` },
                  { id: 'LEARNING', label: `Learning (${inboxData.summary.activeCount})` },
                  { id: 'MASTERED', label: `Mastered (${inboxData.summary.masteredCount})` },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setInboxFilter(f.id)}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-extrabold transition ${
                    inboxFilter === f.id
                      ? 'bg-black text-white'
                      : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {inboxData.summary.activeCount > 0 && (
              <Button
                type="button"
                onClick={() => startSrsReviewSession()}
                className="rounded-2xl bg-[#7C3AED] px-4 text-xs font-black text-white hover:bg-[#6D28D9]"
              >
                <Play className="mr-1.5 h-3.5 w-3.5 fill-current" />
                Practice Due Mistakes ({inboxData.summary.dueNowCount || inboxData.summary.activeCount})
              </Button>
            )}
          </div>

          {filteredInboxItems.length === 0 ? (
            <div className="py-12 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-[#58CC02]">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h3 className="mt-3 text-base font-black text-neutral-900">
                No Mistakes in This View!
              </h3>
              <p className="mx-auto mt-1 max-w-md text-xs font-medium text-neutral-500">
                Questions you miss during Course Exams automatically land here for Spaced Repetition
                mastery.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredInboxItems.map((item) => {
                const isRevealed = Boolean(revealedIds[item.id]);
                const masteryPct = Math.min(
                  100,
                  Math.round((item.correctStreak / Math.max(1, item.masteryTarget)) * 100),
                );
                return (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-neutral-200 bg-neutral-50/60 p-4 transition hover:bg-white"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-extrabold">
                          <span className="rounded-lg bg-black px-2.5 py-0.5 text-[#ADFF2F]">
                            {item.subCategoryTitle}
                          </span>
                          <span className="rounded-lg bg-neutral-200/80 px-2 py-0.5 text-neutral-700">
                            {item.structure.replace(/_/g, ' ')}
                          </span>
                          <span className="rounded-lg bg-rose-100 px-2 py-0.5 text-rose-700">
                            Missed {item.wrongCount}x
                          </span>
                          <span
                            className={`rounded-lg px-2 py-0.5 ${
                              item.status === 'MASTERED'
                                ? 'bg-emerald-100 text-emerald-800'
                                : item.isDueNow
                                  ? 'bg-amber-100 text-amber-900'
                                  : 'bg-purple-100 text-purple-800'
                            }`}
                          >
                            SRS Box {item.srsBox} •{' '}
                            {formatNextReviewLabel(item.nextReviewAt, item.status, item.isDueNow)}
                          </span>
                        </div>

                        <p className="text-sm font-black text-neutral-900">{item.prompt}</p>

                        {item.japaneseText && (
                          <div className="inline-flex items-center gap-2 rounded-xl bg-[#F6FDE8] px-3 py-1 text-xs font-black text-neutral-900">
                            <span>{item.japaneseText}</span>
                            <button
                              type="button"
                              onClick={() => speakPracticeJapanese(item.japaneseText)}
                              className="text-[#2E7D1B] hover:text-black"
                              title="Pronounce"
                            >
                              <Volume2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      {/* SRS Mastery Progress + Item Actions */}
                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <div className="mr-1 text-right">
                          <p className="text-[10px] font-extrabold text-neutral-500">
                            Mastery {item.correctStreak}/{item.masteryTarget}
                          </p>
                          <div className="mt-1 h-1.5 w-20 overflow-hidden rounded-full bg-neutral-200">
                            <div
                              className="h-full rounded-full bg-[#58CC02]"
                              style={{ width: `${masteryPct}%` }}
                            />
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            setRevealedIds((p) => ({ ...p, [item.id]: !p[item.id] }))
                          }
                          className="inline-flex items-center gap-1 rounded-xl border border-neutral-200 bg-white px-2.5 py-1.5 text-xs font-extrabold text-neutral-700 hover:border-black"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>{isRevealed ? 'Hide' : 'Answer'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => startSrsReviewSession([item])}
                          className="inline-flex items-center gap-1 rounded-xl bg-[#58CC02] px-3 py-1.5 text-xs font-black text-white hover:bg-[#4ab300]"
                        >
                          <Play className="h-3 w-3 fill-current" />
                          <span>Practice</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            void dismissMistakeInboxItem(uid, item.id).then(setInboxData)
                          }
                          className="rounded-xl p-1.5 text-neutral-400 hover:bg-rose-50 hover:text-rose-600"
                          title="Remove from inbox"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {isRevealed && (
                      <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 text-xs">
                        <p className="font-black text-emerald-900">
                          Correct Answer: {item.correctAnswerDisplay || '—'}
                        </p>
                        {item.explanation && (
                          <p
                            className="mt-1 whitespace-pre-line font-semibold text-emerald-800"
                            style={{
                              fontSize: `${Math.min(
                                40,
                                Math.max(10, Number(item.explanationFontSize) || 14),
                              )}px`,
                              lineHeight: 1.5,
                            }}
                          >
                            {item.explanation}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: WEAK WORDS & PHRASES SHELF */}
      {drillMode === null && activeTab === 'weak-words' && (
        <section className="space-y-4 rounded-3xl border border-neutral-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 pb-4">
            <div>
              <h3 className="text-base font-black text-neutral-900">
                Weak Words &amp; Key Phrases ({inboxData.weakWords.length})
              </h3>
              <p className="text-xs font-medium text-neutral-500">
                Automatically extracted from questions you missed most frequently
              </p>
            </div>

            {inboxData.items.length > 0 && (
              <Button
                type="button"
                onClick={() => startSrsReviewSession(inboxData.items)}
                className="rounded-2xl bg-black px-4 text-xs font-black text-[#ADFF2F] hover:bg-neutral-800"
              >
                Drill All Weak Words →
              </Button>
            )}
          </div>

          {inboxData.weakWords.length === 0 ? (
            <div className="py-12 text-center text-xs font-bold text-neutral-500">
              No weak words recorded yet — keep practicing your courses!
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {inboxData.weakWords.map((ww) => (
                <div
                  key={`${ww.mistakeId}-${ww.term}`}
                  className="flex flex-col justify-between rounded-2xl border border-neutral-200 bg-neutral-50/70 p-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-lg bg-rose-100 px-2 py-0.5 text-[10px] font-black text-rose-700">
                        Missed {ww.totalMisses}x
                      </span>
                      <span
                        className={`rounded-lg px-2 py-0.5 text-[10px] font-extrabold ${
                          ww.status === 'MASTERED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {ww.status}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <p className="text-lg font-black text-neutral-900">{ww.term}</p>
                      <button
                        type="button"
                        onClick={() => speakPracticeJapanese(ww.term)}
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#F6FDE8] text-[#2E7D1B] hover:bg-[#ADFF2F]"
                        title="Listen"
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                    </div>

                    {ww.correctAnswerDisplay && (
                      <p className="rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-neutral-800 ring-1 ring-neutral-200/80">
                        {ww.correctAnswerDisplay}
                      </p>
                    )}
                    <p className="text-[11px] font-semibold text-neutral-500">
                      {ww.subCategoryTitle}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const target = inboxData.items.find((i) => i.id === ww.mistakeId);
                      if (target) startSrsReviewSession([target]);
                    }}
                    className="mt-3 w-full rounded-xl bg-white py-2 text-xs font-extrabold text-neutral-900 ring-1 ring-neutral-200 transition hover:bg-[#ADFF2F]"
                  >
                    Practice This Phrase →
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <HeartsGemShopModal
        open={shopOpen}
        mode="shop"
        wallet={wallet}
        countdownSeconds={countdownSeconds}
        uid={uid}
        returnToPath={`/${uid}/dashboard/practice`}
        onWalletUpdated={applyWallet}
        onClose={() => setShopOpen(false)}
      />
    </div>
  );
}
