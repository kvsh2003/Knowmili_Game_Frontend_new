import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Layers, Plus, Trash2 } from 'lucide-react';
import { GeminiIcon as Sparkles } from '@/components/ui/GeminiIcon';
import { Button } from '@/components/ui/button';
import { env } from '@/config/env';
import type { LearningPathRecord } from './AdminAllLearningPathsPage';

const BUILTIN_BLUEPRINTS = [
  {
    title: 'JLPT 6-Step Core Sprint',
    description: 'Balanced mix of Lesson, Theory, Listening, Kanji, Practice, and Checkpoint.',
    themeColor: '#000000',
    accentColor: '#58CC02',
    nodes: [
      {
        id: 'bp-1',
        levelNumber: 1,
        title: 'Core Vocabulary',
        nodeType: 'lesson',
        xp: 15,
        nodeColor: '#58CC02',
        offsetPx: 0,
      },
      {
        id: 'bp-2',
        levelNumber: 2,
        title: 'Grammar Rules',
        nodeType: 'theory',
        xp: 15,
        nodeColor: '#000000',
        offsetPx: -44,
      },
      {
        id: 'bp-3',
        levelNumber: 3,
        title: 'Listening Drill',
        nodeType: 'listening',
        xp: 20,
        nodeColor: '#0B5FFF',
        offsetPx: -64,
      },
      {
        id: 'bp-4',
        levelNumber: 4,
        title: 'Kanji Focus',
        nodeType: 'kanji',
        xp: 20,
        nodeColor: '#F59E0B',
        offsetPx: 0,
      },
      {
        id: 'bp-5',
        levelNumber: 5,
        title: 'Mixed Practice',
        nodeType: 'practice',
        xp: 25,
        nodeColor: '#FF7A00',
        offsetPx: 44,
      },
      {
        id: 'bp-6',
        levelNumber: 6,
        title: 'Unit Checkpoint',
        nodeType: 'checkpoint',
        xp: 40,
        nodeColor: '#EA596F',
        offsetPx: 0,
      },
    ],
  },
  {
    title: 'SSW Workplace Readiness Path',
    description: 'Fast-track listening and workplace scenario path for SSW tracks.',
    themeColor: '#0B5FFF',
    accentColor: '#FF7A00',
    nodes: [
      {
        id: 'ssw-1',
        levelNumber: 1,
        title: 'Workplace Greetings',
        nodeType: 'lesson',
        xp: 15,
        nodeColor: '#0B5FFF',
        offsetPx: 0,
      },
      {
        id: 'ssw-2',
        levelNumber: 2,
        title: 'Safety & Hygiene Audio',
        nodeType: 'listening',
        xp: 20,
        nodeColor: '#58CC02',
        offsetPx: 44,
      },
      {
        id: 'ssw-3',
        levelNumber: 3,
        title: 'Scenario Check',
        nodeType: 'checkpoint',
        xp: 35,
        nodeColor: '#FF7A00',
        offsetPx: 0,
      },
    ],
  },
] as const;

export function AdminPathTemplatesPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: allPaths = [], isLoading } = useQuery<LearningPathRecord[]>({
    queryKey: ['admin-learning-paths'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/learning-paths`);
      if (!res.ok) throw new Error('Failed to load templates');
      return (await res.json()) as LearningPathRecord[];
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/learning-paths/${id}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete template');
      return res.json();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-learning-paths'] });
    },
  });

  const createFromBlueprintMutation = useMutation({
    mutationFn: async (bp: (typeof BUILTIN_BLUEPRINTS)[number]) => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/learning-paths`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: bp.title,
          description: bp.description,
          themeColor: bp.themeColor,
          accentColor: bp.accentColor,
          nodes: bp.nodes,
          isTemplate: true,
          status: 'PUBLISHED',
        }),
      });
      if (!res.ok) throw new Error('Failed to save template');
      return (await res.json()) as LearningPathRecord;
    },
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({ queryKey: ['admin-learning-paths'] });
      void navigate(`/admin/create-learning-path?templateId=${created.id}`);
    },
  });

  const templates = allPaths.filter((p) => p.isTemplate);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Path Templates</h1>
          <p className="text-sm text-slate-500">
            Reusable color-coded path structures you can clone into any Course Category or
            Sub-Category.
          </p>
        </div>

        <Link to="/admin/create-learning-path">
          <Button className="rounded-xl bg-[#000000] text-xs font-bold text-white hover:bg-[#6844BF]">
            <Plus className="mr-1.5 h-4 w-4" />
            New Custom Path
          </Button>
        </Link>
      </div>

      {/* Saved Custom Templates */}
      <div className="space-y-3">
        <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#000000]">
          Saved Templates ({templates.length})
        </h2>

        {isLoading ? (
          <div className="rounded-2xl  -slate-200 bg-white p-8 text-center text-xs text-slate-500">
            Loading templates...
          </div>
        ) : templates.length === 0 ? (
          <div className="rounded-2xl  -dashed -slate-300 bg-white p-8 text-center text-xs text-slate-500">
            No custom templates saved yet. Save any path as a template or start from a blueprint
            below.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {templates.map((tpl) => (
              <div
                key={tpl.id}
                className="flex flex-col justify-between rounded-2xl  -slate-200 bg-white p-5 shadow-md shadow-black/5 space-y-3"
                style={{ borderTopWidth: '4px', borderTopColor: tpl.themeColor || '#000000' }}
              >
                <div>
                  <h3 className="text-base font-extrabold text-[#11183C]">{tpl.title}</h3>
                  {tpl.description && (
                    <p className="mt-1 text-xs text-slate-500">{tpl.description}</p>
                  )}
                  <p className="mt-2 text-[11px] font-bold text-[#000000]">
                    {tpl.nodes?.length ?? 0} Milestone Nodes
                  </p>
                </div>

                <div className="flex items-center justify-between -t -slate-100 pt-3">
                  <Link
                    to={`/admin/create-learning-path?templateId=${tpl.id}`}
                    className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#000000] hover:underline"
                  >
                    <span>Use This Template</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => deleteMutation.mutate(tpl.id)}
                    className="rounded p-1 text-[#EA596F] hover:bg-rose-50"
                    aria-label="Delete template"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Quick Starter Blueprints */}
      <div className="space-y-3">
        <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
          Quick Starter Blueprints
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {BUILTIN_BLUEPRINTS.map((bp) => (
            <div
              key={bp.title}
              className="flex flex-col justify-between rounded-2xl  -slate-200 bg-white p-5 shadow-md shadow-black/5 space-y-3"
              style={{ borderTopWidth: '4px', borderTopColor: bp.themeColor }}
            >
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[#ADFF2F] px-2.5 py-0.5 text-[11px] font-bold text-[#000000]">
                  <Layers className="h-3 w-3" />
                  {bp.nodes.length} Nodes
                </div>
                <h3 className="mt-2 text-base font-extrabold text-[#11183C]">{bp.title}</h3>
                <p className="mt-1 text-xs text-slate-500">{bp.description}</p>
              </div>

              <Button
                type="button"
                variant="outline"
                onClick={() => createFromBlueprintMutation.mutate(bp)}
                disabled={createFromBlueprintMutation.isPending}
                className="w-fit rounded-xl text-xs font-bold text-[#000000]"
              >
                <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                Clone &amp; Customize
              </Button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
