import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BookOpen,
  CheckCircle2,
  Copy,
  Edit3,
  Eye,
  FolderKanban,
  Globe2,
  Layers,
  Plus,
  Search,
  Volume2,
  X,
} from 'lucide-react';
import { GeminiIcon as Sparkles } from '@/components/ui/GeminiIcon';
import { Button } from '@/components/ui/button';
import { env } from '@/config/env';
import { broadcastFoundationUpdate } from '@/features/courses/DynamicCategoryPage';
import type {
  AlphabetCharacterItem,
  AlphabetPracticeRecord,
  AlphabetSubTopic,
} from '@/features/admin-courses/AdminAlphabetPracticePage';

interface CourseCategoryOption {
  id: string;
  title: string;
  ctaLink?: string;
  countryCode?: string;
}

interface CategoryPageOption {
  id: string;
  categoryId?: string;
  targetRoute: string;
  subCategories: Array<{ id: string; title: string }>;
}

function normalizeRoute(raw?: string): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  const withSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withSlash.length > 1 ? withSlash.replace(/\/+$/, '').toLowerCase() : withSlash;
}

function speakCharacter(text: string, locale = 'ja-JP'): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text.trim());
    utterance.lang = locale || 'ja-JP';
    utterance.rate = 0.85;
    window.speechSynthesis.speak(utterance);
  } catch {
    // ignore unsupported environments
  }
}

function groupCharactersBySubTopic(record: AlphabetPracticeRecord): Array<{
  id: string;
  title: string;
  subtitle?: string;
  tilesPerRow: number;
  characters: AlphabetCharacterItem[];
}> {
  const defaultCols = Math.min(12, Math.max(1, Number(record.tilesPerRow) || 5));
  const subTopics: AlphabetSubTopic[] = record.subTopics ?? [];
  const chars: AlphabetCharacterItem[] = record.characters ?? [];

  if (subTopics.length === 0) {
    return [
      {
        id: 'default',
        title: `${record.scriptName || 'Alphabet'} Characters`,
        subtitle: 'Complete character chart',
        tilesPerRow: defaultCols,
        characters: chars,
      },
    ];
  }

  const knownIds = new Set(subTopics.map((st) => st.id));
  const groups = subTopics
    .map((st) => ({
      id: st.id,
      title: st.title,
      subtitle: st.subtitle,
      tilesPerRow: Math.min(12, Math.max(1, Number(st.tilesPerRow) || defaultCols)),
      characters: chars.filter((c) => c.subTopicId === st.id),
    }))
    .filter((g) => g.characters.length > 0);

  const unassigned = chars.filter((c) => !c.subTopicId || !knownIds.has(c.subTopicId));
  if (unassigned.length > 0) {
    groups.push({
      id: 'unassigned',
      title: 'Additional Characters',
      subtitle: 'Characters not assigned to a sub-topic',
      tilesPerRow: defaultCols,
      characters: unassigned,
    });
  }

  return groups;
}

export function AdminAlphabetBankPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCountry, setSelectedCountry] = useState('ALL');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState<'ALL' | 'PUBLISHED' | 'DRAFT'>('ALL');

  // Preview Modal & Clone-From-Template Modal State
  const [previewTemplate, setPreviewTemplate] = useState<AlphabetPracticeRecord | null>(null);
  const [cloneSource, setCloneSource] = useState<AlphabetPracticeRecord | null>(null);
  const [cloneCategoryId, setCloneCategoryId] = useState('');
  const [cloneSubCourseId, setCloneSubCourseId] = useState('');
  const [cloneCardTitle, setCloneCardTitle] = useState('');
  const [cloneStatus, setCloneStatus] = useState<'PUBLISHED' | 'DRAFT'>('PUBLISHED');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const { data: alphabets = [], isLoading } = useQuery<AlphabetPracticeRecord[]>({
    queryKey: ['admin-foundation-alphabet'],
    staleTime: 0,
    refetchOnMount: 'always',
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/foundation/alphabet-practice`, {
        cache: 'no-store',
      });
      if (!res.ok) return [];
      return (await res.json()) as AlphabetPracticeRecord[];
    },
  });

  const { data: categories = [] } = useQuery<CourseCategoryOption[]>({
    queryKey: ['admin-course-categories'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/course-categories`, {
        cache: 'no-store',
      });
      if (!res.ok) return [];
      return (await res.json()) as CourseCategoryOption[];
    },
  });

  const { data: categoryPages = [] } = useQuery<CategoryPageOption[]>({
    queryKey: ['admin-category-pages'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/category-pages`, {
        cache: 'no-store',
      });
      if (!res.ok) return [];
      return (await res.json()) as CategoryPageOption[];
    },
  });

  const getSubCategoriesForCategory = useMemo(() => {
    return (catId: string): Array<{ id: string; title: string }> => {
      const cat = categories.find((c) => c.id === catId);
      if (!cat) return [];
      const catRoute = normalizeRoute(cat.ctaLink);
      const list: Array<{ id: string; title: string }> = [];
      const seen = new Set<string>();
      for (const page of categoryPages) {
        const matches =
          page.categoryId === cat.id ||
          (catRoute && normalizeRoute(page.targetRoute) === catRoute);
        if (!matches) continue;
        for (const sub of page.subCategories ?? []) {
          if (!sub.id || seen.has(sub.id)) continue;
          seen.add(sub.id);
          list.push({ id: sub.id, title: sub.title });
        }
      }
      return list;
    };
  }, [categories, categoryPages]);

  const availableCountries = useMemo(() => {
    const set = new Set<string>();
    for (const item of alphabets) {
      if (item.countryCode) set.add(item.countryCode.toUpperCase());
    }
    return Array.from(set).sort();
  }, [alphabets]);

  const availableCategoryFilters = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of alphabets) {
      if (item.categoryId && item.categoryTitle) {
        map.set(item.categoryId, item.categoryTitle);
      }
    }
    return Array.from(map.entries()).map(([id, title]) => ({ id, title }));
  }, [alphabets]);

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return alphabets.filter((item) => {
      if (
        selectedCountry !== 'ALL' &&
        (item.countryCode ?? '').toUpperCase() !== selectedCountry
      ) {
        return false;
      }
      if (selectedCategoryFilter !== 'ALL' && item.categoryId !== selectedCategoryFilter) {
        return false;
      }
      if (selectedStatus !== 'ALL' && item.status !== selectedStatus) {
        return false;
      }
      if (!q) return true;

      const inHeader =
        (item.scriptName ?? '').toLowerCase().includes(q) ||
        (item.title ?? '').toLowerCase().includes(q) ||
        (item.cardTitle ?? '').toLowerCase().includes(q) ||
        (item.categoryTitle ?? '').toLowerCase().includes(q) ||
        (item.courseTitle ?? '').toLowerCase().includes(q);
      const inSubTopics = (item.subTopics ?? []).some((st) =>
        st.title.toLowerCase().includes(q),
      );
      const inChars = (item.characters ?? []).some(
        (c) =>
          c.character.toLowerCase().includes(q) ||
          c.romaji.toLowerCase().includes(q) ||
          c.exampleWord.toLowerCase().includes(q),
      );
      return inHeader || inSubTopics || inChars;
    });
  }, [alphabets, searchQuery, selectedCategoryFilter, selectedCountry, selectedStatus]);

  const openCloneModal = (tpl: AlphabetPracticeRecord) => {
    const initialCatId = tpl.categoryId || categories[0]?.id || '';
    const subs = initialCatId ? getSubCategoriesForCategory(initialCatId) : [];
    setCloneSource(tpl);
    setCloneCategoryId(initialCatId);
    setCloneSubCourseId(tpl.courseId || subs[0]?.id || '');
    setCloneCardTitle(`${tpl.cardTitle || tpl.title} (Copy)`);
    setCloneStatus('PUBLISHED');
  };

  const cloneMutation = useMutation({
    mutationFn: async () => {
      if (!cloneSource) throw new Error('No template selected.');
      if (!cloneCategoryId) throw new Error('Please select a target Course Category.');
      if (!cloneCardTitle.trim()) throw new Error('Please enter a title for the new alphabet.');

      const targetCat = categories.find((c) => c.id === cloneCategoryId);
      const targetSubs = getSubCategoriesForCategory(cloneCategoryId);
      const targetSub = targetSubs.find((s) => s.id === cloneSubCourseId);

      // Remap subTopic IDs so the cloned alphabet owns independent IDs
      const topicIdMap = new Map<string, string>();
      const clonedSubTopics: AlphabetSubTopic[] = (cloneSource.subTopics ?? []).map((st, idx) => {
        const freshId = `topic-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`;
        topicIdMap.set(st.id, freshId);
        return { ...st, id: freshId };
      });

      const clonedChars: AlphabetCharacterItem[] = (cloneSource.characters ?? []).map((ch, idx) => ({
        ...ch,
        id: `char-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        subTopicId: ch.subTopicId ? (topicIdMap.get(ch.subTopicId) ?? ch.subTopicId) : undefined,
      }));

      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/foundation/alphabet-practice`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          countryCode: targetCat?.countryCode || cloneSource.countryCode || 'JP',
          categoryId: cloneCategoryId,
          categoryTitle: targetCat?.title ?? '',
          categoryRoute: targetCat?.ctaLink ? normalizeRoute(targetCat.ctaLink) : '',
          courseId: cloneSubCourseId,
          courseTitle: targetSub?.title ?? '',
          scriptName: cloneSource.scriptName,
          scriptBadge: cloneSource.scriptBadge || cloneSource.scriptName.slice(0, 2),
          title: cloneCardTitle.trim(),
          description: cloneSource.description,
          cardTitle: cloneCardTitle.trim(),
          cardBadge: cloneSource.cardBadge || `Foundation • ${cloneSource.scriptName}`,
          cardDescription: cloneSource.cardDescription || cloneSource.description,
          cardCtaText: cloneSource.cardCtaText || `Start ${cloneSource.scriptName} Practice`,
          cardCtaLink: '',
          ttsLocale: cloneSource.ttsLocale || 'ja-JP',
          accentColor: cloneSource.accentColor || '#58CC02',
          xpReward: cloneSource.xpReward || 15,
          displayOrder: alphabets.length + 1,
          tilesPerRow: cloneSource.tilesPerRow || 5,
          status: cloneStatus,
          subTopics: clonedSubTopics,
          characters: clonedChars,
        }),
      });

      if (!res.ok) {
        const msg = await res.text().catch(() => '');
        throw new Error(msg || 'Failed to clone alphabet from template.');
      }
      return (await res.json()) as AlphabetPracticeRecord;
    },
    onSuccess: async (created) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-foundation-alphabet'] }),
        queryClient.invalidateQueries({ queryKey: ['catalog-foundation-alphabet'] }),
      ]);
      broadcastFoundationUpdate();
      setCloneSource(null);
      setFeedback({
        type: 'success',
        text: `Created "${created.cardTitle || created.title}" from template under ${created.courseTitle || created.categoryTitle || created.countryCode}!`,
      });
    },
    onError: (err: Error) => {
      setFeedback({ type: 'error', text: err.message });
    },
  });

  const totalCharacters = alphabets.reduce((sum, a) => sum + (a.characters?.length ?? 0), 0);
  const totalSubTopics = alphabets.reduce((sum, a) => sum + (a.subTopics?.length ?? 0), 0);
  const publishedCount = alphabets.filter((a) => a.status === 'PUBLISHED').length;

  return (
    <div className="space-y-6 pb-12">
      {/* Top Hero Header */}
      <section className="rounded-3xl border border-slate-200 bg-gradient-to-br from-[#11183C] via-[#0F265C] to-[#059669] p-6 text-white shadow-lg sm:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-xs font-extrabold tracking-wide text-[#ADFF2F]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>KNOWLEDGE BANK • ALPHABET TEMPLATE LIBRARY</span>
            </div>
            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
              Alphabet Bank — Created Alphabet Templates
            </h1>
            <p className="max-w-2xl text-sm font-medium text-white/80">
              Browse every Alphabet &amp; Character set created in Foundation Alphabet Practice as a
              ready-to-use template. Preview full character charts with native pronunciation audio,
              jump directly to edit, or clone any template into another Course Category.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs font-bold">
              <span className="rounded-xl bg-[#ADFF2F] px-3 py-1.5 text-black">
                {alphabets.length} Alphabet {alphabets.length === 1 ? 'Template' : 'Templates'}
              </span>
              <span className="rounded-xl bg-white/15 px-3 py-1.5">
                {publishedCount} Published
              </span>
              <span className="rounded-xl bg-white/15 px-3 py-1.5">
                {totalSubTopics} Sub-Topics • {totalCharacters} Total Characters
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/admin/foundation/alphabet-lesson-arranger"
              className="inline-flex items-center gap-2 rounded-2xl border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-white/20"
            >
              <Layers className="h-4 w-4" />
              Lesson Arranger
            </Link>
            <Link
              to="/admin/foundation/alphabet-practice"
              className="inline-flex items-center gap-2 rounded-2xl bg-[#ADFF2F] px-5 py-2.5 text-xs font-black text-black shadow-md transition hover:bg-[#9ef01a]"
            >
              <Plus className="h-4 w-4" />
              Create New Alphabet
            </Link>
          </div>
        </div>
      </section>

      {feedback && (
        <div
          className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-xs font-bold ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-extrabold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Filter & Search Bar */}
      <section className="flex flex-col gap-3 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedCountry}
            onChange={(e) => setSelectedCountry(e.target.value)}
            className="rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-900 outline-none focus:border-black focus:bg-white"
          >
            <option value="ALL">All Countries ({alphabets.length})</option>
            {availableCountries.map((code) => (
              <option key={code} value={code}>
                Country: {code}
              </option>
            ))}
          </select>

          <select
            value={selectedCategoryFilter}
            onChange={(e) => setSelectedCategoryFilter(e.target.value)}
            className="rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-900 outline-none focus:border-black focus:bg-white"
          >
            <option value="ALL">All Course Categories</option>
            {availableCategoryFilters.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.title}
              </option>
            ))}
          </select>

          <div className="inline-flex rounded-2xl border border-slate-200 bg-slate-100 p-1">
            {(['ALL', 'PUBLISHED', 'DRAFT'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setSelectedStatus(st)}
                className={`rounded-xl px-3 py-1.5 text-xs font-extrabold transition ${
                  selectedStatus === st
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st === 'ALL' ? 'All' : st}
              </button>
            ))}
          </div>
        </div>

        <div className="relative w-full lg:w-80">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search script, sub-topics, characters..."
            className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-xs font-semibold text-slate-900 outline-none focus:border-black focus:bg-white"
          />
        </div>
      </section>

      {/* Created Alphabet Templates Grid */}
      {isLoading ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center">
          <p className="text-sm font-bold text-slate-500">Loading created alphabet templates...</p>
        </div>
      ) : filteredTemplates.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
            <BookOpen className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-lg font-black text-slate-900">
            {alphabets.length === 0
              ? 'No Alphabet Templates Created Yet'
              : 'No Alphabet Templates Match Your Filter'}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-xs font-medium text-slate-500">
            {alphabets.length === 0
              ? 'Create your first Alphabet Practice set (e.g. Hiragana, Katakana, Hangul) and it will automatically appear here as a reusable template.'
              : 'Try clearing your search query or switching the category/status filter.'}
          </p>
          {alphabets.length === 0 && (
            <div className="mt-5">
              <Link
                to="/admin/foundation/alphabet-practice"
                className="inline-flex items-center gap-2 rounded-2xl bg-black px-5 py-2.5 text-xs font-extrabold text-white hover:bg-slate-800"
              >
                <Plus className="h-4 w-4" />
                Create First Alphabet
              </Link>
            </div>
          )}
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {filteredTemplates.map((tpl) => {
            const accent = tpl.accentColor || '#58CC02';
            const charCount = tpl.characters?.length ?? 0;
            const subTopics = tpl.subTopics ?? [];
            const previewChars = (tpl.characters ?? []).slice(0, 15);
            const remainingChars = Math.max(0, charCount - previewChars.length);

            return (
              <article
                key={tpl.id}
                className="flex flex-col justify-between overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div>
                  {/* Accent Top Bar */}
                  <div className="h-2 w-full" style={{ backgroundColor: accent }} />

                  <div className="space-y-4 p-5">
                    {/* Template Header */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div
                          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-xl font-black text-white shadow-xs"
                          style={{ backgroundColor: accent }}
                        >
                          {tpl.scriptBadge || tpl.scriptName?.slice(0, 2) || 'あ'}
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-700">
                              TEMPLATE • #{tpl.displayOrder || 1}
                            </span>
                            <span
                              className={`rounded-lg px-2 py-0.5 text-[10px] font-extrabold ${
                                tpl.status === 'PUBLISHED'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {tpl.status}
                            </span>
                          </div>
                          <h2 className="mt-1 text-base font-black text-slate-900">
                            {tpl.cardTitle || tpl.title}
                          </h2>
                          <p className="text-xs font-bold text-slate-500">{tpl.scriptName}</p>
                        </div>
                      </div>
                    </div>

                    {/* Course & Locale Metadata Pills */}
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                      <span className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-2.5 py-1 text-slate-700">
                        <Globe2 className="h-3 w-3 text-slate-500" />
                        {tpl.countryCode || 'JP'} • {tpl.ttsLocale || 'ja-JP'}
                      </span>
                      {tpl.categoryTitle && (
                        <span className="inline-flex items-center gap-1 rounded-xl bg-blue-50 px-2.5 py-1 text-[#0B5FFF]">
                          <BookOpen className="h-3 w-3" />
                          {tpl.categoryTitle}
                        </span>
                      )}
                      {tpl.courseTitle && (
                        <span className="rounded-xl bg-purple-50 px-2.5 py-1 text-purple-800">
                          {tpl.courseTitle}
                        </span>
                      )}
                    </div>

                    {tpl.cardDescription || tpl.description ? (
                      <p className="line-clamp-2 text-xs font-medium leading-relaxed text-slate-600">
                        {tpl.cardDescription || tpl.description}
                      </p>
                    ) : null}

                    {/* Sub-Topic Badges (e.g., Gojuon, Dakuon, Yoon) */}
                    {subTopics.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                          Sub-Topics ({subTopics.length})
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {subTopics.map((st) => {
                            const count = (tpl.characters ?? []).filter(
                              (c) => c.subTopicId === st.id,
                            ).length;
                            return (
                              <span
                                key={st.id}
                                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700"
                              >
                                <FolderKanban className="h-3 w-3 text-slate-400" />
                                <span>{st.title}</span>
                                <span className="rounded-md bg-white px-1.5 text-[10px] font-extrabold text-slate-500">
                                  {count}
                                </span>
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Clean 5-Column Interactive Character Chart Preview */}
                    <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3">
                      <div className="mb-2 flex items-center justify-between text-[11px] font-extrabold text-slate-500">
                        <span>
                          {charCount} Characters • {tpl.tilesPerRow || 5} per row • +{tpl.xpReward || 15} XP
                        </span>
                        <span className="inline-flex items-center gap-1 text-[#0B5FFF]">
                          <Volume2 className="h-3 w-3" />
                          Tap tile to listen
                        </span>
                      </div>

                      {previewChars.length === 0 ? (
                        <p className="py-4 text-center text-xs font-semibold text-slate-400">
                          No character tiles added yet
                        </p>
                      ) : (
                        <div className="grid grid-cols-5 gap-1.5">
                          {previewChars.map((ch) => (
                            <button
                              key={ch.id}
                              type="button"
                              onClick={() => speakCharacter(ch.character, tpl.ttsLocale)}
                              title={`${ch.character} (${ch.romaji})${ch.exampleWord ? ` • ${ch.exampleWord}` : ''}`}
                              className="flex flex-col items-center justify-center rounded-xl border border-slate-200/90 bg-white py-2 text-center shadow-2xs transition hover:border-black hover:bg-[#F6FDE8]"
                            >
                              <span className="text-base font-black leading-tight text-slate-900">
                                {ch.character}
                              </span>
                              <span className="mt-0.5 text-[10px] font-bold text-slate-500">
                                {ch.romaji}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}

                      {remainingChars > 0 && (
                        <button
                          type="button"
                          onClick={() => setPreviewTemplate(tpl)}
                          className="mt-2 w-full rounded-xl bg-white py-1.5 text-center text-[11px] font-extrabold text-slate-600 ring-1 ring-slate-200 transition hover:bg-slate-100 hover:text-black"
                        >
                          + {remainingChars} more characters — View Full Template Chart
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Template Action Footer */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-3.5">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPreviewTemplate(tpl)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-extrabold text-slate-700 transition hover:border-slate-400 hover:text-black"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Preview
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void navigate(
                          `/admin/foundation/alphabet-practice?editId=${encodeURIComponent(tpl.id)}`,
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-extrabold text-slate-700 transition hover:border-slate-400 hover:text-black"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => openCloneModal(tpl)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-black px-3.5 py-1.5 text-xs font-extrabold text-white shadow-2xs transition hover:bg-slate-800"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Use Template
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* MODAL 1: FULL ALPHABET TEMPLATE CHART PREVIEW */}
      {previewTemplate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setPreviewTemplate(null)}
        >
          <div
            className="max-h-[88vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div
                  className="flex h-12 w-12 items-center justify-center rounded-2xl text-xl font-black text-white"
                  style={{ backgroundColor: previewTemplate.accentColor || '#58CC02' }}
                >
                  {previewTemplate.scriptBadge || previewTemplate.scriptName?.slice(0, 2) || 'あ'}
                </div>
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
                    Alphabet Template Preview • {previewTemplate.scriptName}
                  </span>
                  <h2 className="text-xl font-black text-slate-900">
                    {previewTemplate.cardTitle || previewTemplate.title}
                  </h2>
                  <p className="text-xs font-semibold text-slate-500">
                    {previewTemplate.categoryTitle || previewTemplate.countryCode} •{' '}
                    {previewTemplate.characters?.length ?? 0} Characters • Click any tile to hear
                    pronunciation
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setPreviewTemplate(null)}
                className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-6">
              {groupCharactersBySubTopic(previewTemplate).map((section) => (
                <div
                  key={section.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-black text-slate-900">{section.title}</h3>
                      {section.subtitle && (
                        <p className="text-xs font-medium text-slate-500">{section.subtitle}</p>
                      )}
                    </div>
                    <span className="rounded-xl bg-white px-3 py-1 text-xs font-extrabold text-slate-700 ring-1 ring-slate-200">
                      {section.characters.length} tiles • {section.tilesPerRow}/row
                    </span>
                  </div>

                  <div
                    className="grid gap-2"
                    style={{
                      gridTemplateColumns: `repeat(${Math.min(8, Math.max(2, section.tilesPerRow))}, minmax(0, 1fr))`,
                    }}
                  >
                    {section.characters.map((ch) => (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => speakCharacter(ch.character, previewTemplate.ttsLocale)}
                        className="group flex flex-col items-center rounded-2xl border border-slate-200 bg-white p-2.5 text-center transition hover:border-black hover:bg-[#F6FDE8]"
                      >
                        <span className="text-2xl font-black text-slate-900">{ch.character}</span>
                        <span className="mt-0.5 text-xs font-extrabold text-[#0B5FFF]">
                          {ch.romaji}
                        </span>
                        {ch.exampleWord && (
                          <span className="mt-1 w-full truncate text-[10px] font-semibold text-slate-500">
                            {ch.exampleWord}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  const id = previewTemplate.id;
                  setPreviewTemplate(null);
                  void navigate(
                    `/admin/foundation/alphabet-practice?editId=${encodeURIComponent(id)}`,
                  );
                }}
                className="rounded-2xl text-xs font-extrabold"
              >
                <Edit3 className="mr-1.5 h-3.5 w-3.5" />
                Edit Original in Studio
              </Button>
              <Button
                type="button"
                onClick={() => {
                  const source = previewTemplate;
                  setPreviewTemplate(null);
                  openCloneModal(source);
                }}
                className="rounded-2xl bg-black text-xs font-extrabold text-white hover:bg-slate-800"
              >
                <Copy className="mr-1.5 h-3.5 w-3.5" />
                Use This Template
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: USE TEMPLATE / CLONE TO COURSE CATEGORY */}
      {cloneSource && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setCloneSource(null)}
        >
          <div
            className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
                  Apply Alphabet Template
                </span>
                <h2 className="text-lg font-black text-slate-900">
                  Clone &ldquo;{cloneSource.cardTitle || cloneSource.title}&rdquo;
                </h2>
                <p className="text-xs font-medium text-slate-500">
                  Copies all {cloneSource.subTopics?.length ?? 0} Sub-Topics and{' '}
                  {cloneSource.characters?.length ?? 0} Character Tiles into your chosen Course
                  Category.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCloneSource(null)}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-extrabold text-slate-700">
                  1. Target Course Category *
                </label>
                <select
                  value={cloneCategoryId}
                  onChange={(e) => {
                    const nextCat = e.target.value;
                    setCloneCategoryId(nextCat);
                    const subs = getSubCategoriesForCategory(nextCat);
                    setCloneSubCourseId(subs[0]?.id ?? '');
                  }}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-slate-900 outline-none focus:border-black focus:bg-white"
                >
                  <option value="">Select Course Category...</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.title} ({cat.countryCode || 'JP'})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-extrabold text-slate-700">
                  2. Target Sub-Category / Track (Optional)
                </label>
                <select
                  value={cloneSubCourseId}
                  onChange={(e) => setCloneSubCourseId(e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-slate-900 outline-none focus:border-black focus:bg-white"
                >
                  <option value="">Entire Course Category</option>
                  {getSubCategoriesForCategory(cloneCategoryId).map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-extrabold text-slate-700">
                  3. New Alphabet Card Title *
                </label>
                <input
                  type="text"
                  value={cloneCardTitle}
                  onChange={(e) => setCloneCardTitle(e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-slate-900 outline-none focus:border-black focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-extrabold text-slate-700">
                  4. Initial Status
                </label>
                <select
                  value={cloneStatus}
                  onChange={(e) => setCloneStatus(e.target.value as 'PUBLISHED' | 'DRAFT')}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-slate-900 outline-none focus:border-black focus:bg-white"
                >
                  <option value="PUBLISHED">PUBLISHED</option>
                  <option value="DRAFT">DRAFT</option>
                </select>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCloneSource(null)}
                className="rounded-2xl text-xs font-extrabold"
              >
                Cancel
              </Button>
              <Button
                type="button"
                disabled={cloneMutation.isPending}
                onClick={() => cloneMutation.mutate()}
                className="rounded-2xl bg-[#58CC02] px-5 text-xs font-black text-white hover:bg-[#4ab300]"
              >
                <Copy className="mr-1.5 h-3.5 w-3.5" />
                {cloneMutation.isPending ? 'Creating from Template...' : 'Create from Template'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
