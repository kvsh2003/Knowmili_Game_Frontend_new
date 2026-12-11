import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  BookOpen,
  FileCheck2,
  Gamepad2,
  Globe,
  HelpCircle,
  Plus,
  Users,
} from 'lucide-react';
import { env } from '@/config/env';

interface AdminOverviewResponse {
  totalStudents: number;
  activeStudents: number;
  publishedCourses: number;
  totalCourses: number;
  totalQuestions: number;
  publishedQuestions: number;
  draftQuestions: number;
  pendingReviewQuestions: number;
  totalTheoryLessons: number;
  totalGameSequences: number;
  recentActivities: Array<{
    id: string;
    action: string;
    entityType: string;
    label: string;
    createdAt: string;
  }>;
}

const QUICK_ACTIONS = [
  { label: 'Create Course', to: '/admin/courses', Icon: Globe },
  { label: 'Create Question', to: '/admin/questions/create', Icon: HelpCircle },
  { label: 'Create Theory', to: '/admin/theory/create', Icon: BookOpen },
  { label: 'Create Learning Game', to: '/admin/game-studio', Icon: Gamepad2 },
  { label: 'Import Questions', to: '/admin/questions?tab=import', Icon: FileCheck2 },
] as const;

export function AdminHomePage() {
  const { data, isLoading, isError } = useQuery<AdminOverviewResponse>({
    queryKey: ['admin-overview'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/overview`);
      if (!res.ok) throw new Error('Failed to load admin overview');
      return (await res.json()) as AdminOverviewResponse;
    },
  });

  const kpis = [
    { label: 'Registered Students', value: data?.totalStudents ?? 0, Icon: Users },
    { label: 'Active Students', value: data?.activeStudents ?? 0, Icon: Activity },
    {
      label: 'Courses (Published / Total)',
      value: `${data?.publishedCourses ?? 0} / ${data?.totalCourses ?? 0}`,
      Icon: Globe,
    },
    { label: 'Total Questions', value: data?.totalQuestions ?? 0, Icon: HelpCircle },
    { label: 'Published Questions', value: data?.publishedQuestions ?? 0, Icon: FileCheck2 },
    {
      label: 'Draft / Pending Review',
      value: `${data?.draftQuestions ?? 0} / ${data?.pendingReviewQuestions ?? 0}`,
      Icon: HelpCircle,
    },
    { label: 'Theory Lessons', value: data?.totalTheoryLessons ?? 0, Icon: BookOpen },
    { label: 'Game Sequences', value: data?.totalGameSequences ?? 0, Icon: Gamepad2 },
  ];

  return (
    <section className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Platform Overview
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Live statistics retrieved directly from the Knowmili backend database.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {QUICK_ACTIONS.map((action) => {
            const Icon = action.Icon;
            return (
              <Link
                key={action.label}
                to={action.to}
                className="inline-flex items-center gap-1.5 rounded-xl  -slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 shadow-md shadow-black/5 transition hover: hover:text-[#000000]"
              >
                <Plus className="h-3.5 w-3.5" />
                <Icon className="h-3.5 w-3.5" />
                <span>{action.label}</span>
              </Link>
            );
          })}
        </div>
      </div>

      {isError && (
        <div className="rounded-2xl  -rose-200 bg-rose-50 p-4 text-xs font-semibold text-[#EA596F]">
          Unable to load live statistics from backend (`/api/v1/admin/overview`). Ensure the API
          server is running.
        </div>
      )}

      {/* KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((kpi) => {
          const Icon = kpi.Icon;
          return (
            <div
              key={kpi.label}
              className="rounded-2xl  -slate-200 bg-white p-5 shadow-md shadow-black/5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">{kpi.label}</span>
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F6FDE8] text-[#000000]">
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">
                {isLoading ? '—' : kpi.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* Publishing Workflow & Recent Activity */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl  -slate-200 bg-white p-6 shadow-md shadow-black/5 lg:col-span-5">
          <h2 className="text-sm font-extrabold text-slate-900">
            Immutable Versioned Publishing Workflow
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Active student game sessions are pinned to published immutable versions.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {['DRAFT', 'IN_REVIEW', 'APPROVED', 'PUBLISHED', 'ARCHIVED'].map((state) => (
              <span
                key={state}
                className="rounded-full  -black/15 bg-[#F6FDE8] px-3 py-1 text-[11px] font-bold text-[#000000]"
              >
                {state}
              </span>
            ))}
          </div>
        </div>

        <div className="rounded-2xl  -slate-200 bg-white p-6 shadow-md shadow-black/5 lg:col-span-7">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-extrabold text-slate-900">Recent Admin Activities</h2>
            <Link to="/admin/recent-activities" className="text-xs font-extrabold text-slate-500">
              View all
            </Link>
          </div>
          {!data?.recentActivities?.length ? (
            <p className="mt-4 text-xs text-slate-500">
              No administrative actions recorded yet. Create a course, question, theory, or game
              sequence to see audit activity here.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-slate-100">
              {data.recentActivities.map((act) => (
                <div key={act.id} className="flex items-center justify-between py-2.5 text-xs">
                  <div>
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-bold text-slate-700">
                      {act.action}
                    </span>
                    <span className="ml-2 font-semibold text-slate-900">{act.label}</span>
                  </div>
                  <span className="text-slate-400">{new Date(act.createdAt).toLocaleString()}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
