import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookOpen, Bookmark, CheckCheck, ChevronDown, FileText, Layers, Search } from 'lucide-react';
import { env } from '@/config/env';
import {
  TheoryRichContentRenderer,
  subscribeTheoryUpdates,
  type TheoryDocumentRecord,
} from '@/features/admin-theory/theoryDocShared';
import { collectTheoryHeadings } from '@/features/student-dashboard/theoryHighlight';
import { TheoryReaderTools } from '@/features/student-dashboard/TheoryReaderTools';
import {
  emptyTheoryReaderState,
  fetchTheoryReaderStates,
  saveTheoryReaderState,
  type TheoryReaderState,
} from '@/features/student-dashboard/theoryReaderShared';
import { useAuthStore } from '@/stores/auth.store';

interface PublicCourseCategory {
  id: string;
  title: string;
}

interface PublicSubCategory {
  id: string;
  title: string;
  categoryId: string;
  categoryTitle: string;
}

interface StartedCourseItem {
  subCategoryId: string;
  subCategoryTitle: string;
  categoryPageRoute?: string;
  lastLevelNumber: number;
  completedLevelNumbers?: number[];
  levelProgress?: Array<{ levelNumber: number }>;
}

interface AlphabetPracticeItem {
  id: string;
  categoryId?: string;
  categoryRoute?: string;
  courseId?: string;
}

interface AlphabetProgressItem {
  practiceId: string;
}

function maxReachedLevelForCourse(course: StartedCourseItem) {
  let maxLevel = Math.max(1, Math.round(Number(course.lastLevelNumber) || 1));
  for (const value of course.completedLevelNumbers ?? []) {
    const levelNumber = Math.round(Number(value) || 0);
    if (levelNumber > maxLevel) maxLevel = levelNumber;
  }
  for (const row of course.levelProgress ?? []) {
    const levelNumber = Math.round(Number(row.levelNumber) || 0);
    if (levelNumber > maxLevel) maxLevel = levelNumber;
  }
  return maxLevel;
}

export function StudentTheoryLibraryPage() {
  const { userId: routeUserId = '' } = useParams();
  const [searchParams] = useSearchParams();
  const requestedTheoryId = searchParams.get('theoryId') ?? '';
  const authUser = useAuthStore((state) => state.user);
  const userId = authUser?.id || routeUserId;
  const [theories, setTheories] = useState<TheoryDocumentRecord[]>([]);
  const [startedCourses, setStartedCourses] = useState<StartedCourseItem[]>([]);
  const [alphabetPractices, setAlphabetPractices] = useState<AlphabetPracticeItem[]>([]);
  const [startedAlphabetIds, setStartedAlphabetIds] = useState<string[]>([]);
  const [categories, setCategories] = useState<PublicCourseCategory[]>([]);
  const [subCategories, setSubCategories] = useState<PublicSubCategory[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('ALL');
  const [selectedSubCategoryId, setSelectedSubCategoryId] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeTheoryId, setActiveTheoryId] = useState<string>('');
  const [readerStates, setReaderStates] = useState<Record<string, TheoryReaderState>>({});
  const [chapterHeadings, setChapterHeadings] = useState<Array<{ id: string; text: string; level: string }>>(
    [],
  );
  const [chapterOutlineOpen, setChapterOutlineOpen] = useState(true);
  const [bookmarkError, setBookmarkError] = useState('');
  const theoryBodyRef = useRef<HTMLDivElement | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const restoredTheoryIdRef = useRef<string>('');
  const appliedTheoryQueryRef = useRef(false);

  const loadTheoryLibrary = useCallback(async () => {
    const theoryUrl = userId
      ? `${env.VITE_API_BASE_URL}/catalog/theory?userId=${encodeURIComponent(userId)}`
      : `${env.VITE_API_BASE_URL}/catalog/theory`;
    const [theoryRes, catRes, subRes, courseRes, alphabetRes, alphabetProgressRes] =
      await Promise.allSettled([
        fetch(theoryUrl, { cache: 'no-store' }),
        fetch(`${env.VITE_API_BASE_URL}/catalog/course-categories`, { cache: 'no-store' }),
        fetch(`${env.VITE_API_BASE_URL}/catalog/sub-categories`, { cache: 'no-store' }),
        userId
          ? fetch(`${env.VITE_API_BASE_URL}/catalog/user-courses?userId=${encodeURIComponent(userId)}`, {
              cache: 'no-store',
            })
          : Promise.resolve(null),
        fetch(`${env.VITE_API_BASE_URL}/catalog/foundation/alphabet-practice`, { cache: 'no-store' }),
        userId
          ? fetch(
              `${env.VITE_API_BASE_URL}/catalog/foundation/alphabet-progress?userId=${encodeURIComponent(userId)}`,
              { cache: 'no-store' },
            )
          : Promise.resolve(null),
      ]);

    let started: StartedCourseItem[] = [];
    if (courseRes.status === 'fulfilled' && courseRes.value && courseRes.value.ok) {
      try {
        started = (await courseRes.value.json()) as StartedCourseItem[];
      } catch {
        started = [];
      }
    }
    setStartedCourses(started);

    let alphabets: AlphabetPracticeItem[] = [];
    if (alphabetRes.status === 'fulfilled' && alphabetRes.value.ok) {
      try {
        alphabets = (await alphabetRes.value.json()) as AlphabetPracticeItem[];
      } catch {
        alphabets = [];
      }
    }
    setAlphabetPractices(alphabets);

    let alphabetProgress: AlphabetProgressItem[] = [];
    if (
      alphabetProgressRes.status === 'fulfilled' &&
      alphabetProgressRes.value &&
      alphabetProgressRes.value.ok
    ) {
      try {
        alphabetProgress = (await alphabetProgressRes.value.json()) as AlphabetProgressItem[];
      } catch {
        alphabetProgress = [];
      }
    }
    const startedAlphabets = alphabetProgress
      .map((item) => String(item.practiceId ?? '').trim())
      .filter(Boolean);
    setStartedAlphabetIds(startedAlphabets);

    let loadedSubCategories: PublicSubCategory[] = [];
    if (subRes.status === 'fulfilled' && subRes.value.ok) {
      try {
        loadedSubCategories = (await subRes.value.json()) as PublicSubCategory[];
      } catch {
        loadedSubCategories = [];
      }
    }
    setSubCategories(loadedSubCategories);

    if (theoryRes.status === 'fulfilled' && theoryRes.value.ok) {
      try {
        const list = (await theoryRes.value.json()) as TheoryDocumentRecord[];
        const docsOnly = list.filter((item) => item.source !== 'exam_question');
        if (!userId) {
          setTheories(docsOnly.length > 0 ? docsOnly : list);
        } else {
          const reachedByCourse = new Map(
            started.map((course) => [course.subCategoryId, maxReachedLevelForCourse(course)]),
          );
          const alphabetById = new Map(alphabets.map((item) => [item.id, item]));
          const startedAlphabetSet = new Set(startedAlphabets);
          const categoryIdBySubCategory = new Map(
            loadedSubCategories.map((item) => [item.id, item.categoryId]),
          );
          setTheories(
            docsOnly.filter((item) => {
              const theorySubId = item.subCategoryId ?? '';
              let reachedLevel = reachedByCourse.get(theorySubId) ?? 0;
              if (!reachedLevel) {
                const alphabet = alphabetById.get(theorySubId);
                if (alphabet) {
                  const matchedCourse = started.find((course) => {
                    if (alphabet.courseId && course.subCategoryId === alphabet.courseId) return true;
                    const courseRoute = String(course.categoryPageRoute ?? '')
                      .trim()
                      .toLowerCase();
                    const alphabetRoute = String(alphabet.categoryRoute ?? '')
                      .trim()
                      .toLowerCase();
                    if (courseRoute && alphabetRoute && courseRoute === alphabetRoute) return true;
                    const courseCategoryId = categoryIdBySubCategory.get(course.subCategoryId) ?? '';
                    return Boolean(
                      alphabet.categoryId &&
                        courseCategoryId &&
                        alphabet.categoryId === courseCategoryId,
                    );
                  });
                  if (matchedCourse) reachedLevel = maxReachedLevelForCourse(matchedCourse);
                  else if (startedAlphabetSet.has(theorySubId)) reachedLevel = 1;
                }
              }
              if (!reachedLevel) return false;
              const theoryLevel = Math.max(1, Math.round(Number(item.levelNumber) || 1));
              return theoryLevel <= reachedLevel;
            }),
          );
        }
      } catch {
        setTheories([]);
      }
    }

    if (catRes.status === 'fulfilled' && catRes.value.ok) {
      try {
        setCategories((await catRes.value.json()) as PublicCourseCategory[]);
      } catch {
        setCategories([]);
      }
    }

    setIsLoading(false);
  }, [userId]);

  useEffect(() => {
    void loadTheoryLibrary();
    return subscribeTheoryUpdates(() => {
      void loadTheoryLibrary();
    });
  }, [loadTheoryLibrary]);

  const startedCourseIds = useMemo(() => {
    const ids = new Set(startedCourses.map((course) => course.subCategoryId).filter(Boolean));
    for (const alphabet of alphabetPractices) {
      const belongs = startedCourses.some((course) => {
        if (alphabet.courseId && course.subCategoryId === alphabet.courseId) return true;
        const courseRoute = String(course.categoryPageRoute ?? '')
          .trim()
          .toLowerCase();
        const alphabetRoute = String(alphabet.categoryRoute ?? '')
          .trim()
          .toLowerCase();
        if (courseRoute && alphabetRoute && courseRoute === alphabetRoute) return true;
        const courseCategoryId =
          subCategories.find((item) => item.id === course.subCategoryId)?.categoryId ?? '';
        return Boolean(
          alphabet.categoryId && courseCategoryId && alphabet.categoryId === courseCategoryId,
        );
      });
      if ((belongs || startedAlphabetIds.includes(alphabet.id)) && alphabet.id) ids.add(alphabet.id);
    }
    return ids;
  }, [alphabetPractices, startedAlphabetIds, startedCourses, subCategories]);

  // Categories that either exist in catalog or appear on published theories
  const availableCategories = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of theories) {
      if (t.categoryId && t.categoryTitle && !map.has(t.categoryId)) {
        map.set(t.categoryId, t.categoryTitle);
      }
    }
    if (!userId) {
      for (const c of categories) {
        if (c.id && !map.has(c.id)) map.set(c.id, c.title);
      }
    }
    return Array.from(map.entries()).map(([id, title]) => ({ id, title }));
  }, [categories, theories, userId]);

  // Sub-categories filtered by active Course Category
  const availableSubCategories = useMemo(() => {
    const map = new Map<string, { id: string; title: string; categoryId: string }>();
    for (const t of theories) {
      if (!t.subCategoryId || !t.subCategoryTitle) continue;
      if (userId && !startedCourseIds.has(t.subCategoryId)) continue;
      if (selectedCategoryId !== 'ALL' && t.categoryId !== selectedCategoryId) continue;
      if (!map.has(t.subCategoryId)) {
        map.set(t.subCategoryId, {
          id: t.subCategoryId,
          title: t.subCategoryTitle,
          categoryId: t.categoryId ?? '',
        });
      }
    }
    if (!userId) {
      for (const s of subCategories) {
        if (!s.id) continue;
        if (selectedCategoryId !== 'ALL' && s.categoryId !== selectedCategoryId) continue;
        if (!map.has(s.id)) {
          map.set(s.id, { id: s.id, title: s.title, categoryId: s.categoryId });
        }
      }
    }
    return Array.from(map.values());
  }, [selectedCategoryId, startedCourseIds, subCategories, theories, userId]);

  const filteredTheories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return theories.filter((item) => {
      const matchesCat =
        selectedCategoryId === 'ALL' || item.categoryId === selectedCategoryId;
      const matchesSub =
        selectedSubCategoryId === 'ALL' || item.subCategoryId === selectedSubCategoryId;
      const matchesQ =
        !q ||
        item.title.toLowerCase().includes(q) ||
        (item.summary ?? '').toLowerCase().includes(q) ||
        (item.categoryTitle ?? '').toLowerCase().includes(q) ||
        (item.subCategoryTitle ?? '').toLowerCase().includes(q) ||
        (item.documentHtml ?? '').toLowerCase().includes(q);
      return matchesCat && matchesSub && matchesQ;
    });
  }, [searchQuery, selectedCategoryId, selectedSubCategoryId, theories]);

  // Keep activeTheoryId pointed at a valid item in filteredTheories
  useEffect(() => {
    if (filteredTheories.length === 0) {
      setActiveTheoryId('');
      return;
    }
    if (
      !appliedTheoryQueryRef.current &&
      requestedTheoryId &&
      filteredTheories.some((t) => t.id === requestedTheoryId)
    ) {
      appliedTheoryQueryRef.current = true;
      setActiveTheoryId(requestedTheoryId);
      return;
    }
    if (!activeTheoryId || !filteredTheories.some((t) => t.id === activeTheoryId)) {
      setActiveTheoryId(filteredTheories[0]?.id ?? '');
    }
  }, [activeTheoryId, filteredTheories, requestedTheoryId]);

  const activeIndex = filteredTheories.findIndex((t) => t.id === activeTheoryId);
  const activeTheory = activeIndex >= 0 ? (filteredTheories[activeIndex] ?? null) : null;
  const prevTheory = activeIndex > 0 ? (filteredTheories[activeIndex - 1] ?? null) : null;
  const nextTheory =
    activeIndex >= 0 && activeIndex + 1 < filteredTheories.length
      ? (filteredTheories[activeIndex + 1] ?? null)
      : null;

  const activeReaderState = activeTheory
    ? (readerStates[activeTheory.id] ?? emptyTheoryReaderState(userId, activeTheory.id))
    : null;

  useEffect(() => {
    if (!userId) {
      setReaderStates({});
      return;
    }
    let cancelled = false;
    void fetchTheoryReaderStates(userId).then((rows) => {
      if (cancelled) return;
      const next: Record<string, TheoryReaderState> = {};
      for (const row of rows) next[row.theoryId] = row;
      setReaderStates(next);
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const persistReaderState = useCallback(
    (next: TheoryReaderState) => {
      if (!next.userId || !next.theoryId) return;
      setReaderStates((current) => ({ ...current, [next.theoryId]: next }));
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(() => {
        void saveTheoryReaderState(next)
          .then(() => setBookmarkError(''))
          .catch((error: unknown) => {
            const message = error instanceof Error ? error.message : 'Could not save this bookmark.';
            setBookmarkError(message);
            if (next.bookmarked) {
              setReaderStates((current) => ({
                ...current,
                [next.theoryId]: { ...next, bookmarked: false },
              }));
            }
          });
      }, 350);
    },
    [],
  );

  useEffect(() => {
    const root = theoryBodyRef.current;
    if (!root || !activeTheory) {
      setChapterHeadings([]);
      return;
    }
    const timer = window.setTimeout(() => {
      setChapterHeadings(collectTheoryHeadings(root));
      if (restoredTheoryIdRef.current === activeTheory.id) return;
      const saved = readerStates[activeTheory.id];
      if (!saved) return;
      restoredTheoryIdRef.current = activeTheory.id;
      const scroller = root.closest('main');
      if (scroller && saved.scrollTop > 0) {
        scroller.scrollTop = saved.scrollTop;
      }
    }, 40);
    return () => window.clearTimeout(timer);
  }, [activeTheory, readerStates]);

  useEffect(() => {
    const root = theoryBodyRef.current;
    const scroller = root?.closest('main');
    if (!scroller || !activeTheory || !userId) return;
    const onScroll = () => {
      const current =
        readerStates[activeTheory.id] ?? emptyTheoryReaderState(userId, activeTheory.id);
      persistReaderState({ ...current, scrollTop: Math.round(scroller.scrollTop) });
    };
    scroller.addEventListener('scroll', onScroll, { passive: true });
    return () => scroller.removeEventListener('scroll', onScroll);
  }, [activeTheory, persistReaderState, readerStates, userId]);

  return (
    <div className="mx-auto max-w-7xl space-y-5 pb-12">
      {/* Header & Search */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#ADFF2F] text-black shadow-2xs">
            <BookOpen className="h-6 w-6" />
          </div>
          <div>
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#2E7D1B]">
              Course Theory Library
            </span>
            <h1 className="text-2xl font-extrabold text-[#11183C]">
              Study Guides &amp; Theory Notes
            </h1>
            <p className="text-xs text-[#5A6282]">
              Theory notes for every course level you have reached, including earlier levels.
            </p>
          </div>
        </div>

        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search theory chapters..."
            className="h-10 w-full rounded-xl bg-slate-50 pr-4 pl-10 text-xs font-semibold text-[#11183C] ring-1 ring-slate-200/80 focus:outline-none"
          />
        </div>
      </div>

      {/* Course Category & Sub-Category Filter Bars */}
      <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
        {/* 1. Course Category Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
            <Layers className="h-3.5 w-3.5" />
            Course:
          </span>
          <button
            type="button"
            onClick={() => {
              setSelectedCategoryId('ALL');
              setSelectedSubCategoryId('ALL');
            }}
            className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
              selectedCategoryId === 'ALL'
                ? 'bg-black text-[#ADFF2F]'
                : 'bg-slate-100 text-slate-700 hover:bg-[#F6FDE8]'
            }`}
          >
            All Courses ({theories.length})
          </button>
          {availableCategories.map((cat) => {
            const isSelected = selectedCategoryId === cat.id;
            const count = theories.filter((t) => t.categoryId === cat.id).length;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setSelectedCategoryId(cat.id);
                  setSelectedSubCategoryId('ALL');
                }}
                className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
                  isSelected
                    ? 'bg-black text-[#ADFF2F]'
                    : 'bg-slate-100 text-slate-700 hover:bg-[#F6FDE8]'
                }`}
              >
                {cat.title} ({count})
              </button>
            );
          })}
        </div>

        {/* 2. Sub-Category Pills */}
        {availableSubCategories.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              Sub-Category:
            </span>
            <button
              type="button"
              onClick={() => setSelectedSubCategoryId('ALL')}
              className={`rounded-xl px-3 py-1 text-xs font-bold transition ${
                selectedSubCategoryId === 'ALL'
                  ? 'bg-[#58CC02] text-white'
                  : 'bg-[#F6FDE8] text-[#11183C] hover:bg-[#ADFF2F]'
              }`}
            >
              All Levels
            </button>
            {availableSubCategories.map((sub) => {
              const isSelected = selectedSubCategoryId === sub.id;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setSelectedSubCategoryId(sub.id)}
                  className={`rounded-xl px-3 py-1 text-xs font-bold transition ${
                    isSelected
                      ? 'bg-[#58CC02] text-white'
                      : 'bg-[#F6FDE8] text-[#11183C] hover:bg-[#ADFF2F]'
                  }`}
                >
                  {sub.title}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Main Layout: Chapter List Left + Google Docs Sheet Reader Right */}
      {isLoading ? (
        <div className="rounded-3xl bg-white p-12 text-center text-xs font-bold text-slate-500">
          Loading theory documents...
        </div>
      ) : filteredTheories.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center space-y-2">
          <BookOpen className="mx-auto h-8 w-8 text-slate-400" />
          <h2 className="text-base font-extrabold text-[#11183C]">
            {startedCourses.length === 0 && startedAlphabetIds.length === 0
              ? 'Start a course to see its theory'
              : 'No theory for your reached course levels'}
          </h2>
          <p className="text-xs text-slate-500">
            {startedCourses.length === 0 && startedAlphabetIds.length === 0
              ? 'When you start a course, this library shows the theory for the level you started.'
              : 'Theory from Admin Theory Library appears here for every level you have reached. Earlier level theory stays available when you move to the next level.'}
          </p>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Chapter Navigator */}
          <aside className="sticky top-3 z-10 flex max-h-[42vh] flex-col space-y-2 rounded-3xl border border-slate-200/80 bg-white p-4 shadow-2xs lg:col-span-4 lg:max-h-[calc(100vh-6.5rem)] lg:self-start">
            <p className="px-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              Theory Chapters ({filteredTheories.length})
            </p>
            <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-1">
              {filteredTheories.map((doc, idx) => {
                const isSelected = doc.id === activeTheory?.id;
                const reader = readerStates[doc.id];
                const numberedHeadings = isSelected
                  ? chapterHeadings.filter((heading) => /^\d+/.test(heading.text.trim()))
                  : [];
                return (
                  <div key={doc.id} className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => setActiveTheoryId(doc.id)}
                    className={`flex w-full items-start gap-2.5 rounded-2xl p-3 text-left transition ${
                      isSelected
                        ? 'bg-black text-white shadow-sm'
                        : 'bg-slate-50/80 text-[#11183C] hover:bg-[#F6FDE8]'
                    }`}
                  >
                    <span
                      className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[11px] font-black ${
                        isSelected ? 'bg-[#ADFF2F] text-black' : 'bg-white text-slate-700'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-xs font-extrabold leading-snug">
                        {doc.title}
                      </p>
                      {(doc.subCategoryTitle || doc.categoryTitle) && (
                        <p
                          className={`mt-1 truncate text-[10px] font-bold ${
                            isSelected ? 'text-[#ADFF2F]' : 'text-slate-400'
                          }`}
                        >
                          {doc.subCategoryTitle || doc.categoryTitle}
                          {doc.levelNumber ? ` · Level ${doc.levelNumber}` : ''}
                        </p>
                      )}
                      {(reader?.bookmarked || reader?.markedRead) && (
                        <p className="mt-1 flex items-center gap-1 text-[10px] font-bold">
                          {reader.bookmarked && <Bookmark className="h-3 w-3" />}
                          {reader.markedRead && <CheckCheck className="h-3 w-3" />}
                        </p>
                      )}
                    </div>
                  </button>
                  {numberedHeadings.length > 0 && (
                    <div className="ml-8 rounded-2xl bg-slate-50 px-2 py-2">
                      <button
                        type="button"
                        onClick={() => setChapterOutlineOpen((open) => !open)}
                        className="flex w-full items-center justify-between rounded-lg px-1 py-1 text-left text-[11px] font-extrabold uppercase tracking-wider text-slate-400 hover:bg-white"
                        aria-expanded={chapterOutlineOpen}
                      >
                        In this chapter
                        <ChevronDown
                          className={`h-3.5 w-3.5 transition ${chapterOutlineOpen ? '' : '-rotate-90'}`}
                        />
                      </button>
                      {chapterOutlineOpen && (
                        <div className="mt-1 max-h-48 space-y-1 overflow-y-auto">
                          {numberedHeadings.map((heading) => (
                            <button
                              key={heading.id}
                              type="button"
                              onClick={() =>
                                document.getElementById(heading.id)?.scrollIntoView({
                                  behavior: 'smooth',
                                  block: 'start',
                                })
                              }
                              className="block w-full truncate rounded-lg px-2 py-1 text-left text-[11px] font-bold text-slate-600 hover:bg-[#F6FDE8]"
                            >
                              {heading.text}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                  </div>
                );
              })}
            </div>
          </aside>

          {/* Right Google Docs Paper Sheet Reader */}
          <div className="space-y-3 lg:col-span-8">
            {activeTheory && activeReaderState && userId && (
              <TheoryReaderTools
                bodyRef={theoryBodyRef}
                state={activeReaderState}
                contentKey={`${activeTheory.id}-${activeTheory.updatedAt ?? ''}`}
                onChange={persistReaderState}
              />
            )}
            {bookmarkError && (
              <p className="rounded-2xl bg-red-50 px-4 py-2 text-xs font-bold text-red-600">
                {bookmarkError}
              </p>
            )}
            {activeTheory && (
              <div className="rounded-3xl border border-slate-200/90 bg-[#F1F3F4] p-3 sm:p-6">
                <article
                  className="mx-auto max-w-4xl rounded-2xl border border-slate-200/90 bg-white px-6 py-8 shadow-md sm:px-12 sm:py-10"
                  style={{ fontSize: `${activeReaderState?.fontSize ?? 16}px` }}
                >
                  {/* Document Header */}
                  <div className="mb-6 border-b border-slate-100 pb-5">
                    <div className="flex flex-wrap items-center gap-2">
                      {activeTheory.categoryTitle && (
                        <span className="rounded-full bg-black px-3 py-0.5 text-[10px] font-extrabold text-[#ADFF2F]">
                          {activeTheory.categoryTitle}
                        </span>
                      )}
                      {(activeTheory.subCategoryTitle || activeTheory.category) && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#F6FDE8] px-3 py-0.5 text-[10px] font-extrabold text-[#11183C]">
                          <FileText className="h-3 w-3" />
                          {activeTheory.subCategoryTitle || activeTheory.category}
                          {activeTheory.levelNumber ? ` · Level ${activeTheory.levelNumber}` : ''}
                        </span>
                      )}
                      <span className="text-[11px] font-bold text-slate-400">
                        Chapter {activeIndex + 1} of {filteredTheories.length}
                      </span>
                    </div>

                    <h2 className="mt-3 text-2xl font-black tracking-tight text-[#11183C] sm:text-3xl">
                      {activeTheory.title}
                    </h2>
                    {activeTheory.summary && (
                      <p className="mt-1.5 text-sm leading-relaxed text-[#5A6282]">
                        {activeTheory.summary}
                      </p>
                    )}
                  </div>

                  {/* Rich Google-Docs Formatted Theory Body */}
                  <div ref={theoryBodyRef}>
                    <TheoryRichContentRenderer
                      documentHtml={activeTheory.documentHtml}
                      blocks={activeTheory.blocks}
                      summary={activeTheory.summary}
                    />
                  </div>

                  {/* Previous / Next Theory Navigation */}
                  {(prevTheory || nextTheory) && (
                    <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-6">
                      {prevTheory ? (
                        <button
                          type="button"
                          onClick={() => setActiveTheoryId(prevTheory.id)}
                          className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-extrabold text-[#11183C] transition hover:bg-[#F6FDE8]"
                        >
                          <ArrowLeft className="h-4 w-4" />
                          <span className="max-w-[200px] truncate">{prevTheory.title}</span>
                        </button>
                      ) : (
                        <span />
                      )}

                      {nextTheory && (
                        <button
                          type="button"
                          onClick={() => setActiveTheoryId(nextTheory.id)}
                          className="inline-flex items-center gap-2 rounded-2xl bg-black px-5 py-2.5 text-xs font-extrabold text-[#ADFF2F] transition hover:bg-neutral-800"
                        >
                          <span className="max-w-[200px] truncate">Next: {nextTheory.title}</span>
                          <ArrowRight className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  )}
                </article>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
