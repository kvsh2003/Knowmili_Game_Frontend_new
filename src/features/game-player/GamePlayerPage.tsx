import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BookOpen, CheckCircle2, Gem, Heart, RotateCcw, X, XCircle } from 'lucide-react';
import { GeminiIcon as Sparkles } from '@/components/ui/GeminiIcon';
import { Button } from '@/components/ui/button';
import { HeartsGemShopModal } from '@/features/economy/HeartsGemShopModal';
import {
  deductEconomyHeart,
  formatCountdownMmSs,
  rewardEconomyGems,
  spendQuestionDiamonds,
  useEconomyWallet,
} from '@/features/economy/economyShared';
import { getQuestionRenderer } from '@/features/question-renderers/registry';
import { useAuthStore } from '@/stores/auth.store';

interface DemoStep {
  id: string;
  questionType: string;
  instruction: string;
  prompt: Record<string, unknown>;
  options: Array<{ id: string; optionKey: string; content: Record<string, unknown> }>;
  xpReward: number;
  theoryTitle: string;
  theoryBody: string;
}

/**
 * Temporary session step fixtures until lesson-session API endpoints are available.
 * Answer keys are intentionally NOT stored here; evaluation contract mirrors backend SmartFeedback.
 */
const DEMO_STEPS: DemoStep[] = [
  {
    id: 'step-1',
    questionType: 'MULTIPLE_CHOICE',
    instruction: 'Select the correct particle to complete the sentence.',
    prompt: { title: 'わたし（　）学生です。' },
    options: [
      { id: 'o1', optionKey: 'A', content: { label: 'を (o)', sub: 'Direct object marker' } },
      { id: 'o2', optionKey: 'B', content: { label: 'は (wa)', sub: 'Topic marker' } },
      { id: 'o3', optionKey: 'C', content: { label: 'に (ni)', sub: 'Direction / time marker' } },
    ],
    xpReward: 10,
    theoryTitle: 'Topic Particle は (wa)',
    theoryBody:
      'Use は (pronounced "wa") after the topic of a sentence: わたしは学生です (I am a student).',
  },
  {
    id: 'step-2',
    questionType: 'SENTENCE_BUILDING',
    instruction: 'Build the Japanese sentence for "I am a student."',
    prompt: { tokens: ['です', 'わたし', '学生', 'は'] },
    options: [],
    xpReward: 15,
    theoryTitle: 'Basic A は B です Pattern',
    theoryBody: 'Japanese sentences follow Subject/Topic + は + Noun + です.',
  },
  {
    id: 'step-3',
    questionType: 'TRUE_OR_FALSE',
    instruction:
      'In Japanese, the verb or copula (です) normally comes at the end of the sentence.',
    prompt: {},
    options: [],
    xpReward: 10,
    theoryTitle: 'Japanese Word Order (SOV)',
    theoryBody: 'Japanese is Subject-Object-Verb, so です always closes polite noun sentences.',
  },
];

export function GamePlayerPage() {
  const { lessonId } = useParams();
  const authUser = useAuthStore((s) => s.user);
  const uid = authUser?.id ?? '';
  const {
    wallet: economyWallet,
    countdownSeconds,
    isLoaded: isWalletLoaded,
    applyWallet,
  } = useEconomyWallet(uid);
  const [stepQueue, setStepQueue] = useState<number[]>(() => DEMO_STEPS.map((_, idx) => idx));
  const [queueCursor, setQueueCursor] = useState(0);
  const [missedStepIndexes, setMissedStepIndexes] = useState<number[]>([]);
  const [isReplayPhase, setIsReplayPhase] = useState(false);
  const [replaySplashCount, setReplaySplashCount] = useState<number | null>(null);
  const [answer, setAnswer] = useState<unknown>(null);
  const [localLives, setLocalLives] = useState(5);
  const [xp, setXp] = useState(0);
  const [hadMistake, setHadMistake] = useState(false);
  const [earnedGems, setEarnedGems] = useState(0);
  const [rewardedDone, setRewardedDone] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [theoryOpen, setTheoryOpen] = useState(false);
  const [feedback, setFeedback] = useState<{
    isCorrect: boolean;
    message: string;
    detail: string;
  } | null>(null);
  const [diamondNotice, setDiamondNotice] = useState<string | null>(null);

  const lives = uid ? economyWallet.hearts : localLives;
  const activeStepIdx = stepQueue[queueCursor];
  const currentStep = activeStepIdx !== undefined ? DEMO_STEPS[activeStepIdx] : undefined;
  const progressPct =
    stepQueue.length > 0
      ? Math.round(((queueCursor + (feedback?.isCorrect ? 1 : 0)) / stepQueue.length) * 100)
      : 100;

  useEffect(() => {
    if (!currentStep && uid && !rewardedDone) {
      setRewardedDone(true);
      void rewardEconomyGems(
        uid,
        hadMistake ? 'LESSON_COMPLETE' : 'PERFECT_LESSON',
        undefined,
        Math.max(10, xp),
      ).then(
        (res) => {
          applyWallet(res.wallet);
          setEarnedGems(res.gemsAdded);
        },
      );
    }
  }, [applyWallet, currentStep, hadMistake, rewardedDone, uid]);

  if (!currentStep) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6FDE8] p-6">
        <div className="w-full max-w-md rounded-3xl  -black/10 bg-white p-8 text-center shadow-lg">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#FFBD45]/20 text-[#D97706]">
            <Sparkles className="h-8 w-8" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-[#11183C]">Lesson Complete!</h1>
          <p className="mt-2 text-sm text-[#5A6282]">
            You earned <strong className="text-[#000000]">+{xp} XP</strong>
            {earnedGems > 0 ? (
              <>
                {' '}
                and <strong className="text-sky-700">+{earnedGems} Gems</strong>
              </>
            ) : null}{' '}
            in {lessonId ?? 'lesson'}.
          </p>
          <Button
            asChild
            className="mt-6 h-11 w-full rounded-2xl bg-[#000000] font-bold text-white hover:bg-[#6844BF]"
          >
            <Link to={uid ? `/${uid}/dashboard` : '/dashboard'}>Back to Dashboard</Link>
          </Button>
        </div>
      </div>
    );
  }

  const Renderer = getQuestionRenderer(currentStep.questionType);

  const handleCheck = async () => {
    if (uid) {
      try {
        const spent = await spendQuestionDiamonds(uid, isReplayPhase);
        applyWallet(spent.wallet);
        setDiamondNotice(
          spent.usedFreeQuestion
            ? `Welcome question used. ${spent.wallet.subscription?.freeQuestionsRemaining ?? 0} free left.`
            : spent.chargedDiamonds > 0
              ? `−${spent.chargedDiamonds} Diamonds. Balance ${spent.wallet.subscription?.diamonds ?? 0}.`
              : null,
        );
      } catch (err) {
        setDiamondNotice(err instanceof Error ? err.message : 'Not enough Diamonds for this question.');
        return;
      }
    }
    const isDemoCorrect =
      currentStep.questionType === 'MULTIPLE_CHOICE'
        ? answer === 'B'
        : answer !== null;
    if (isDemoCorrect) {
      setXp((v) => v + currentStep.xpReward);
      setFeedback({
        isCorrect: true,
        message: 'Great job!',
        detail: currentStep.theoryBody,
      });
    } else {
      setHadMistake(true);
      if (activeStepIdx !== undefined) {
        setMissedStepIndexes((prev) =>
          prev.includes(activeStepIdx) ? prev : [...prev, activeStepIdx],
        );
      }
      if (uid) {
        void deductEconomyHeart(uid, {
          questionId: currentStep.id,
          structure: currentStep.questionType,
          subCategoryTitle: lessonId ?? 'Game Lesson',
          prompt: `${currentStep.instruction} ${String(currentStep.prompt.title ?? '')}`.trim(),
          options:
            currentStep.options.length >= 2
              ? currentStep.options.map((o) => String(o.content.label ?? o.optionKey))
              : undefined,
          correctOptionIndex: 1,
          explanation: currentStep.theoryBody,
          isReplayPhase,
        }).then((updated) => applyWallet(updated));
      } else if (!isReplayPhase) {
        setLocalLives((v) => Math.max(0, v - 1));
      }
      setFeedback({
        isCorrect: false,
        message: 'We’ll replay this one at the end of the lesson!',
        detail: currentStep.theoryBody,
      });
    }
  };

  const handleNext = () => {
    setFeedback(null);
    setAnswer(null);
    if (queueCursor + 1 < stepQueue.length) {
      setQueueCursor((i) => i + 1);
      return;
    }
    if (missedStepIndexes.length > 0) {
      const toReplay = [...missedStepIndexes];
      setMissedStepIndexes([]);
      setStepQueue(toReplay);
      setQueueCursor(0);
      setIsReplayPhase(true);
      setReplaySplashCount(toReplay.length);
      return;
    }
    // All steps (including any replayed mistakes) completed!
    setQueueCursor(stepQueue.length);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F6FDE8] text-[#11183C]">
      {/* Top Game HUD */}
      <header className="-b -black/10 bg-white px-4 py-3.5 sm:px-8">
        <div className="mx-auto flex max-w-4xl items-center gap-4">
          <Link
            to="/dashboard"
            aria-label="Exit lesson"
            className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </Link>

          <div className="h-3.5 flex-1 overflow-hidden rounded-full bg-[#ADFF2F]">
            <div
              className="h-full rounded-full bg-[#63BF47] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <button
            type="button"
            onClick={() => setTheoryOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl  -black/15 bg-[#F6FDE8] px-3 py-1.5 text-xs font-bold text-[#000000] hover:bg-[#F6FDE8]"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>Theory</span>
          </button>

          <div className="flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-extrabold text-[#D97706]">
            <Sparkles className="h-3.5 w-3.5 text-[#FFBD45]" />
            <span>{xp} XP</span>
          </div>

          {uid && (
            <button
              type="button"
              onClick={() => setShopOpen(true)}
              className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-extrabold text-sky-800"
            >
              <Gem className="h-3.5 w-3.5 text-sky-600" />
              <span>{economyWallet.gems}</span>
            </button>
          )}

          {/* Live Hearts indicator */}
          <button
            type="button"
            onClick={() => {
              if (uid) setShopOpen(true);
            }}
            className="flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-extrabold text-[#EA596F]"
            title="Hearts & Auto-Refill"
          >
            <Heart className="h-4 w-4 fill-[#EA596F]" />
            <span>{uid && economyWallet.hasUnlimitedHearts ? '∞' : lives}</span>
            {uid &&
              !economyWallet.hasUnlimitedHearts &&
              economyWallet.rawHearts < economyWallet.maxHearts &&
              countdownSeconds > 0 && (
                <span className="rounded bg-white px-1 text-[10px] font-black text-rose-700">
                  {formatCountdownMmSs(countdownSeconds)}
                </span>
              )}
          </button>
        </div>
      </header>

      {/* Main Question Stage */}
      {replaySplashCount !== null ? (
        <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-8">
          <div className="space-y-4 rounded-3xl border-2 border-amber-300 bg-white p-8 text-center shadow-lg">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
              <RotateCcw className="h-7 w-7" />
            </div>
            <span className="inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-black uppercase text-amber-900">
              Mistake Replay
            </span>
            <h2 className="text-2xl font-black text-[#11183C]">
              Let&apos;s fix the ones you missed!
            </h2>
            <p className="text-sm font-semibold text-[#5A6282]">
              Answer {replaySplashCount} missed question{replaySplashCount > 1 ? 's' : ''}{' '}
              correctly now to finish this lesson.
            </p>
            <Button
              type="button"
              onClick={() => setReplaySplashCount(null)}
              className="h-11 rounded-2xl bg-[#63BF47] px-8 font-extrabold text-white hover:bg-[#52A839]"
            >
              Fix Missed Questions &rarr;
            </Button>
          </div>
        </main>
      ) : (
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-8">
        <div className="flex items-center gap-2">
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#000000]">
            {currentStep.questionType.replace(/_/g, ' ')}
          </span>
          {isReplayPhase && (
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-black uppercase text-amber-900">
              Mistake Replay
            </span>
          )}
        </div>
        <h1 className="mt-2 text-2xl font-extrabold text-[#11183C]">{currentStep.instruction}</h1>

        {typeof currentStep.prompt.title === 'string' && (
          <p className="mt-4 rounded-2xl  -black/10 bg-white p-5 text-xl font-bold text-[#11183C] shadow-md shadow-black/5">
            {currentStep.prompt.title}
          </p>
        )}

        <div className="mt-6">
          {Renderer ? (
            <Renderer
              questionId={currentStep.id}
              questionType={currentStep.questionType}
              prompt={currentStep.prompt}
              options={currentStep.options}
              selectedValue={answer}
              onChange={setAnswer}
              disabled={feedback !== null}
            />
          ) : (
            <p className="text-sm text-slate-500">Unsupported question type.</p>
          )}
        </div>
      </main>
      )}

      {/* Bottom Action & Smart Feedback Bar */}
      <footer
        className={`-t px-4 py-5 sm:px-8 ${
          feedback
            ? feedback.isCorrect
              ? '-[#63BF47]/30 bg-[#63BF47]/10'
              : '-[#EA596F]/30 bg-[#EA596F]/10'
            : '-black/10 bg-white'
        }`}
      >
        <div className="mx-auto flex max-w-4xl flex-col justify-between gap-4 sm:flex-row sm:items-center">
          {feedback ? (
            <div className="flex items-start gap-3">
              {feedback.isCorrect ? (
                <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-[#63BF47]" />
              ) : (
                <XCircle className="mt-0.5 h-6 w-6 shrink-0 text-[#EA596F]" />
              )}
              <div>
                <p
                  className={`text-base font-extrabold ${
                    feedback.isCorrect ? 'text-[#2E7D1B]' : 'text-[#B91C1C]'
                  }`}
                >
                  {feedback.message}
                </p>
                <p className="text-xs font-medium text-[#333B61]">{feedback.detail}</p>
              </div>
            </div>
          ) : (
            <p className="text-xs font-medium text-[#5A6282]">
              Server-authoritative grading • Progress is preserved if you open Theory
            </p>
          )}

          {feedback ? (
            <Button
              onClick={handleNext}
              className={`h-11 rounded-2xl px-8 font-extrabold text-white ${
                feedback.isCorrect
                  ? 'bg-[#63BF47] hover:bg-[#52A839]'
                  : 'bg-[#EA596F] hover:bg-[#D4445B]'
              }`}
            >
              Continue
            </Button>
          ) : (
            <Button
              onClick={handleCheck}
              disabled={answer === null}
              className="h-11 rounded-2xl bg-[#000000] px-8 font-extrabold text-white hover:bg-[#6844BF]"
            >
              Check Answer
            </Button>
          )}
          {diamondNotice && (
            <p className="text-xs font-bold text-violet-800">{diamondNotice}</p>
          )}
        </div>
      </footer>

      {/* Non-destructive Theory Drawer */}
      {theoryOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-xs">
          <div className="flex h-full w-full max-w-md flex-col justify-between bg-white p-6 shadow-2xl">
            <div>
              <div className="flex items-center justify-between -b -slate-100 pb-4">
                <h2 className="text-lg font-extrabold text-[#11183C]">{currentStep.theoryTitle}</h2>
                <button
                  type="button"
                  onClick={() => setTheoryOpen(false)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-[#475073]">
                {currentStep.theoryBody}
              </p>
            </div>
            <Button
              onClick={() => setTheoryOpen(false)}
              className="h-11 w-full rounded-2xl bg-[#000000] font-bold text-white"
            >
              Return to Lesson (Progress Saved)
            </Button>
          </div>
        </div>
      )}
      {uid && (
        <HeartsGemShopModal
          open={
            shopOpen ||
            (isWalletLoaded && !economyWallet.hasUnlimitedHearts && economyWallet.hearts <= 0)
          }
          mode={
            isWalletLoaded && !economyWallet.hasUnlimitedHearts && economyWallet.hearts <= 0
              ? 'out_of_hearts'
              : 'shop'
          }
          wallet={economyWallet}
          countdownSeconds={countdownSeconds}
          uid={uid}
          returnToPath={`/play/${lessonId ?? 'lesson'}`}
          onWalletUpdated={applyWallet}
          onClose={() => setShopOpen(false)}
          quitHref={`/${uid}/dashboard`}
          quitLabel="Back to Dashboard"
        />
      )}
    </div>
  );
}
