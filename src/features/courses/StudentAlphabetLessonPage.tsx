import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Eraser,
  RotateCcw,
  Lock,
  PenTool,
  Trophy,
  Volume2,
} from 'lucide-react';
import { GeminiIcon as Sparkles } from '@/components/ui/GeminiIcon';
import { Button } from '@/components/ui/button';
import { env } from '@/config/env';
import { rewardEconomyGems } from '@/features/economy/economyShared';
import type {
  AlphabetCharacterItem,
  AlphabetPracticeRecord,
} from '@/features/admin-courses/AdminAlphabetPracticePage';
import {
  DEFAULT_LESSON_STAGES,
  buildResolvedLessonForCharacter,
  pickSnakeBoardWords,
  readLocalCompletedCharIds,
  writeLocalCompletedCharIds,
  type CharacterLessonArrangement,
} from './alphabetLessonShared';
import { AlphabetSnakeWordGame } from './AlphabetSnakeWordGame';
import { useAuthStore } from '@/stores/auth.store';
import {
  findPathCourseIdForAlphabet,
  useFreeCoursePathLock,
} from '@/features/learning-guide/freeCoursePathLock';
import { LearningPathLockScreen } from '@/features/learning-guide/LearningPathLockScreen';

interface ExtendedPracticeRecord extends AlphabetPracticeRecord {
  lessonArrangements?: Record<string, Partial<CharacterLessonArrangement>>;
}

interface AlphabetProgressResponse {
  completedCharacterIds: string[];
  xpEarned: number;
}

function speakText(text: string, locale: string) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = locale || 'ja-JP';
    u.rate = 0.86;
    window.speechSynthesis.speak(u);
  } catch {
    // ignore speech synthesis errors
  }
}

function deterministicShuffle<T>(items: T[], seedStr: string): T[] {
  const arr = [...items];
  let seed = 0;
  for (let i = 0; i < seedStr.length; i += 1) {
    seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  for (let i = arr.length - 1; i > 0; i -= 1) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    const tmp = arr[i];
    if (tmp !== undefined && arr[j] !== undefined) {
      arr[i] = arr[j];
      arr[j] = tmp;
    }
  }
  return arr;
}

const CANVAS_SIZE = 280;
const TRACE_STROKE_WIDTH = 22;
const TRACE_COVER_RADIUS = 18;
const TRACE_MIN_COVERAGE = 0.58;

function traceLetterFontSize(character: string) {
  return character.length > 1 ? 120 : 185;
}

function drawTraceLetterGuide(
  ctx: CanvasRenderingContext2D,
  character: string,
  fillStyle: string,
) {
  ctx.fillStyle = fillStyle;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${traceLetterFontSize(character)}px "Noto Sans JP", "Hiragino Sans", "Yu Gothic", sans-serif`;
  ctx.fillText(character, CANVAS_SIZE / 2, CANVAS_SIZE / 2 + 6);
}

function dilateMask(source: Uint8Array, radius: number) {
  const out = new Uint8Array(source.length);
  const radiusSq = radius * radius;
  for (let y = 0; y < CANVAS_SIZE; y += 1) {
    for (let x = 0; x < CANVAS_SIZE; x += 1) {
      if (!source[y * CANVAS_SIZE + x]) continue;
      const y0 = Math.max(0, y - radius);
      const y1 = Math.min(CANVAS_SIZE - 1, y + radius);
      const x0 = Math.max(0, x - radius);
      const x1 = Math.min(CANVAS_SIZE - 1, x + radius);
      for (let ny = y0; ny <= y1; ny += 1) {
        const dy = ny - y;
        for (let nx = x0; nx <= x1; nx += 1) {
          const dx = nx - x;
          if (dx * dx + dy * dy <= radiusSq) out[ny * CANVAS_SIZE + nx] = 1;
        }
      }
    }
  }
  return out;
}

function readAlphaMask(image: Uint8ClampedArray) {
  const mask = new Uint8Array(CANVAS_SIZE * CANVAS_SIZE);
  for (let p = 0, i = 3; p < mask.length; p += 1, i += 4) {
    mask[p] = (image[i] ?? 0) > 40 ? 1 : 0;
  }
  return mask;
}

export function StudentAlphabetLessonPage() {
  const { practiceId = '', characterId = '' } = useParams();
  const [searchParams] = useSearchParams();
  const isRedoSession = searchParams.get('redo') === '1';
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const uid = user?.id ?? 'guest';
  const isAdminPreview = user?.role === 'ADMIN';
  const [pathCourseId, setPathCourseId] = useState('');
  const { data: pathLock } = useFreeCoursePathLock(uid, pathCourseId);

  const { data: allSets = [], isLoading } = useQuery<ExtendedPracticeRecord[]>({
    queryKey: ['catalog-foundation-alphabet'],
    staleTime: 0,
    refetchOnMount: 'always',
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/foundation/alphabet-practice`, {
        cache: 'no-store',
      });
      if (!res.ok) return [];
      return (await res.json()) as ExtendedPracticeRecord[];
    },
  });

  const { data: apiProgressList = [] } = useQuery<AlphabetProgressResponse[]>({
    queryKey: ['user-alphabet-progress', uid, practiceId],
    staleTime: 0,
    refetchOnMount: 'always',
    queryFn: async () => {
      const res = await fetch(
        `${env.VITE_API_BASE_URL}/catalog/foundation/alphabet-progress?userId=${encodeURIComponent(uid)}&practiceId=${encodeURIComponent(practiceId)}`,
        { cache: 'no-store' },
      );
      if (!res.ok) return [];
      return (await res.json()) as AlphabetProgressResponse[];
    },
    enabled: Boolean(practiceId),
  });

  const practice = useMemo(
    () => allSets.find((s) => s.id === practiceId) ?? null,
    [allSets, practiceId],
  );

  useEffect(() => {
    let cancelled = false;
    void findPathCourseIdForAlphabet(practiceId, practice?.courseId).then((courseId) => {
      if (!cancelled) setPathCourseId(courseId);
    });
    return () => {
      cancelled = true;
    };
  }, [practice?.courseId, practiceId]);

  const characters = useMemo(() => practice?.characters ?? [], [practice]);
  const charIndex = useMemo(
    () => characters.findIndex((c) => c.id === characterId),
    [characterId, characters],
  );
  const targetChar: AlphabetCharacterItem | null =
    charIndex >= 0 ? (characters[charIndex] ?? null) : null;
  const nextChar: AlphabetCharacterItem | null =
    charIndex >= 0 && charIndex + 1 < characters.length
      ? (characters[charIndex + 1] ?? null)
      : null;

  const completedIds = useMemo(() => {
    const apiIds = apiProgressList[0]?.completedCharacterIds ?? [];
    const localIds = readLocalCompletedCharIds(uid, practiceId);
    return Array.from(new Set([...apiIds, ...localIds]));
  }, [apiProgressList, practiceId, uid]);

  const currentXpEarned = apiProgressList[0]?.xpEarned ?? 0;

  const lesson = useMemo(() => {
    if (!targetChar || !practice) return null;
    const rawCustom = practice.lessonArrangements?.[targetChar.id];
    return buildResolvedLessonForCharacter(targetChar, characters, rawCustom);
  }, [characters, practice, targetChar]);

  const stages = lesson?.enabledStages ?? [];
  const [stageIdx, setStageIdx] = useState(0);
  const [lessonCompletedJustNow, setLessonCompletedJustNow] = useState(false);
  const [wellDoneOpen, setWellDoneOpen] = useState(false);
  const snakeFinishStartedRef = useRef(false);

  // Stage 1 state (Select Character)
  const [pickedChar, setPickedChar] = useState<string | null>(null);
  // Stage 2 state (Select Sound)
  const [pickedSound, setPickedSound] = useState<string | null>(null);
  // Stage 3 state (Canvas Trace)
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const inkCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const letterMaskRef = useRef<Uint8Array | null>(null);
  const drawnPointsRef = useRef(0);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const [drawnPointsCount, setDrawnPointsCount] = useState(0);
  // Stage 4 state (Select Words)
  const [pickedWords, setPickedWords] = useState<string[]>([]);
  // Stage 5 state (Snake word game)
  const [snakeRound, setSnakeRound] = useState(0);

  // Shared per-stage check status
  const [stageStatus, setStageStatus] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [stageFeedback, setStageFeedback] = useState<string>('');

  const currentStageType = stages[stageIdx] ?? 'SELECT_CHARACTER';

  // Reset stage state whenever letter or stage changes
  const resetStageInteraction = useCallback(() => {
    setPickedChar(null);
    setPickedSound(null);
    drawnPointsRef.current = 0;
    letterMaskRef.current = null;
    setDrawnPointsCount(0);
    setPickedWords([]);
    setSnakeRound((n) => n + 1);
    setStageStatus('idle');
    setStageFeedback('');
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    }
    const inkCtx = inkCanvasRef.current?.getContext('2d');
    if (inkCtx) {
      inkCtx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    }
  }, []);

  useEffect(() => {
    setStageIdx(0);
    setLessonCompletedJustNow(false);
    setWellDoneOpen(false);
    snakeFinishStartedRef.current = false;
    resetStageInteraction();
  }, [characterId, isRedoSession, resetStageInteraction]);

  useEffect(() => {
    resetStageInteraction();
  }, [stageIdx, resetStageInteraction]);

  const chartBackUrl = useMemo(() => {
    return user
      ? `/${user.id}/foundation/alphabet/${practiceId}`
      : `/foundation/alphabet/${practiceId}`;
  }, [practiceId, user]);

  const buildLessonUrl = useCallback(
    (charId: string) =>
      user
        ? `/${user.id}/foundation/alphabet/${practiceId}/lesson/${charId}`
        : `/foundation/alphabet/${practiceId}/lesson/${charId}`,
    [practiceId, user],
  );

  useEffect(() => {
    if (!wellDoneOpen) return;
    const upcoming =
      nextChar && !completedIds.includes(nextChar.id)
        ? nextChar
        : (characters.find((c) => c.id !== characterId && !completedIds.includes(c.id)) ?? null);
    if (!upcoming) return;
    const timer = window.setTimeout(() => {
      void navigate(buildLessonUrl(upcoming.id));
    }, 2800);
    return () => window.clearTimeout(timer);
  }, [
    buildLessonUrl,
    characterId,
    characters,
    completedIds,
    navigate,
    nextChar,
    wellDoneOpen,
  ]);

  // Shuffled options for Stages 1, 2, and 4
  const stage1Options = useMemo(() => {
    if (!targetChar || !lesson) return [];
    const pool = [targetChar.character, ...lesson.distractorCharacters.slice(0, 3)];
    return deterministicShuffle(Array.from(new Set(pool)), `${targetChar.id}-s1`);
  }, [lesson, targetChar]);

  const stage2Options = useMemo(() => {
    if (!targetChar || !lesson) return [];
    const items: Array<{ sound: string; speakText: string }> = [
      { sound: targetChar.romaji, speakText: targetChar.character },
    ];
    for (const ds of lesson.distractorSounds.slice(0, 3)) {
      const matchedSibling = characters.find(
        (c) => c.romaji.trim().toLowerCase() === ds.trim().toLowerCase(),
      );
      items.push({
        sound: ds,
        speakText: matchedSibling ? matchedSibling.character : ds,
      });
    }
    return deterministicShuffle(items, `${targetChar.id}-s2`);
  }, [characters, lesson, targetChar]);

  const stage4Options = useMemo(() => {
    if (!targetChar || !lesson) return [];
    const combined = [
      ...lesson.correctWords.map((w) => ({ ...w, isTarget: true })),
      ...lesson.distractorWords.map((w) => ({ ...w, isTarget: false })),
    ];
    return deterministicShuffle(combined, `${targetChar.id}-s4`);
  }, [lesson, targetChar]);

  const ensureInkCanvas = () => {
    if (!inkCanvasRef.current) {
      const inkCanvas = document.createElement('canvas');
      inkCanvas.width = CANVAS_SIZE;
      inkCanvas.height = CANVAS_SIZE;
      inkCanvasRef.current = inkCanvas;
    }
    return inkCanvasRef.current;
  };

  const paintTracePad = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d', { willReadFrequently: true });
    if (!canvas || !ctx || !targetChar) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    drawTraceLetterGuide(ctx, targetChar.character, '#F8FAFC');
    const painted = ctx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE).data;
    const letter = new Uint8Array(CANVAS_SIZE * CANVAS_SIZE);
    for (let p = 0, i = 0; p < letter.length; p += 1, i += 4) {
      const bright =
        (painted[i] ?? 0) + (painted[i + 1] ?? 0) + (painted[i + 2] ?? 0) > 80;
      letter[p] = bright ? 1 : 0;
    }
    letterMaskRef.current = letter;
    const inkCtx = ensureInkCanvas().getContext('2d', { willReadFrequently: true });
    inkCtx?.setTransform(1, 0, 0, 1, 0, 0);
    inkCtx?.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
  }, [targetChar]);

  const revealLetterInk = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d', { willReadFrequently: true });
    const letter = letterMaskRef.current;
    const inkCtx = ensureInkCanvas().getContext('2d', { willReadFrequently: true });
    if (!canvas || !ctx || !letter || !inkCtx || !targetChar) return 0;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    drawTraceLetterGuide(ctx, targetChar.character, '#F8FAFC');

    const visible = ctx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    const ink = inkCtx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE).data;
    let inkedLetterPixels = 0;
    for (let p = 0, i = 0; p < letter.length; p += 1, i += 4) {
      if (!letter[p] || (ink[i + 3] ?? 0) <= 40) continue;
      visible.data[i] = 173;
      visible.data[i + 1] = 255;
      visible.data[i + 2] = 47;
      visible.data[i + 3] = 255;
      inkedLetterPixels += 1;
    }
    ctx.putImageData(visible, 0, 0);
    return inkedLetterPixels;
  };

  useEffect(() => {
    if (currentStageType !== 'TRACE_LETTER') return;
    let cancelled = false;
    const paintWhenReady = () => {
      if (cancelled || drawnPointsRef.current > 0) return;
      paintTracePad();
    };
    paintWhenReady();
    const fontReady = document.fonts?.load?.(
      `700 ${traceLetterFontSize(targetChar?.character || 'あ')}px "Noto Sans JP"`,
    );
    void fontReady?.then(paintWhenReady).catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [currentStageType, paintTracePad, stageIdx, targetChar?.character]);

  // --- Stage 3 Canvas Drawing Handlers ---
  const pointerToCanvas = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const width = rect.width || CANVAS_SIZE;
    const height = rect.height || CANVAS_SIZE;
    return {
      x: ((clientX - rect.left) / width) * CANVAS_SIZE,
      y: ((clientY - rect.top) / height) * CANVAS_SIZE,
    };
  };

  const strokeSegment = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    const inkCtx = ensureInkCanvas().getContext('2d');
    if (!inkCtx) return;
    inkCtx.strokeStyle = '#FFFFFF';
    inkCtx.lineWidth = TRACE_STROKE_WIDTH;
    inkCtx.lineCap = 'round';
    inkCtx.lineJoin = 'round';
    inkCtx.beginPath();
    inkCtx.moveTo(from.x, from.y);
    inkCtx.lineTo(to.x, to.y);
    inkCtx.stroke();
    const inkedLetterPixels = revealLetterInk();
    if (inkedLetterPixels > 0) {
      drawnPointsRef.current += 1;
      setDrawnPointsCount(drawnPointsRef.current);
    }
  };

  const markDrawingStarted = () => {
    if (stageStatus === 'wrong') {
      setStageStatus('idle');
      setStageFeedback('');
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (stageStatus === 'correct') return;
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // Some mobile browsers reject capture; drawing still follows the pointer.
    }
    isDrawingRef.current = true;
    const pt = pointerToCanvas(e.clientX, e.clientY);
    lastPointRef.current = pt;
    strokeSegment(pt, { x: pt.x + 0.4, y: pt.y + 0.4 });
    markDrawingStarted();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || stageStatus === 'correct') return;
    e.preventDefault();
    const native = e.nativeEvent;
    const samples = native.getCoalescedEvents?.() ?? [];
    const events = samples.length > 0 ? samples : [native];
    let prev = lastPointRef.current;
    if (!prev) return;
    for (const sample of events) {
      const pt = pointerToCanvas(sample.clientX, sample.clientY);
      strokeSegment(prev, pt);
      prev = pt;
    }
    lastPointRef.current = prev;
  };

  const handlePointerUp = () => {
    isDrawingRef.current = false;
    lastPointRef.current = null;
  };

  const clearCanvas = () => {
    drawnPointsRef.current = 0;
    paintTracePad();
    setDrawnPointsCount(0);
    setStageStatus('idle');
    setStageFeedback('');
  };

  const verifyCanvasTracing = () => {
    if (!targetChar) return false;
    const inkCtx = ensureInkCanvas().getContext('2d', { willReadFrequently: true });
    const letterMask = letterMaskRef.current;
    if (!inkCtx || !letterMask) return false;
    if (drawnPointsRef.current < 8) {
      setStageStatus('wrong');
      setStageFeedback(
        `Draw again. Trace "${targetChar.character}" on top of the letter.`,
      );
      return false;
    }

    const inkMask = readAlphaMask(inkCtx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE).data);
    const onLetterInk = new Uint8Array(letterMask.length);
    for (let p = 0; p < letterMask.length; p += 1) {
      onLetterInk[p] = letterMask[p] && inkMask[p] ? 1 : 0;
    }
    const inkNearLetter = dilateMask(onLetterInk, TRACE_COVER_RADIUS);

    let letterPixels = 0;
    let coveredLetterPixels = 0;
    for (let p = 0; p < letterMask.length; p += 1) {
      if (!letterMask[p]) continue;
      letterPixels += 1;
      if (inkNearLetter[p]) coveredLetterPixels += 1;
    }

    const coverage = letterPixels > 0 ? coveredLetterPixels / letterPixels : 0;
    if (coverage < TRACE_MIN_COVERAGE) {
      setStageStatus('wrong');
      setStageFeedback(
        `Draw again. Trace "${targetChar.character}" properly on top of the letter.`,
      );
      return false;
    }

    speakText(targetChar.character, practice?.ttsLocale || 'ja-JP');
    return true;
  };

  // --- Stage 1, 2, 4 Validation ---
  const checkCurrentStage = () => {
    if (!targetChar || !lesson) return;

    if (currentStageType === 'SELECT_CHARACTER') {
      if (!pickedChar) return;
      if (pickedChar === targetChar.character) {
        setStageStatus('correct');
        setStageFeedback(`Correct! "${targetChar.character}" is the right character.`);
        speakText(targetChar.character, practice?.ttsLocale || 'ja-JP');
      } else {
        setStageStatus('wrong');
        setStageFeedback(
          `Not quite — look closely at "${targetChar.character}" above and select the matching letter!`,
        );
      }
      return;
    }

    if (currentStageType === 'SELECT_SOUND') {
      if (!pickedSound) return;
      if (pickedSound.trim().toLowerCase() === targetChar.romaji.trim().toLowerCase()) {
        setStageStatus('correct');
        setStageFeedback(
          `Correct! "${targetChar.character}" is pronounced "${targetChar.romaji}".`,
        );
      } else {
        setStageStatus('wrong');
        setStageFeedback(`That sound doesn't match "${targetChar.character}". Listen & try again!`);
      }
      return;
    }

    if (currentStageType === 'TRACE_LETTER') {
      if (verifyCanvasTracing()) handleContinueNextStage();
      return;
    }

    if (currentStageType === 'SELECT_WORDS') {
      if (pickedWords.length === 0) return;
      const targetWordSet = new Set(
        stage4Options.filter((o) => o.isTarget).map((o) => o.word),
      );
      const pickedSet = new Set(pickedWords);
      const allTargetsPicked = Array.from(targetWordSet).every((w) => pickedSet.has(w));
      const noWrongPicked = pickedWords.every((w) => targetWordSet.has(w));

      if (allTargetsPicked && noWrongPicked) {
        setStageStatus('correct');
        setStageFeedback(
          `Correct! You selected every word containing "${targetChar.character}".`,
        );
      } else {
        setStageStatus('wrong');
        setStageFeedback(
          `Make sure you select all words containing "${targetChar.character}" (and no words without it)!`,
        );
      }
    }
  };

  const snakeBoardWords = useMemo(
    () => (lesson ? pickSnakeBoardWords(lesson) : { correctWords: [], distractorWords: [] }),
    [lesson],
  );

  const handleSnakeEatCorrect = useCallback(
    (word: { word: string }) => {
      if (!practice) return;
      speakText(word.word, practice.ttsLocale);
      setStageStatus('idle');
      setStageFeedback('');
    },
    [practice],
  );

  const handleSnakeWin = useCallback(() => {
    if (!targetChar || snakeFinishStartedRef.current) return;
    snakeFinishStartedRef.current = true;
    setStageStatus('correct');
    setStageFeedback('');
    setWellDoneOpen(true);
    void completeAndLockCharacter();
  }, [targetChar]);

  const handleSnakeFail = useCallback((message: string) => {
    setStageStatus('wrong');
    setStageFeedback(message);
  }, []);

  // --- Finish & Lock Current Letter ---
  const completeAndLockCharacter = async () => {
    if (!targetChar || !practice || !lesson) return;
    const nextCompleted = Array.from(new Set([...completedIds, targetChar.id]));
    const alreadyFinished = completedIds.includes(targetChar.id);
    const nextXp = alreadyFinished ? currentXpEarned : currentXpEarned + lesson.xpReward;

    writeLocalCompletedCharIds(uid, practice.id, nextCompleted);

    await fetch(`${env.VITE_API_BASE_URL}/catalog/foundation/alphabet-progress`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: uid,
        practiceId: practice.id,
        completedCharacterIds: nextCompleted,
        xpEarned: nextXp,
      }),
    }).catch(() => undefined);

    await queryClient.invalidateQueries({
      queryKey: ['user-alphabet-progress', uid, practice.id],
    });
    if (uid && uid !== 'guest' && !alreadyFinished) {
      void rewardEconomyGems(
        uid,
        'ALPHABET_COMPLETE',
        `alpha-${practice.id}-${targetChar.id}`,
      );
    }
    setLessonCompletedJustNow(true);
  };

  const handleContinueNextStage = () => {
    if (stageIdx + 1 < stages.length) {
      setStageIdx((i) => i + 1);
    } else {
      void completeAndLockCharacter();
    }
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center text-sm font-bold text-slate-500">
        Loading letter practice session...
      </div>
    );
  }

  if (
    !isAdminPreview &&
    pathLock?.sequentialRequired &&
    pathLock.path &&
    !pathLock.isAlphabetUnlocked(practiceId)
  ) {
    return <LearningPathLockScreen lock={pathLock} />;
  }

  if (!practice || !targetChar || !lesson) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center space-y-4">
        <h1 className="text-xl font-extrabold text-[#11183C]">Letter Lesson Not Found</h1>
        <Button asChild className="rounded-xl bg-[#000000] text-xs font-bold text-white">
          <Link to={chartBackUrl}>Back to Alphabet Chart</Link>
        </Button>
      </div>
    );
  }

  const accent = practice.accentColor || '#58CC02';
  const isAlreadyLockedFinished =
    !lessonCompletedJustNow &&
    !isAdminPreview &&
    !isRedoSession &&
    completedIds.includes(targetChar.id);
  const prevChar = charIndex > 0 ? characters[charIndex - 1] : null;
  const isLockedBecausePreviousIncomplete =
    !isAdminPreview && prevChar !== undefined && prevChar !== null && !completedIds.includes(prevChar.id);

  // Guard 1: Previous letter must be finished first
  if (isLockedBecausePreviousIncomplete && prevChar) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-[#F6FDE8] to-white px-4 py-14">
        <div className="mx-auto max-w-lg rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-lg space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-600">
            <Lock className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-extrabold text-[#11183C]">
            Finish &ldquo;{prevChar.character}&rdquo; ({prevChar.romaji}) First!
          </h1>
          <p className="text-xs leading-relaxed text-slate-500">
            Letters unlock step by step in order. Complete the practice session for{' '}
            <strong>{prevChar.character}</strong> to unlock <strong>{targetChar.character}</strong>.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Button
              type="button"
              onClick={() => void navigate(buildLessonUrl(prevChar.id))}
              className="rounded-xl bg-[#000000] text-xs font-bold text-[#ADFF2F]"
            >
              Practice &ldquo;{prevChar.character}&rdquo; Now &rarr;
            </Button>
            <Button asChild variant="outline" className="rounded-xl text-xs font-bold">
              <Link to={chartBackUrl}>Back to Chart</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Guard 2 / Celebration Screen: Letter Finished & Locked -> Move to Next Letter!
  if ((lessonCompletedJustNow || isAlreadyLockedFinished) && !wellDoneOpen) {
    const firstUnfinished = characters.find(
      (c) => c.id !== targetChar.id && !completedIds.includes(c.id),
    );
    const targetNext =
      nextChar && !completedIds.includes(nextChar.id) ? nextChar : (firstUnfinished ?? null);

    return (
      <div className="min-h-screen bg-gradient-to-b from-[#F6FDE8] via-white to-white px-4 py-14">
        <div className="mx-auto max-w-lg rounded-3xl border border-slate-200/80 bg-white p-8 text-center shadow-xl space-y-5">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-[#58CC02] text-white shadow-md">
            {targetNext ? <CheckCircle2 className="h-9 w-9" /> : <Trophy className="h-9 w-9" />}
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3.5 py-1 text-xs font-extrabold text-[#2E7D1B]">
            <Lock className="h-3.5 w-3.5" />
            <span>
              Letter &ldquo;{targetChar.character}&rdquo; ({targetChar.romaji}) Finished &amp;
              Locked
            </span>
          </div>

          <h1 className="text-2xl font-black text-[#11183C]">
            {targetNext
              ? `Great Job! "${targetChar.character}" is Complete!`
              : `Entire ${practice.scriptName} Alphabet Completed!`}
          </h1>

          <p className="text-xs leading-relaxed text-slate-600">
            {targetNext ? (
              <>
                You earned <strong>+{lesson.xpReward} XP</strong> and mastered recognition, sound,
                writing, words, and the snake word game for <strong>{targetChar.character}</strong>. Ready for
                the next letter?
              </>
            ) : (
              <>
                Congratulations! Every letter in <strong>{practice.cardTitle || practice.title}</strong>{' '}
                is now finished and locked.
              </>
            )}
          </p>

          <div className="flex flex-col gap-2.5 pt-2 sm:flex-row sm:justify-center">
            {targetNext && (
              <Button
                type="button"
                onClick={() => void navigate(buildLessonUrl(targetNext.id))}
                className="h-11 rounded-2xl px-6 text-xs font-extrabold text-white shadow-md hover:brightness-105"
                style={{ backgroundColor: accent }}
              >
                <span>
                  Next Letter: {targetNext.character} ({targetNext.romaji})
                </span>
                <ArrowRight className="ml-1.5 h-4 w-4" />
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setLessonCompletedJustNow(false);
                setStageIdx(0);
                resetStageInteraction();
                void navigate(`${buildLessonUrl(targetChar.id)}?redo=1`);
              }}
              className="h-11 rounded-2xl px-5 text-xs font-extrabold"
            >
              <RotateCcw className="mr-1.5 h-4 w-4" />
              Redo
            </Button>
            <Button
              asChild
              variant="outline"
              className="h-11 rounded-2xl px-5 text-xs font-extrabold"
            >
              <Link to={chartBackUrl}>Back to Alphabet Chart</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const stageMeta = DEFAULT_LESSON_STAGES.find((s) => s.type === currentStageType);
  const progressPct = Math.round(((stageIdx + (stageStatus === 'correct' ? 1 : 0)) / stages.length) * 100);
  return (
    <div className="min-h-screen bg-gradient-to-b from-[#F6FDE8] via-white to-white pb-20">
      <div className="mx-auto max-w-2xl space-y-6 px-4 pt-8 sm:px-6">
        {/* Top Progress Header */}
        <div className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <Link
              to={chartBackUrl}
              className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-500 hover:text-black"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Alphabet Chart</span>
            </Link>

            <span className="rounded-full bg-[#F6FDE8] px-3 py-1 text-xs font-extrabold text-[#11183C]">
              Letter {charIndex + 1} / {characters.length} • &ldquo;{targetChar.character}&rdquo;
            </span>

            <span className="text-xs font-extrabold text-slate-500">
              Step {stageIdx + 1} of {stages.length}
            </span>
          </div>

          <div className="mt-3.5 h-3 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${Math.max(8, progressPct)}%`, backgroundColor: accent }}
            />
          </div>
        </div>

        {/* Main Interactive Practice Stage Card */}
        <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-md">
          <div className="h-1.5 w-full" style={{ backgroundColor: accent }} />

          <div className="space-y-6 p-6 sm:p-8">
            <div className="flex items-center justify-between gap-2">
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider"
                style={{ backgroundColor: `${accent}18`, color: accent }}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {stageMeta?.title ?? 'Practice Stage'}
              </span>
              <span className="text-xs font-bold text-slate-400">+{lesson.xpReward} XP</span>
            </div>

            {/* STAGE 1: Look at the letter & select the matching character */}
            {currentStageType === 'SELECT_CHARACTER' && (
              <div className="space-y-6">
                <div className="flex items-center justify-between rounded-2xl bg-[#F6FDE8] p-5">
                  <div className="flex items-center gap-4">
                    <div
                      className="flex h-16 w-16 items-center justify-center rounded-2xl text-3xl font-black text-white shadow-sm"
                      style={{ backgroundColor: accent }}
                    >
                      {targetChar.character}
                    </div>
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Target Letter
                      </p>
                      <p className="text-xl font-black text-[#11183C]">
                        {targetChar.character}{' '}
                        <span className="text-base font-extrabold text-[#0B5FFF]">
                          ({targetChar.romaji})
                        </span>
                      </p>
                      {targetChar.meaning && (
                        <p className="text-xs text-slate-500">{targetChar.meaning}</p>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => speakText(targetChar.character, practice.ttsLocale)}
                    className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-black shadow-xs hover:bg-[#ADFF2F]"
                    title="Listen to letter"
                  >
                    <Volume2 className="h-5 w-5" />
                  </button>
                </div>

                <h2 className="text-base font-extrabold text-[#11183C] sm:text-lg">
                  {lesson.stage1Prompt}
                </h2>

                <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
                  {stage1Options.map((chOpt) => {
                    const isSelected = pickedChar === chOpt;
                    return (
                      <button
                        key={chOpt}
                        type="button"
                        disabled={stageStatus === 'correct'}
                        onClick={() => {
                          setPickedChar(chOpt);
                          if (stageStatus === 'wrong') {
                            setStageStatus('idle');
                            setStageFeedback('');
                          }
                        }}
                        className={`flex h-24 items-center justify-center rounded-2xl border-2 text-4xl font-black transition ${
                          isSelected
                            ? 'border-black bg-[#F6FDE8] text-black shadow-md'
                            : 'border-slate-200 bg-slate-50/70 text-[#11183C] hover:border-slate-300 hover:bg-white'
                        }`}
                      >
                        {chOpt}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* STAGE 2: Look at the letter & select its correct pronunciation sound */}
            {currentStageType === 'SELECT_SOUND' && (
              <div className="space-y-6">
                <div className="flex flex-col items-center justify-center rounded-3xl bg-[#F6FDE8] py-8">
                  <span className="text-7xl font-black text-[#11183C]">{targetChar.character}</span>
                  <p className="mt-2 text-xs font-bold text-slate-500">
                    Which pronunciation sound matches this character?
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3.5">
                  {stage2Options.map((opt) => {
                    const isSelected = pickedSound === opt.sound;
                    return (
                      <button
                        key={opt.sound}
                        type="button"
                        disabled={stageStatus === 'correct'}
                        onClick={() => {
                          setPickedSound(opt.sound);
                          speakText(opt.speakText, practice.ttsLocale);
                          if (stageStatus === 'wrong') {
                            setStageStatus('idle');
                            setStageFeedback('');
                          }
                        }}
                        className={`flex items-center justify-between rounded-2xl border-2 px-4 py-4 text-left transition ${
                          isSelected
                            ? 'border-black bg-[#F6FDE8] shadow-md'
                            : 'border-slate-200 bg-slate-50/70 hover:border-slate-300 hover:bg-white'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-black shadow-2xs">
                            <Volume2 className="h-4 w-4" />
                          </span>
                          <span className="text-lg font-black text-[#11183C]">{opt.sound}</span>
                        </div>
                        {isSelected && (
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-black text-[#ADFF2F]">
                            <Check className="h-3.5 w-3.5 stroke-[3]" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* STAGE 3: Draw & Trace Directly Over the Letter */}
            {currentStageType === 'TRACE_LETTER' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-extrabold text-[#11183C] sm:text-lg">
                      Draw over &ldquo;{targetChar.character}&rdquo; ({targetChar.romaji}) to
                      practice writing
                    </h2>
                    <p className="text-xs text-slate-500">
                      Draw on &ldquo;{targetChar.character}&rdquo;. Only the drawing on the letter is
                      shown.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => speakText(targetChar.character, practice.ttsLocale)}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#F6FDE8] px-3 py-1.5 text-xs font-extrabold text-black hover:bg-[#ADFF2F]"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      Sound
                    </button>
                    <button
                      type="button"
                      onClick={clearCanvas}
                      className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-200"
                    >
                      <Eraser className="h-3.5 w-3.5" />
                      Clear
                    </button>
                  </div>
                </div>

                <div className="flex justify-center">
                  <div className="relative aspect-square w-full max-w-[320px] overflow-hidden rounded-3xl border-2 border-black bg-black shadow-inner">
                    <canvas
                      ref={canvasRef}
                      width={CANVAS_SIZE}
                      height={CANVAS_SIZE}
                      onPointerDown={handlePointerDown}
                      onPointerMove={handlePointerMove}
                      onPointerUp={handlePointerUp}
                      onPointerCancel={handlePointerUp}
                      onLostPointerCapture={handlePointerUp}
                      className="absolute inset-0 h-full w-full cursor-crosshair touch-none"
                      style={{ touchAction: 'none' }}
                    />
                  </div>
                </div>

                <p className="text-center text-[11px] font-semibold text-slate-400">
                  <PenTool className="mr-1 inline h-3.5 w-3.5" />
                  Draw on the white letter. Only the part on the letter is shown.
                </p>
              </div>
            )}

            {/* STAGE 4: Select Words Containing This Letter */}
            {currentStageType === 'SELECT_WORDS' && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-base font-extrabold text-[#11183C] sm:text-lg">
                    Select all words that contain the letter &ldquo;{targetChar.character}&rdquo;:
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Tap every word card where you spot <strong>{targetChar.character}</strong>.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {stage4Options.map((item) => {
                    const isPicked = pickedWords.includes(item.word);
                    return (
                      <div
                        key={item.word}
                        onClick={() => {
                          if (stageStatus === 'correct') return;
                          setPickedWords((prev) =>
                            prev.includes(item.word)
                              ? prev.filter((w) => w !== item.word)
                              : [...prev, item.word],
                          );
                          if (stageStatus === 'wrong') {
                            setStageStatus('idle');
                            setStageFeedback('');
                          }
                        }}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            if (stageStatus === 'correct') return;
                            setPickedWords((prev) =>
                              prev.includes(item.word)
                                ? prev.filter((w) => w !== item.word)
                                : [...prev, item.word],
                            );
                          }
                        }}
                        className={`flex cursor-pointer items-center justify-between rounded-2xl border-2 p-4 transition ${
                          isPicked
                            ? 'border-black bg-[#F6FDE8] shadow-md'
                            : 'border-slate-200 bg-slate-50/70 hover:border-slate-300 hover:bg-white'
                        }`}
                      >
                        <div>
                          <p className="text-xl font-black text-[#11183C]">{item.word}</p>
                          <p className="mt-0.5 text-xs font-semibold text-slate-500">
                            {item.meaning}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              speakText(item.word, practice.ttsLocale);
                            }}
                            className="rounded-xl bg-white p-2 text-slate-700 shadow-2xs hover:bg-[#ADFF2F]"
                            title="Listen to word"
                          >
                            <Volume2 className="h-4 w-4" />
                          </button>
                          <span
                            className={`flex h-6 w-6 items-center justify-center rounded-lg border ${
                              isPicked
                                ? 'border-black bg-black text-[#ADFF2F]'
                                : 'border-slate-300 bg-white'
                            }`}
                          >
                            {isPicked && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* STAGE 5: Snake board — eat the 4 words that contain this letter */}
            {currentStageType === 'SNAKE_WORDS' && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-base font-extrabold text-[#11183C] sm:text-lg">
                    Move the snake and eat the 4 words with &ldquo;{targetChar.character}&rdquo;
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Wrong words are mixed on the board. Steer the snake to each correct word so it
                    eats that word. Eating a wrong word means try again.
                  </p>
                </div>
                <AlphabetSnakeWordGame
                  key={`${targetChar.id}-${snakeRound}`}
                  character={targetChar.character}
                  seed={`${targetChar.id}-snake`}
                  correctWords={snakeBoardWords.correctWords}
                  distractorWords={snakeBoardWords.distractorWords}
                  locked={stageStatus === 'correct'}
                  onEatCorrect={handleSnakeEatCorrect}
                  onWin={handleSnakeWin}
                  onFail={handleSnakeFail}
                  onRestart={() => {
                    setStageStatus('idle');
                    setStageFeedback('');
                  }}
                />
              </div>
            )}

            {/* Feedback Banner */}
            {stageStatus !== 'idle' && stageFeedback && !wellDoneOpen && (
              <div
                className={`flex items-center gap-2.5 rounded-2xl p-4 text-xs font-extrabold ${
                  stageStatus === 'correct'
                    ? 'bg-emerald-50 text-[#2E7D1B] ring-1 ring-emerald-200'
                    : 'bg-rose-50 text-rose-700 ring-1 ring-rose-200'
                }`}
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{stageFeedback}</span>
              </div>
            )}

            {/* Action Bar */}
            <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
              {stageStatus === 'correct' && currentStageType !== 'SNAKE_WORDS' ? (
                <Button
                  type="button"
                  onClick={handleContinueNextStage}
                  className="h-11 rounded-2xl px-6 text-xs font-extrabold text-white shadow-md hover:brightness-105"
                  style={{ backgroundColor: '#58CC02' }}
                >
                  <span>
                    {stageIdx + 1 < stages.length
                      ? `Continue to Step ${stageIdx + 2}`
                      : `Finish & Lock "${targetChar.character}"`}
                  </span>
                  <ArrowRight className="ml-1.5 h-4 w-4" />
                </Button>
              ) : (
                currentStageType !== 'SNAKE_WORDS' && (
                  <Button
                    type="button"
                    onClick={checkCurrentStage}
                    disabled={
                      (currentStageType === 'SELECT_CHARACTER' && !pickedChar) ||
                      (currentStageType === 'SELECT_SOUND' && !pickedSound) ||
                      (currentStageType === 'TRACE_LETTER' && drawnPointsCount === 0) ||
                      (currentStageType === 'SELECT_WORDS' && pickedWords.length === 0)
                    }
                    className="h-11 rounded-2xl bg-[#000000] px-6 text-xs font-extrabold text-white hover:bg-[#6844BF]"
                  >
                    {currentStageType === 'TRACE_LETTER' ? 'Continue' : 'Check Answer'}
                  </Button>
                )
              )}
            </div>
          </div>
        </div>
      </div>

      {wellDoneOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 px-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="alphabet-well-done-title"
            className="w-full max-w-md rounded-3xl bg-white p-7 text-center shadow-2xl"
          >
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#58CC02] text-white">
              <Trophy className="h-7 w-7" />
            </div>
            <h2
              id="alphabet-well-done-title"
              className="mt-4 text-2xl font-black text-[#11183C]"
            >
              Well done!
            </h2>
            <p className="mt-2 text-sm font-semibold leading-relaxed text-slate-600">
              You finished &ldquo;{targetChar.character}&rdquo; ({targetChar.romaji}).
              {nextChar
                ? ` Next letter: ${nextChar.character} (${nextChar.romaji}).`
                : ' You completed this alphabet.'}
            </p>
            <div className="mt-5 flex flex-col gap-2">
              {nextChar ? (
                <Button
                  type="button"
                  onClick={() => void navigate(buildLessonUrl(nextChar.id))}
                  className="h-11 rounded-2xl px-6 text-xs font-extrabold text-white shadow-md hover:brightness-105"
                  style={{ backgroundColor: accent }}
                >
                  <span>
                    Next Letter: {nextChar.character} ({nextChar.romaji})
                  </span>
                  <ArrowRight className="ml-1.5 h-4 w-4" />
                </Button>
              ) : (
                <Button
                  type="button"
                  onClick={() => void navigate(chartBackUrl)}
                  className="h-11 rounded-2xl px-6 text-xs font-extrabold text-white shadow-md hover:brightness-105"
                  style={{ backgroundColor: accent }}
                >
                  Back to Alphabet Chart
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
