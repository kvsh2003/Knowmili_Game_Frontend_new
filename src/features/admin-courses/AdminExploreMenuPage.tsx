import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Save, Trash2 } from 'lucide-react';
import { env } from '@/config/env';
import { exploreChildren, type ExploreMenuItem } from '@/features/explore/exploreMenu';

const FILTERS = [
  { value: 'NONE', label: 'Show child links only' },
  { value: 'ALL_COURSES', label: 'All published courses' },
  { value: 'CATEGORY', label: 'One course category' },
  { value: 'SUBCATEGORY', label: 'One sub-category' },
  { value: 'COUNTRY', label: 'Country code' },
  { value: 'KEYWORD', label: 'Keyword in course title' },
  { value: 'PAPER_KIND', label: 'Exam papers LEVEL / MOCK / FULL' },
  { value: 'TEACHERS', label: 'Find a Teacher page' },
  { value: 'GAMES', label: 'Games and practice' },
];

const emptyForm = {
  id: '',
  parentId: '',
  label: '',
  path: '/explore/',
  filterType: 'KEYWORD',
  filterValue: '',
  displayOrder: 1,
  status: 'PUBLISHED',
  showOnHome: true,
};

export function AdminExploreMenuPage() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(emptyForm);
  const [feedback, setFeedback] = useState('');

  const { data: items = [] } = useQuery<ExploreMenuItem[]>({
    queryKey: ['admin-explore-menu'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/explore-menu`, { cache: 'no-store' });
      if (!res.ok) throw new Error('Failed to load Explore menu');
      return (await res.json()) as ExploreMenuItem[];
    },
  });

  const roots = useMemo(() => exploreChildren(items, null), [items]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/explore-menu`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: form.id || undefined,
          parentId: form.parentId || null,
          label: form.label,
          path: form.path,
          filterType: form.filterType,
          filterValue: form.filterValue,
          displayOrder: Number(form.displayOrder) || 0,
          status: form.status,
          showOnHome: form.showOnHome,
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string | string[] };
        const message = Array.isArray(body.message) ? body.message.join(' ') : body.message;
        throw new Error(message || 'Could not save this Explore item.');
      }
      return res.json();
    },
    onSuccess: async () => {
      setFeedback('Explore item saved. The navbar and matching page now use this path and filter.');
      setForm(emptyForm);
      await queryClient.invalidateQueries({ queryKey: ['admin-explore-menu'] });
      await queryClient.invalidateQueries({ queryKey: ['catalog-explore-menu'] });
      await queryClient.invalidateQueries({ queryKey: ['catalog-explore-page'] });
    },
    onError: (error: Error) => setFeedback(error.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/explore-menu/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Could not delete this Explore item.');
    },
    onSuccess: async () => {
      setFeedback('Explore item deleted.');
      setForm(emptyForm);
      await queryClient.invalidateQueries({ queryKey: ['admin-explore-menu'] });
      await queryClient.invalidateQueries({ queryKey: ['catalog-explore-menu'] });
    },
  });

  const editItem = (item: ExploreMenuItem) => {
    setForm({
      id: item.id,
      parentId: item.parentId ?? '',
      label: item.label,
      path: item.path,
      filterType: item.filterType,
      filterValue: item.filterValue,
      displayOrder: item.displayOrder,
      status: item.status,
      showOnHome: item.showOnHome,
    });
    setFeedback('');
  };

  const renderTree = (parentId: string | null, depth: number) =>
    exploreChildren(items, parentId).map((item) => (
      <div key={item.id} style={{ marginLeft: depth * 16 }}>
        <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
          <button type="button" onClick={() => editItem(item)} className="text-left">
            <p className="text-sm font-extrabold text-slate-900">{item.label}</p>
            <p className="text-[11px] font-semibold text-slate-500">
              {item.path} · {item.filterType}
              {item.filterValue ? ` · ${item.filterValue}` : ''}
            </p>
          </button>
          <button
            type="button"
            onClick={() => deleteMutation.mutate(item.id)}
            className="rounded-lg p-2 text-rose-600 hover:bg-rose-50"
            aria-label={`Delete ${item.label}`}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
        {renderTree(item.id, depth + 1)}
      </div>
    ));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Explore Menu</h1>
        <p className="mt-1 text-sm text-slate-600">
          Build the Udemy-style Explore dropdown. Each item has a page path, and that page shows only
          the courses that match the filter you set here.
        </p>
      </div>

      {feedback && (
        <p className="rounded-xl bg-[#F6FDE8] px-4 py-3 text-sm font-semibold text-slate-800">{feedback}</p>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-extrabold uppercase tracking-wide text-slate-500">Menu tree</h2>
            <button
              type="button"
              onClick={() => setForm(emptyForm)}
              className="inline-flex items-center gap-1 rounded-lg bg-black px-3 py-1.5 text-xs font-bold text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              New item
            </button>
          </div>
          {roots.length === 0 ? (
            <p className="text-sm text-slate-600">No Explore items yet.</p>
          ) : (
            renderTree(null, 0)
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-extrabold text-slate-900">
            {form.id ? 'Edit Explore item' : 'Add Explore item'}
          </h2>
          <div className="mt-4 space-y-3">
            <label className="block text-xs font-bold text-slate-600">
              Label
              <input
                value={form.label}
                onChange={(event) => setForm((current) => ({ ...current, label: event.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs font-bold text-slate-600">
              Parent
              <select
                value={form.parentId}
                onChange={(event) => setForm((current) => ({ ...current, parentId: event.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="">Explore top level</option>
                {items.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-bold text-slate-600">
              Page path
              <input
                value={form.path}
                onChange={(event) => setForm((current) => ({ ...current, path: event.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs font-bold text-slate-600">
              Page filter
              <select
                value={form.filterType}
                onChange={(event) => setForm((current) => ({ ...current, filterType: event.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                {FILTERS.map((filter) => (
                  <option key={filter.value} value={filter.value}>
                    {filter.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-bold text-slate-600">
              Filter value
              <input
                value={form.filterValue}
                onChange={(event) => setForm((current) => ({ ...current, filterValue: event.target.value }))}
                placeholder="Category id, keyword, JP, FULL..."
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs font-bold text-slate-600">
              Display order
              <input
                type="number"
                value={form.displayOrder}
                onChange={(event) =>
                  setForm((current) => ({ ...current, displayOrder: Number(event.target.value) }))
                }
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs font-bold text-slate-600">
              Status
              <select
                value={form.status}
                onChange={(event) => setForm((current) => ({ ...current, status: event.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="PUBLISHED">Published</option>
                <option value="DRAFT">Draft</option>
              </select>
            </label>
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={form.showOnHome}
                onChange={(event) => setForm((current) => ({ ...current, showOnHome: event.target.checked }))}
              />
              Show on homepage
            </label>
            <button
              type="button"
              onClick={() => saveMutation.mutate()}
              className="inline-flex items-center gap-2 rounded-xl bg-[#a435f0] px-4 py-2 text-sm font-bold text-white"
            >
              <Save className="h-4 w-4" />
              Save Explore item
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
