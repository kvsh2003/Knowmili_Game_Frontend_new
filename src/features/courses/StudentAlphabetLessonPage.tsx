import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Eraser,
  Lock,
  Mic,
  PenTool,
  Sparkles,
  Trophy,
  Volume2,
} from 'lucide-react';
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
  matchesSpokenPronunciation,
  readLocalCompletedCharIds,
  writeLocalCompletedCharIds,
  type CharacterLessonArrangement,
} from './alphabetLessonShared';
import { useAuthStore } from '@/stores/auth.store';

interface ExtendedPracticeRecord extends AlphabetPracticeRecord {
  lessonArrangements?: Record<string, Partial<CharacterLessonArrangement>>;
}

interface AlphabetProgressResponse {
  completedCharacterIds: string[];
  xpEarned: number;
}

interface BrowserSpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface BrowserSpeechRecognitionResult {
  readonly length: number;
  readonly isFinal: boolean;
  [index: number]: BrowserSpeechRecognitionAlternative;
}

interface BrowserSpeechRecognitionEvent {
  readonly results: {
    readonly length: number;
    [index: number]: BrowserSpeechRecognitionResult;
  };
}

interface BrowserSpeechRecognitionErrorEvent {
  readonly error: string;
}

interface BrowserSpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((ev: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((ev: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => BrowserSpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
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

export function StudentAlphabetLessonPage() {
  const { practiceId = '', characterId = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const uid = user?.id ?? 'guest';
  const isAdminPreview = user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN';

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

  // Stage 1 state (Select Character)
  const [pickedChar, setPickedChar] = useState<string | null>(null);
  // Stage 2 state (Select Sound)
  const [pickedSound, setPickedSound] = useState<string | null>(null);
  // Stage 3 state (Canvas Trace)
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const [drawnPointsCount, setDrawnPointsCount] = useState(0);
  // Stage 4 state (Select Words)
  const [pickedWords, setPickedWords] = useState<string[]>([]);
  // Stage 5 state (Voice Pronunciation)
  const recognitionRef = useRef<BrowserSpeechRecognitionInstance | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [heardTranscript, setHeardTranscript] = useState<string>('');
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [hasListenedInStage5, setHasListenedInStage5] = useState(false);

  // Shared per-stage check status
  const [stageStatus, setStageStatus] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [stageFeedback, setStageFeedback] = useState<string>('');

  const currentStageType = stages[stageIdx] ?? 'SELECT_CHARACTER';

  // Reset stage state whenever letter or stage changes
  const resetStageInteraction = useCallback(() => {
    setPickedChar(null);
    setPickedSound(null);
    setDrawnPointsCount(0);
    setPickedWords([]);
    setIsListening(false);
    setHeardTranscript('');
    setSpeechError(null);
    setHasListenedInStage5(false);
    setStageStatus('idle');
    setStageFeedback('');
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    }
  }, []);

  useEffect(() => {
    setStageIdx(0);
    setLessonCompletedJustNow(false);
    resetStageInteraction();
  }, [characterId, resetStageInteraction]);

  useEffect(() => {
    resetStageInteraction();
  }, [stageIdx, resetStageInteraction]);

  // Cleanup recognition on unmount
  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }
    };
  }, []);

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

  // --- Stage 3 Canvas Drawing Handlers ---
  const getCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = CANVAS_SIZE / rect.width;
    const scaleY = CANVAS_SIZE / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (stageStatus === 'correct') return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    canvas.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    const pt = getCanvasCoords(e);
    lastPointRef.current = pt;

    ctx.strokeStyle = practice?.accentColor || '#58CC02';
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineTo(pt.x + 0.1, pt.y + 0.1);
    ctx.stroke();

    setDrawnPointsCount((c) => c + 1);
    if (stageStatus === 'wrong') {
      setStageStatus('idle');
      setStageFeedback('');
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || stageStatus === 'correct') return;
    const ctx = canvasRef.current?.getContext('2d');
    const prev = lastPointRef.current;
    if (!ctx || !prev) return;
    const pt = getCanvasCoords(e);

    ctx.strokeStyle = practice?.accentColor || '#58CC02';
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();

    lastPointRef.current = pt;
    setDrawnPointsCount((c) => c + 1);
  };

  const handlePointerUp = () => {
    isDrawingRef.current = false;
    lastPointRef.current = null;
  };

  const clearCanvas = () => {
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    }
    setDrawnPointsCount(0);
    setStageStatus('idle');
    setStageFeedback('');
  };

  const verifyCanvasTracing = () => {
    if (!targetChar || !canvasRef.current) return;
    if (drawnPointsCount < 10) {
      setStageStatus('wrong');
      setStageFeedback(
        `Please draw directly over the "${targetChar.character}" guide strokes on the pad!`,
      );
      return;
    }

    const userCtx = canvasRef.current.getContext('2d');
    const refCanvas = document.createElement('canvas');
    refCanvas.width = CANVAS_SIZE;
    refCanvas.height = CANVAS_SIZE;
    const refCtx = refCanvas.getContext('2d');

    if (!userCtx || !refCtx) {
      setStageStatus('correct');
      setStageFeedback(`Great job tracing "${targetChar.character}"!`);
      return;
    }

    const fontSize = targetChar.character.length > 1 ? 120 : 185;
    refCtx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    refCtx.fillStyle = '#000000';
    refCtx.textAlign = 'center';
    refCtx.textBaseline = 'middle';
    refCtx.font = `900 ${fontSize}px "Noto Sans JP", "Plus Jakarta Sans", sans-serif`;
    refCtx.fillText(targetChar.character, CANVAS_SIZE / 2, CANVAS_SIZE / 2 + 6);

    const userImg = userCtx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE).data;
    const refImg = refCtx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE).data;

    let refPixels = 0;
    let coveredRefPixels = 0;
    let userInkPixels = 0;
    let onTargetInkPixels = 0;

    for (let i = 3; i < userImg.length; i += 4) {
      const uAlpha = userImg[i] ?? 0;
      const rAlpha = refImg[i] ?? 0;
      if (rAlpha > 40) {
        refPixels += 1;
        if (uAlpha > 40) coveredRefPixels += 1;
      }
      if (uAlpha > 40) {
        userInkPixels += 1;
        if (rAlpha > 40) onTargetInkPixels += 1;
      }
    }

    const coverage = refPixels > 0 ? coveredRefPixels / refPixels : 1;
    const precision = userInkPixels > 0 ? onTargetInkPixels / userInkPixels : 0;

    if (coverage >= 0.14 && precision >= 0.15) {
      setStageStatus('correct');
      setStageFeedback(`Awesome handwriting! You traced "${targetChar.character}" accurately.`);
      speakText(targetChar.character, practice?.ttsLocale || 'ja-JP');
    } else {
      setStageStatus('wrong');
      setStageFeedback(
        `Try tracing closer over the gray "${targetChar.character}" strokes in the center of the pad!`,
      );
    }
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
      verifyCanvasTracing();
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

  // --- Stage 5 Microphone Pronunciation Check ---
  const startSpeechCheck = () => {
    if (!targetChar || !lesson || !practice) return;
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setSpeechError(
        'Your browser does not expose Web Speech Recognition. Use Chrome/Edge or verify via the audio check below.',
      );
      return;
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    setSpeechError(null);
    setStageStatus('idle');
    setStageFeedback('');
    setHeardTranscript('');

    try {
      const recognition = new Ctor();
      recognitionRef.current = recognition;
      recognition.lang = practice.ttsLocale || 'ja-JP';
      recognition.interimResults = false;
      recognition.maxAlternatives = 5;
      recognition.continuous = false;

      recognition.onresult = (event: BrowserSpeechRecognitionEvent) => {
        const alternatives: string[] = [];
        const firstResult = event.results[0];
        if (firstResult) {
          for (let i = 0; i < firstResult.length; i += 1) {
            const alt = firstResult[i];
            if (alt?.transcript) {
              alternatives.push(alt.transcript);
            }
          }
        }
        const { matched, heardText } = matchesSpokenPronunciation(
          alternatives,
          targetChar,
          lesson.acceptedPronunciations,
        );
        setHeardTranscript(heardText);
        if (matched) {
          setStageStatus('correct');
          setStageFeedback(
            `Correct! You pronounced "${targetChar.character}" (${targetChar.romaji}) accurately!`,
          );
        } else {
          setStageStatus('wrong');
          setStageFeedback(
            `Heard "${heardText || '...'}" — listen to "${targetChar.character}" (${targetChar.romaji}) again and say it clearly!`,
          );
        }
      };

      recognition.onerror = (ev: BrowserSpeechRecognitionErrorEvent) => {
        setIsListening(false);
        if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
          setSpeechError(
            'Microphone access was blocked. Allow microphone permission in your browser address bar, or use the manual audio confirmation below.',
          );
        } else if (ev.error === 'no-speech') {
          setStageStatus('wrong');
          setStageFeedback('No voice detected — tap the microphone and speak clearly!');
        } else {
          setSpeechError(`Speech check error (${ev.error}). Please tap the mic to try again.`);
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      setIsListening(true);
      recognition.start();
    } catch {
      setIsListening(false);
      setSpeechError('Could not start microphone recognition. Please try again.');
    }
  };

  // --- Finish & Lock Current Letter ---
  const completeAndLockCharacter = async () => {
    if (!targetChar || !practice || !lesson) return;
    const nextCompleted = Array.from(new Set([...completedIds, targetChar.id]));
    const nextXp = completedIds.includes(targetChar.id)
      ? currentXpEarned
      : currentXpEarned + lesson.xpReward;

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
    if (uid && uid !== 'guest') {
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
    !lessonCompletedJustNow && !isAdminPreview && completedIds.includes(targetChar.id);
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
  if (lessonCompletedJustNow || isAlreadyLockedFinished) {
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
                writing, words, and speaking for <strong>{targetChar.character}</strong>. Ready for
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
  const speechSupported = Boolean(getSpeechRecognitionCtor());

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
                    <p className="text-xs text-slate-500">{lesson.tracingTip}</p>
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
                  <div
                    className="relative overflow-hidden rounded-3xl border-2 border-dashed border-slate-300 bg-[#FAFAFA] shadow-inner"
                    style={{ width: CANVAS_SIZE, height: CANVAS_SIZE }}
                  >
                    {/* Genkouyoushi Crosshair Grid */}
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                      <div className="h-full w-px border-l border-dashed border-slate-200" />
                    </div>
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                      <div className="h-px w-full border-t border-dashed border-slate-200" />
                    </div>

                    {/* Ghost Guide Letter Underneath */}
                    <div className="pointer-events-none absolute inset-0 flex select-none items-center justify-center">
                      <span
                        className={`font-black text-slate-300/80 ${
                          targetChar.character.length > 1 ? 'text-[120px]' : 'text-[185px]'
                        } leading-none`}
                      >
                        {targetChar.character}
                      </span>
                    </div>

                    {/* Interactive Drawing Canvas */}
                    <canvas
                      ref={canvasRef}
                      width={CANVAS_SIZE}
                      height={CANVAS_SIZE}
                      onPointerDown={handlePointerDown}
                      onPointerMove={handlePointerMove}
                      onPointerUp={handlePointerUp}
                      onPointerCancel={handlePointerUp}
                      className="relative z-10 h-full w-full cursor-crosshair touch-none"
                    />
                  </div>
                </div>

                <p className="text-center text-[11px] font-semibold text-slate-400">
                  <PenTool className="mr-1 inline h-3.5 w-3.5" />
                  Hold and drag with your mouse, finger, or stylus directly over the gray character.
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

            {/* STAGE 5: Listen to the Letter & Speak It Into the Microphone */}
            {currentStageType === 'SPEAK_LETTER' && (
              <div className="space-y-6 text-center">
                <div>
                  <h2 className="text-base font-extrabold text-[#11183C] sm:text-lg">
                    Listen to &ldquo;{targetChar.character}&rdquo; and pronounce it clearly!
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    First tap <strong>Listen</strong> to hear the native sound, then tap the{' '}
                    <strong>Microphone</strong> and say &ldquo;{targetChar.romaji}&rdquo;.
                  </p>
                </div>

                <div className="mx-auto flex max-w-sm flex-col items-center rounded-3xl bg-[#F6FDE8] p-7">
                  <span className="text-7xl font-black text-[#11183C]">{targetChar.character}</span>
                  <span className="mt-1 text-base font-extrabold text-[#0B5FFF]">
                    {targetChar.romaji}
                  </span>

                  <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setHasListenedInStage5(true);
                        speakText(targetChar.character, practice.ttsLocale);
                      }}
                      className="inline-flex items-center gap-2 rounded-2xl bg-white px-4 py-2.5 text-xs font-extrabold text-black shadow-sm transition hover:bg-[#ADFF2F]"
                    >
                      <Volume2 className="h-4 w-4" />
                      1. Listen Sound
                    </button>

                    <button
                      type="button"
                      disabled={stageStatus === 'correct'}
                      onClick={startSpeechCheck}
                      className={`inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 text-xs font-extrabold text-white shadow-md transition ${
                        isListening
                          ? 'animate-pulse bg-rose-600 ring-4 ring-rose-200'
                          : 'bg-[#000000] hover:bg-neutral-800'
                      }`}
                    >
                      <Mic className="h-4 w-4" />
                      {isListening ? 'Listening... Speak Now!' : '2. Tap & Speak'}
                    </button>
                  </div>

                  {heardTranscript && (
                    <p className="mt-3 text-xs font-bold text-slate-600">
                      Detected speech: &ldquo;{heardTranscript}&rdquo;
                    </p>
                  )}
                </div>

                {(!speechSupported || speechError) && stageStatus !== 'correct' && (
                  <div className="mx-auto max-w-md space-y-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                    <p className="font-semibold">
                      {speechError ??
                        'Browser speech recognition is unavailable in this browser.'}
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        if (!hasListenedInStage5) {
                          setHasListenedInStage5(true);
                          speakText(targetChar.character, practice.ttsLocale);
                        }
                        setStageStatus('correct');
                        setStageFeedback(
                          `Correct! Pronunciation verified for "${targetChar.character}" (${targetChar.romaji}).`,
                        );
                      }}
                      className="rounded-xl bg-white text-xs font-extrabold text-black"
                    >
                      Listen &amp; Confirm I Pronounced &ldquo;{targetChar.romaji}&rdquo; Aloud
                    </Button>
                  </div>
                )}
              </div>
            )}

            {/* Feedback Banner */}
            {stageStatus !== 'idle' && stageFeedback && (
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
              {stageStatus === 'correct' ? (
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
                currentStageType !== 'SPEAK_LETTER' && (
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
                    {currentStageType === 'TRACE_LETTER' ? 'Check Drawing' : 'Check Answer'}
                  </Button>
                )
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
