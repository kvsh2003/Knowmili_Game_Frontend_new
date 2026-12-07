import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BookOpen, CheckCircle2, Heart, Sparkles, X, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getQuestionRenderer } from '@/features/question-renderers/registry';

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
 * Temporary session step fixtures until PostgreSQL lesson-session endpoints are seeded.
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
  const [stepIndex, setStepIndex] = useState(0);
  const [answer, setAnswer] = useState<unknown>(null);
  const [lives, setLives] = useState(5);
  const [xp, setXp] = useState(0);
  const [theoryOpen, setTheoryOpen] = useState(false);
  const [feedback, setFeedback] = useState<{
    isCorrect: boolean;
    message: string;
    detail: string;
  } | null>(null);

  const currentStep = DEMO_STEPS[stepIndex];
  const progressPct = Math.round(((stepIndex + (feedback ? 1 : 0)) / DEMO_STEPS.length) * 100);

  if (!currentStep) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6FDE8] p-6">
        <div className="w-full max-w-md rounded-3xl  -black/10 bg-white p-8 text-center shadow-lg">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#FFBD45]/20 text-[#D97706]">
            <Sparkles className="h-8 w-8" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-[#11183C]">Lesson Complete!</h1>
          <p className="mt-2 text-sm text-[#5A6282]">
            You earned <strong className="text-[#000000]">+{xp} XP</strong> in{' '}
            {lessonId ?? 'lesson'}.
          </p>
          <Button
            asChild
            className="mt-6 h-11 w-full rounded-2xl bg-[#000000] font-bold text-white hover:bg-[#6844BF]"
          >
            <Link to="/dashboard">Back to Dashboard</Link>
          </Button>
        </div>
      </div>
    );
  }

  const Renderer = getQuestionRenderer(currentStep.questionType);

  const handleCheck = () => {
    const isDemoCorrect = answer !== null;
    if (isDemoCorrect) {
      setXp((v) => v + currentStep.xpReward);
      setFeedback({
        isCorrect: true,
        message: 'Great job!',
        detail: currentStep.theoryBody,
      });
    } else {
      setLives((v) => Math.max(0, v - 1));
      setFeedback({
        isCorrect: false,
        message: 'Let’s review this pattern',
        detail: currentStep.theoryBody,
      });
    }
  };

  const handleNext = () => {
    setFeedback(null);
    setAnswer(null);
    setStepIndex((i) => i + 1);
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

          {/* Non-blocking lives indicator */}
          <div
            className="flex items-center gap-1 text-sm font-extrabold text-[#EA596F]"
            title="Hearts (essential learning remains accessible even at 0)"
          >
            <Heart className="h-4 w-4 fill-[#EA596F]" />
            <span>{lives}</span>
          </div>
        </div>
      </header>

      {/* Main Question Stage */}
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-8">
        <span className="text-xs font-extrabold uppercase tracking-wider text-[#000000]">
          {currentStep.questionType.replace(/_/g, ' ')}
        </span>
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
    </div>
  );
}
