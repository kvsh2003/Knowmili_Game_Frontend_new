import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { resolveKanjiStrokePaths } from '@/features/admin-kanji/kanjiStrokeData';
import { Link, useParams } from 'react-router-dom';
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eraser,
  Eye,
  EyeOff,
  FolderKanban,
  GraduationCap,
  HelpCircle,
  Lightbulb,
  PenTool,
  RotateCcw,
  Search,
  Trophy,
  Volume2,
} from 'lucide-react';
import { GeminiIcon as Sparkles } from '@/components/ui/GeminiIcon';
import { env } from '@/config/env';
import { useAuthStore } from '@/stores/auth.store';
import {
  countCompoundsInBank,
  countKanjiInBank,
  countKanjiInChapter,
  filterKanjiBanksForActiveUser,
  getReadingUsageBadgeStyle,
  kanjiHasContent,
  speakKanjiText,
  subscribeKanjiUpdates,
  type KanjiBankRecord,
  type KanjiCharacterEntry,
} from '@/features/admin-kanji/kanjiBankShared';

type StrokePoint = { x: number; y: number };

export function StudentKanjiBankPage() {
  const params = useParams();
  const authUser = useAuthStore((s) => s.user);
  const uid = params.userId ?? authUser?.id ?? 'guest';

  const [eligibleBanks, setEligibleBanks] = useState<KanjiBankRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [selectedBankId, setSelectedBankId] = useState<string>('');
  const [selectedChapterId, setSelectedChapterId] = useState<string>('ALL');
  const [strokeFilter, setStrokeFilter] = useState<'ALL' | '1-4' | '5-8' | '9+'>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [studyMode, setStudyMode] = useState<'explore' | 'write' | 'quiz'>('explore');
  const [activeKanjiId, setActiveKanjiId] = useState<string>('');
  const [masteredIds, setMasteredIds] = useState<Record<string, boolean>>({});

  // Writing Pad State
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const [strokesHistory, setStrokesHistory] = useState<StrokePoint[][]>([]);
  const [showGhostGuide, setShowGhostGuide] = useState(true);

  // Quiz State
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizSelectedAnswer, setQuizSelectedAnswer] = useState<string | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizAnsweredCount, setQuizAnsweredCount] = useState(0);

  useEffect(() => {
    if (typeof window === 'undefined' || !uid) return;
    try {
      const saved = localStorage.getItem(`knowmili_kanji_mastered_${uid}`);
      if (saved) {
        setMasteredIds(JSON.parse(saved) as Record<string, boolean>);
      }
    } catch {
      // ignore
    }
  }, [uid]);

  const toggleMastered = (kanjiId: string) => {
    setMasteredIds((prev) => {
      const next = { ...prev, [kanjiId]: !prev[kanjiId] };
      try {
        localStorage.setItem(`knowmili_kanji_mastered_${uid}`, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const loadUserKanjiBanks = useCallback(async () => {
    if (typeof fetch !== 'function') {
      setIsLoading(false);
      return;
    }

    const base = env.VITE_API_BASE_URL;
    const [
      banksRes,
      startedRes,
      subsRes,
      catsRes,
      alphaProgRes,
      alphaListRes,
      readProgRes,
    ] = await Promise.allSettled([
      fetch(`${base}/catalog/kanji-banks`, { cache: 'no-store' }),
      fetch(`${base}/catalog/user-courses?userId=${encodeURIComponent(uid)}`, {
        cache: 'no-store',
      }),
      fetch(`${base}/catalog/sub-categories`, { cache: 'no-store' }),
      fetch(`${base}/catalog/course-categories`, { cache: 'no-store' }),
      fetch(`${base}/catalog/foundation/alphabet-progress?userId=${encodeURIComponent(uid)}`, {
        cache: 'no-store',
      }),
      fetch(`${base}/catalog/foundation/alphabet-practice`, { cache: 'no-store' }),
      fetch(`${base}/catalog/foundation/reading-progress?userId=${encodeURIComponent(uid)}`, {
        cache: 'no-store',
      }),
    ]);

    const parseJson = async <T,>(
      res: PromiseSettledResult<Response>,
      fallback: T,
    ): Promise<T> => {
      if (res.status === 'fulfilled' && res.value.ok) {
        try {
          return (await res.value.json()) as T;
        } catch {
          return fallback;
        }
      }
      return fallback;
    };

    const [
      publishedBanks,
      startedCourses,
      subCategories,
      categories,
      alphabetProgress,
      publishedAlphabets,
      readingProgress,
    ] = await Promise.all([
      parseJson<KanjiBankRecord[]>(banksRes, []),
      parseJson<Array<{ subCategoryId?: string; categoryPageRoute?: string }>>(startedRes, []),
      parseJson<Array<{ id: string; categoryId: string; targetRoute?: string }>>(subsRes, []),
      parseJson<Array<{ id: string; ctaLink?: string }>>(catsRes, []),
      parseJson<Array<{ practiceId: string; completedCharacterIds?: string[] }>>(alphaProgRes, []),
      parseJson<Array<{ id: string; categoryId?: string; courseId?: string }>>(alphaListRes, []),
      parseJson<Array<{ subCategoryId?: string }>>(readProgRes, []),
    ]);

    const matched = filterKanjiBanksForActiveUser({
      uid,
      publishedBanks,
      startedCourses,
      subCategories,
      categories,
      alphabetProgress,
      publishedAlphabets,
      readingProgress,
    });

    setEligibleBanks(matched);
    setSelectedBankId((prev) => {
      if (prev && matched.some((b) => b.id === prev)) return prev;
      return matched[0]?.id ?? '';
    });
    setIsLoading(false);
  }, [uid]);

  useEffect(() => {
    void loadUserKanjiBanks();
    return subscribeKanjiUpdates(() => {
      void loadUserKanjiBanks();
    });
  }, [loadUserKanjiBanks]);

  const activeBank = useMemo(
    () => eligibleBanks.find((b) => b.id === selectedBankId) ?? eligibleBanks[0] ?? null,
    [eligibleBanks, selectedBankId],
  );

  useEffect(() => {
    setSelectedChapterId('ALL');
    setStrokeFilter('ALL');
    setQuizIndex(0);
    setQuizSelectedAnswer(null);
    setQuizScore(0);
    setQuizAnsweredCount(0);
  }, [activeBank?.id]);

  // Flatten filtered Kanji with chapter info
  const effectiveChapterId = useMemo(() => {
    const chapters = activeBank?.chapters ?? [];
    if (selectedChapterId !== 'ALL' && chapters.some((c) => c.id === selectedChapterId)) {
      return selectedChapterId;
    }
    return chapters[0]?.id ?? '';
  }, [activeBank, selectedChapterId]);

  const filteredChapters = useMemo(() => {
    if (!activeBank) return [];
    const q = searchQuery.trim().toLowerCase();

    return (activeBank.chapters ?? [])
      .filter((ch) => !effectiveChapterId || ch.id === effectiveChapterId)
      .map((ch) => {
        const list = (ch.kanjiList ?? []).filter((kj) => {
          if (!kanjiHasContent(kj)) return false;
          if (strokeFilter === '1-4' && kj.strokeCount > 4) return false;
          if (strokeFilter === '5-8' && (kj.strokeCount < 5 || kj.strokeCount > 8)) return false;
          if (strokeFilter === '9+' && kj.strokeCount < 9) return false;
          if (!q) return true;
          return (
            kj.character.toLowerCase().includes(q) ||
            kj.meaning.toLowerCase().includes(q) ||
            kj.onyomi.toLowerCase().includes(q) ||
            kj.kunyomi.toLowerCase().includes(q) ||
            kj.radical.toLowerCase().includes(q) ||
            (kj.compounds ?? []).some(
              (c) =>
                c.word.toLowerCase().includes(q) ||
                c.reading.toLowerCase().includes(q) ||
                c.meaning.toLowerCase().includes(q),
            )
          );
        });
        return { ...ch, kanjiList: list };
      })
      .filter((ch) => ch.kanjiList.length > 0);
  }, [activeBank, effectiveChapterId, strokeFilter, searchQuery]);

  const flatKanjiList = useMemo(() => {
    const out: Array<{ entry: KanjiCharacterEntry; chapterTitle: string; chapterColor: string }> =
      [];
    for (const ch of filteredChapters) {
      for (const kj of ch.kanjiList) {
        out.push({
          entry: kj,
          chapterTitle: ch.title,
          chapterColor: ch.accentColor || '#7C3AED',
        });
      }
    }
    return out;
  }, [filteredChapters]);

  useEffect(() => {
    const firstKanjiItem = flatKanjiList[0];
    if (!firstKanjiItem) return;
    if (!flatKanjiList.some((item) => item.entry.id === activeKanjiId)) {
      setActiveKanjiId(firstKanjiItem.entry.id);
    }
  }, [flatKanjiList, activeKanjiId]);

  const activeKanjiItem = useMemo(
    () =>
      flatKanjiList.find((item) => item.entry.id === activeKanjiId) ?? flatKanjiList[0] ?? null,
    [flatKanjiList, activeKanjiId],
  );
  const activeKanji = activeKanjiItem?.entry ?? null;
  const activeLocale = activeBank?.ttsLocale || 'ja-JP';

  // Redraw Calligraphy Writing Canvas whenever strokesHistory, activeKanji, or showGhostGuide changes
  const redrawCanvas = useCallback(
    (strokes: StrokePoint[][]) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Genko Yoshi quadrant guide lines
      ctx.save();
      ctx.strokeStyle = '#DDD6FE';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(w / 2, 0);
      ctx.lineTo(w / 2, h);
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();
      ctx.restore();

      // Ghost guide character
      if (showGhostGuide && activeKanji?.character) {
        ctx.save();
        ctx.fillStyle = 'rgba(124, 58, 237, 0.14)';
        ctx.font = '900 185px serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(activeKanji.character, w / 2, h / 2 + 8);
        ctx.restore();
      }

      // User brush strokes
      ctx.save();
      ctx.strokeStyle = '#11183C';
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const stroke of strokes) {
        const firstPoint = stroke[0];
        if (!firstPoint) continue;
        ctx.beginPath();
        ctx.moveTo(firstPoint.x, firstPoint.y);
        for (const point of stroke.slice(1)) {
          ctx.lineTo(point.x, point.y);
        }
        ctx.stroke();
      }
      ctx.restore();
    },
    [activeKanji?.character, showGhostGuide],
  );

  useEffect(() => {
    setStrokesHistory([]);
  }, [activeKanji?.id]);

  useEffect(() => {
    if (studyMode === 'write') {
      redrawCanvas(strokesHistory);
    }
  }, [studyMode, strokesHistory, redrawCanvas]);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>): StrokePoint => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    const pt = getCanvasPoint(e);
    setStrokesHistory((prev) => [...prev, [pt]]);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const pt = getCanvasPoint(e);
    setStrokesHistory((prev) => {
      if (prev.length === 0) return [[pt]];
      const copy = [...prev];
      const lastStrokeIndex = copy.length - 1;
      const lastStroke = copy[lastStrokeIndex];
      if (!lastStroke) return prev;
      copy[lastStrokeIndex] = [...lastStroke, pt];
      return copy;
    });
  };

  const handlePointerUp = () => {
    isDrawingRef.current = false;
  };

  // Quiz Question Generator
  const quizQuestions = useMemo(() => {
    const pool = flatKanjiList.map((i) => i.entry).filter((k) => k.meaning.trim());
    if (pool.length === 0) return [];

    return pool.map((target, idx) => {
      const otherMeanings = pool
        .filter((k) => k.id !== target.id)
        .map((k) => k.meaning)
        .filter(Boolean);
      const fallbackDistractors = [
        'Mountain, Peak',
        'River, Stream',
        'Book, Origin',
        'Electricity, Power',
      ];
      const distractors = [...otherMeanings, ...fallbackDistractors]
        .filter((m) => m !== target.meaning)
        .slice(0, 3);

      // Deterministic rotation so options don't jump on re-render
      const options = [...distractors];
      options.splice(idx % (options.length + 1), 0, target.meaning);

      return {
        kanji: target,
        prompt: `What is the core meaning of "${target.character}"?`,
        correctAnswer: target.meaning,
        options,
      };
    });
  }, [flatKanjiList]);

  const currentQuizQuestion =
    quizQuestions.length > 0 ? quizQuestions[quizIndex % quizQuestions.length] : null;

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="rounded-3xl bg-purple-50 p-10 text-center">
          <p className="text-sm font-bold text-neutral-600">Loading your course Kanji Bank...</p>
        </div>
      </div>
    );
  }

  if (eligibleBanks.length === 0 || !activeBank) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <div className="rounded-3xl border border-neutral-200 bg-white p-10 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-purple-100 text-[#7C3AED]">
            <PenTool className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-2xl font-black tracking-tight text-neutral-900">
            No Active Course Kanji Bank Available Yet
          </h1>
          <p className="mx-auto mt-2 max-w-lg text-sm font-medium text-neutral-600">
            Your Kanji Bank unlocks automatically when you start a course that includes a published
            Kanji curriculum.
          </p>
          <div className="mt-6 flex justify-center">
            <Link
              to={`/${uid}/dashboard/courses`}
              className="inline-flex items-center gap-2 rounded-2xl bg-black px-5 py-2.5 text-xs font-extrabold text-white transition hover:bg-neutral-800"
            >
              <GraduationCap className="h-4 w-4" />
              Browse My Courses
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const totalKanji = countKanjiInBank(activeBank);
  const totalCompounds = countCompoundsInBank(activeBank);
  const masteredCount = flatKanjiList.filter((i) => masteredIds[i.entry.id]).length;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      {/* Hero Header */}
      <section className="rounded-3xl border border-neutral-200 bg-gradient-to-br from-[#11183C] via-[#1E1B4B] to-[#7C3AED] p-6 text-white shadow-lg sm:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-xs font-extrabold tracking-wide text-[#ADFF2F]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>ACTIVE COURSE KANJI BANK</span>
            </div>
            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
              {activeBank.title || `${activeBank.subCategoryTitle || activeBank.categoryTitle} Kanji Bank`}
            </h1>
            <p className="max-w-2xl text-sm font-medium text-white/80">
              {activeBank.description}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs font-bold">
              <span className="rounded-xl bg-white/15 px-3 py-1.5">
                Course: {activeBank.categoryTitle}
              </span>
              {activeBank.subCategoryTitle && (
                <span className="rounded-xl bg-[#ADFF2F] px-3 py-1.5 text-black">
                  Level: {activeBank.subCategoryTitle}
                </span>
              )}
              <span className="rounded-xl bg-white/10 px-3 py-1.5">
                {(activeBank.chapters ?? []).length} Chapters • {totalKanji} Kanji • {totalCompounds}{' '}
                Compounds • {masteredCount} Mastered
              </span>
            </div>
          </div>

          {/* 3 Interactive Learning Mode Tabs */}
          <div className="inline-flex flex-wrap rounded-2xl bg-white/15 p-1.5 self-start lg:self-center">
            <button
              type="button"
              onClick={() => setStudyMode('explore')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                studyMode === 'explore'
                  ? 'bg-white text-black shadow-sm'
                  : 'text-white/85 hover:text-white'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              Kanji Explorer
            </button>
            <button
              type="button"
              onClick={() => setStudyMode('write')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                studyMode === 'write'
                  ? 'bg-white text-black shadow-sm'
                  : 'text-white/85 hover:text-white'
              }`}
            >
              <PenTool className="h-3.5 w-3.5" />
              Writing Pad (書き順)
            </button>
            <button
              type="button"
              onClick={() => setStudyMode('quiz')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                studyMode === 'quiz'
                  ? 'bg-white text-black shadow-sm'
                  : 'text-white/85 hover:text-white'
              }`}
            >
              <HelpCircle className="h-3.5 w-3.5" />
              Kanji Quiz
            </button>
          </div>
        </div>

        {/* Multi-Course Kanji Bank Switcher */}
        {eligibleBanks.length > 1 && (
          <div className="mt-6 border-t border-white/15 pt-4">
            <div className="flex flex-wrap gap-2">
              {eligibleBanks.map((bank) => (
                <button
                  key={bank.id}
                  type="button"
                  onClick={() => setSelectedBankId(bank.id)}
                  className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-xs font-extrabold transition ${
                    bank.id === activeBank.id
                      ? 'bg-[#ADFF2F] text-black shadow-md'
                      : 'bg-white/10 text-white hover:bg-white/20'
                  }`}
                >
                  <span>
                    {bank.categoryTitle}
                    {bank.subCategoryTitle ? ` — ${bank.subCategoryTitle}` : ''}
                  </span>
                  <span className="rounded-full bg-black/15 px-2 py-0.5 text-[10px]">
                    {countKanjiInBank(bank)} 字
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Chapter, Stroke Count & Search Filter Bar */}
      <section className="space-y-3 rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {(activeBank.chapters ?? []).map((ch) => {
              const active = effectiveChapterId === ch.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setSelectedChapterId(ch.id)}
                  className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-xs font-extrabold transition ${
                    active
                      ? 'text-white shadow-sm'
                      : 'bg-purple-50 text-neutral-800 hover:bg-purple-100'
                  }`}
                  style={active ? { backgroundColor: ch.accentColor || '#7C3AED' } : undefined}
                >
                  <FolderKanban className="h-3.5 w-3.5" />
                  <span>{ch.title}</span>
                  <span className="rounded-full bg-black/10 px-2 py-0.5 text-[10px]">
                    {countKanjiInChapter(ch)}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Kanji, On/Kun, meaning, radical..."
              className="w-full rounded-2xl border border-neutral-200 bg-neutral-50 py-2.5 pl-10 pr-4 text-xs font-semibold text-neutral-900 outline-none focus:border-black focus:bg-white"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-neutral-100 pt-3">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-400">
            Stroke Complexity:
          </span>
          {(['ALL', '1-4', '5-8', '9+'] as const).map((bucket) => (
            <button
              key={bucket}
              type="button"
              onClick={() => setStrokeFilter(bucket)}
              className={`rounded-xl px-3 py-1 text-xs font-bold transition ${
                strokeFilter === bucket
                  ? 'bg-[#7C3AED] text-white'
                  : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
              }`}
            >
              {bucket === 'ALL' ? 'All Strokes' : `${bucket} Strokes`}
            </button>
          ))}
        </div>
      </section>

      {/* MODE 1: KANJI EXPLORER & DEEP CHARACTER STUDY */}
      {studyMode === 'explore' && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Grouped Chapter Kanji Tiles */}
          <div className="space-y-5 lg:col-span-5 lg:max-h-[calc(100vh-10rem)] lg:overflow-y-auto lg:pr-1">
            {filteredChapters.length === 0 ? (
              <div className="rounded-3xl border border-neutral-200 bg-white p-8 text-center text-sm font-bold text-neutral-500">
                No Kanji characters match your current filter.
              </div>
            ) : (
              filteredChapters.map((ch) => (
                <div
                  key={ch.id}
                  className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-xs"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <div>
                      <span
                        className="inline-block rounded-lg px-2 py-0.5 text-[10px] font-black text-white"
                        style={{ backgroundColor: ch.accentColor || '#7C3AED' }}
                      >
                        {ch.levelBadge || 'Chapter'}
                      </span>
                      <h2 className="mt-1 text-base font-black text-neutral-900">{ch.title}</h2>
                    </div>
                    <span className="text-xs font-extrabold text-neutral-500">
                      {ch.kanjiList.length} 字
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-3">
                    {ch.kanjiList.map((kj) => {
                      const isSelected = activeKanji?.id === kj.id;
                      const isMastered = Boolean(masteredIds[kj.id]);
                      return (
                        <button
                          key={kj.id}
                          type="button"
                          onClick={() => setActiveKanjiId(kj.id)}
                          className={`relative flex flex-col items-center rounded-2xl border p-3 text-center transition ${
                            isSelected
                              ? 'border-[#7C3AED] bg-purple-50 ring-2 ring-[#7C3AED]/25'
                              : isMastered
                                ? 'border-emerald-300 bg-emerald-50/40 hover:bg-emerald-50'
                                : 'border-neutral-200 bg-neutral-50/60 hover:bg-white'
                          }`}
                        >
                          <div className="flex w-full items-center justify-between text-[10px] font-bold text-neutral-400">
                            <span>{kj.strokeCount}画</span>
                            {isMastered && <CheckCircle2 className="h-3.5 w-3.5 text-[#58CC02]" />}
                          </div>
                          <span className="my-1.5 text-3xl font-black text-neutral-900">
                            {kj.character}
                          </span>
                          <span className="w-full truncate text-[11px] font-extrabold text-neutral-700">
                            {kj.meaning}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Right: Rich Active Kanji Breakdown Card */}
          <div className="lg:col-span-7 lg:max-h-[calc(100vh-10rem)] lg:overflow-y-auto lg:pr-1">
            {activeKanji && (
              <div className="sticky top-6 space-y-5 rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm">
                <div className="flex flex-col gap-5 border-b border-neutral-100 pb-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-5">
                    {/* Genko Yoshi Square */}
                    <div className="relative flex h-28 w-28 shrink-0 items-center justify-center rounded-3xl border-2 border-[#7C3AED]/40 bg-purple-50/30">
                      <div
                        className="pointer-events-none absolute inset-0 border-b border-dashed border-purple-200"
                        style={{ height: '50%' }}
                      />
                      <div
                        className="pointer-events-none absolute inset-0 border-r border-dashed border-purple-200"
                        style={{ width: '50%' }}
                      />
                      <span className="relative z-10 text-6xl font-black text-neutral-900">
                        {activeKanji.character}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-xl bg-[#7C3AED] px-2.5 py-0.5 text-xs font-extrabold text-white">
                          {activeKanji.levelTag || 'Kanji'}
                        </span>
                        <span className="rounded-xl bg-neutral-100 px-2.5 py-0.5 text-xs font-extrabold text-neutral-700">
                          {activeKanji.strokeCount} Strokes (画)
                        </span>
                        {activeKanji.radical && (
                          <span className="rounded-xl bg-amber-100 px-2.5 py-0.5 text-xs font-extrabold text-amber-900">
                            Radical: {activeKanji.radical}
                            {activeKanji.radicalMeaning ? ` (${activeKanji.radicalMeaning})` : ''}
                          </span>
                        )}
                      </div>
                      <h2 className="text-2xl font-black text-neutral-900">
                        {activeKanji.meaning}
                      </h2>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => speakKanjiText(activeKanji.character, activeLocale, 0.8)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-purple-100 px-3 py-1.5 text-xs font-extrabold text-purple-900 hover:bg-purple-200"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                          Pronounce
                        </button>
                        <button
                          type="button"
                          onClick={() => setStudyMode('write')}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50 px-3 py-1.5 text-xs font-extrabold text-[#0B5FFF] hover:bg-blue-100"
                        >
                          <PenTool className="h-3.5 w-3.5" />
                          Practice Strokes
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleMastered(activeKanji.id)}
                          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold transition ${
                            masteredIds[activeKanji.id]
                              ? 'bg-[#58CC02] text-white'
                              : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                          }`}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {masteredIds[activeKanji.id] ? 'Mastered' : 'Mark Mastered'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* On'yomi & Kun'yomi Cards */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-purple-200 bg-purple-50/40 p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-purple-800">
                        On&apos;yomi (音読み • Chinese Reading)
                      </span>
                      {activeKanji.onyomi && (
                        <button
                          type="button"
                          onClick={() => speakKanjiText(activeKanji.onyomi, activeLocale, 0.82)}
                          className="rounded-lg bg-white p-1.5 text-purple-800 shadow-2xs hover:bg-purple-100"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <p className="mt-1.5 text-base font-black text-neutral-900">
                      {activeKanji.onyomi || '—'}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-800">
                        Kun&apos;yomi (訓読み • Japanese Reading)
                      </span>
                      {activeKanji.kunyomi && (
                        <button
                          type="button"
                          onClick={() => speakKanjiText(activeKanji.kunyomi, activeLocale, 0.82)}
                          className="rounded-lg bg-white p-1.5 text-emerald-800 shadow-2xs hover:bg-emerald-100"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <p className="mt-1.5 text-base font-black text-neutral-900">
                      {activeKanji.kunyomi || '—'}
                    </p>
                  </div>
                </div>

                {/* Memory Mnemonic & Stroke Hint */}
                {(activeKanji.mnemonic || activeKanji.strokeOrderHint) && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {activeKanji.mnemonic && (
                      <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4">
                        <p className="flex items-center gap-1.5 text-xs font-extrabold text-amber-900">
                          <Lightbulb className="h-3.5 w-3.5" />
                          Memory Story / Mnemonic
                        </p>
                        <p className="mt-1 text-xs font-semibold leading-relaxed text-neutral-700">
                          {activeKanji.mnemonic}
                        </p>
                      </div>
                    )}
                    {activeKanji.strokeOrderHint && (
                      <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4">
                        <p className="flex items-center gap-1.5 text-xs font-extrabold text-[#0B5FFF]">
                          <PenTool className="h-3.5 w-3.5" />
                          Stroke Writing Order
                        </p>
                        <p className="mt-1 text-xs font-semibold leading-relaxed text-neutral-700">
                          {activeKanji.strokeOrderHint}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* Step-by-Step SVG Stroke Order Diagram */}
                {(() => {
                  const resolvedPaths = resolveKanjiStrokePaths(
                    activeKanji.character,
                    activeKanji.strokePaths,
                  );
                  if (resolvedPaths.length === 0) return null;
                  return (
                    <div className="space-y-2.5 rounded-2xl border border-neutral-200 bg-neutral-50 p-4">
                      <p className="text-xs font-black uppercase tracking-wider text-neutral-700">
                        Step-by-Step Stroke Order ({resolvedPaths.length} strokes)
                      </p>
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        {resolvedPaths.map((_, stepIdx) => (
                          <div
                            key={stepIdx}
                            className="flex flex-col items-center rounded-2xl border border-neutral-200 bg-white p-2.5 shadow-2xs"
                          >
                            <svg viewBox="0 0 109 109" className="h-24 w-24">
                              <line
                                x1="54.5"
                                y1="4"
                                x2="54.5"
                                y2="105"
                                stroke="#E2E8F0"
                                strokeWidth="1.5"
                                strokeDasharray="4 4"
                              />
                              <line
                                x1="4"
                                y1="54.5"
                                x2="105"
                                y2="54.5"
                                stroke="#E2E8F0"
                                strokeWidth="1.5"
                                strokeDasharray="4 4"
                              />
                              {resolvedPaths.map((d, gIdx) => (
                                <path
                                  key={`g-${gIdx}`}
                                  d={d}
                                  fill="none"
                                  stroke="#E5E7EB"
                                  strokeWidth="6"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                              ))}
                              {resolvedPaths.slice(0, stepIdx + 1).map((d, sIdx) => (
                                <path
                                  key={`s-${sIdx}`}
                                  d={d}
                                  fill="none"
                                  stroke={sIdx === stepIdx ? '#16A34A' : '#0F172A'}
                                  strokeWidth="6"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                              ))}
                            </svg>
                            <span className="mt-1.5 text-xs font-bold text-neutral-700">
                              Stroke {stepIdx + 1}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                {/* Compound Words / Jukugo Table */}
                {(activeKanji.compounds ?? []).some((c) => c.word.trim()) && (
                  <div className="space-y-2.5">
                    <h3 className="text-xs font-black uppercase tracking-wider text-neutral-600">
                      Essential Compound Words (熟語 / Jukugo)
                    </h3>
                    <div className="overflow-hidden rounded-2xl border border-neutral-200">
                      <table className="w-full border-collapse text-left">
                        <thead>
                          <tr className="border-b border-neutral-200 bg-neutral-50 text-[11px] font-extrabold uppercase text-neutral-500">
                            <th className="px-4 py-2.5">Word</th>
                            <th className="px-4 py-2.5">Reading</th>
                            <th className="px-4 py-2.5">Meaning</th>
                            <th className="px-4 py-2.5">Type</th>
                            <th className="w-12 px-3 py-2.5 text-center">Audio</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-100">
                          {activeKanji.compounds
                            .filter((c) => c.word.trim())
                            .map((cmp) => (
                              <tr key={cmp.id} className="hover:bg-purple-50/30">
                                <td className="px-4 py-3 text-base font-black text-neutral-900">
                                  {cmp.word}
                                </td>
                                <td className="px-4 py-3 text-xs font-bold text-[#0B5FFF]">
                                  {cmp.reading}
                                </td>
                                <td className="px-4 py-3 text-xs font-bold text-neutral-700">
                                  {cmp.meaning}
                                </td>
                                <td className="px-4 py-3">
                                  <span
                                    className={`inline-flex rounded-lg px-2 py-0.5 text-[10px] font-extrabold ${getReadingUsageBadgeStyle(
                                      cmp.readingType,
                                    )}`}
                                  >
                                    {cmp.readingType}
                                  </span>
                                </td>
                                <td className="px-3 py-3 text-center">
                                  <button
                                    type="button"
                                    onClick={() => speakKanjiText(cmp.word, activeLocale, 0.84)}
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-purple-50 text-[#7C3AED] hover:bg-purple-100"
                                  >
                                    <Volume2 className="h-3.5 w-3.5" />
                                  </button>
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Example Sentence */}
                {activeKanji.exampleSentence && (
                  <div className="flex items-center justify-between gap-4 rounded-2xl border border-neutral-200 bg-[#F6FDE8]/70 p-4">
                    <div>
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#2E7D1B]">
                        Example Sentence (例文)
                      </span>
                      <p className="mt-0.5 text-base font-black text-neutral-900">
                        {activeKanji.exampleSentence}
                      </p>
                      {activeKanji.exampleReading && (
                        <p className="text-xs font-bold text-[#0B5FFF]">
                          {activeKanji.exampleReading}
                        </p>
                      )}
                      {activeKanji.exampleMeaning && (
                        <p className="mt-0.5 text-xs font-semibold text-neutral-600">
                          {activeKanji.exampleMeaning}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        speakKanjiText(activeKanji.exampleSentence, activeLocale, 0.85)
                      }
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#ADFF2F] text-black shadow-xs hover:bg-[#9ef01a]"
                      title="Listen sentence"
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODE 2: INTERACTIVE GENKO YOSHI CALLIGRAPHY STROKE WRITING PAD */}
      {studyMode === 'write' && activeKanji && (
        <section className="grid gap-6 rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm lg:grid-cols-12">
          <div className="flex flex-col items-center space-y-4 lg:col-span-6">
            <div className="flex w-full max-w-[320px] items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  const idx = flatKanjiList.findIndex((i) => i.entry.id === activeKanji.id);
                  const prev =
                    flatKanjiList[(idx - 1 + flatKanjiList.length) % flatKanjiList.length];
                  if (prev) setActiveKanjiId(prev.entry.id);
                }}
                className="inline-flex items-center gap-1 rounded-xl bg-neutral-100 px-3 py-1.5 text-xs font-extrabold text-neutral-700 hover:bg-neutral-200"
              >
                <ChevronLeft className="h-4 w-4" />
                Prev
              </button>
              <span className="text-xs font-black uppercase tracking-wider text-[#7C3AED]">
                Strokes Drawn: {strokesHistory.length} / {activeKanji.strokeCount}
              </span>
              <button
                type="button"
                onClick={() => {
                  const idx = flatKanjiList.findIndex((i) => i.entry.id === activeKanji.id);
                  const next = flatKanjiList[(idx + 1) % flatKanjiList.length];
                  if (next) setActiveKanjiId(next.entry.id);
                }}
                className="inline-flex items-center gap-1 rounded-xl bg-neutral-100 px-3 py-1.5 text-xs font-extrabold text-neutral-700 hover:bg-neutral-200"
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <canvas
              ref={canvasRef}
              width={320}
              height={320}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="h-[300px] w-[300px] cursor-crosshair touch-none rounded-3xl border-2 border-[#7C3AED] bg-white shadow-inner"
            />

            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setShowGhostGuide((g) => !g)}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-purple-50 px-3.5 py-2 text-xs font-extrabold text-[#7C3AED] hover:bg-purple-100"
              >
                {showGhostGuide ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                {showGhostGuide ? 'Hide Trace Guide' : 'Show Trace Guide'}
              </button>
              <button
                type="button"
                disabled={strokesHistory.length === 0}
                onClick={() => setStrokesHistory((prev) => prev.slice(0, -1))}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-neutral-100 px-3.5 py-2 text-xs font-extrabold text-neutral-700 hover:bg-neutral-200 disabled:opacity-40"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Undo Stroke
              </button>
              <button
                type="button"
                onClick={() => setStrokesHistory([])}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-rose-50 px-3.5 py-2 text-xs font-extrabold text-rose-600 hover:bg-rose-100"
              >
                <Eraser className="h-3.5 w-3.5" />
                Clear Pad
              </button>
            </div>
          </div>

          <div className="space-y-4 lg:col-span-6">
            <div className="rounded-3xl bg-purple-50/70 p-5">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#7C3AED]">
                Calligraphy Target
              </span>
              <div className="mt-2 flex items-center justify-between">
                <div>
                  <h2 className="text-3xl font-black text-neutral-900">
                    {activeKanji.character} — {activeKanji.meaning}
                  </h2>
                  <p className="mt-1 text-xs font-bold text-neutral-600">
                    On&apos;yomi: {activeKanji.onyomi || '—'} • Kun&apos;yomi:{' '}
                    {activeKanji.kunyomi || '—'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => speakKanjiText(activeKanji.character, activeLocale, 0.8)}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#7C3AED] text-white shadow-sm hover:bg-[#6D28D9]"
                >
                  <Volume2 className="h-5 w-5" />
                </button>
              </div>
            </div>

            {activeKanji.strokeOrderHint && (
              <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4">
                <p className="text-xs font-extrabold text-[#0B5FFF]">
                  Step-by-Step Stroke Order Guide
                </p>
                <p className="mt-1 text-sm font-semibold text-neutral-800">
                  {activeKanji.strokeOrderHint}
                </p>
              </div>
            )}

            {activeKanji.mnemonic && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4">
                <p className="text-xs font-extrabold text-amber-900">Visual Memory Aid</p>
                <p className="mt-1 text-sm font-semibold text-neutral-800">
                  {activeKanji.mnemonic}
                </p>
              </div>
            )}
          </div>
        </section>
      )}

      {/* MODE 3: INTERACTIVE KANJI RECOGNITION QUIZ */}
      {studyMode === 'quiz' && currentQuizQuestion && (
        <section className="mx-auto max-w-2xl rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex items-center justify-between border-b border-neutral-100 pb-4">
            <div className="inline-flex items-center gap-2 text-xs font-extrabold text-[#7C3AED]">
              <Trophy className="h-4 w-4" />
              <span>
                Score: {quizScore} / {quizAnsweredCount}
              </span>
            </div>
            <span className="text-xs font-bold text-neutral-400">
              Question {(quizIndex % quizQuestions.length) + 1} of {quizQuestions.length}
            </span>
          </div>

          <div className="my-6 text-center">
            <div className="mx-auto flex h-28 w-28 items-center justify-center rounded-3xl border-2 border-[#7C3AED]/30 bg-purple-50/50 text-6xl font-black text-neutral-900">
              {currentQuizQuestion.kanji.character}
            </div>
            <p className="mt-4 text-base font-black text-neutral-900">
              {currentQuizQuestion.prompt}
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {currentQuizQuestion.options.map((opt) => {
              const isChosen = quizSelectedAnswer === opt;
              const isCorrect = opt === currentQuizQuestion.correctAnswer;
              let btnStyle =
                'border-neutral-200 bg-neutral-50 text-neutral-800 hover:border-black hover:bg-white';
              if (quizSelectedAnswer !== null) {
                if (isCorrect) {
                  btnStyle = 'border-emerald-500 bg-emerald-50 text-emerald-900';
                } else if (isChosen) {
                  btnStyle = 'border-rose-500 bg-rose-50 text-rose-800';
                }
              }

              return (
                <button
                  key={opt}
                  type="button"
                  disabled={quizSelectedAnswer !== null}
                  onClick={() => {
                    setQuizSelectedAnswer(opt);
                    setQuizAnsweredCount((c) => c + 1);
                    if (opt === currentQuizQuestion.correctAnswer) {
                      setQuizScore((s) => s + 1);
                      speakKanjiText(currentQuizQuestion.kanji.character, activeLocale, 0.85);
                    }
                  }}
                  className={`rounded-2xl border-2 p-4 text-left text-sm font-extrabold transition ${btnStyle}`}
                >
                  {opt}
                </button>
              );
            })}
          </div>

          {quizSelectedAnswer !== null && (
            <div className="mt-6 flex items-center justify-between rounded-2xl bg-neutral-100 p-4">
              <div className="text-xs font-bold text-neutral-700">
                <span className="font-black text-neutral-900">
                  {currentQuizQuestion.kanji.character}
                </span>{' '}
                • On: {currentQuizQuestion.kanji.onyomi || '—'} • Kun:{' '}
                {currentQuizQuestion.kanji.kunyomi || '—'}
              </div>
              <button
                type="button"
                onClick={() => {
                  setQuizSelectedAnswer(null);
                  setQuizIndex((i) => i + 1);
                }}
                className="rounded-xl bg-black px-4 py-2 text-xs font-extrabold text-white hover:bg-neutral-800"
              >
                Next Kanji →
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
