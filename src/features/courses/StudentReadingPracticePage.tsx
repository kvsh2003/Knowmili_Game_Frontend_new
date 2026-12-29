import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Eye,
  Languages,
  Mic,
  MicOff,
  RotateCcw,
  Trophy,
  Volume2,
} from 'lucide-react';
import { GeminiIcon as Sparkles } from '@/components/ui/GeminiIcon';
import { Button } from '@/components/ui/button';
import { env } from '@/config/env';
import { rewardEconomyGems } from '@/features/economy/economyShared';
import {
  evaluateSpokenParagraph,
  getSpeechRecognitionCtor,
  markLocalReadingCompleted,
  speakReadingPassage,
  type BrowserSpeechRecognition,
  type BrowserSpeechRecognitionErrorEvent,
  type BrowserSpeechRecognitionEvent,
  type ReadingPracticeRecord,
} from '@/features/courses/readingPracticeShared';
import { useAuthStore } from '@/stores/auth.store';
import {
  findPathCourseIdForReading,
  useFreeCoursePathLock,
} from '@/features/learning-guide/freeCoursePathLock';
import { LearningPathLockScreen } from '@/features/learning-guide/LearningPathLockScreen';
import { SkipExamOfferDialog } from '@/features/learning-guide/SkipExamOfferDialog';
import { useSkipExamOffer } from '@/features/learning-guide/useSkipExamOffer';

export function StudentReadingPracticePage() {
  const { readingId = '', userId: routeUserId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const authUser = useAuthStore((s) => s.user);
  const uid = authUser?.id ?? routeUserId ?? 'guest';

  const subCategoryId = searchParams.get('subCategoryId') ?? '';
  const [pathCourseId, setPathCourseId] = useState(subCategoryId);
  const { data: pathLock } = useFreeCoursePathLock(uid, pathCourseId);

  useEffect(() => {
    let cancelled = false;
    void findPathCourseIdForReading(readingId, subCategoryId).then((courseId) => {
      if (!cancelled) setPathCourseId(courseId);
    });
    return () => {
      cancelled = true;
    };
  }, [readingId, subCategoryId]);
  const nodeId = searchParams.get('nodeId') ?? '';
  const stepNumber = searchParams.get('level') ?? '';
  const skipOffer = useSkipExamOffer({
    userId: uid === 'guest' ? '' : uid,
    subCategoryId: pathCourseId,
    nodeId,
    readingPracticeId: readingId,
    enabled: Boolean(uid && uid !== 'guest' && pathCourseId && readingId),
  });

  const [showPhonetics, setShowPhonetics] = useState(true);
  const [showTranslation, setShowTranslation] = useState(false);

  // Voice detection state
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const wantListeningRef = useRef(false);
  const committedTranscriptRef = useRef('');
  const latestCombinedRef = useRef('');

  const [isListening, setIsListening] = useState(false);
  const [spokenTranscript, setSpokenTranscript] = useState('');
  const [liveAccuracy, setLiveAccuracy] = useState(0);
  const [resultState, setResultState] = useState<'idle' | 'correct' | 'retry'>('idle');
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [speechUnsupported, setSpeechUnsupported] = useState(false);
  const [fallbackTypedReading, setFallbackTypedReading] = useState('');
  const savedCompletionRef = useRef(false);

  const { data: allSessions = [], isLoading } = useQuery<ReadingPracticeRecord[]>({
    queryKey: ['catalog-foundation-reading'],
    staleTime: 0,
    refetchOnMount: 'always',
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/foundation/reading-practice`, {
        cache: 'no-store',
      });
      if (!res.ok) return [];
      return (await res.json()) as ReadingPracticeRecord[];
    },
  });

  const session = useMemo(
    () => allSessions.find((item) => item.id === readingId) ?? null,
    [allSessions, readingId],
  );

  const backGuideUrl = useMemo(() => {
    const effectiveUid = authUser?.id ?? routeUserId;
    if (effectiveUid) {
      return subCategoryId
        ? `/${effectiveUid}/dashboard/guide?subCategoryId=${encodeURIComponent(subCategoryId)}`
        : `/${effectiveUid}/dashboard/guide`;
    }
    return '/courses';
  }, [authUser?.id, routeUserId, subCategoryId]);

  // Cleanup microphone recognition on unmount or session change
  useEffect(() => {
    return () => {
      wantListeningRef.current = false;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }
    };
  }, [readingId]);

  const persistReadingCompletion = useCallback(
    async (accuracy: number) => {
      if (!session || savedCompletionRef.current) return;
      savedCompletionRef.current = true;

      markLocalReadingCompleted(uid, session.id, nodeId || undefined, subCategoryId || undefined);

      await fetch(`${env.VITE_API_BASE_URL}/catalog/foundation/reading-progress`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: uid,
          readingPracticeId: session.id,
          subCategoryId: subCategoryId || undefined,
          nodeId: nodeId || undefined,
          accuracyScore: accuracy,
          xpEarned: session.xpReward || 20,
        }),
      }).catch(() => undefined);

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['user-reading-progress', uid] }),
        queryClient.invalidateQueries({ queryKey: ['user-started-courses', uid] }),
      ]);
      if (uid && uid !== 'guest') {
        void rewardEconomyGems(
          uid,
          'READING_COMPLETE',
          `read-${session.id}-${nodeId || 'base'}`,
        );
      }
    },
    [nodeId, queryClient, session, subCategoryId, uid],
  );

  const evaluateAndFinishAttempt = useCallback(
    (finalText: string) => {
      if (!session) return;
      const trimmed = finalText.trim();
      if (!trimmed) {
        setResultState('retry');
        setFeedbackMessage(
          'No voice was detected yet. Tap the microphone and read the paragraph out loud clearly.',
        );
        return;
      }
      const check = evaluateSpokenParagraph({
        spokenText: trimmed,
        passageText: session.passageText,
        phoneticGuide: session.phoneticGuide,
        acceptedVariants: session.acceptedVariants ?? [],
        passThreshold: session.passThreshold ?? 80,
      });
      setLiveAccuracy(check.accuracy);
      if (check.isCorrect) {
        setResultState('correct');
        setFeedbackMessage(
          `Correct! You read the paragraph accurately (${check.accuracy}% voice match).`,
        );
        void persistReadingCompletion(check.accuracy);
      } else {
        setResultState('retry');
        setFeedbackMessage(
          `Almost there! Detected ${check.accuracy}% match (target ${check.threshold}%). Please read the complete paragraph clearly and try again.`,
        );
      }
    },
    [persistReadingCompletion, session],
  );

  const stopReadingCapture = useCallback(
    (shouldEvaluate = true) => {
      wantListeningRef.current = false;
      setIsListening(false);
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }
      if (shouldEvaluate) {
        evaluateAndFinishAttempt(latestCombinedRef.current);
      }
    },
    [evaluateAndFinishAttempt],
  );

  const startReadingCapture = () => {
    if (!session) return;
    if (isListening) {
      stopReadingCapture(true);
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setSpeechUnsupported(true);
      setResultState('retry');
      setFeedbackMessage(
        'Web Speech Recognition is not available in this browser. Please open in Google Chrome or Microsoft Edge for live voice detection, or verify reading below.',
      );
      return;
    }

    // Stop any playing sample TTS before opening microphone
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }

    committedTranscriptRef.current = '';
    latestCombinedRef.current = '';
    setSpokenTranscript('');
    setLiveAccuracy(0);
    setResultState('idle');
    setFeedbackMessage('');
    wantListeningRef.current = true;
    setIsListening(true);

    const launchRecognitionSegment = () => {
      try {
        const recognition = new Ctor();
        recognitionRef.current = recognition;
        recognition.lang = session.ttsLocale || 'ja-JP';
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.maxAlternatives = 3;

        let segmentFinal = '';

        recognition.onresult = (event: BrowserSpeechRecognitionEvent) => {
          let currentFinal = '';
          let currentInterim = '';
          for (let i = 0; i < event.results.length; i += 1) {
            const res = event.results[i];
            const text = res?.[0]?.transcript ?? '';
            if (!text) continue;
            if (res?.isFinal) {
              currentFinal += text;
            } else {
              currentInterim += text;
            }
          }
          segmentFinal = currentFinal;
          const combined = `${committedTranscriptRef.current} ${currentFinal}${currentInterim}`.trim();
          latestCombinedRef.current = combined;
          setSpokenTranscript(combined);

          const liveCheck = evaluateSpokenParagraph({
            spokenText: combined,
            passageText: session.passageText,
            phoneticGuide: session.phoneticGuide,
            acceptedVariants: session.acceptedVariants ?? [],
            passThreshold: session.passThreshold ?? 80,
          });
          setLiveAccuracy(liveCheck.accuracy);

          if (liveCheck.isCorrect) {
            wantListeningRef.current = false;
            setIsListening(false);
            setResultState('correct');
            setFeedbackMessage(
              `Correct! You read the paragraph accurately (${liveCheck.accuracy}% voice match).`,
            );
            try {
              recognition.stop();
            } catch {
              // ignore
            }
            void persistReadingCompletion(liveCheck.accuracy);
          }
        };

        recognition.onerror = (err: BrowserSpeechRecognitionErrorEvent) => {
          if (err.error === 'not-allowed' || err.error === 'service-not-allowed') {
            wantListeningRef.current = false;
            setIsListening(false);
            setResultState('retry');
            setFeedbackMessage(
              'Microphone permission was blocked. Please allow microphone access in your browser address bar and try again.',
            );
          } else if (err.error !== 'no-speech') {
            wantListeningRef.current = false;
            setIsListening(false);
          }
        };

        recognition.onend = () => {
          if (segmentFinal.trim()) {
            committedTranscriptRef.current =
              `${committedTranscriptRef.current} ${segmentFinal}`.trim();
            latestCombinedRef.current = committedTranscriptRef.current;
          }
          // If the user hasn't clicked stop yet and hasn't already matched, seamlessly keep listening across natural sentence pauses
          if (wantListeningRef.current) {
            try {
              launchRecognitionSegment();
              return;
            } catch {
              wantListeningRef.current = false;
            }
          }
          setIsListening(false);
        };

        recognition.start();
      } catch {
        wantListeningRef.current = false;
        setIsListening(false);
      }
    };

    launchRecognitionSegment();
  };

  const resetAttempt = () => {
    stopReadingCapture(false);
    committedTranscriptRef.current = '';
    latestCombinedRef.current = '';
    setSpokenTranscript('');
    setLiveAccuracy(0);
    setResultState('idle');
    setFeedbackMessage('');
    setFallbackTypedReading('');
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center text-sm font-bold text-slate-500">
        Loading reading practice session...
      </div>
    );
  }

  if (
    authUser?.role !== 'ADMIN' &&
    pathLock?.sequentialRequired &&
    pathLock.path &&
    !pathLock.isReadingUnlocked(readingId)
  ) {
    return <LearningPathLockScreen lock={pathLock} />;
  }

  if (!session) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 px-4 py-16 text-center">
        <h1 className="text-xl font-extrabold text-[#11183C]">Reading Session Not Found</h1>
        <p className="text-xs text-slate-500">
          This reading practice paragraph may still be in Draft mode or has been removed.
        </p>
        <Button asChild className="rounded-xl bg-black text-xs font-bold text-white">
          <Link to={backGuideUrl}>Back to Learning Guide</Link>
        </Button>
      </div>
    );
  }

  const accent = session.accentColor || '#0B5FFF';
  const passThreshold = session.passThreshold ?? 80;

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#F6FDE8] via-white to-white pb-20">
      <div className="mx-auto max-w-4xl space-y-6 px-4 pt-10 sm:px-6">
        {/* Top Colored Header Banner */}
        <div
          className="flex flex-wrap items-center justify-between gap-4 rounded-3xl p-6 text-white shadow-lg"
          style={{ backgroundColor: accent }}
        >
          <div>
            <Link
              to={backGuideUrl}
              className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-white/85 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Learning Guide</span>
            </Link>

            <div className="mt-2 flex items-center gap-3">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/20">
                <Mic className="h-6 w-6 text-white" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider">
                    {stepNumber ? `Step ${stepNumber} • ` : ''}
                    {session.levelLabel || 'Voice Reading Practice'}
                  </span>
                  <span className="rounded-full bg-[#ADFF2F] px-2.5 py-0.5 text-[10px] font-extrabold text-black">
                    +{session.xpReward || 20} XP
                  </span>
                </div>
                <h1 className="mt-1 text-xl font-extrabold sm:text-2xl">{session.title}</h1>
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={isListening}
            onClick={() => speakReadingPassage(session.passageText, session.ttsLocale)}
            className="inline-flex items-center gap-2 rounded-2xl bg-white px-4 py-2.5 text-xs font-extrabold text-[#11183C] shadow-sm transition hover:bg-[#ADFF2F] disabled:opacity-45"
          >
            <Volume2 className="h-4 w-4" />
            <span>Listen Sample Audio</span>
          </button>
        </div>

        {/* Paragraph Card to Look At & Read Aloud */}
        <div className="overflow-hidden rounded-3xl border border-slate-200/85 bg-white shadow-sm">
          <div className="h-1.5 w-full" style={{ backgroundColor: accent }} />

          <div className="space-y-5 p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4" style={{ color: accent }} />
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  Read This Paragraph Out Loud
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {session.phoneticGuide && (
                  <button
                    type="button"
                    onClick={() => setShowPhonetics((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold transition ${
                      showPhonetics
                        ? 'bg-[#F6FDE8] text-black ring-1 ring-slate-200'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>{showPhonetics ? 'Hide Reading Guide' : 'Show Reading Guide'}</span>
                  </button>
                )}

                {session.translationText && (
                  <button
                    type="button"
                    onClick={() => setShowTranslation((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold transition ${
                      showTranslation
                        ? 'bg-[#F6FDE8] text-black ring-1 ring-slate-200'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    <Languages className="h-3.5 w-3.5" />
                    <span>{showTranslation ? 'Hide Meaning' : 'Show Meaning'}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Target Paragraph Text */}
            <div className="rounded-2xl border border-slate-200/75 bg-slate-50/65 p-5 sm:p-7">
              <p className="whitespace-pre-line text-xl font-black leading-[2.1] tracking-wide text-[#11183C] sm:text-2xl">
                {session.passageText}
              </p>

              {showPhonetics && session.phoneticGuide && (
                <p
                  className="mt-4 border-t border-slate-200/80 pt-3.5 text-sm font-bold leading-relaxed"
                  style={{ color: accent }}
                >
                  {session.phoneticGuide}
                </p>
              )}

              {showTranslation && session.translationText && (
                <p className="mt-2.5 text-xs font-medium leading-relaxed text-slate-600 sm:text-sm">
                  {session.translationText}
                </p>
              )}
            </div>

            {/* Voice Detection Studio */}
            <div className="space-y-4 rounded-3xl border border-slate-200/80 bg-gradient-to-b from-[#F6FDE8]/75 to-white p-6 text-center">
              {resultState === 'correct' ? (
                <div className="space-y-4 py-2">
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#58CC02] text-white shadow-md">
                    <CheckCircle2 className="h-9 w-9" />
                  </div>

                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3.5 py-1 text-xs font-extrabold text-[#2E7D1B]">
                      <Trophy className="h-3.5 w-3.5" />
                      CORRECT! • {liveAccuracy}% VOICE MATCH • +{session.xpReward || 20} XP
                    </span>
                    <h2 className="mt-2 text-2xl font-black text-[#2E7D1B]">Correct!</h2>
                    <p className="mt-1 text-xs font-bold text-slate-600 sm:text-sm">
                      {feedbackMessage}
                    </p>
                  </div>

                  {spokenTranscript && (
                    <div className="mx-auto max-w-2xl rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-left">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#2E7D1B]">
                        Your Spoken Reading
                      </span>
                      <p className="mt-1 text-sm font-bold text-[#11183C]">{spokenTranscript}</p>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={resetAttempt}
                      className="h-11 rounded-2xl px-5 text-xs font-extrabold"
                    >
                      <RotateCcw className="mr-1.5 h-4 w-4" />
                      Read Again
                    </Button>
                    <Button
                      type="button"
                      onClick={() => void navigate(backGuideUrl)}
                      className="h-11 rounded-2xl bg-black px-6 text-xs font-extrabold text-[#ADFF2F] hover:bg-neutral-800"
                    >
                      <span>Continue Learning Guide</span>
                      <ArrowRight className="ml-1.5 h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="space-y-1">
                    <p className="text-sm font-extrabold text-[#11183C]">
                      {isListening
                        ? 'Listening to your voice... Read the paragraph above clearly!'
                        : 'Tap the microphone below and read the paragraph out loud'}
                    </p>
                    <p className="text-xs text-slate-500">
                      Language: <strong>{session.ttsLocale || 'ja-JP'}</strong> • Target Accuracy:{' '}
                      <strong>{passThreshold}%+</strong>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={startReadingCapture}
                      className={`inline-flex items-center gap-2.5 rounded-2xl px-7 py-4 text-sm font-extrabold text-white shadow-lg transition ${
                        isListening
                          ? 'animate-pulse bg-rose-600 ring-4 ring-rose-200'
                          : 'hover:-translate-y-0.5 hover:brightness-105'
                      }`}
                      style={!isListening ? { backgroundColor: accent } : undefined}
                    >
                      {isListening ? (
                        <>
                          <MicOff className="h-5 w-5" />
                          <span>Stop &amp; Check Reading</span>
                        </>
                      ) : (
                        <>
                          <Mic className="h-5 w-5" />
                          <span>Start Reading Aloud</span>
                        </>
                      )}
                    </button>

                    {spokenTranscript && !isListening && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={resetAttempt}
                        className="h-12 rounded-2xl px-4 text-xs font-extrabold"
                      >
                        <RotateCcw className="mr-1.5 h-4 w-4" />
                        Clear &amp; Retry
                      </Button>
                    )}
                  </div>

                  {/* Live Detected Transcript & Accuracy Progress Bar */}
                  {(isListening || spokenTranscript) && (
                    <div className="mx-auto max-w-2xl space-y-2.5 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-2xs">
                      <div className="flex items-center justify-between text-[11px] font-extrabold">
                        <span className="inline-flex items-center gap-1.5 uppercase tracking-wider text-slate-500">
                          <Sparkles className="h-3.5 w-3.5" style={{ color: accent }} />
                          {isListening ? 'Live Voice Detection' : 'Detected Voice Transcript'}
                        </span>
                        <span
                          className={
                            liveAccuracy >= passThreshold ? 'text-[#2E7D1B]' : 'text-slate-600'
                          }
                        >
                          Match: {liveAccuracy}% / {passThreshold}%
                        </span>
                      </div>

                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${Math.min(100, liveAccuracy)}%`,
                            backgroundColor:
                              liveAccuracy >= passThreshold ? '#58CC02' : accent,
                          }}
                        />
                      </div>

                      <p className="min-h-[28px] text-sm font-bold leading-relaxed text-[#11183C]">
                        {spokenTranscript || 'Speak into your microphone...'}
                      </p>
                    </div>
                  )}

                  {resultState === 'retry' && feedbackMessage && (
                    <div className="mx-auto max-w-2xl rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-extrabold text-amber-800">
                      {feedbackMessage}
                    </div>
                  )}

                  {/* Fallback ONLY when browser lacks Web Speech Recognition API */}
                  {speechUnsupported && (
                    <div className="mx-auto max-w-2xl space-y-2.5 rounded-2xl border border-slate-200 bg-white p-4 text-left">
                      <p className="text-xs font-bold text-slate-600">
                        Browser Voice Fallback: Read the paragraph aloud and type/paste it below to
                        verify accuracy:
                      </p>
                      <textarea
                        rows={2}
                        value={fallbackTypedReading}
                        onChange={(e) => setFallbackTypedReading(e.target.value)}
                        placeholder="Type what you read..."
                        className="w-full rounded-xl bg-slate-50 p-3 text-xs font-semibold"
                      />
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => {
                          setSpokenTranscript(fallbackTypedReading);
                          evaluateAndFinishAttempt(fallbackTypedReading);
                        }}
                        className="rounded-xl bg-black text-xs font-extrabold text-[#ADFF2F]"
                      >
                        Check Reading
                      </Button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
      <SkipExamOfferDialog
        open={skipOffer.open}
        stepTitle={skipOffer.node?.title || 'this level'}
        passingScore={skipOffer.skipNode?.passingScore ?? 60}
        onSkipExam={() => {
          if (!skipOffer.node || !pathCourseId) return;
          void navigate(
            `/${uid}/learning-path/skip/${encodeURIComponent(pathCourseId)}/${encodeURIComponent(skipOffer.node.id)}`,
          );
        }}
        onContinue={skipOffer.continueLesson}
      />
    </div>
  );
}
