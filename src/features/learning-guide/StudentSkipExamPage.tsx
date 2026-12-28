import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, Clock3, Lock, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { env } from '@/config/env';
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

function isQuestionCorrect(question: SkipPaperQuestion, answer: string | undefined, paperType?: string): boolean {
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
  const expected = (question.modelAnswer || question.options?.[question.correctOptionIndex ?? 0] || '')
    .trim()
    .toLowerCase();
  return expected.length > 0 && answer.trim().toLowerCase() === expected;
}

export function StudentSkipExamPage() {
  const { userId = '', subCategoryId = '', nodeId = '' } = useParams();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const uid = user?.id ?? userId;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lockedMessage, setLockedMessage] = useState<string | null>(null);
  const [skipNode, setSkipNode] = useState<LearningPathSkipNode | null>(null);
  const [stepTitle, setStepTitle] = useState('');
  const [paper, setPaper] = useState<SkipPaper | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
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
            setLockedMessage('Finish the earlier learning path steps before taking this skip exam.');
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
          setSecondsLeft(Math.max(1, loaded.durationMinutes || node.skipNode.durationMinutes || 30) * 60);
          examStartedAtRef.current = Date.now();
          questionStartedAtRef.current = {};
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not open this skip exam.');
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

  const submitExam = async () => {
    if (!paper || !skipNode || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const totalMarks = paper.questions.reduce((sum, question) => sum + questionMarks(question), 0);
      const earned = paper.questions.reduce((sum, question) => {
        return sum + (isQuestionCorrect(question, answers[question.id], paper.paperType) ? questionMarks(question) : 0);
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
      const saved = (await res.json()) as { passed?: boolean; passingScore?: number; scorePercent?: number };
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

  if (!user) {
    return <Navigate to={`/login?redirect=${encodeURIComponent(`/${userId}/learning-path/skip/${subCategoryId}/${nodeId}`)}`} replace />;
  }

  if (loading) {
    return <div className="mx-auto max-w-3xl p-6 text-sm font-semibold text-slate-500">Loading skip exam…</div>;
  }

  if (lockedMessage) {
    return (
      <div className="mx-auto max-w-xl space-y-4 p-6">
        <div className="rounded-3xl bg-white p-6 shadow-sm">
          <Lock className="h-8 w-8 text-slate-500" />
          <h1 className="mt-3 text-xl font-extrabold text-[#11183C]">Skip exam locked</h1>
          <p className="mt-2 text-sm text-slate-600">{lockedMessage}</p>
          <Link to={guideUrl} className="mt-4 inline-block text-sm font-bold text-[#0B5FFF]">
            Back to learning path
          </Link>
        </div>
      </div>
    );
  }

  if (error && !paper) {
    return (
      <div className="mx-auto max-w-xl space-y-4 p-6">
        <div className="rounded-3xl bg-white p-6 shadow-sm">
          <h1 className="text-xl font-extrabold text-[#11183C]">Skip exam unavailable</h1>
          <p className="mt-2 text-sm text-slate-600">{error}</p>
          <Link to={guideUrl} className="mt-4 inline-block text-sm font-bold text-[#0B5FFF]">
            Back to learning path
          </Link>
        </div>
      </div>
    );
  }

  if (!paper || !skipNode) return null;

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="mx-auto max-w-3xl space-y-5 p-4 sm:p-6">
      <div className="rounded-3xl bg-[#11183C] p-5 text-white shadow-sm">
        <p className="text-[11px] font-bold uppercase tracking-wider text-white/70">Skip exam</p>
        <h1 className="mt-1 text-2xl font-extrabold">{paper.title}</h1>
        <p className="mt-2 text-sm text-white/80">
          Pass this paper to skip <strong>{stepTitle}</strong> and go to the next step.
        </p>
        <div className="mt-4 flex flex-wrap gap-2 text-xs font-bold">
          <span className="rounded-full bg-white/10 px-3 py-1">Pass mark {paper.passingScore}%</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1">
            <Clock3 className="h-3.5 w-3.5" />
            {minutes}:{seconds}
          </span>
          <span className="rounded-full bg-white/10 px-3 py-1">{paper.questions.length} questions</span>
        </div>
      </div>

      {paper.instructions && (
        <p className="rounded-2xl bg-white px-4 py-3 text-sm text-slate-600 shadow-sm">{paper.instructions}</p>
      )}

      {result ? (
        <div className="rounded-3xl bg-white p-6 shadow-sm">
          {result.passed ? (
            <CheckCircle2 className="h-10 w-10 text-[#58CC02]" />
          ) : (
            <XCircle className="h-10 w-10 text-[#EA596F]" />
          )}
          <h2 className="mt-3 text-xl font-extrabold text-[#11183C]">
            {result.passed ? 'Passed. Level done by skip exam.' : 'Pass mark not reached'}
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Score {result.scorePercent}%. Pass mark {result.passingScore}%.
            {result.passed
              ? ' This level is done by skip exam. You can continue to the next learning path step.'
              : ' You can try the skip exam again, or complete the level itself.'}
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button
              type="button"
              onClick={() => navigate(guideUrl)}
              className="rounded-xl bg-[#0B5FFF] text-white hover:bg-[#094AD0]"
            >
              Back to learning path
            </Button>
            {!result.passed && (
              <Button
                type="button"
                onClick={() => {
                  setResult(null);
                  setAnswers({});
                  setSecondsLeft(Math.max(1, paper.durationMinutes) * 60);
                }}
                className="rounded-xl bg-slate-100 text-slate-800 hover:bg-slate-200"
              >
                Try again
              </Button>
            )}
          </div>
        </div>
      ) : (
        <>
          {paper.questions.map((question, index) => (
            <div key={question.id} className="rounded-3xl bg-white p-5 shadow-sm">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Question {index + 1}
              </p>
              <h2 className="mt-1 text-base font-extrabold text-[#11183C]">{question.prompt}</h2>
              {isParagraphQuestion(question, paper.paperType) && (
                <p className="mt-2 text-xs font-semibold text-slate-500">
                  {paper.paperType === 'SPOKEN' || question.structure === 'SPOKEN'
                    ? spokenStimulusOf(question) === 'IMAGE'
                      ? 'Look at the image, then write your answer as a paragraph.'
                      : 'Listen, then write your answer as a paragraph.'
                    : 'Write your answer as a paragraph.'}
                </p>
              )}
              {question.japaneseText && (
                <p className="mt-2 text-lg font-bold text-slate-700">{question.japaneseText}</p>
              )}
              {isParagraphQuestion(question, paper.paperType) &&
                (paper.paperType === 'SPOKEN' || question.structure === 'SPOKEN') &&
                spokenStimulusOf(question) === 'LISTENING' && (
                  <button
                    type="button"
                    onClick={() => speakText(question.audioText || question.japaneseText || question.prompt)}
                    className="mt-3 rounded-xl bg-[#E8F7FF] px-4 py-2 text-sm font-extrabold text-[#0B5FFF]"
                  >
                    Tap to Listen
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
                  className="mt-3 max-h-[420px] w-full rounded-2xl border border-slate-200 bg-slate-50 object-contain"
                />
              )}
              {!isParagraphQuestion(question, paper.paperType) && (question.structure === 'LISTENING' || question.audioText) && (
                <button
                  type="button"
                  onClick={() => speakText(question.audioText || question.japaneseText || '')}
                  className="mt-3 rounded-xl bg-[#E8F7FF] px-4 py-2 text-sm font-extrabold text-[#0B5FFF]"
                >
                  Tap to Listen
                </button>
              )}
              <div className="mt-4 space-y-2">
                {question.structure === 'TRUE_FALSE' ? (
                  ['true', 'false'].map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => {
                        markQuestionStart(question.id);
                        setAnswers((current) => ({ ...current, [question.id]: value }));
                      }}
                      className={`block w-full rounded-xl px-4 py-3 text-left text-sm font-bold ${
                        answers[question.id] === value
                          ? 'bg-[#ADFF2F] text-black'
                          : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {value === 'true' ? 'True' : 'False'}
                    </button>
                  ))
                ) : isParagraphQuestion(question, paper.paperType) ? (
                  <div>
                    <textarea
                      value={answers[question.id] ?? ''}
                      onChange={(event) => {
                        markQuestionStart(question.id);
                        setAnswers((current) => ({ ...current, [question.id]: event.target.value }));
                      }}
                      rows={6}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold"
                      placeholder="Write your answer as a paragraph"
                    />
                    <p className="mt-1 text-[11px] font-semibold text-slate-500">
                      {(answers[question.id] ?? '').trim()
                        ? `${(answers[question.id] ?? '').trim().split(/\s+/).length} words`
                        : 'Write a paragraph'}
                      {question.wordLimit ? ` · up to ${question.wordLimit} words` : ''}
                    </p>
                  </div>
                ) : question.structure === 'LISTENING' || (question.options ?? []).length > 0 ? (
                  (question.options ?? []).map((option, optionIndex) => (
                    <button
                      key={`${question.id}-${optionIndex}`}
                      type="button"
                      onClick={() => {
                        markQuestionStart(question.id);
                        setAnswers((current) => ({ ...current, [question.id]: String(optionIndex) }));
                      }}
                      className={`block w-full rounded-xl px-4 py-3 text-left text-sm font-bold ${
                        answers[question.id] === String(optionIndex)
                          ? 'bg-[#ADFF2F] text-black'
                          : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {option}
                    </button>
                  ))
                ) : (
                  <input
                    value={answers[question.id] ?? ''}
                    onChange={(event) => {
                      markQuestionStart(question.id);
                      setAnswers((current) => ({ ...current, [question.id]: event.target.value }));
                    }}
                    className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-semibold"
                    placeholder="Type your answer"
                  />
                )}
              </div>
            </div>
          ))}

          {error && <p className="text-sm font-bold text-rose-600">{error}</p>}

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-white p-4 shadow-sm">
            <p className="text-xs font-bold text-slate-500">
              {unanswered === 0 ? 'All questions answered.' : `${unanswered} question${unanswered === 1 ? '' : 's'} left.`}
            </p>
            <Button
              type="button"
              disabled={submitting || unanswered > 0}
              onClick={() => void submitExam()}
              className="rounded-xl bg-[#0B5FFF] text-white hover:bg-[#094AD0] disabled:opacity-50"
            >
              {submitting ? 'Checking…' : 'Submit skip exam'}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
