import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Edit3, Palette, Plus, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { env } from '@/config/env';
import type { CountryRecord } from './AdminCountriesPage';

interface CourseCategoryCard {
  id: string;
  title: string;
  badgeLabel: string;
  description: string;
  ctaText: string;
  ctaLink?: string;
  accentColor: string;
  countryCode?: string;
  displayOrder?: number;
  status: string;
}

const COLOR_PRESETS = [
  { name: 'Emerald Green', hex: '#63BF47' },
  { name: 'Amber Gold', hex: '#F59E0B' },
  { name: 'Coral Red', hex: '#EA596F' },
  { name: 'Knowmili Purple', hex: '#000000' },
  { name: 'Electric Blue', hex: '#0B5FFF' },
  { name: 'Vibrant Orange', hex: '#FF7A00' },
] as const;

const EMPTY_CARD = {
  title: 'JLPT N3',
  badgeLabel: 'Intermediate',
  description: '650+ Kanji, everyday reading & natural listening',
  ctaText: 'Start JLPT N3',
  ctaLink: '/play/jlpt-n3',
  accentColor: '#63BF47',
  countryCode: 'JP',
  displayOrder: 1,
  status: 'PUBLISHED',
};

function CategoryCardVisual({
  card,
}: {
  card: {
    title: string;
    badgeLabel: string;
    description: string;
    ctaText: string;
    accentColor: string;
  };
}) {
  return (
    <div
      className="flex flex-col justify-between rounded-2xl  -slate-200 bg-white p-5 shadow-md shadow-black/5 transition hover:-translate-y-0.5 hover:shadow-md"
      style={{ borderTopWidth: '4px', borderTopColor: card.accentColor }}
    >
      <div>
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-lg font-extrabold text-[#11183C]">{card.title || 'Card Title'}</h3>
          <span
            className="rounded-full px-3 py-1 text-xs font-bold"
            style={{
              backgroundColor: `${card.accentColor}1A`,
              color: card.accentColor,
            }}
          >
            {card.badgeLabel || 'Badge'}
          </span>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-[#5A6282]">
          {card.description || 'Enter a short description for this category card.'}
        </p>
      </div>

      <div className="mt-5 inline-flex items-center text-sm font-bold text-[#000000]">
        <span>{card.ctaText || 'Start Course'}</span>
        <ArrowRight className="ml-1.5 h-4 w-4" />
      </div>
    </div>
  );
}

export function AdminCourseCategoriesPage() {
  const queryClient = useQueryClient();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_CARD);

  const { data: countries = [] } = useQuery<CountryRecord[]>({
    queryKey: ['admin-countries'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/countries`);
      if (!res.ok) throw new Error('Failed to load countries');
      return (await res.json()) as CountryRecord[];
    },
  });

  const { data: cards = [], isLoading } = useQuery<CourseCategoryCard[]>({
    queryKey: ['admin-course-categories'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/course-categories`);
      if (!res.ok) throw new Error('Failed to load course category cards');
      return (await res.json()) as CourseCategoryCard[];
    },
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin-course-categories'] });
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const normalizedLink = form.ctaLink.trim()
        ? form.ctaLink.trim().startsWith('/')
          ? form.ctaLink.trim()
          : `/${form.ctaLink.trim()}`
        : '/courses';
      const url = editingId
        ? `${env.VITE_API_BASE_URL}/admin/course-categories/${editingId}`
        : `${env.VITE_API_BASE_URL}/admin/course-categories`;
      const res = await fetch(url, {
        method: editingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, ctaLink: normalizedLink }),
      });
      if (!res.ok) throw new Error('Failed to save category card');
      return res.json();
    },
    onSuccess: () => {
      setEditingId(null);
      setForm(EMPTY_CARD);
      invalidate();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/course-categories/${id}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete category card');
      return res.json();
    },
    onSuccess: invalidate,
  });

  const startEdit = (card: CourseCategoryCard) => {
    setEditingId(card.id);
    setForm({
      title: card.title,
      badgeLabel: card.badgeLabel,
      description: card.description,
      ctaText: card.ctaText,
      ctaLink: card.ctaLink ?? '/courses',
      accentColor: card.accentColor,
      countryCode: card.countryCode ?? 'JP',
      displayOrder: card.displayOrder ?? 1,
      status: card.status,
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Course Categories</h1>
        <p className="text-sm text-slate-500">
          Manually design, color-code, and manage category cards stored in the database.
        </p>
      </div>

      {/* Manual Card Builder + Live Preview */}
      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          className="space-y-4 rounded-2xl  -slate-200 bg-white p-5 shadow-md shadow-black/5 lg:col-span-7"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#000000]">
              {editingId ? 'Edit Category Card' : 'Create Category Card'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setForm(EMPTY_CARD);
                }}
                className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-slate-800"
              >
                <X className="h-3.5 w-3.5" /> Cancel
              </button>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-bold text-slate-700">Card Title</label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. JLPT N3"
                className="mt-1 h-10 w-full rounded-xl  -slate-200 px-3 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700">Badge Label</label>
              <input
                required
                value={form.badgeLabel}
                onChange={(e) => setForm({ ...form, badgeLabel: e.target.value })}
                placeholder="e.g. Intermediate"
                className="mt-1 h-10 w-full rounded-xl  -slate-200 px-3 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">Description</label>
            <textarea
              required
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="e.g. 650+ Kanji, everyday reading & natural listening"
              className="mt-1 w-full rounded-xl  -slate-200 p-3 text-xs"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-bold text-slate-700">Button / Link Text</label>
              <input
                required
                value={form.ctaText}
                onChange={(e) => setForm({ ...form, ctaText: e.target.value })}
                placeholder="e.g. Start JLPT N3"
                className="mt-1 h-10 w-full rounded-xl  -slate-200 px-3 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700">Target Route / Link</label>
              <input
                value={form.ctaLink}
                onChange={(e) => setForm({ ...form, ctaLink: e.target.value })}
                placeholder="/jlpt-n3"
                className="mt-1 h-10 w-full rounded-xl  -slate-200 px-3 text-xs"
              />
              <p className="mt-1 text-[10px] text-slate-400">
                New routes automatically open as a blank page if not yet built.
              </p>
            </div>
          </div>

          {/* Color Picker */}
          <div>
            <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <Palette className="h-3.5 w-3.5 text-[#000000]" />
              <span>Card Accent &amp; Badge Color</span>
            </label>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {COLOR_PRESETS.map((preset) => (
                <button
                  key={preset.hex}
                  type="button"
                  onClick={() => setForm({ ...form, accentColor: preset.hex })}
                  title={preset.name}
                  className={`h-8 w-8 rounded-full -2 transition ${
                    form.accentColor.toLowerCase() === preset.hex.toLowerCase()
                      ? 'scale-110 -slate-900 ring-2 ring-purple-200'
                      : '-white shadow-md shadow-black/5'
                  }`}
                  style={{ backgroundColor: preset.hex }}
                />
              ))}
              <input
                type="color"
                value={form.accentColor}
                onChange={(e) => setForm({ ...form, accentColor: e.target.value })}
                aria-label="Custom color"
                className="h-8 w-10 cursor-pointer rounded-lg  -slate-200 bg-white p-0.5"
              />
              <span className="text-xs font-mono font-semibold text-slate-500">
                {form.accentColor}
              </span>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <select
              value={form.countryCode}
              onChange={(e) => setForm({ ...form, countryCode: e.target.value })}
              className="h-10 rounded-xl  -slate-200 px-3 text-xs font-semibold"
            >
              {countries.length > 0 ? (
                countries.map((c) => (
                  <option key={c.id} value={c.code}>
                    {c.name} ({c.code}){c.isLocked ? ' — Locked' : ''}
                  </option>
                ))
              ) : (
                <>
                  <option value="JP">Japan (JP)</option>
                  <option value="KR">South Korea (KR)</option>
                  <option value="DE">Germany (DE)</option>
                </>
              )}
            </select>

            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className="h-10 rounded-xl  -slate-200 px-3 text-xs font-semibold"
            >
              <option value="PUBLISHED">PUBLISHED</option>
              <option value="DRAFT">DRAFT</option>
            </select>

            <Button
              type="submit"
              disabled={saveMutation.isPending}
              className="h-10 rounded-xl bg-[#000000] text-xs font-bold text-white hover:bg-[#6844BF]"
            >
              <Plus className="mr-1.5 h-4 w-4" />
              {saveMutation.isPending ? 'Saving...' : editingId ? 'Update Card' : 'Add Card'}
            </Button>
          </div>
        </form>

        {/* Live Card Preview */}
        <div className="flex flex-col justify-center rounded-2xl  -black/10 bg-[#F6FDE8] p-6 lg:col-span-5">
          <p className="mb-3 text-xs font-extrabold uppercase tracking-wider text-[#000000]">
            Live Card Preview
          </p>
          <CategoryCardVisual card={form} />
        </div>
      </div>

      {/* Saved Category Cards Grid */}
      <div>
        <h2 className="mb-4 text-sm font-extrabold text-slate-900">
          Saved Category Cards ({cards.length})
        </h2>

        {isLoading ? (
          <p className="text-xs text-slate-500">Loading category cards...</p>
        ) : cards.length === 0 ? (
          <div className="rounded-2xl  -dashed -slate-300 bg-white p-8 text-center text-xs text-slate-500">
            No category cards saved yet. Use the builder above to create your first card.
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {cards.map((card) => (
              <div key={card.id} className="space-y-2">
                <CategoryCardVisual card={card} />
                <div className="flex items-center justify-between px-1 text-[11px] font-bold text-slate-500">
                  <span>
                    {card.countryCode ?? 'JP'} • {card.status}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => startEdit(card)}
                      className="inline-flex items-center gap-1 text-[#000000] hover:underline"
                    >
                      <Edit3 className="h-3 w-3" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteMutation.mutate(card.id)}
                      className="inline-flex items-center gap-1 text-[#EA596F] hover:underline"
                    >
                      <Trash2 className="h-3 w-3" /> Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
