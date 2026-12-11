import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, FileText, Layers, Search } from 'lucide-react';
import { env } from '@/config/env';
import {
  TheoryRichContentRenderer,
  subscribeTheoryUpdates,
  type TheoryDocumentRecord,
} from '@/features/admin-theory/theoryDocShared';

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

export function StudentTheoryLibraryPage() {
  const [theories, setTheories] = useState<TheoryDocumentRecord[]>([]);
  const [categories, setCategories] = useState<PublicCourseCategory[]>([]);
  const [subCategories, setSubCategories] = useState<PublicSubCategory[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('ALL');
  const [selectedSubCategoryId, setSelectedSubCategoryId] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeTheoryId, setActiveTheoryId] = useState<string>('');

  const loadTheoryLibrary = useCallback(async () => {
    const [theoryRes, catRes, subRes] = await Promise.allSettled([
      fetch(`${env.VITE_API_BASE_URL}/catalog/theory`, { cache: 'no-store' }),
      fetch(`${env.VITE_API_BASE_URL}/catalog/course-categories`, { cache: 'no-store' }),
      fetch(`${env.VITE_API_BASE_URL}/catalog/sub-categories`, { cache: 'no-store' }),
    ]);

    if (theoryRes.status === 'fulfilled' && theoryRes.value.ok) {
      try {
        const list = (await theoryRes.value.json()) as TheoryDocumentRecord[];
        // Prefer standalone Theory Studio documents first; include exam question theories if any
        const docsOnly = list.filter((item) => item.source !== 'exam_question');
        setTheories(docsOnly.length > 0 ? docsOnly : list);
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

    if (subRes.status === 'fulfilled' && subRes.value.ok) {
      try {
        setSubCategories((await subRes.value.json()) as PublicSubCategory[]);
      } catch {
        setSubCategories([]);
      }
    }

    setIsLoading(false);
  }, []);

  useEffect(() => {
    void loadTheoryLibrary();
    return subscribeTheoryUpdates(() => {
      void loadTheoryLibrary();
    });
  }, [loadTheoryLibrary]);

  // Categories that either exist in catalog or appear on published theories
  const availableCategories = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories) {
      if (c.id) map.set(c.id, c.title);
    }
    for (const t of theories) {
      if (t.categoryId && t.categoryTitle && !map.has(t.categoryId)) {
        map.set(t.categoryId, t.categoryTitle);
      }
    }
    return Array.from(map.entries()).map(([id, title]) => ({ id, title }));
  }, [categories, theories]);

  // Sub-categories filtered by active Course Category
  const availableSubCategories = useMemo(() => {
    const map = new Map<string, { id: string; title: string; categoryId: string }>();
    for (const s of subCategories) {
      if (!s.id) continue;
      if (selectedCategoryId !== 'ALL' && s.categoryId !== selectedCategoryId) continue;
      map.set(s.id, { id: s.id, title: s.title, categoryId: s.categoryId });
    }
    for (const t of theories) {
      if (!t.subCategoryId || !t.subCategoryTitle) continue;
      if (selectedCategoryId !== 'ALL' && t.categoryId !== selectedCategoryId) continue;
      if (!map.has(t.subCategoryId)) {
        map.set(t.subCategoryId, {
          id: t.subCategoryId,
          title: t.subCategoryTitle,
          categoryId: t.categoryId ?? '',
        });
      }
    }
    return Array.from(map.values());
  }, [selectedCategoryId, subCategories, theories]);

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
    if (!activeTheoryId || !filteredTheories.some((t) => t.id === activeTheoryId)) {
      setActiveTheoryId(filteredTheories[0]?.id ?? '');
    }
  }, [activeTheoryId, filteredTheories]);

  const activeIndex = filteredTheories.findIndex((t) => t.id === activeTheoryId);
  const activeTheory = activeIndex >= 0 ? (filteredTheories[activeIndex] ?? null) : null;
  const prevTheory = activeIndex > 0 ? (filteredTheories[activeIndex - 1] ?? null) : null;
  const nextTheory =
    activeIndex >= 0 && activeIndex + 1 < filteredTheories.length
      ? (filteredTheories[activeIndex + 1] ?? null)
      : null;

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
              Select your Course Category and Sub-Category to read complete chapter-by-chapter
              theory notes.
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
            No Published Theory Documents Found
          </h2>
          <p className="text-xs text-slate-500">
            Create and publish theory chapters in Admin &rarr; Theory Library &rarr; Create Theory
            to view them here.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Chapter Navigator */}
          <aside className="space-y-2 rounded-3xl border border-slate-200/80 bg-white p-4 shadow-2xs lg:col-span-4 lg:self-start">
            <p className="px-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              Theory Chapters ({filteredTheories.length})
            </p>
            <div className="max-h-[620px] space-y-1.5 overflow-y-auto pr-1">
              {filteredTheories.map((doc, idx) => {
                const isSelected = doc.id === activeTheory?.id;
                return (
                  <button
                    key={doc.id}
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
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Right Google Docs Paper Sheet Reader */}
          <div className="lg:col-span-8">
            {activeTheory && (
              <div className="rounded-3xl border border-slate-200/90 bg-[#F1F3F4] p-3 sm:p-6">
                <article className="mx-auto max-w-4xl rounded-2xl border border-slate-200/90 bg-white px-6 py-8 shadow-md sm:px-12 sm:py-10">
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
                  <TheoryRichContentRenderer
                    documentHtml={activeTheory.documentHtml}
                    blocks={activeTheory.blocks}
                    summary={activeTheory.summary}
                  />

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
