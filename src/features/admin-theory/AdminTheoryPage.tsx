import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpen, Edit3, ExternalLink, Plus, Search, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { env } from '@/config/env';
import { useAuthStore } from '@/stores/auth.store';
import { broadcastTheoryUpdate, type TheoryDocumentRecord } from './theoryDocShared';

export function AdminTheoryPage() {
  const queryClient = useQueryClient();
  const authUser = useAuthStore((s) => s.user);
  const [search, setSearch] = useState('');
  const [countryFilter, setCountryFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [subCategoryFilter, setSubCategoryFilter] = useState('ALL');

  const { data: countries = [] } = useQuery<Array<{ id: string; title?: string; name?: string }>>({
    queryKey: ['admin-countries-theory-filter'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/countries`);
      if (!res.ok) return [];
      const d = await res.json();
      return Array.isArray(d) ? d : [];
    },
  });

  const { data: courseCategories = [] } = useQuery<
    Array<{ id: string; title?: string; name?: string; countryId?: string }>
  >({
    queryKey: ['admin-course-categories-theory-filter'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/course-categories`);
      if (!res.ok) return [];
      const d = await res.json();
      return Array.isArray(d) ? d : [];
    },
  });

  const { data: subCategories = [] } = useQuery<
    Array<{ id: string; title?: string; categoryId?: string }>
  >({
    queryKey: ['admin-sub-categories-theory-filter'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/sub-categories`);
      if (!res.ok) return [];
      const d = await res.json();
      return Array.isArray(d) ? d : [];
    },
  });

  const { data: items = [], isLoading } = useQuery<TheoryDocumentRecord[]>({
    queryKey: ['admin-theory'],
    staleTime: 0,
    refetchOnMount: 'always',
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/theory`, { cache: 'no-store' });
      if (!res.ok) throw new Error('Failed to load theory library');
      return (await res.json()) as TheoryDocumentRecord[];
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/theory/${id}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete theory');
      return res.json();
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-theory'] }),
        queryClient.invalidateQueries({ queryKey: ['catalog-theory-options'] }),
        queryClient.invalidateQueries({ queryKey: ['public-theory-library'] }),
      ]);
      broadcastTheoryUpdate();
    },
  });

  const categoryNames = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) {
      const name = item.categoryTitle || item.category;
      if (name) set.add(name);
    }
    return Array.from(set);
  }, [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      const catName = item.categoryTitle || item.category || '';
      const subName = item.subCategoryTitle || '';
      const matchedSub = subCategories.find(
        (s) => s.id === item.subCategoryId || s.title === subName,
      );
      const matchedCat = courseCategories.find(
        (c) =>
          c.id === item.categoryId ||
          c.id === matchedSub?.categoryId ||
          (c.title || c.name) === catName,
      );
      if (countryFilter !== 'ALL' && matchedCat?.countryId && matchedCat.countryId !== countryFilter) {
        return false;
      }
      if (
        categoryFilter !== 'ALL' &&
        catName !== categoryFilter &&
        item.categoryId !== categoryFilter &&
        matchedCat?.id !== categoryFilter
      ) {
        return false;
      }
      if (
        subCategoryFilter !== 'ALL' &&
        item.subCategoryId !== subCategoryFilter &&
        subName !== subCategoryFilter
      ) {
        return false;
      }
      const matchesQ =
        !q ||
        item.title.toLowerCase().includes(q) ||
        subName.toLowerCase().includes(q) ||
        catName.toLowerCase().includes(q);
      return matchesQ;
    });
  }, [countryFilter, categoryFilter, subCategoryFilter, items, search, subCategories, courseCategories]);

  const userTheoryUrl = authUser ? `/${authUser.id}/dashboard/theory` : '/theory';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Theory Library</h1>
          <p className="text-sm text-slate-500">
            Rich Google Docs–style theory chapters organized by Course Category &amp; Sub-Category.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to={userTheoryUrl}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-extrabold text-[#0B5FFF] hover:bg-slate-50"
          >
            <span>View User Theory Page</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
          <Button asChild className="rounded-xl bg-[#000000] text-xs font-bold text-[#ADFF2F]">
            <Link to="/admin/theory/create">
              <Plus className="mr-1.5 h-4 w-4" />
              Create Theory Document
            </Link>
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-white p-4 shadow-md shadow-black/5">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search theory chapters by title, course category, or sub-category..."
            className="h-9 w-full rounded-xl bg-slate-50 pr-3 pl-9 text-xs"
          />
        </div>
        <select
          value={countryFilter}
          onChange={(e) => {
            setCountryFilter(e.target.value);
            setCategoryFilter('ALL');
            setSubCategoryFilter('ALL');
          }}
          className="h-10 rounded-xl bg-white px-3 text-xs font-bold text-[#11183C] ring-1 ring-slate-200"
        >
          <option value="ALL">All Countries</option>
          {countries.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title || c.name || c.id}
            </option>
          ))}
        </select>

        <select
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setSubCategoryFilter('ALL');
          }}
          className="h-10 rounded-xl bg-white px-3 text-xs font-bold text-[#11183C] ring-1 ring-slate-200"
        >
          <option value="ALL">All Course Categories</option>
          {(courseCategories.length > 0
            ? courseCategories.filter(
                (c) => countryFilter === 'ALL' || !c.countryId || c.countryId === countryFilter,
              )
            : categoryNames.map((n) => ({ id: n, title: n }))
          ).map((c) => (
            <option key={c.id} value={c.id}>
              {c.title || c.name || c.id}
            </option>
          ))}
        </select>

        <select
          value={subCategoryFilter}
          onChange={(e) => setSubCategoryFilter(e.target.value)}
          className="h-10 rounded-xl bg-white px-3 text-xs font-bold text-[#11183C] ring-1 ring-slate-200"
        >
          <option value="ALL">All Sub-Categories</option>
          {subCategories
            .filter((s) => categoryFilter === 'ALL' || s.categoryId === categoryFilter)
            .map((s) => (
              <option key={s.id} value={s.id}>
                {s.title || s.id}
              </option>
            ))}
        </select>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {isLoading ? (
          <p className="text-xs text-slate-500">Loading theory documents...</p>
        ) : filtered.length === 0 ? (
          <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
            No theory documents yet. Click <strong>Create Theory Document</strong> to open the
            Google Docs–style Theory Studio.
          </div>
        ) : (
          filtered.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#F6FDE8] px-2.5 py-0.5 text-[10px] font-extrabold text-[#000000]">
                    <BookOpen className="h-3 w-3" />
                    {item.subCategoryTitle || item.categoryTitle || item.category}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                      item.status === 'DRAFT'
                        ? 'bg-amber-100 text-amber-700'
                        : 'bg-emerald-100 text-[#2E7D1B]'
                    }`}
                  >
                    {item.status || 'PUBLISHED'}
                  </span>
                </div>

                {(item.countryCode || item.categoryTitle) && (
                  <p className="mt-2 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    {[item.countryCode, item.categoryTitle].filter(Boolean).join(' · ')}
                  </p>
                )}
                <h2 className="mt-1 text-base font-extrabold text-[#11183C]">{item.title}</h2>
                {item.levelNumber ? (
                  <p className="mt-1 text-[11px] font-bold text-slate-500">
                    {item.levelTitle || `Level ${item.levelNumber}`}
                  </p>
                ) : null}
                {item.summary && (
                  <p className="mt-1 line-clamp-2 text-xs text-slate-500">{item.summary}</p>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                <span className="text-[11px] font-bold text-slate-400">
                  Chapter #{item.displayOrder ?? 1} · v{item.version ?? 1}
                </span>
                <div className="flex items-center gap-1.5">
                  <Button
                    asChild
                    size="sm"
                    variant="outline"
                    className="h-8 rounded-xl text-xs font-bold"
                  >
                    <Link to={`/admin/theory/create?id=${encodeURIComponent(item.id)}`}>
                      <Edit3 className="mr-1 h-3.5 w-3.5" />
                      Edit Doc
                    </Link>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => deleteMutation.mutate(item.id)}
                    className="h-8 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
