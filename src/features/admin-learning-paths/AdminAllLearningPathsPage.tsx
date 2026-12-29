import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpen, Copy, Edit3, Plus, Route, Search, Trash2 } from 'lucide-react';
import { GeminiIcon as Sparkles } from '@/components/ui/GeminiIcon';
import { Button } from '@/components/ui/button';
import { env } from '@/config/env';
import {
  broadcastLearningPathUpdate,
  subscribeLearningPathUpdates,
  type LearningPathNode,
  type LearningPathRecord,
} from '@/features/learning-guide/learningPathShared';

export type { LearningPathNode, LearningPathRecord };

export function AdminAllLearningPathsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const { data: allPaths = [], isLoading } = useQuery<LearningPathRecord[]>({
    queryKey: ['admin-learning-paths'],
    staleTime: 0,
    refetchOnMount: 'always',
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/learning-paths`, {
        cache: 'no-store',
      });
      if (!res.ok) throw new Error('Failed to load learning paths');
      return (await res.json()) as LearningPathRecord[];
    },
  });

  useEffect(() => {
    return subscribeLearningPathUpdates(() => {
      void queryClient.invalidateQueries({ queryKey: ['admin-learning-paths'] });
    });
  }, [queryClient]);

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/learning-paths/${id}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete learning path');
      return res.json();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-learning-paths'] });
      void queryClient.invalidateQueries({ queryKey: ['catalog-learning-paths'] });
      broadcastLearningPathUpdate();
    },
  });

  const saveAsTemplateMutation = useMutation({
    mutationFn: async (path: LearningPathRecord) => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/learning-paths`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: `${path.title} (Template)`,
          description: path.description ?? '',
          categoryId: path.categoryId ?? '',
          categoryTitle: path.categoryTitle ?? '',
          subCategoryId: '',
          subCategoryTitle: '',
          themeColor: path.themeColor,
          accentColor: path.accentColor,
          nodes: path.nodes ?? [],
          isTemplate: true,
          status: 'PUBLISHED',
        }),
      });
      if (!res.ok) throw new Error('Failed to save template');
      return res.json();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-learning-paths'] });
      void navigate('/admin/path-templates');
    },
  });

  const learningPaths = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allPaths
      .filter((p) => !p.isTemplate)
      .filter((p) => (statusFilter === 'ALL' ? true : p.status === statusFilter))
      .filter(
        (p) =>
          !q ||
          p.title.toLowerCase().includes(q) ||
          (p.categoryTitle ?? '').toLowerCase().includes(q) ||
          (p.subCategoryTitle ?? '').toLowerCase().includes(q),
      );
  }, [allPaths, search, statusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">All Learning Paths</h1>
          <p className="text-sm text-slate-500">
            Manage unique color-coded gamified learning paths per Course Category and Sub-Category.
          </p>
        </div>

        <Link to="/admin/create-learning-path">
          <Button className="rounded-xl bg-[#000000] text-xs font-bold text-white hover:bg-[#6844BF]">
            <Plus className="mr-1.5 h-4 w-4" />
            Create Learning Path
          </Button>
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl  -slate-200 bg-white p-4 shadow-md shadow-black/5">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by path title, category, or sub-category..."
            className="h-9 w-full rounded-xl  -slate-200 pr-3 pl-9 text-xs"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 rounded-xl  -slate-200 px-3 text-xs font-semibold text-slate-700"
        >
          <option value="ALL">All Statuses</option>
          <option value="PUBLISHED">PUBLISHED</option>
          <option value="DRAFT">DRAFT</option>
        </select>
      </div>

      {isLoading ? (
        <div className="rounded-2xl  -slate-200 bg-white p-10 text-center text-xs text-slate-500">
          Loading learning paths...
        </div>
      ) : learningPaths.length === 0 ? (
        <div className="rounded-2xl  -dashed -slate-300 bg-white p-10 text-center space-y-3">
          <Route className="mx-auto h-8 w-8 text-[#000000]" />
          <h2 className="text-base font-extrabold text-slate-900">No Learning Paths Created Yet</h2>
          <p className="text-xs text-slate-500">
            Design a unique color-coded learning path for any course sub-category so students can
            play through it step by step.
          </p>
          <Link to="/admin/create-learning-path" className="inline-block">
            <Button className="rounded-xl bg-[#000000] text-xs font-bold text-white hover:bg-[#6844BF]">
              <Plus className="mr-1.5 h-4 w-4" />
              Create First Learning Path
            </Button>
          </Link>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {learningPaths.map((path) => (
            <div
              key={path.id}
              className="flex flex-col justify-between rounded-2xl  -slate-200 bg-white p-5 shadow-md shadow-black/5 space-y-4"
              style={{ borderTopWidth: '4px', borderTopColor: path.themeColor || '#000000' }}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white"
                        style={{ backgroundColor: path.themeColor || '#000000' }}
                      >
                        <Sparkles className="h-3 w-3" />
                        {path.subCategoryTitle || 'Unlinked Sub-Category'}
                      </span>
                      {path.categoryTitle && (
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
                          {path.categoryTitle}
                        </span>
                      )}
                    </div>
                    <h2 className="mt-2 text-lg font-extrabold text-[#11183C]">{path.title}</h2>
                    {path.description && (
                      <p className="mt-1 text-xs text-slate-500">{path.description}</p>
                    )}
                  </div>

                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      path.status === 'PUBLISHED'
                        ? 'bg-emerald-50 text-[#2E7D1B]'
                        : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    {path.status}
                  </span>
                </div>

                {/* Mini Node Preview */}
                <div className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-3">
                  {(path.nodes ?? []).length === 0 ? (
                    <span className="text-[11px] text-slate-400">No path nodes added yet.</span>
                  ) : (
                    path.nodes.map((node, idx) => (
                      <div key={node.id} className="flex items-center gap-1.5">
                        <span
                          className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-extrabold text-white"
                          style={{ backgroundColor: node.nodeColor || path.accentColor }}
                        >
                          {idx + 1}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-700">
                          {node.title}
                        </span>
                        {idx < path.nodes.length - 1 && (
                          <span className="text-slate-300">&rarr;</span>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 -t -slate-100 pt-3">
                <div className="flex items-center gap-2 text-[11px] font-bold text-slate-500">
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>{path.nodes?.length ?? 0} Nodes</span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => saveAsTemplateMutation.mutate(path)}
                    className="inline-flex items-center gap-1 rounded-lg  -slate-200 px-2.5 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Template
                  </button>
                  <Link
                    to={`/admin/create-learning-path?id=${path.id}`}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#ADFF2F] px-3 py-1.5 text-xs font-bold text-[#000000] hover:bg-[#E4D5FF]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </Link>
                  <button
                    type="button"
                    onClick={() => deleteMutation.mutate(path.id)}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold text-[#EA596F] hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
