import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  ArrowRight,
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
    {
      label: 'Registered Students',
      value: data?.totalStudents ?? 0,
      Icon: Users,
      chip: 'bg-violet-50 text-violet-600',
    },
    {
      label: 'Active Students',
      value: data?.activeStudents ?? 0,
      Icon: Activity,
      chip: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'Courses (Published / Total)',
      value: `${data?.publishedCourses ?? 0} / ${data?.totalCourses ?? 0}`,
      Icon: Globe,
      chip: 'bg-sky-50 text-sky-600',
    },
    {
      label: 'Total Questions',
      value: data?.totalQuestions ?? 0,
      Icon: HelpCircle,
      chip: 'bg-amber-50 text-amber-600',
    },
    {
      label: 'Published Questions',
      value: data?.publishedQuestions ?? 0,
      Icon: FileCheck2,
      chip: 'bg-teal-50 text-teal-600',
    },
    {
      label: 'Draft / Pending Review',
      value: `${data?.draftQuestions ?? 0} / ${data?.pendingReviewQuestions ?? 0}`,
      Icon: HelpCircle,
      chip: 'bg-rose-50 text-rose-600',
    },
    {
      label: 'Theory Lessons',
      value: data?.totalTheoryLessons ?? 0,
      Icon: BookOpen,
      chip: 'bg-indigo-50 text-indigo-600',
    },
    {
      label: 'Game Sequences',
      value: data?.totalGameSequences ?? 0,
      Icon: Gamepad2,
      chip: 'bg-orange-50 text-orange-600',
    },
  ];

  return (
    <section className="space-y-6">
      {/* Header & Floating Pill Quick Actions */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-100/90 px-3 py-1 text-[11px] font-extrabold text-violet-800">
            <span className="h-1.5 w-1.5 rounded-full bg-violet-600" />
            Live Studio Telemetry
          </span>
          <h1 className="mt-2.5 text-2xl font-black tracking-tight text-[#111111] sm:text-3xl dark:text-white">
            Platform Overview
          </h1>
          <p className="mt-1 text-xs font-medium text-neutral-500 sm:text-sm dark:text-neutral-400">
            Live statistics retrieved directly from the Knowmili backend database.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {QUICK_ACTIONS.map((action, idx) => {
            const Icon = action.Icon;
            return (
              <Link
                key={action.label}
                to={action.to}
                className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold shadow-2xs transition ${
                  idx === 0
                    ? 'bg-[#111111] text-white hover:bg-neutral-800 dark:bg-white dark:text-[#111111]'
                    : 'border border-black/[0.06] bg-white text-[#111111] hover:border-black/15 hover:bg-neutral-50 dark:border-white/10 dark:bg-[#1b1f27] dark:text-white'
                }`}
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
        <div className="rounded-[22px] border border-rose-200 bg-rose-50 p-4 text-xs font-bold text-rose-700">
          Unable to load live statistics from backend (`/api/v1/admin/overview`). Ensure the API
          server is running.
        </div>
      )}

      {/* Tactile KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((kpi) => {
          const Icon = kpi.Icon;
          return (
            <div
              key={kpi.label}
              className="sw-tactile-card rounded-[24px] border border-black/[0.06] bg-white p-5 dark:border-white/10 dark:bg-[#1b1f27]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-neutral-500 dark:text-neutral-400">
                  {kpi.label}
                </span>
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl ${kpi.chip}`}
                >
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-black tracking-tight text-[#111111] dark:text-white">
                {isLoading ? '—' : kpi.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* Publishing Workflow & Recent Activity */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="sw-iridescent-card flex flex-col justify-between rounded-[26px] p-6 text-[#111111] lg:col-span-5">
          <div>
            <span className="inline-flex rounded-full bg-white/80 px-3 py-1 text-[10px] font-black tracking-wider uppercase shadow-2xs">
              Content Governance
            </span>
            <h2 className="mt-3 text-lg font-black tracking-tight">
              Immutable Versioned Publishing Workflow
            </h2>
            <p className="mt-1.5 text-xs font-medium leading-relaxed text-[#111111]/75">
              Active student game sessions are pinned to published immutable versions so live
              learners never experience mid-session breaks.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              {['DRAFT', 'IN_REVIEW', 'APPROVED', 'PUBLISHED', 'ARCHIVED'].map((state) => (
                <span
                  key={state}
                  className={`rounded-full px-3 py-1 text-[11px] font-extrabold shadow-2xs ${
                    state === 'PUBLISHED'
                      ? 'bg-[#111111] text-white'
                      : 'bg-white/85 text-[#111111]'
                  }`}
                >
                  {state}
                </span>
              ))}
            </div>
          </div>

          <div className="mt-6">
            <Link
              to="/admin/published-content"
              className="inline-flex items-center gap-2 rounded-full bg-[#111111] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-neutral-800"
            >
              <span>Open Publishing Center</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        <div className="sw-tactile-card rounded-[26px] border border-black/[0.06] bg-white p-6 lg:col-span-7 dark:border-white/10 dark:bg-[#1b1f27]">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-extrabold text-[#111111] dark:text-white">
              Recent Admin Activities
            </h2>
            <Link
              to="/admin/recent-activities"
              className="rounded-full bg-[#F4F4F7] px-3 py-1 text-[11px] font-bold text-[#111111] hover:bg-black/10 dark:bg-white/10 dark:text-white"
            >
              View all
            </Link>
          </div>
          {!data?.recentActivities?.length ? (
            <div className="mt-4 rounded-2xl bg-[#F8F8FA] p-5 text-xs font-medium text-neutral-500 dark:bg-white/5 dark:text-neutral-400">
              No administrative actions recorded yet. Create a course, question, theory, or game
              sequence to see audit activity here.
            </div>
          ) : (
            <div className="mt-4 divide-y divide-black/[0.05] dark:divide-white/8">
              {data.recentActivities.map((act) => (
                <div
                  key={act.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="rounded-full bg-violet-50 px-2.5 py-0.5 text-[10px] font-extrabold text-violet-700">
                      {act.action}
                    </span>
                    <span className="truncate font-bold text-[#111111] dark:text-white">
                      {act.label}
                    </span>
                  </div>
                  <span className="text-[11px] font-medium text-neutral-400">
                    {new Date(act.createdAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
