import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Flame,
  Headphones,
  Heart,
  Lock,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { env } from '@/config/env';
import { useAuthStore } from '@/stores/auth.store';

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
  options: string[];
  correctOptionIndex: number;
  wordTiles: string[];
  correctSentenceOrder: string[];
  pairs: Array<{ left: string; right: string }>;
  correctBoolean: boolean;
  explanation?: string;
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

function TheoryDocumentCard({
  theory,
  fallbackText,
}: {
  theory?: QuestionTheory;
  fallbackText?: string;
}) {
  const hasContent = theory && (theory.title || theory.summary || (theory.blocks?.length ?? 0) > 0);
  if (!hasContent) {
    return (
      <div className="rounded-2xl  -black/15 bg-[#F6FDE8] p-5 space-y-2">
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
    <div className="rounded-2xl  -black/15 bg-[#F6FDE8] p-5 space-y-4">
      <div>
        <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#000000]">
          <BookOpen className="h-3.5 w-3.5" />
          Theory Guide
        </div>
        {theory.title && (
          <h3 className="mt-1 text-base font-extrabold text-[#11183C]">{theory.title}</h3>
        )}
        {theory.summary && (
          <p className="mt-1 text-xs leading-relaxed text-[#5A6282]">{theory.summary}</p>
        )}
      </div>

      {(theory.blocks ?? []).map((block) => {
        if (block.type === 'paragraph') {
          return (
            <div key={block.id} className="space-y-1">
              {block.heading && (
                <h4 className="text-xs font-extrabold text-[#11183C]">{block.heading}</h4>
              )}
              <p className="whitespace-pre-line text-xs leading-relaxed text-slate-700">
                {block.text}
              </p>
            </div>
          );
        }
        if (block.type === 'callout') {
          return (
            <div key={block.id} className="rounded-xl  -black/15 bg-white p-3 space-y-1">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#000000]">
                {block.label || 'Note'}
              </p>
              <p className="whitespace-pre-line text-xs text-[#11183C]">{block.text}</p>
            </div>
          );
        }
        return (
          <div key={block.id} className="space-y-1.5">
            {block.title && (
              <h4 className="text-xs font-extrabold text-[#11183C]">{block.title}</h4>
            )}
            <div className="overflow-x-auto rounded-xl  -slate-200 bg-white">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#ADFF2F] text-[#11183C]">
                  <tr>
                    {block.headers.map((h, i) => (
                      <th key={i} className="px-3 py-2 font-extrabold">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {block.rows.map((row, rIdx) => (
                    <tr key={rIdx}>
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="px-3 py-2 text-slate-700">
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

export function StudentExamPage() {
  const { subCategoryId = '' } = useParams();
  const [searchParams] = useSearchParams();
  const requestedLevel = Number(searchParams.get('level') ?? '0');
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const storageUserId = user?.id ?? '';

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
  const [hearts, setHearts] = useState(5);
  const [xp, setXp] = useState(0);
  const [levelCompleted, setLevelCompleted] = useState(false);
  const [showTheory, setShowTheory] = useState(false);

  const activeLevel = levels[activeLevelIdx] ?? null;
  const allQuestions = useMemo(() => activeLevel?.questions ?? [], [activeLevel]);

  useEffect(() => {
    if (!requestedLevel || levels.length === 0) return;
    const idx = levels.findIndex((l) => l.levelNumber === requestedLevel);
    if (idx >= 0) {
      const isUnlocked =
        idx === 0 || completedLevelNums.includes(levels[idx - 1]?.levelNumber ?? -1);
      if (isUnlocked) {
        setActiveLevelIdx(idx);
      }
    }
  }, [completedLevelNums, levels, requestedLevel]);

  useEffect(() => {
    if (!activeLevel || !subCategoryId || !storageUserId) return;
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
    levels.length,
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
    setShowTheory(false);
  };

  const selectLevel = (idx: number) => {
    setActiveLevelIdx(idx);
    setPhase('main');
    setGuidedStep('read_theory');
    setQueueIds([]);
    setWrongIds([]);
    setQuestionIdx(0);
    setLevelCompleted(false);
    setHearts(5);
    resetQuestionState();
  };

  const markLevelCompleted = () => {
    const lvlNum = activeLevel?.levelNumber;
    if (lvlNum !== undefined && !completedLevelNums.includes(lvlNum)) {
      const next = [...completedLevelNums, lvlNum];
      setCompletedLevelNums(next);
      try {
        localStorage.setItem(
          `knowmili_completed_levels_${storageUserId}_${subCategoryId}`,
          JSON.stringify(next),
        );
      } catch {
        // ignore storage error
      }
    }
    setXp((prev) => prev + (activeLevel?.xpReward ?? 15));
    setLevelCompleted(true);
  };

  const handleCheck = () => {
    if (!currentQ) return;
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

    if (isCorrect) {
      setCheckedResult('correct');
    } else {
      setCheckedResult('wrong');
      setHearts((h) => Math.max(0, h - 1));
      setWrongIds((prev) => (prev.includes(currentQ.id) ? prev : [...prev, currentQ.id]));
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
        setPhase('theory_review');
        setQueueIds(wrongIds);
        setWrongIds([]);
        setQuestionIdx(0);
        setGuidedStep('read_theory');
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
      setPhase('theory_review');
      setQueueIds(wrongIds);
      setWrongIds([]);
      setQuestionIdx(0);
      setGuidedStep('read_theory');
      resetQuestionState();
    } else {
      markLevelCompleted();
    }
  };

  if (!user) {
    return (
      <Navigate to={`/login?redirect=${encodeURIComponent(`/exam/${subCategoryId}`)}`} replace />
    );
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center text-sm text-slate-500">
        Loading exam levels...
      </div>
    );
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
      <div className="mx-auto max-w-3xl space-y-6">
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

          <div className="flex items-center gap-4 text-xs font-extrabold">
            <span className="inline-flex items-center gap-1 text-[#FF7A00]">
              <Flame className="h-4 w-4" />
              {xp} XP
            </span>
            <span className="inline-flex items-center gap-1 text-[#EA596F]">
              <Heart className="h-4 w-4 fill-[#EA596F]" />
              {hearts}
            </span>
          </div>
        </div>

        {/* Level Selector */}
        <div className="flex flex-wrap items-center gap-2">
          {levels.map((lvl, idx) => {
            const isUnlocked =
              idx === 0 || completedLevelNums.includes(levels[idx - 1]?.levelNumber ?? -1);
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
              Level {activeLevel?.levelNumber} Complete!
            </h2>
            <p className="text-sm text-[#5A6282]">You earned +{activeLevel?.xpReward ?? 15} XP.</p>
            <div className="flex justify-center gap-3 pt-2">
              <Button variant="outline" onClick={() => selectLevel(activeLevelIdx)}>
                Replay Level
              </Button>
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
        ) : currentQ ? (
          <div className="rounded-3xl  -slate-200 bg-white p-6 sm:p-8 shadow-md shadow-black/5 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-400">
              <span>
                {phase === 'main'
                  ? `Question ${questionIdx + 1} of ${activeQuestions.length}`
                  : phase === 'theory_review'
                    ? `Theory Review ${questionIdx + 1} of ${activeQuestions.length}`
                    : `Mastery Check ${questionIdx + 1} of ${activeQuestions.length}`}
              </span>
              <div className="flex items-center gap-2">
                {phase !== 'blind_retry' &&
                  !(phase === 'theory_review' && guidedStep === 'read_theory') &&
                  currentQ.theory &&
                  (currentQ.theory.title ||
                    currentQ.theory.summary ||
                    (currentQ.theory.blocks?.length ?? 0) > 0) && (
                    <button
                      type="button"
                      onClick={() => setShowTheory((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 rounded-full  /30 bg-[#F6FDE8] px-3 py-1 text-xs font-extrabold text-[#000000] hover:bg-[#ADFF2F]"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      {showTheory ? 'Hide Theory' : 'View Theory'}
                    </button>
                  )}
                <span className="uppercase">{currentQ.structure.replace('_', ' ')}</span>
              </div>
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
                {showTheory && phase !== 'blind_retry' && currentQ.theory && (
                  <TheoryDocumentCard theory={currentQ.theory} />
                )}

                <h2 className="text-xl font-extrabold text-[#11183C]">{currentQ.prompt}</h2>

                {currentQ.japaneseText && (
                  <div className="rounded-2xl bg-[#F6FDE8]  -black/10 px-5 py-4 text-lg font-bold text-[#11183C]">
                    {currentQ.japaneseText}
                  </div>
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
                        <p className="mt-0.5 text-xs font-medium">{currentQ.explanation}</p>
                      )}
                    </div>
                  </div>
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
        ) : null}
      </div>
    </div>
  );
}
