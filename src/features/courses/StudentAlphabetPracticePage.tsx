import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Gamepad2,
  Layers,
  Lock,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { env } from '@/config/env';
import type {
  AlphabetCharacterItem,
  AlphabetPracticeRecord,
  AlphabetSubTopic,
} from '@/features/admin-courses/AdminAlphabetPracticePage';
import {
  FOUNDATION_SYNC_CHANNEL,
  FOUNDATION_SYNC_EVENT,
  FOUNDATION_SYNC_STORAGE_KEY,
} from '@/features/courses/DynamicCategoryPage';
import {
  readLocalCompletedCharIds,
  writeLocalCompletedCharIds,
} from '@/features/courses/alphabetLessonShared';
import { useAuthStore } from '@/stores/auth.store';
import {
  findPathCourseIdForAlphabet,
  useFreeCoursePathLock,
} from '@/features/learning-guide/freeCoursePathLock';
import { LearningPathLockScreen } from '@/features/learning-guide/LearningPathLockScreen';
import { SkipExamOfferDialog } from '@/features/learning-guide/SkipExamOfferDialog';
import { useSkipExamOffer } from '@/features/learning-guide/useSkipExamOffer';

function speakCharacter(text: string, locale: string) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = locale || 'ja-JP';
    utterance.rate = 0.88;
    window.speechSynthesis.speak(utterance);
  } catch {
    // ignore speech synthesis errors
  }
}

interface CharacterTopicSection {
  id: string;
  title: string;
  subtitle: string;
  tilesPerRow: number;
  characters: AlphabetCharacterItem[];
}

interface AlphabetProgressRecord {
  completedCharacterIds: string[];
  xpEarned: number;
}

export function StudentAlphabetPracticePage() {
  const { practiceId = '' } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const uid = user?.id ?? 'guest';

  const requestedTopic = searchParams.get('topic') ?? 'ALL';
  const guideSubCategoryId = searchParams.get('guideSubCategoryId') ?? '';
  const [pathCourseId, setPathCourseId] = useState(guideSubCategoryId);
  const { data: pathLock } = useFreeCoursePathLock(uid, pathCourseId);
  const skipOffer = useSkipExamOffer({
    userId: uid === 'guest' ? '' : uid,
    subCategoryId: pathCourseId,
    alphabetPracticeId: practiceId,
    alreadyCompleted: Boolean(
      pathLock?.nodes.some(
        (node) => node.alphabetPracticeId === practiceId && node.completed,
      ),
    ),
    enabled: Boolean(uid && uid !== 'guest' && pathCourseId && practiceId),
  });

  const [mode, setMode] = useState<'study' | 'quiz'>('study');
  const [selectedTopicFilter, setSelectedTopicFilter] = useState<string>(requestedTopic || 'ALL');
  const [quizIdx, setQuizIdx] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [quizFinished, setQuizFinished] = useState(false);

  useEffect(() => {
    setSelectedTopicFilter(requestedTopic || 'ALL');
  }, [requestedTopic]);

  useEffect(() => {
    const refresh = () => {
      void queryClient.invalidateQueries({ queryKey: ['catalog-foundation-alphabet'] });
      void queryClient.invalidateQueries({ queryKey: ['user-alphabet-progress'] });
    };

    let ch: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        ch = new BroadcastChannel(FOUNDATION_SYNC_CHANNEL);
        ch.onmessage = refresh;
      }
    } catch {
      ch = null;
    }
    const onStorage = (e: StorageEvent) => {
      if (e.key === FOUNDATION_SYNC_STORAGE_KEY) refresh();
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener(FOUNDATION_SYNC_EVENT, refresh);
    return () => {
      if (ch) ch.close();
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(FOUNDATION_SYNC_EVENT, refresh);
    };
  }, [queryClient]);

  const { data: allSets = [], isLoading } = useQuery<AlphabetPracticeRecord[]>({
    queryKey: ['catalog-foundation-alphabet'],
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/foundation/alphabet-practice`, {
        cache: 'no-store',
      });
      if (!res.ok) return [];
      return (await res.json()) as AlphabetPracticeRecord[];
    },
  });

  const { data: apiProgressList = [] } = useQuery<AlphabetProgressRecord[]>({
    queryKey: ['user-alphabet-progress', uid, practiceId],
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
    queryFn: async () => {
      const res = await fetch(
        `${env.VITE_API_BASE_URL}/catalog/foundation/alphabet-progress?userId=${encodeURIComponent(uid)}&practiceId=${encodeURIComponent(practiceId)}`,
        { cache: 'no-store' },
      );
      if (!res.ok) return [];
      return (await res.json()) as AlphabetProgressRecord[];
    },
    enabled: Boolean(practiceId),
  });

  const practice = useMemo(
    () => allSets.find((s) => s.id === practiceId) ?? null,
    [allSets, practiceId],
  );

  useEffect(() => {
    let cancelled = false;
    if (guideSubCategoryId) {
      setPathCourseId(guideSubCategoryId);
      return;
    }
    void findPathCourseIdForAlphabet(practiceId, practice?.courseId).then((courseId) => {
      if (!cancelled) setPathCourseId(courseId);
    });
    return () => {
      cancelled = true;
    };
  }, [guideSubCategoryId, practice?.courseId, practiceId]);

  const characters: AlphabetCharacterItem[] = useMemo(
    () => practice?.characters ?? [],
    [practice],
  );

  const subTopics: AlphabetSubTopic[] = useMemo(
    () => practice?.subTopics ?? [],
    [practice],
  );

  const completedSet = useMemo(() => {
    const apiIds = apiProgressList[0]?.completedCharacterIds ?? [];
    const localIds = readLocalCompletedCharIds(uid, practiceId);
    return new Set([...apiIds, ...localIds]);
  }, [apiProgressList, practiceId, uid]);

  // Global sequential order across all characters in the alphabet
  const globalIndexById = useMemo(() => {
    const map = new Map<string, number>();
    characters.forEach((c, idx) => map.set(c.id, idx));
    return map;
  }, [characters]);

  const firstUnfinishedIdx = useMemo(() => {
    const idx = characters.findIndex((c) => !completedSet.has(c.id));
    return idx >= 0 ? idx : characters.length;
  }, [characters, completedSet]);

  const currentUnlockedChar =
    firstUnfinishedIdx < characters.length ? (characters[firstUnfinishedIdx] ?? null) : null;
  const allCharactersFinished =
    characters.length > 0 && completedSet.size >= characters.length && !currentUnlockedChar;

  const defaultTilesPerRow = Math.min(12, Math.max(1, practice?.tilesPerRow ?? 5));

  // Build ordered Sub-Topic sections
  const sections = useMemo<CharacterTopicSection[]>(() => {
    if (subTopics.length === 0) {
      return [
        {
          id: '__default__',
          title: practice?.scriptName ? `${practice.scriptName} Characters` : 'Characters',
          subtitle: '',
          tilesPerRow: defaultTilesPerRow,
          characters,
        },
      ];
    }

    const validIds = new Set(subTopics.map((st) => st.id));
    const list: CharacterTopicSection[] = subTopics.map((st) => ({
      id: st.id,
      title: st.title,
      subtitle: st.subtitle ?? '',
      tilesPerRow: Math.min(12, Math.max(1, Number(st.tilesPerRow) || defaultTilesPerRow)),
      characters: characters.filter((c) => c.subTopicId === st.id),
    }));

    const unassigned = characters.filter((c) => !c.subTopicId || !validIds.has(c.subTopicId));
    if (unassigned.length > 0) {
      list.push({
        id: '__other__',
        title:
          list.length > 0 ? 'Additional Characters' : `${practice?.scriptName ?? ''} Characters`,
        subtitle: '',
        tilesPerRow: defaultTilesPerRow,
        characters: unassigned,
      });
    }

    return list;
  }, [characters, defaultTilesPerRow, practice?.scriptName, subTopics]);

  const visibleSections = useMemo(() => {
    if (selectedTopicFilter === 'ALL') return sections;
    const filtered = sections.filter((s) => s.id === selectedTopicFilter);
    return filtered.length > 0 ? filtered : sections;
  }, [sections, selectedTopicFilter]);

  const activeQuizPool = useMemo(() => {
    const pool = visibleSections.flatMap((s) => s.characters);
    return pool.length >= 2 ? pool : characters;
  }, [characters, visibleSections]);

  const quizQuestions = useMemo(() => {
    if (activeQuizPool.length < 2) return [];
    const allRomaji = Array.from(new Set(characters.map((c) => c.romaji).filter(Boolean)));
    return activeQuizPool.map((target, idx) => {
      const distractors = allRomaji.filter((r) => r !== target.romaji).slice(0, 3);
      const allOptions = [target.romaji, ...distractors];
      const shift = idx % allOptions.length;
      const rotated = [...allOptions.slice(shift), ...allOptions.slice(0, shift)];
      return {
        character: target.character,
        correctRomaji: target.romaji,
        exampleWord: target.exampleWord,
        exampleMeaning: target.exampleMeaning,
        options: rotated,
      };
    });
  }, [activeQuizPool, characters]);

  const backRoute = useMemo(() => {
    if (guideSubCategoryId) {
      return user
        ? `/${user.id}/dashboard/guide?subCategoryId=${encodeURIComponent(guideSubCategoryId)}`
        : '/courses';
    }
    const raw = practice?.categoryRoute?.trim() || '/courses';
    const normalized = raw.startsWith('/') ? raw : `/${raw}`;
    if (user && normalized !== '/courses' && !normalized.startsWith(`/${user.id}/`)) {
      return `/${user.id}${normalized}`;
    }
    return normalized;
  }, [guideSubCategoryId, practice?.categoryRoute, user]);

  const buildLessonUrl = (charId: string) =>
    user
      ? `/${user.id}/foundation/alphabet/${practiceId}/lesson/${charId}`
      : `/foundation/alphabet/${practiceId}/lesson/${charId}`;

  const handleResetAlphabetProgress = async () => {
    writeLocalCompletedCharIds(uid, practiceId, []);
    await fetch(`${env.VITE_API_BASE_URL}/catalog/foundation/alphabet-progress`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: uid,
        practiceId,
        completedCharacterIds: [],
        xpEarned: 0,
        reset: true,
      }),
    }).catch(() => undefined);
    await queryClient.invalidateQueries({
      queryKey: ['user-alphabet-progress', uid, practiceId],
    });
  };

  if (isLoading || (Boolean(user?.id && pathCourseId) && !pathLock)) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 text-center text-sm font-bold text-slate-500">
        Loading alphabet practice...
      </div>
    );
  }

  if (
    user?.role !== 'ADMIN' &&
    pathLock?.sequentialRequired &&
    pathLock.path &&
    !pathLock.isAlphabetUnlocked(practiceId)
  ) {
    return <LearningPathLockScreen lock={pathLock} />;
  }

  if (!practice) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center space-y-4">
        <h1 className="text-xl font-extrabold text-[#11183C]">Alphabet Practice Not Found</h1>
        <p className="text-xs text-slate-500">
          This alphabet drill may still be in Draft mode or has been removed.
        </p>
        <Button asChild className="rounded-xl bg-[#000000] text-xs font-bold text-white">
          <Link to="/courses">Back to Courses</Link>
        </Button>
      </div>
    );
  }

  const accent = practice.accentColor || '#58CC02';
  const currentQuestion = quizQuestions[quizIdx] ?? null;
  const hasMultipleTopics = sections.length > 1 || subTopics.length > 0;
  const completedCountInSet = characters.filter((c) => completedSet.has(c.id)).length;

  const restartQuiz = () => {
    setQuizIdx(0);
    setSelectedAnswer(null);
    setScore(0);
    setQuizFinished(false);
  };

  const handleSelectQuizOption = (opt: string) => {
    if (selectedAnswer !== null || !currentQuestion) return;
    setSelectedAnswer(opt);
    if (opt === currentQuestion.correctRomaji) {
      setScore((s) => s + 1);
    }
    speakCharacter(currentQuestion.character, practice.ttsLocale);
  };

  const handleNextQuestion = () => {
    if (quizIdx + 1 >= quizQuestions.length) {
      setQuizFinished(true);
    } else {
      setQuizIdx((i) => i + 1);
      setSelectedAnswer(null);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#F6FDE8] via-white to-white pb-20">
      <div className="mx-auto max-w-6xl space-y-6 px-4 pt-10 sm:px-6">
        {/* Top Colored Banner */}
        <div
          className="flex flex-wrap items-center justify-between gap-4 rounded-3xl p-6 text-white shadow-lg"
          style={{ backgroundColor: accent }}
        >
          <div>
            <Link
              to={backRoute}
              className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-white/85 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>
                {guideSubCategoryId
                  ? 'Back to Learning Guide'
                  : practice.courseTitle || practice.categoryTitle || 'Back to Course'}
              </span>
            </Link>
            <div className="mt-2 flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20 text-xl font-black">
                {practice.scriptBadge || practice.scriptName.slice(0, 2)}
              </span>
              <div>
                <h1 className="text-2xl font-extrabold">{practice.cardTitle || practice.title}</h1>
                <p className="mt-0.5 text-xs text-white/85">
                  {completedCountInSet} of {characters.length} letters mastered
                  {practice.description ? ` • ${practice.description}` : ''}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setMode('study')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                mode === 'study'
                  ? 'bg-white text-[#11183C] shadow'
                  : 'bg-white/15 text-white hover:bg-white/25'
              }`}
            >
              <BookOpen className="h-4 w-4" />
              Letter Lessons ({completedCountInSet}/{characters.length})
            </button>
            {quizQuestions.length >= 2 && (
              <button
                type="button"
                onClick={() => {
                  restartQuiz();
                  setMode('quiz');
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                  mode === 'quiz'
                    ? 'bg-[#ADFF2F] text-black shadow'
                    : 'bg-white/15 text-white hover:bg-white/25'
                }`}
              >
                <Gamepad2 className="h-4 w-4" />
                Quick Quiz (+{practice.xpReward} XP)
              </button>
            )}
          </div>
        </div>

        {/* Next Active Letter / Full Completion Banner */}
        {mode === 'study' && characters.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-5 py-3.5 shadow-xs">
            {allCharactersFinished ? (
              <>
                <div className="flex items-center gap-2.5 text-xs font-extrabold text-[#2E7D1B]">
                  <CheckCircle2 className="h-5 w-5" />
                  <span>
                    All {characters.length} letters are Finished &amp; Locked! You mastered this
                    entire alphabet.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleResetAlphabetProgress()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-black px-3.5 py-2 text-xs font-extrabold text-[#ADFF2F] hover:bg-neutral-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Unlock &amp; Redo All Letters
                </button>
              </>
            ) : (
              currentUnlockedChar && (
                <>
                  <div className="flex items-center gap-2.5 text-xs">
                    <span className="rounded-lg bg-[#ADFF2F] px-2.5 py-1 font-extrabold text-black">
                      CURRENT LETTER
                    </span>
                    <span className="font-bold text-[#11183C]">
                      Click &ldquo;{currentUnlockedChar.character}&rdquo; (
                      {currentUnlockedChar.romaji}) to complete its 5-step lesson and unlock the
                      next letter!
                    </span>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => void navigate(buildLessonUrl(currentUnlockedChar.id))}
                    className="rounded-xl text-xs font-extrabold text-white shadow-xs"
                    style={{ backgroundColor: accent }}
                  >
                    <Play className="mr-1.5 h-3.5 w-3.5 fill-current" />
                    Start &ldquo;{currentUnlockedChar.character}&rdquo; Lesson
                  </Button>
                </>
              )
            )}
          </div>
        )}

        {/* Sub-Topic Filter Pills (e.g. All Topics, Gojuon, Dakuon, Yoon) */}
        {hasMultipleTopics && sections.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs">
            <span className="inline-flex items-center gap-1.5 px-2 text-xs font-extrabold text-slate-500">
              <Layers className="h-3.5 w-3.5" style={{ color: accent }} />
              Topics:
            </span>
            {sections.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  setSelectedTopicFilter('ALL');
                  setSearchParams({}, { replace: true });
                  if (mode === 'quiz') restartQuiz();
                }}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-extrabold transition ${
                  selectedTopicFilter === 'ALL'
                    ? 'text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
                style={selectedTopicFilter === 'ALL' ? { backgroundColor: accent } : undefined}
              >
                All Topics ({characters.length})
              </button>
            )}
            {sections.map((sec, idx) => {
              const isSelected =
                selectedTopicFilter === sec.id ||
                (sections.length === 1 && selectedTopicFilter === 'ALL');
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => {
                    const nextTopic = sections.length === 1 ? 'ALL' : sec.id;
                    setSelectedTopicFilter(nextTopic);
                    if (nextTopic === 'ALL') {
                      setSearchParams({}, { replace: true });
                    } else {
                      setSearchParams({ topic: nextTopic }, { replace: true });
                    }
                    if (mode === 'quiz') restartQuiz();
                  }}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-extrabold transition ${
                    isSelected
                      ? 'text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                  style={isSelected ? { backgroundColor: accent } : undefined}
                >
                  {idx + 1}. {sec.title} ({sec.characters.length})
                </button>
              );
            })}
          </div>
        )}

        {/* Study Mode vs Quiz Mode */}
        {mode === 'study' ? (
          characters.length === 0 ? (
            <div className="rounded-2xl bg-white p-10 text-center text-xs text-slate-500 shadow-sm">
              No characters added to this alphabet set yet.
            </div>
          ) : (
            <div className="space-y-8">
              {visibleSections.map((sec, secIdx) => {
                const topicCompletedCount = sec.characters.filter((c) =>
                  completedSet.has(c.id),
                ).length;
                const topicPercent =
                  sec.characters.length > 0
                    ? Math.round((topicCompletedCount / sec.characters.length) * 100)
                    : 0;

                return (
                  <section
                    key={sec.id}
                    className="space-y-5 rounded-3xl border border-slate-200/85 bg-white p-5 shadow-sm sm:p-7"
                  >
                    {/* Sub-Topic Heading + Progress Strip */}
                    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
                      <div className="flex items-center gap-3.5">
                        <span
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-sm font-black text-white shadow-xs"
                          style={{ backgroundColor: accent }}
                        >
                          {secIdx + 1}
                        </span>
                        <div>
                          <h2 className="text-base font-extrabold tracking-tight text-[#11183C] sm:text-lg">
                            {sec.title}
                          </h2>
                          {sec.subtitle && (
                            <p className="mt-0.5 text-xs text-slate-500">{sec.subtitle}</p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-extrabold">
                        <div className="flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-slate-700">
                          <span>
                            {topicCompletedCount}/{sec.characters.length} Mastered
                          </span>
                          <div className="h-1.5 w-14 overflow-hidden rounded-full bg-slate-200">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{
                                width: `${topicPercent}%`,
                                backgroundColor:
                                  topicPercent === 100 ? '#58CC02' : accent,
                              }}
                            />
                          </div>
                        </div>
                        <span className="rounded-full bg-[#F6FDE8] px-3 py-1 text-[#11183C]">
                          {sec.tilesPerRow} per row
                        </span>
                      </div>
                    </div>

                    {/* Sub-Topic Character Tiles Chart Grid */}
                    {sec.characters.length === 0 ? (
                      <div className="rounded-2xl bg-slate-50 py-8 text-center text-xs font-semibold text-slate-400">
                        No characters added to {sec.title} yet.
                      </div>
                    ) : (
                      <div className="overflow-x-auto pb-2">
                        <div
                          className="grid gap-3.5 sm:gap-4"
                          style={{
                            gridTemplateColumns: `repeat(${sec.tilesPerRow}, minmax(136px, 1fr))`,
                          }}
                        >
                          {sec.characters.map((ch) => {
                            const globalIdx = globalIndexById.get(ch.id) ?? 0;
                            const orderLabel = `#${String(globalIdx + 1).padStart(2, '0')}`;
                            const isFinishedLocked = completedSet.has(ch.id);
                            const isCurrentActive =
                              !isFinishedLocked && globalIdx === firstUnfinishedIdx;
                            const isFutureLocked =
                              !isFinishedLocked && globalIdx > firstUnfinishedIdx;

                            return (
                              <div
                                key={ch.id}
                                onClick={() => {
                                  if (isFutureLocked) return;
                                  if (isFinishedLocked) {
                                    void navigate(`${buildLessonUrl(ch.id)}?redo=1`);
                                    return;
                                  }
                                  void navigate(buildLessonUrl(ch.id));
                                }}
                                role="button"
                                tabIndex={isFutureLocked ? -1 : 0}
                                aria-disabled={isFutureLocked}
                                onKeyDown={(e) => {
                                  if ((e.key === 'Enter' || e.key === ' ') && !isFutureLocked) {
                                    e.preventDefault();
                                    void navigate(
                                      isFinishedLocked
                                        ? `${buildLessonUrl(ch.id)}?redo=1`
                                        : buildLessonUrl(ch.id),
                                    );
                                  }
                                }}
                                className={`group relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border transition-all duration-200 ${
                                  isFinishedLocked
                                    ? 'cursor-pointer border-emerald-200/90 bg-gradient-to-b from-emerald-50/70 to-white shadow-2xs hover:-translate-y-0.5'
                                    : isCurrentActive
                                      ? 'cursor-pointer border-slate-900 bg-white shadow-lg ring-4 ring-[#ADFF2F] hover:-translate-y-1'
                                      : 'cursor-not-allowed border-slate-200/80 bg-slate-50/60 opacity-75'
                                }`}
                              >
                                {/* Top Accent Ribbon */}
                                <div
                                  className="h-1.5 w-full shrink-0"
                                  style={{
                                    backgroundColor: isFinishedLocked
                                      ? '#58CC02'
                                      : isCurrentActive
                                        ? accent
                                        : '#CBD5E1',
                                  }}
                                />

                                <div className="flex flex-1 flex-col justify-between p-3.5">
                                  {/* Top Row: Order Number + Audio Button */}
                                  <div className="flex items-center justify-between gap-1">
                                    <span
                                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-extrabold ${
                                        isFinishedLocked
                                          ? 'bg-emerald-100 text-[#2E7D1B]'
                                          : isCurrentActive
                                            ? 'bg-slate-900 text-[#ADFF2F]'
                                            : 'bg-slate-200/70 text-slate-500'
                                      }`}
                                    >
                                      {orderLabel}
                                    </span>

                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        speakCharacter(ch.character, practice.ttsLocale);
                                      }}
                                      title="Listen to pronunciation"
                                      className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-[#F6FDE8] text-black shadow-2xs transition hover:scale-105 hover:bg-[#ADFF2F]"
                                    >
                                      <Volume2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>

                                  {/* Centered Calligraphy Practice Square + Romaji Pill */}
                                  <div className="my-2.5 flex flex-col items-center">
                                    <div
                                      className={`relative flex h-20 w-20 items-center justify-center rounded-2xl border ${
                                        isFinishedLocked
                                          ? 'border-emerald-200/80 bg-white'
                                          : isCurrentActive
                                            ? 'border-slate-200 bg-[#F6FDE8]/55'
                                            : 'border-slate-200/70 bg-white/80'
                                      }`}
                                    >
                                      {/* Subtle Calligraphy Guide Crosshairs */}
                                      <div className="pointer-events-none absolute inset-x-2 top-1/2 border-t border-dashed border-slate-200/70" />
                                      <div className="pointer-events-none absolute inset-y-2 left-1/2 border-l border-dashed border-slate-200/70" />
                                      <span className="relative z-10 text-4xl font-black leading-none tracking-tight text-[#11183C]">
                                        {ch.character}
                                      </span>
                                    </div>

                                    <span
                                      className="mt-2 inline-flex items-center rounded-full px-3 py-0.5 text-xs font-extrabold tracking-wide"
                                      style={{
                                        backgroundColor: isFinishedLocked
                                          ? '#DCFCE7'
                                          : isCurrentActive
                                            ? `${accent}18`
                                            : '#F1F5F9',
                                        color: isFinishedLocked
                                          ? '#2E7D1B'
                                          : isCurrentActive
                                            ? accent
                                            : '#64748B',
                                      }}
                                    >
                                      {ch.romaji || '—'}
                                    </span>
                                  </div>

                                  {/* Uniform-Height Example Word / Note Slot */}
                                  <div className="flex min-h-[42px] flex-col items-center justify-center rounded-xl border border-slate-100 bg-slate-50/80 px-2.5 py-1.5 text-center">
                                    {ch.exampleWord ? (
                                      <>
                                        <p className="w-full truncate text-[11px] font-extrabold text-[#11183C]">
                                          {ch.exampleWord}
                                        </p>
                                        {ch.exampleMeaning && (
                                          <p className="w-full truncate text-[10px] font-medium text-slate-500">
                                            {ch.exampleMeaning}
                                          </p>
                                        )}
                                      </>
                                    ) : (
                                      <p className="w-full truncate text-[10px] font-semibold text-slate-400">
                                        {ch.meaning || `Sound "${ch.romaji}"`}
                                      </p>
                                    )}
                                  </div>

                                  {/* Centered Full-Width Status Footer */}
                                  <div className="mt-2.5 pt-2 border-t border-slate-100">
                                    {isFinishedLocked ? (
                                      <div className="flex w-full flex-col gap-1.5">
                                        <span className="flex w-full items-center justify-center gap-1 rounded-xl bg-emerald-100 py-1.5 text-[10px] font-extrabold text-[#2E7D1B]">
                                          <Lock className="h-2.5 w-2.5" />
                                          <span>Finished</span>
                                        </span>
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            void navigate(`${buildLessonUrl(ch.id)}?redo=1`);
                                          }}
                                          className="flex w-full items-center justify-center gap-1 rounded-xl bg-black py-1.5 text-[10px] font-extrabold text-[#ADFF2F] hover:bg-neutral-800"
                                        >
                                          <RotateCcw className="h-2.5 w-2.5" />
                                          <span>Redo</span>
                                        </button>
                                      </div>
                                    ) : isCurrentActive ? (
                                      <span className="flex w-full items-center justify-center gap-1 rounded-xl bg-black py-1.5 text-[10px] font-extrabold text-[#ADFF2F] transition group-hover:bg-neutral-800">
                                        <span>Start Lesson</span>
                                        <ArrowRight className="h-3 w-3" />
                                      </span>
                                    ) : (
                                      <span className="flex w-full items-center justify-center gap-1 rounded-xl bg-slate-100 py-1.5 text-[10px] font-bold text-slate-400">
                                        <Lock className="h-2.5 w-2.5" />
                                        <span>Locked</span>
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          )
        ) : quizFinished ? (
          <div className="mx-auto max-w-lg rounded-3xl bg-white p-8 text-center shadow-md shadow-black/5 space-y-4">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#ADFF2F] text-black">
              <Trophy className="h-8 w-8" />
            </div>
            <h2 className="text-2xl font-extrabold text-[#11183C]">Alphabet Drill Complete!</h2>
            <p className="text-sm font-semibold text-slate-600">
              You scored <strong>{score}</strong> / <strong>{quizQuestions.length}</strong> (+
              {practice.xpReward} XP)
            </p>
            <div className="flex items-center justify-center gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={restartQuiz}
                className="rounded-xl text-xs font-bold"
              >
                <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                Practice Again
              </Button>
              <Button
                type="button"
                onClick={() => setMode('study')}
                className="rounded-xl bg-[#000000] text-xs font-bold text-white"
              >
                <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                Back to Letter Lessons
              </Button>
            </div>
          </div>
        ) : (
          currentQuestion && (
            <div className="mx-auto max-w-lg rounded-3xl bg-white p-6 shadow-md shadow-black/5 space-y-5">
              <div className="flex items-center justify-between text-xs font-extrabold text-slate-500">
                <span>
                  Character {quizIdx + 1} of {quizQuestions.length}
                </span>
                <span>Score: {score}</span>
              </div>

              <div className="flex flex-col items-center justify-center rounded-2xl bg-[#F6FDE8] py-8">
                <span className="text-6xl font-black text-[#11183C]">
                  {currentQuestion.character}
                </span>
                <button
                  type="button"
                  onClick={() => speakCharacter(currentQuestion.character, practice.ttsLocale)}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-extrabold text-black shadow-xs hover:bg-[#ADFF2F]"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  Listen Sound
                </button>
              </div>

              <p className="text-center text-sm font-extrabold text-[#11183C]">
                Select the matching pronunciation (Romaji):
              </p>

              <div className="grid grid-cols-2 gap-3">
                {currentQuestion.options.map((opt) => {
                  const isPicked = selectedAnswer === opt;
                  const isCorrect = opt === currentQuestion.correctRomaji;
                  let cls = 'bg-slate-50 text-[#11183C] hover:bg-slate-100';
                  if (selectedAnswer !== null) {
                    if (isCorrect) {
                      cls = 'bg-emerald-100 text-[#2E7D1B] ring-2 ring-[#58CC02]';
                    } else if (isPicked) {
                      cls = 'bg-rose-100 text-rose-700 ring-2 ring-rose-400';
                    }
                  }
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={selectedAnswer !== null}
                      onClick={() => handleSelectQuizOption(opt)}
                      className={`rounded-2xl py-3.5 text-base font-extrabold transition ${cls}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>

              {selectedAnswer !== null && (
                <div className="flex items-center justify-between pt-2">
                  <span className="text-xs font-bold text-slate-600">
                    {currentQuestion.exampleWord
                      ? `Example: ${currentQuestion.exampleWord} (${currentQuestion.exampleMeaning})`
                      : `Correct sound: ${currentQuestion.correctRomaji}`}
                  </span>
                  <Button
                    type="button"
                    onClick={handleNextQuestion}
                    className="rounded-xl bg-[#000000] px-5 text-xs font-bold text-white"
                  >
                    {quizIdx + 1 >= quizQuestions.length ? 'Finish Drill' : 'Next'}
                  </Button>
                </div>
              )}
            </div>
          )
        )}
      </div>
      <SkipExamOfferDialog
        open={skipOffer.open}
        stepTitle={skipOffer.node?.title || practice?.title || 'this level'}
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
