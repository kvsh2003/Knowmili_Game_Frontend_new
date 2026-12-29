import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Palette,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { GeminiIcon as Sparkles } from '@/components/ui/GeminiIcon';
import { Button } from '@/components/ui/button';
import { env } from '@/config/env';

interface CategoryCardOption {
  id: string;
  title: string;
  ctaLink?: string;
}

interface SubCategoryCard {
  id: string;
  title: string;
  badgeLabel: string;
  description: string;
  ctaText: string;
  ctaLink: string;
  accentColor: string;
}

interface CategoryPageConfig {
  id?: string;
  categoryId?: string;
  targetRoute: string;
  welcomeMessage: string;
  heading: string;
  subheading?: string;
  subCategories: SubCategoryCard[];
  status: string;
}

const COLOR_PRESETS = ['#63BF47', '#F59E0B', '#EA596F', '#000000', '#0B5FFF', '#FF7A00'] as const;

const EMPTY_SUB_CARD: Omit<SubCategoryCard, 'id'> = {
  title: '',
  badgeLabel: 'Level 1',
  description: '',
  ctaText: 'Start Practice',
  ctaLink: '',
  accentColor: '#63BF47',
};

export function AdminCourseLevelsPage() {
  const queryClient = useQueryClient();

  const { data: categories = [], isFetched: categoriesFetched } = useQuery<CategoryCardOption[]>({
    queryKey: ['admin-course-categories'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/course-categories`);
      if (!res.ok) throw new Error('Failed to load category cards');
      return (await res.json()) as CategoryCardOption[];
    },
  });

  const { data: savedPages = [], isFetched: pagesFetched } = useQuery<CategoryPageConfig[]>({
    queryKey: ['admin-category-pages'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/category-pages`);
      if (!res.ok) throw new Error('Failed to load category pages');
      return (await res.json()) as CategoryPageConfig[];
    },
  });

  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [targetRoute, setTargetRoute] = useState('');
  const [welcomeMessage, setWelcomeMessage] = useState('');
  const [heading, setHeading] = useState('');
  const [subheading, setSubheading] = useState('');
  const [status, setStatus] = useState('PUBLISHED');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [subCategories, setSubCategories] = useState<SubCategoryCard[]>([]);

  const [newCard, setNewCard] = useState<Omit<SubCategoryCard, 'id'>>(EMPTY_SUB_CARD);

  const normalizeRoute = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return '/courses';
    const path =
      trimmed.startsWith('http://') || trimmed.startsWith('https://')
        ? new URL(trimmed).pathname
        : trimmed;
    const withSlash = path.startsWith('/') ? path : `/${path}`;
    return withSlash.length > 1 ? withSlash.replace(/\/+$/, '').toLowerCase() : withSlash;
  };

  useEffect(() => {
    if (!categoriesFetched || !pagesFetched) return;
    if (!selectedCategoryId && categories.length > 0) {
      const first = categories[0];
      if (first) {
        setSelectedCategoryId(first.id);
        const route = normalizeRoute(first.ctaLink || '/courses');
        setTargetRoute(route);
        const existing = savedPages.find(
          (p) =>
            normalizeRoute(p.targetRoute) === route || (p.categoryId && p.categoryId === first.id),
        );
        if (existing) {
          setWelcomeMessage(existing.welcomeMessage);
          setHeading(existing.heading);
          setSubheading(existing.subheading ?? '');
          setSubCategories(existing.subCategories ?? []);
          setStatus(existing.status ?? 'PUBLISHED');
        } else {
          setWelcomeMessage(`Welcome to ${first.title}`);
          setHeading(`${first.title} — Levels & Sub-Categories`);
          setSubheading('');
          setSubCategories([]);
          setStatus('PUBLISHED');
        }
      }
    }
  }, [categories, categoriesFetched, pagesFetched, savedPages, selectedCategoryId]);

  const handleSelectCategory = (catId: string) => {
    setSelectedCategoryId(catId);
    setSavedNotice(null);
    setSaveError(null);
    setEditingCardId(null);
    setNewCard(EMPTY_SUB_CARD);
    const cat = categories.find((c) => c.id === catId);
    if (!cat) return;
    const route = normalizeRoute(cat.ctaLink || '/courses');
    setTargetRoute(route);

    const existing = savedPages.find(
      (p) => normalizeRoute(p.targetRoute) === route || (p.categoryId && p.categoryId === cat.id),
    );
    if (existing) {
      setWelcomeMessage(existing.welcomeMessage);
      setHeading(existing.heading);
      setSubheading(existing.subheading ?? '');
      setSubCategories(existing.subCategories ?? []);
      setStatus(existing.status ?? 'PUBLISHED');
    } else {
      setWelcomeMessage(`Welcome to ${cat.title}`);
      setHeading(`${cat.title} — Levels & Sub-Categories`);
      setSubheading('');
      setSubCategories([]);
      setStatus('PUBLISHED');
    }
  };

  const persistPage = async (nextSubCategories: SubCategoryCard[]) => {
    setSaveError(null);
    const cleanRoute = normalizeRoute(targetRoute);
    const res = await fetch(`${env.VITE_API_BASE_URL}/admin/category-pages`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        categoryId: selectedCategoryId,
        targetRoute: cleanRoute,
        welcomeMessage,
        heading,
        subheading,
        subCategories: nextSubCategories,
        status,
      }),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      const message = errText || `Failed to save category page (HTTP ${res.status})`;
      setSaveError(message);
      throw new Error(message);
    }
    const saved = (await res.json()) as CategoryPageConfig;
    setTargetRoute(cleanRoute);
    setSavedNotice(cleanRoute);
    await queryClient.invalidateQueries({ queryKey: ['admin-category-pages'] });
    await queryClient.invalidateQueries({ queryKey: ['public-category-page'] });
    return saved;
  };

  const saveMutation = useMutation({
    mutationFn: async () => persistPage(subCategories),
  });

  const startEditSubCard = (card: SubCategoryCard) => {
    setEditingCardId(card.id);
    setNewCard({
      title: card.title,
      badgeLabel: card.badgeLabel,
      description: card.description,
      ctaText: card.ctaText,
      ctaLink: card.ctaLink,
      accentColor: card.accentColor,
    });
  };

  const cancelEditSubCard = () => {
    setEditingCardId(null);
    setNewCard(EMPTY_SUB_CARD);
  };

  const saveSubCategory = () => {
    if (!newCard.title.trim()) return;
    const id = editingCardId ?? `sub-${Date.now()}`;
    const autoPath =
      newCard.ctaLink && newCard.ctaLink !== '/play/lesson-1' ? newCard.ctaLink : `/exam/${id}`;
    const nextCard: SubCategoryCard = { ...newCard, id, ctaLink: autoPath };
    const next = editingCardId
      ? subCategories.map((item) => (item.id === editingCardId ? nextCard : item))
      : [...subCategories, nextCard];
    setSubCategories(next);
    setEditingCardId(null);
    setNewCard(EMPTY_SUB_CARD);
    void persistPage(next).catch(() => undefined);
  };

  const moveSubCard = (idx: number, delta: -1 | 1) => {
    const next = [...subCategories];
    const target = idx + delta;
    if (target < 0 || target >= next.length) return;
    const [item] = next.splice(idx, 1);
    if (item) next.splice(target, 0, item);
    setSubCategories(next);
    void persistPage(next).catch(() => undefined);
  };

  const deleteSubCard = (cardId: string) => {
    if (editingCardId === cardId) {
      cancelEditSubCard();
    }
    const next = subCategories.filter((item) => item.id !== cardId);
    setSubCategories(next);
    void persistPage(next).catch(() => undefined);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Course Levels / Sub-Categories</h1>
          <p className="text-sm text-slate-500">
            Select a Category Card from Course Categories and manually design its page Top Welcome
            Message, Heading, and Sub-Category Cards.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            to={normalizeRoute(targetRoute)}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl  -slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 hover: hover:text-[#000000]"
          >
            <span>Open Page</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
          <Button
            onClick={() => saveMutation.mutate()}
            disabled={saveMutation.isPending}
            className="rounded-xl bg-[#000000] text-xs font-bold text-white hover:bg-[#6844BF]"
          >
            <Save className="mr-1.5 h-4 w-4" />
            {saveMutation.isPending ? 'Saving Page...' : 'Save Page Design'}
          </Button>
        </div>
      </div>

      {savedNotice && (
        <div className="flex items-center justify-between rounded-2xl  -emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-[#2E7D1B]">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" />
            <span>Saved! Your sub-category cards are now live at {savedNotice}.</span>
          </div>
          <Link to={savedNotice} className="underline">
            View Live Page &rarr;
          </Link>
        </div>
      )}

      {saveError && (
        <div className="rounded-2xl  -rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700">
          {saveError}
        </div>
      )}

      {/* Category & Page Header Designer */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 rounded-2xl  -slate-200 bg-white p-5 shadow-md shadow-black/5 lg:col-span-6">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#000000]">
            1. Select Category &amp; Page Header
          </h2>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-bold text-slate-700">Select Category Card</label>
              <select
                value={selectedCategoryId}
                onChange={(e) => handleSelectCategory(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl  -slate-200 px-3 text-xs font-semibold"
              >
                <option value="">-- Choose a Category Card --</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.title} ({cat.ctaLink || '/courses'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700">Target Route / URL</label>
              <input
                value={targetRoute}
                onChange={(e) => setTargetRoute(e.target.value)}
                placeholder="/jlpt-n3"
                className="mt-1 h-10 w-full rounded-xl  -slate-200 px-3 text-xs font-mono"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-bold text-slate-700">Top Welcome Message</label>
              <input
                value={welcomeMessage}
                onChange={(e) => setWelcomeMessage(e.target.value)}
                placeholder="Welcome to JLPT N3"
                className="mt-1 h-10 w-full rounded-xl  -slate-200 px-3 text-xs"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700">Publication Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl  -slate-200 px-3 text-xs font-semibold"
              >
                <option value="PUBLISHED">PUBLISHED</option>
                <option value="DRAFT">DRAFT</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">Main Page Heading</label>
            <input
              value={heading}
              onChange={(e) => setHeading(e.target.value)}
              placeholder="Master JLPT N3 Step by Step"
              className="mt-1 h-10 w-full rounded-xl  -slate-200 px-3 text-xs"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">Page Subheading</label>
            <textarea
              rows={2}
              value={subheading}
              onChange={(e) => setSubheading(e.target.value)}
              className="mt-1 w-full rounded-xl  -slate-200 p-3 text-xs"
            />
          </div>
        </div>

        {/* Add / Edit Sub-Category Card Form */}
        <div className="space-y-4 rounded-2xl  -slate-200 bg-white p-5 shadow-md shadow-black/5 lg:col-span-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#000000]">
              {editingCardId ? '2. Edit Sub-Category Card' : '2. Add Sub-Category Card'}
            </h2>
            {editingCardId && (
              <button
                type="button"
                onClick={cancelEditSubCard}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-slate-500 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
                <span>Cancel</span>
              </button>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-bold text-slate-700">Sub-Category Title</label>
              <input
                value={newCard.title}
                onChange={(e) => setNewCard({ ...newCard, title: e.target.value })}
                placeholder="e.g. Kanji & Vocabulary"
                className="mt-1 h-10 w-full rounded-xl  -slate-200 px-3 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700">Badge Label</label>
              <input
                value={newCard.badgeLabel}
                onChange={(e) => setNewCard({ ...newCard, badgeLabel: e.target.value })}
                placeholder="e.g. Unit 1"
                className="mt-1 h-10 w-full rounded-xl  -slate-200 px-3 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">Description</label>
            <textarea
              rows={2}
              value={newCard.description}
              onChange={(e) => setNewCard({ ...newCard, description: e.target.value })}
              placeholder="Sub-category card description..."
              className="mt-1 w-full rounded-xl  -slate-200 p-3 text-xs"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">Button Text</label>
            <input
              value={newCard.ctaText}
              onChange={(e) => setNewCard({ ...newCard, ctaText: e.target.value })}
              placeholder="e.g. Start Unit"
              className="mt-1 h-10 w-full rounded-xl  -slate-200 px-3 text-xs"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">Accent Color</label>
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Palette className="h-4 w-4 text-[#000000]" />
                {COLOR_PRESETS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setNewCard({ ...newCard, accentColor: hex })}
                    className={`h-6 w-6 rounded-full -2 ${
                      newCard.accentColor === hex ? '-slate-900 scale-110' : '-white'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
                <input
                  type="color"
                  value={newCard.accentColor}
                  onChange={(e) => setNewCard({ ...newCard, accentColor: e.target.value })}
                  className="h-7 w-8 cursor-pointer rounded  -slate-200 bg-white"
                />
              </div>

              <Button
                type="button"
                onClick={saveSubCategory}
                className="h-9 rounded-xl bg-[#0B5FFF] px-4 text-xs font-bold text-white hover:bg-[#094AD0]"
              >
                {editingCardId ? (
                  <>
                    <Save className="mr-1.5 h-3.5 w-3.5" />
                    Update Sub-Category Card
                  </>
                ) : (
                  <>
                    <Plus className="mr-1.5 h-3.5 w-3.5" />
                    Add Sub-Category Card
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Live Page Preview */}
      <div className="rounded-3xl  -black/10 bg-gradient-to-b from-[#F6FDE8] to-white p-6 sm:p-8">
        <div className="mb-6 flex items-center justify-between -b -black/10 pb-4">
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#000000]">
            Live Preview — {targetRoute}
          </span>
          <span className="rounded-full bg-white px-3 py-1 text-[11px] font-bold text-slate-600">
            {subCategories.length} Sub-Category Card(s)
          </span>
        </div>

        <div className="inline-flex items-center gap-2 rounded-full bg-[#ADFF2F] px-3.5 py-1.5 text-xs font-bold text-[#000000]">
          <Sparkles className="h-3.5 w-3.5" />
          <span>{welcomeMessage || 'Welcome Message'}</span>
        </div>
        <h2 className="mt-3 text-3xl font-extrabold text-[#11183C]">
          {heading || 'Main Page Heading'}
        </h2>
        {subheading && <p className="mt-2 max-w-2xl text-sm text-[#475073]">{subheading}</p>}

        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {subCategories.map((card, idx) => (
            <div key={card.id} className="space-y-2">
              <div
                className={`flex flex-col justify-between rounded-2xl  -slate-200 bg-white p-5 shadow-md shadow-black/5 ${
                  editingCardId === card.id ? 'ring-2 ring-[#000000]' : ''
                }`}
                style={{ borderTopWidth: '4px', borderTopColor: card.accentColor }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-extrabold text-[#11183C]">{card.title}</h3>
                    <span
                      className="rounded-full px-2.5 py-0.5 text-xs font-bold"
                      style={{
                        backgroundColor: `${card.accentColor}1A`,
                        color: card.accentColor,
                      }}
                    >
                      {card.badgeLabel}
                    </span>
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-[#5A6282]">
                    {card.description}
                  </p>
                </div>
                <div className="mt-4 inline-flex items-center text-xs font-bold text-[#000000]">
                  <span>{card.ctaText}</span>
                  <ArrowRight className="ml-1 h-3.5 w-3.5" />
                </div>
              </div>

              <div className="flex items-center justify-end gap-1.5 px-1">
                <button
                  type="button"
                  onClick={() => startEditSubCard(card)}
                  className="rounded p-1 text-[#000000] hover:bg-white"
                  aria-label="Edit sub-category"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveSubCard(idx, -1)}
                  className="rounded p-1 text-slate-400 hover:bg-white"
                  aria-label="Move up"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveSubCard(idx, 1)}
                  className="rounded p-1 text-slate-400 hover:bg-white"
                  aria-label="Move down"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => deleteSubCard(card.id)}
                  className="rounded p-1 text-[#EA596F] hover:bg-white"
                  aria-label="Delete sub-category"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
