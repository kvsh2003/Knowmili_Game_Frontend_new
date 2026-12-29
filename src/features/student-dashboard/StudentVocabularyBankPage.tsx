import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  BookOpen,
  CheckCircle2,
  FolderKanban,
  GraduationCap,
  Grid2X2,
  Languages,
  Layers,
  Play,
  Search,
  Square,
  Table2,
  Volume2,
} from 'lucide-react';
import { GeminiIcon as Sparkles } from '@/components/ui/GeminiIcon';
import { env } from '@/config/env';
import { useAuthStore } from '@/stores/auth.store';
import {
  countWordsInBank,
  countWordsInTable,
  countWordsInTopic,
  filterVocabularyBanksForActiveUser,
  getWordTypeBadgeStyle,
  rowHasAnyContent,
  speakVocabularyText,
  subscribeVocabularyUpdates,
  type VocabularyBankRecord,
  type VocabularyColumnDef,
  type VocabularyGridRow,
  type VocabularySubTopicTable,
} from '@/features/admin-vocabulary/vocabularyBankShared';

export function StudentVocabularyBankPage() {
  const params = useParams();
  const authUser = useAuthStore((s) => s.user);
  const uid = params.userId ?? authUser?.id ?? 'guest';

  const [eligibleBanks, setEligibleBanks] = useState<VocabularyBankRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [selectedBankId, setSelectedBankId] = useState<string>('');
  const [selectedTopicId, setSelectedTopicId] = useState<string>('ALL');
  const [selectedSubTableId, setSelectedSubTableId] = useState<string>('ALL');
  const [selectedWordType, setSelectedWordType] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [viewMode, setViewMode] = useState<'tables' | 'cards'>('tables');
  const [slowAudio, setSlowAudio] = useState<boolean>(false);
  const [playingTableId, setPlayingTableId] = useState<string | null>(null);
  const [masteredRowIds, setMasteredRowIds] = useState<Record<string, boolean>>({});
  const playTimerRef = useRef<number | null>(null);

  // Load mastered word checkboxes from localStorage
  useEffect(() => {
    if (typeof window === 'undefined' || !uid) return;
    try {
      const saved = localStorage.getItem(`knowmili_vocab_mastered_${uid}`);
      if (saved) {
        setMasteredRowIds(JSON.parse(saved) as Record<string, boolean>);
      }
    } catch {
      // ignore
    }
  }, [uid]);

  const toggleMastered = (rowId: string) => {
    setMasteredRowIds((prev) => {
      const next = { ...prev, [rowId]: !prev[rowId] };
      try {
        localStorage.setItem(`knowmili_vocab_mastered_${uid}`, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const loadUserVocabularyBanks = useCallback(async () => {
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
      fetch(`${base}/catalog/vocabulary-banks`, { cache: 'no-store' }),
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
      parseJson<VocabularyBankRecord[]>(banksRes, []),
      parseJson<Array<{ subCategoryId?: string; categoryPageRoute?: string }>>(startedRes, []),
      parseJson<Array<{ id: string; categoryId: string; targetRoute?: string }>>(subsRes, []),
      parseJson<Array<{ id: string; ctaLink?: string }>>(catsRes, []),
      parseJson<Array<{ practiceId: string; completedCharacterIds?: string[] }>>(alphaProgRes, []),
      parseJson<Array<{ id: string; categoryId?: string; courseId?: string }>>(alphaListRes, []),
      parseJson<Array<{ subCategoryId?: string }>>(readProgRes, []),
    ]);

    const matched = filterVocabularyBanksForActiveUser({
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
    void loadUserVocabularyBanks();
    return subscribeVocabularyUpdates(() => {
      void loadUserVocabularyBanks();
    });
  }, [loadUserVocabularyBanks]);

  // Clean up audio timer on unmount
  useEffect(() => {
    return () => {
      if (playTimerRef.current !== null) {
        window.clearTimeout(playTimerRef.current);
      }
    };
  }, []);

  const activeBank = useMemo(
    () => eligibleBanks.find((b) => b.id === selectedBankId) ?? eligibleBanks[0] ?? null,
    [eligibleBanks, selectedBankId],
  );

  // Reset topic/sub-topic filters when switching course vocabulary bank
  useEffect(() => {
    setSelectedTopicId('ALL');
    setSelectedSubTableId('ALL');
    setSelectedWordType('ALL');
  }, [activeBank?.id]);

  // Available word types inside the active bank
  const availableWordTypes = useMemo(() => {
    if (!activeBank) return [];
    const set = new Set<string>();
    for (const topic of activeBank.topics ?? []) {
      for (const table of topic.tables ?? []) {
        for (const row of table.rows ?? []) {
          if (!rowHasAnyContent(row, table.columns ?? [])) continue;
          const wt = (row.wordType || topic.defaultWordType || '').trim();
          if (wt) set.add(wt);
        }
      }
    }
    return Array.from(set);
  }, [activeBank]);

  // Sub-topic tables inside currently selected Main Topic (for quick sub-topic chip filter)
  const activeSingleTopic = useMemo(() => {
    if (!activeBank || selectedTopicId === 'ALL') return null;
    return (activeBank.topics ?? []).find((t) => t.id === selectedTopicId) ?? null;
  }, [activeBank, selectedTopicId]);

  const audioRate = slowAudio ? 0.62 : 0.88;
  const activeLocale = activeBank?.ttsLocale || 'ja-JP';

  const getPrimarySpeakText = (row: VocabularyGridRow, columns: VocabularyColumnDef[]): string => {
    if (row.pronunciationOverride?.trim()) return row.pronunciationOverride.trim();
    const wordCol =
      columns.find((c) => c.kind === 'word' && (row.cells?.[c.id] ?? '').trim()) ??
      columns.find((c) => c.speakable && (row.cells?.[c.id] ?? '').trim()) ??
      columns[0];
    return wordCol ? (row.cells?.[wordCol.id] ?? '').trim() : '';
  };

  const stopSequentialTableAudio = () => {
    if (playTimerRef.current !== null) {
      window.clearTimeout(playTimerRef.current);
      playTimerRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    setPlayingTableId(null);
  };

  const playTableSequentially = (table: VocabularySubTopicTable, rowsToPlay: VocabularyGridRow[]) => {
    if (playingTableId === table.id) {
      stopSequentialTableAudio();
      return;
    }
    stopSequentialTableAudio();

    const words = rowsToPlay
      .map((r) => getPrimarySpeakText(r, table.columns ?? []))
      .filter(Boolean);
    if (words.length === 0) return;

    setPlayingTableId(table.id);
    let idx = 0;

    const speakNext = () => {
      if (idx >= words.length) {
        setPlayingTableId(null);
        playTimerRef.current = null;
        return;
      }
      const word = words[idx];
      if (word === undefined) {
        setPlayingTableId(null);
        playTimerRef.current = null;
        return;
      }
      speakVocabularyText(word, activeLocale, audioRate);
      idx += 1;
      playTimerRef.current = window.setTimeout(speakNext, slowAudio ? 2400 : 1850);
    };

    speakNext();
  };

  // Filtered Topics & Sub-Topic Tables
  const filteredTopics = useMemo(() => {
    if (!activeBank) return [];
    const q = searchQuery.trim().toLowerCase();

    return (activeBank.topics ?? [])
      .filter((topic) => selectedTopicId === 'ALL' || topic.id === selectedTopicId)
      .map((topic) => {
        const tables = (topic.tables ?? [])
          .filter((tbl) => selectedSubTableId === 'ALL' || tbl.id === selectedSubTableId)
          .map((tbl) => {
            const cols = tbl.columns ?? [];
            const rows = (tbl.rows ?? []).filter((row) => {
              if (!rowHasAnyContent(row, cols)) return false;
              const rowType = (row.wordType || topic.defaultWordType || '').trim();
              if (selectedWordType !== 'ALL' && rowType !== selectedWordType) {
                return false;
              }
              if (!q) return true;
              const inType = rowType.toLowerCase().includes(q);
              const inSubTopic = tbl.subTopicTitle.toLowerCase().includes(q);
              const inCells = cols.some((col) =>
                (row.cells?.[col.id] ?? '').toLowerCase().includes(q),
              );
              return inType || inSubTopic || inCells;
            });
            return { ...tbl, rows };
          })
          .filter((tbl) => tbl.rows.length > 0);

        return { ...topic, tables };
      })
      .filter((topic) => topic.tables.length > 0);
  }, [activeBank, selectedTopicId, selectedSubTableId, selectedWordType, searchQuery]);

  const totalBankWords = activeBank ? countWordsInBank(activeBank) : 0;
  const totalBankTables = activeBank
    ? (activeBank.topics ?? []).reduce((sum, tp) => sum + (tp.tables?.length ?? 0), 0)
    : 0;

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="rounded-3xl bg-[#F6FDE8] p-10 text-center">
          <p className="text-sm font-bold text-neutral-600">Loading your course vocabulary...</p>
        </div>
      </div>
    );
  }

  if (eligibleBanks.length === 0 || !activeBank) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <div className="rounded-3xl border border-neutral-200 bg-white p-10 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F6FDE8] text-[#2E7D1B]">
            <Languages className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-2xl font-black tracking-tight text-neutral-900">
            No Active Course Vocabulary Available Yet
          </h1>
          <p className="mx-auto mt-2 max-w-lg text-sm font-medium text-neutral-600">
            The Vocabulary section automatically unlocks when you start a course that includes a
            published Vocabulary Bank.
          </p>
          <div className="mt-6 flex justify-center gap-3">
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

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      {/* Top Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-neutral-200 bg-gradient-to-br from-[#11183C] via-[#15204F] to-[#0B5FFF] p-6 text-white shadow-lg sm:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-xs font-extrabold tracking-wide text-[#ADFF2F]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>ACTIVE COURSE VOCABULARY BANK</span>
            </div>
            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
              {activeBank.title || `${activeBank.subCategoryTitle || activeBank.categoryTitle} Vocabulary`}
            </h1>
            <p className="max-w-2xl text-sm font-medium text-white/80">
              {activeBank.description ||
                `Structured multi-topic vocabulary tables and native pronunciation audio for ${activeBank.categoryTitle}${
                  activeBank.subCategoryTitle ? ` • ${activeBank.subCategoryTitle}` : ''
                }.`}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs font-bold">
              <span className="rounded-xl bg-white/15 px-3 py-1.5">
                Course: {activeBank.categoryTitle}
              </span>
              {activeBank.subCategoryTitle && (
                <span className="rounded-xl bg-[#ADFF2F] px-3 py-1.5 text-black">
                  Level / Track: {activeBank.subCategoryTitle}
                </span>
              )}
              <span className="rounded-xl bg-white/10 px-3 py-1.5">
                {(activeBank.topics ?? []).length} Main Topics • {totalBankTables} Sub-Topic Tables •{' '}
                {totalBankWords} Words
              </span>
            </div>
          </div>

          {/* Audio Speed & View Mode Controls */}
          <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-center">
            <button
              type="button"
              onClick={() => setSlowAudio((s) => !s)}
              className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-extrabold transition ${
                slowAudio
                  ? 'bg-[#ADFF2F] text-black shadow-md'
                  : 'bg-white/15 text-white hover:bg-white/25'
              }`}
              title="Toggle normal or slow pronunciation speed"
            >
              <Volume2 className="h-4 w-4" />
              <span>{slowAudio ? 'Audio: Slow (0.62x)' : 'Audio: Normal'}</span>
            </button>

            <div className="inline-flex rounded-2xl bg-white/15 p-1">
              <button
                type="button"
                onClick={() => setViewMode('tables')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition ${
                  viewMode === 'tables'
                    ? 'bg-white text-black shadow-sm'
                    : 'text-white/85 hover:text-white'
                }`}
              >
                <Table2 className="h-3.5 w-3.5" />
                Tables
              </button>
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition ${
                  viewMode === 'cards'
                    ? 'bg-white text-black shadow-sm'
                    : 'text-white/85 hover:text-white'
                }`}
              >
                <Grid2X2 className="h-3.5 w-3.5" />
                Flashcards
              </button>
            </div>
          </div>
        </div>

        {/* Course / Sub-Category Bank Switcher (if user has >1 active course vocabulary bank) */}
        {eligibleBanks.length > 1 && (
          <div className="mt-6 border-t border-white/15 pt-4">
            <p className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-white/70">
              Your Active Course Vocabulary Sets
            </p>
            <div className="flex flex-wrap gap-2">
              {eligibleBanks.map((bank) => {
                const isSelected = bank.id === activeBank.id;
                return (
                  <button
                    key={bank.id}
                    type="button"
                    onClick={() => setSelectedBankId(bank.id)}
                    className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-xs font-extrabold transition ${
                      isSelected
                        ? 'bg-[#ADFF2F] text-black shadow-md'
                        : 'bg-white/10 text-white hover:bg-white/20'
                    }`}
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>
                      {bank.categoryTitle}
                      {bank.subCategoryTitle ? ` — ${bank.subCategoryTitle}` : ''}
                    </span>
                    <span className="rounded-full bg-black/15 px-2 py-0.5 text-[10px]">
                      {countWordsInBank(bank)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Filter & Navigation Bar: Main Topics, Sub-Topics, Word Types, Search */}
      <section className="space-y-4 rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm">
        {/* Main Topic Tabs (e.g., All Topics | Nouns | Verbs | Adjectives) */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedTopicId('ALL');
                setSelectedSubTableId('ALL');
              }}
              className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-xs font-extrabold transition ${
                selectedTopicId === 'ALL'
                  ? 'bg-black text-white shadow-sm'
                  : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>All Topics</span>
              <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px]">
                {totalBankWords}
              </span>
            </button>

            {(activeBank.topics ?? []).map((topic) => {
              const active = selectedTopicId === topic.id;
              const topicWords = countWordsInTopic(topic);
              return (
                <button
                  key={topic.id}
                  type="button"
                  onClick={() => {
                    setSelectedTopicId(topic.id);
                    setSelectedSubTableId('ALL');
                  }}
                  className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-xs font-extrabold transition ${
                    active
                      ? 'text-white shadow-sm'
                      : 'bg-[#F6FDE8] text-neutral-800 hover:bg-[#e9f9cb]'
                  }`}
                  style={active ? { backgroundColor: topic.accentColor || '#0B5FFF' } : undefined}
                >
                  <FolderKanban className="h-3.5 w-3.5" />
                  <span>{topic.title}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] ${
                      active ? 'bg-white/20 text-white' : 'bg-black/10 text-neutral-800'
                    }`}
                  >
                    {topicWords}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search Box */}
          <div className="relative w-full lg:w-72">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search words, readings, meanings..."
              className="w-full rounded-2xl border border-neutral-200 bg-neutral-50 py-2.5 pl-10 pr-4 text-xs font-semibold text-neutral-900 outline-none transition focus:border-black focus:bg-white"
            />
          </div>
        </div>

        {/* Sub-Topic Table Quick Selector (when viewing a specific Topic with multiple Sub-Topic Tables, e.g. Nouns -> People & Family, Places & Buildings) */}
        {activeSingleTopic && (activeSingleTopic.tables?.length ?? 0) > 1 && (
          <div className="flex flex-wrap items-center gap-2 border-t border-neutral-100 pt-3">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-500">
              Sub-Topic Tables:
            </span>
            <button
              type="button"
              onClick={() => setSelectedSubTableId('ALL')}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                selectedSubTableId === 'ALL'
                  ? 'bg-[#ADFF2F] text-black'
                  : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
              }`}
            >
              All ({activeSingleTopic.tables.length})
            </button>
            {activeSingleTopic.tables.map((tbl) => (
              <button
                key={tbl.id}
                type="button"
                onClick={() => setSelectedSubTableId(tbl.id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  selectedSubTableId === tbl.id
                    ? 'bg-[#ADFF2F] text-black'
                    : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
                }`}
              >
                {tbl.subTopicTitle} ({countWordsInTable(tbl)})
              </button>
            ))}
          </div>
        )}

        {/* Word Type Filter Chips (Noun, Verb, Adjective, etc.) */}
        {availableWordTypes.length > 1 && (
          <div className="flex flex-wrap items-center gap-2 border-t border-neutral-100 pt-3">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-500">
              Part of Speech:
            </span>
            <button
              type="button"
              onClick={() => setSelectedWordType('ALL')}
              className={`rounded-xl px-3 py-1 text-xs font-bold transition ${
                selectedWordType === 'ALL'
                  ? 'bg-neutral-900 text-white'
                  : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
              }`}
            >
              All Types
            </button>
            {availableWordTypes.map((wt) => (
              <button
                key={wt}
                type="button"
                onClick={() => setSelectedWordType(wt)}
                className={`rounded-xl px-3 py-1 text-xs font-bold transition ${
                  selectedWordType === wt
                    ? 'bg-neutral-900 text-white shadow-xs'
                    : getWordTypeBadgeStyle(wt)
                }`}
              >
                {wt}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Main Content: Topics -> Nested Sub-Topic Tables */}
      {filteredTopics.length === 0 ? (
        <div className="rounded-3xl border border-neutral-200 bg-white p-10 text-center">
          <p className="text-sm font-bold text-neutral-600">
            No vocabulary words match your current search or filter.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {filteredTopics.map((topic) => (
            <section
              key={topic.id}
              className="space-y-5 rounded-3xl border border-neutral-200 bg-neutral-50/70 p-5 sm:p-6"
            >
              {/* Main Topic Header */}
              <div className="flex flex-col gap-2 border-b border-neutral-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm"
                    style={{ backgroundColor: topic.accentColor || '#0B5FFF' }}
                  >
                    <Languages className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-xl font-black tracking-tight text-neutral-900">
                        {topic.title}
                      </h2>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${getWordTypeBadgeStyle(
                          topic.defaultWordType,
                        )}`}
                      >
                        {topic.defaultWordType}
                      </span>
                    </div>
                    {topic.description && (
                      <p className="text-xs font-medium text-neutral-600">{topic.description}</p>
                    )}
                  </div>
                </div>
                <span className="self-start rounded-2xl bg-white px-3.5 py-1.5 text-xs font-extrabold text-neutral-700 ring-1 ring-neutral-200 sm:self-center">
                  {topic.tables.length}{' '}
                  {topic.tables.length === 1 ? 'Sub-Topic Table' : 'Sub-Topic Tables'}
                </span>
              </div>

              {/* Nested Sub-Topic Tables inside this Topic */}
              <div className="space-y-6">
                {topic.tables.map((table, tblIdx) => {
                  const isPlayingThis = playingTableId === table.id;
                  const columns = table.columns ?? [];

                  return (
                    <div
                      key={table.id}
                      className="overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-xs"
                    >
                      {/* Sub-Topic Table Header */}
                      <div className="flex flex-col gap-3 border-b border-neutral-100 bg-gradient-to-r from-white to-[#F6FDE8]/60 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className="inline-flex h-6 w-6 items-center justify-center rounded-lg text-xs font-black text-white"
                              style={{ backgroundColor: topic.accentColor || '#0B5FFF' }}
                            >
                              {tblIdx + 1}
                            </span>
                            <h3 className="text-base font-black text-neutral-900">
                              {table.subTopicTitle}
                            </h3>
                            <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11px] font-bold text-neutral-700">
                              {table.rows.length} {table.rows.length === 1 ? 'word' : 'words'}
                            </span>
                          </div>
                          {table.subtitle && (
                            <p className="mt-0.5 text-xs font-medium text-neutral-500">
                              {table.subtitle}
                            </p>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => playTableSequentially(table, table.rows)}
                          className={`inline-flex items-center gap-2 self-start rounded-2xl px-4 py-2 text-xs font-extrabold transition sm:self-center ${
                            isPlayingThis
                              ? 'bg-rose-600 text-white shadow-sm hover:bg-rose-700'
                              : 'bg-black text-white hover:bg-neutral-800'
                          }`}
                        >
                          {isPlayingThis ? (
                            <>
                              <Square className="h-3.5 w-3.5 fill-current" />
                              <span>Stop Audio</span>
                            </>
                          ) : (
                            <>
                              <Play className="h-3.5 w-3.5 fill-current" />
                              <span>Listen All ({table.rows.length})</span>
                            </>
                          )}
                        </button>
                      </div>

                      {/* VIEW MODE 1: DYNAMIC GRID TABLE */}
                      {viewMode === 'tables' ? (
                        <div className="overflow-x-auto">
                          <table className="w-full min-w-[680px] border-collapse text-left">
                            <thead>
                              <tr className="border-b border-neutral-200 bg-neutral-50/90">
                                <th className="w-12 px-4 py-3 text-center text-[11px] font-extrabold uppercase tracking-wider text-neutral-400">
                                  #
                                </th>
                                <th className="w-14 px-3 py-3 text-center text-[11px] font-extrabold uppercase tracking-wider text-neutral-500">
                                  Audio
                                </th>
                                {columns.map((col) => (
                                  <th
                                    key={col.id}
                                    className="px-4 py-3 text-[11px] font-extrabold uppercase tracking-wider text-neutral-600"
                                  >
                                    <div className="inline-flex items-center gap-1.5">
                                      <span>{col.label}</span>
                                      {col.speakable && (
                                        <Volume2 className="h-3.5 w-3.5 text-[#0B5FFF]" />
                                      )}
                                    </div>
                                  </th>
                                ))}
                                <th className="w-20 px-4 py-3 text-center text-[11px] font-extrabold uppercase tracking-wider text-neutral-500">
                                  Learned
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-neutral-100">
                              {table.rows.map((row, rIdx) => {
                                const primarySpeak = getPrimarySpeakText(row, columns);
                                const effectiveType =
                                  row.wordType || topic.defaultWordType || 'Noun';
                                const isMastered = Boolean(masteredRowIds[row.id]);

                                return (
                                  <tr
                                    key={row.id}
                                    className={`transition hover:bg-[#F6FDE8]/50 ${
                                      isMastered ? 'bg-emerald-50/40' : ''
                                    }`}
                                  >
                                    <td className="px-4 py-3.5 text-center text-xs font-bold text-neutral-400">
                                      {rIdx + 1}
                                    </td>
                                    <td className="px-3 py-3.5 text-center">
                                      <button
                                        type="button"
                                        disabled={!primarySpeak}
                                        onClick={() =>
                                          speakVocabularyText(
                                            primarySpeak,
                                            activeLocale,
                                            audioRate,
                                          )
                                        }
                                        title={
                                          primarySpeak
                                            ? `Pronounce "${primarySpeak}"`
                                            : 'No word text'
                                        }
                                        className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#F6FDE8] text-[#2E7D1B] ring-1 ring-[#58CC02]/30 transition hover:bg-[#ADFF2F] hover:text-black disabled:opacity-40"
                                      >
                                        <Volume2 className="h-4 w-4" />
                                      </button>
                                    </td>
                                    {columns.map((col) => {
                                      const cellValue = (row.cells?.[col.id] ?? '').trim();

                                      if (col.kind === 'word_type') {
                                        const badgeLabel = cellValue || effectiveType;
                                        return (
                                          <td key={col.id} className="px-4 py-3.5">
                                            <span
                                              className={`inline-flex rounded-xl px-2.5 py-1 text-xs font-extrabold ${getWordTypeBadgeStyle(
                                                badgeLabel,
                                              )}`}
                                            >
                                              {badgeLabel}
                                            </span>
                                          </td>
                                        );
                                      }

                                      return (
                                        <td key={col.id} className="px-4 py-3.5">
                                          <div className="flex items-center gap-2">
                                            <span
                                              className={
                                                col.kind === 'word'
                                                  ? 'text-base font-black text-neutral-900'
                                                  : col.kind === 'meaning'
                                                    ? 'text-sm font-bold text-neutral-800'
                                                    : col.kind === 'reading'
                                                      ? 'text-xs font-semibold text-[#0B5FFF]'
                                                      : 'text-sm font-medium text-neutral-700'
                                              }
                                            >
                                              {cellValue || '—'}
                                            </span>
                                            {col.speakable && cellValue && (
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  speakVocabularyText(
                                                    cellValue,
                                                    activeLocale,
                                                    audioRate,
                                                  )
                                                }
                                                title={`Listen: ${cellValue}`}
                                                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-neutral-400 transition hover:bg-blue-50 hover:text-[#0B5FFF]"
                                              >
                                                <Volume2 className="h-3.5 w-3.5" />
                                              </button>
                                            )}
                                          </div>
                                        </td>
                                      );
                                    })}
                                    <td className="px-4 py-3.5 text-center">
                                      <button
                                        type="button"
                                        onClick={() => toggleMastered(row.id)}
                                        title={
                                          isMastered ? 'Marked as learned' : 'Mark word as learned'
                                        }
                                        className={`inline-flex h-8 w-8 items-center justify-center rounded-xl transition ${
                                          isMastered
                                            ? 'bg-[#58CC02] text-white shadow-xs'
                                            : 'bg-neutral-100 text-neutral-400 hover:bg-neutral-200 hover:text-neutral-700'
                                        }`}
                                      >
                                        <CheckCircle2 className="h-4 w-4" />
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        /* VIEW MODE 2: INTERACTIVE FLASHCARD GRID */
                        <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
                          {table.rows.map((row) => {
                            const primarySpeak = getPrimarySpeakText(row, columns);
                            const effectiveType = row.wordType || topic.defaultWordType || 'Noun';
                            const wordCol =
                              columns.find((c) => c.kind === 'word') ?? columns[0] ?? null;
                            const readingCol = columns.find((c) => c.kind === 'reading') ?? null;
                            const meaningCol = columns.find((c) => c.kind === 'meaning') ?? null;
                            const extraCols = columns.filter(
                              (c) =>
                                c.id !== wordCol?.id &&
                                c.id !== readingCol?.id &&
                                c.id !== meaningCol?.id &&
                                c.kind !== 'word_type',
                            );
                            const isMastered = Boolean(masteredRowIds[row.id]);

                            return (
                              <div
                                key={row.id}
                                className={`flex flex-col justify-between rounded-2xl border p-4 transition hover:shadow-md ${
                                  isMastered
                                    ? 'border-emerald-300 bg-emerald-50/30'
                                    : 'border-neutral-200 bg-white'
                                }`}
                              >
                                <div className="space-y-3">
                                  <div className="flex items-start justify-between gap-2">
                                    <span
                                      className={`inline-flex rounded-xl px-2.5 py-1 text-[11px] font-extrabold ${getWordTypeBadgeStyle(
                                        effectiveType,
                                      )}`}
                                    >
                                      {effectiveType}
                                    </span>

                                    <div className="flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        disabled={!primarySpeak}
                                        onClick={() =>
                                          speakVocabularyText(
                                            primarySpeak,
                                            activeLocale,
                                            audioRate,
                                          )
                                        }
                                        className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#F6FDE8] text-[#2E7D1B] transition hover:bg-[#ADFF2F] hover:text-black"
                                        title="Listen pronunciation"
                                      >
                                        <Volume2 className="h-4 w-4" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => toggleMastered(row.id)}
                                        className={`inline-flex h-8 w-8 items-center justify-center rounded-xl transition ${
                                          isMastered
                                            ? 'bg-[#58CC02] text-white'
                                            : 'bg-neutral-100 text-neutral-400 hover:bg-neutral-200'
                                        }`}
                                        title="Mark learned"
                                      >
                                        <CheckCircle2 className="h-4 w-4" />
                                      </button>
                                    </div>
                                  </div>

                                  <div>
                                    <p className="text-xl font-black text-neutral-900">
                                      {wordCol ? row.cells?.[wordCol.id] || '—' : '—'}
                                    </p>
                                    {readingCol && row.cells?.[readingCol.id] && (
                                      <p className="mt-0.5 text-xs font-bold text-[#0B5FFF]">
                                        {row.cells[readingCol.id]}
                                      </p>
                                    )}
                                  </div>

                                  {meaningCol && row.cells?.[meaningCol.id] && (
                                    <div className="rounded-xl bg-neutral-50 px-3 py-2 text-sm font-bold text-neutral-800">
                                      {row.cells[meaningCol.id]}
                                    </div>
                                  )}

                                  {extraCols.length > 0 && (
                                    <div className="space-y-1.5 border-t border-neutral-100 pt-2">
                                      {extraCols.map((col) => {
                                        const val = (row.cells?.[col.id] ?? '').trim();
                                        if (!val) return null;
                                        return (
                                          <div
                                            key={col.id}
                                            className="flex items-start justify-between gap-2 text-xs"
                                          >
                                            <div>
                                              <span className="font-bold text-neutral-400">
                                                {col.label}:{' '}
                                              </span>
                                              <span className="font-semibold text-neutral-700">
                                                {val}
                                              </span>
                                            </div>
                                            {col.speakable && (
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  speakVocabularyText(
                                                    val,
                                                    activeLocale,
                                                    audioRate,
                                                  )
                                                }
                                                className="shrink-0 rounded-lg p-1 text-neutral-400 hover:bg-blue-50 hover:text-[#0B5FFF]"
                                                title={`Listen: ${val}`}
                                              >
                                                <Volume2 className="h-3.5 w-3.5" />
                                              </button>
                                            )}
                                          </div>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
