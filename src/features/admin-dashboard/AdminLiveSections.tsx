import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart3,
  BookOpen,
  CreditCard,
  Globe,
  Route,
  Users,
} from 'lucide-react';
import { env } from '@/config/env';
import { formatStudyTime } from '@/features/courses/studyTime';

interface DayPoint {
  day: string;
  learners: number;
  xp: number;
  updates: number;
  count?: number;
}

interface AnalyticsResponse {
  generatedAt: string;
  learning: {
    activeLearners14d: number;
    enrollments: number;
    completedLevels: number;
    offeredLevels: number;
    startedWithProgress: number;
    fullyCompleted: number;
    xpEarned: number;
    alphabetSessions: number;
    readingSessions: number;
    averageReadingAccuracy: number | null;
    series: DayPoint[];
  };
  students: {
    totalUsers: number;
    totalStudents: number;
    activeStudents: number;
    roles: Array<{ role: string; count: number }>;
    tracks: Array<{ track: string; count: number }>;
    plans: Array<{ planId: string; count: number }>;
    streaks: Array<{ label: string; count: number }>;
    signups: Array<{ day: string; count: number }>;
    atRisk: Array<{ id: string; name: string; track: string; planId: string; courses: number }>;
    studying?: number;
    notStudying?: number;
    roster?: Array<{
      id: string;
      name: string;
      email: string;
      role: string;
      planId: string;
      courses: number;
      studying: boolean;
      studyMs: number;
      streak: number;
      createdAt: string;
    }>;
  };
  content: {
    countries: number;
    categories: number;
    courses: number;
    examLevels: number;
    publishedExamLevels: number;
    examQuestions: number;
    standaloneQuestions: number;
    theoryLessons: number;
    publishedTheory: number;
    learningPaths: number;
    pathTemplates: number;
    alphabetPractices: number;
    readingPractices: number;
    vocabularyBanks: number;
    kanjiBanks: number;
    levels: Array<{ id: string; title: string; course: string; levelNumber: number; status: string; questions: number }>;
    theory: Array<{ id: string; title: string; status: string; course: string }>;
  };
  courses: {
    rows: Array<{
      id: string;
      title: string;
      category: string;
      learners: number;
      enrollments: number;
      publishedLevels: number;
      totalLevels: number;
      questions: number;
      completedLevels: number;
      xp: number;
      lastActivity: string | null;
    }>;
    payments: Array<{ id: string; label: string; course: string; amountUsd: number; billing: string; createdAt: string }>;
    revenueUsd: number;
    succeededPayments: number;
  };
}

interface ActivityResponse {
  total: number;
  items: Array<{ id: string; action: string; entityType: string; label: string; createdAt: string }>;
}

const QUICK_ACTIONS = [
  { label: 'All courses', detail: 'Open the live course catalog', to: '/admin/all-courses', Icon: Globe },
  { label: 'Exam levels', detail: 'Edit published course levels and questions', to: '/admin/exam-management', Icon: BarChart3 },
  { label: 'Create theory', detail: 'Add a theory lesson', to: '/admin/theory/create', Icon: BookOpen },
  { label: 'Create learning path', detail: 'Build a path for a course', to: '/admin/create-learning-path', Icon: Route },
  { label: 'Students', detail: 'Review registered students', to: '/admin/all-students', Icon: Users },
  { label: 'Subscription plans', detail: 'Arrange plan benefits and prices', to: '/admin/subscription-plans', Icon: CreditCard },
] as const;

async function loadAnalytics() {
  const res = await fetch(`${env.VITE_API_BASE_URL}/admin/analytics`, { cache: 'no-store' });
  if (!res.ok) throw new Error('Failed to load analytics');
  return (await res.json()) as AnalyticsResponse;
}

function useAnalytics() {
  return useQuery({ queryKey: ['admin-analytics'], queryFn: loadAnalytics });
}

function PageHeader({ title, text }: { title: string; text: string }) {
  return (
    <div>
      <h1 className="text-2xl font-black tracking-tight text-[#111111] sm:text-3xl dark:text-white">
        {title}
      </h1>
      <p className="mt-1 text-xs font-medium text-neutral-500 sm:text-sm dark:text-neutral-400">
        {text}
      </p>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="sw-tactile-card rounded-[24px] border border-black/[0.06] bg-white p-5 dark:border-white/10 dark:bg-[#1b1f27]">
      <p className="text-xs font-bold text-neutral-500 dark:text-neutral-400">{label}</p>
      <p className="mt-2.5 text-2xl font-black tracking-tight text-[#111111] dark:text-white">
        {value}
      </p>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="sw-tactile-card rounded-[26px] border border-black/[0.06] bg-white p-5 sm:p-6 dark:border-white/10 dark:bg-[#1b1f27]">
      <h2 className="text-sm font-extrabold text-[#111111] dark:text-white">{title}</h2>
      <div className="mt-4">{children}</div>
    </div>
  );
}

type BarRow = {
  day?: string;
  label?: string;
  track?: string;
  planId?: string;
  role?: string;
  learners?: number;
  count?: number;
};

function Bars<T extends BarRow>({ rows, valueKey }: { rows: T[]; valueKey: keyof T }) {
  const max = Math.max(1, ...rows.map((row) => Number(row[valueKey] ?? 0)));
  return (
    <div className="space-y-2">
      {rows.map((row) => {
        const value = Number(row[valueKey] ?? 0);
        const label = String(row.day ?? row.label ?? row.track ?? row.planId ?? row.role ?? '');
        const shown = /^\d{4}-\d{2}-\d{2}$/.test(label) ? label.slice(5) : label;
        return (
          <div key={label} className="grid grid-cols-[88px_1fr_36px] items-center gap-2 text-xs">
            <span className="truncate font-semibold text-slate-500">{shown}</span>
            <div className="h-2 overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/10">
              <div
                className="h-full rounded-full bg-[#111111] dark:bg-white"
                style={{ width: `${(value / max) * 100}%` }}
              />
            </div>
            <span className="text-right font-extrabold text-slate-800">{value}</span>
          </div>
        );
      })}
    </div>
  );
}

function State({ isLoading, isError, children }: { isLoading: boolean; isError: boolean; children: ReactNode }) {
  if (isLoading) return <p className="text-sm text-slate-500">Loading live data…</p>;
  if (isError) return <p className="text-sm font-semibold text-[#EA596F]">Live data could not be loaded.</p>;
  return <>{children}</>;
}

function money(amount: number) {
  return `$${amount.toFixed(2)}`;
}

function when(value: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString();
}

export function AdminRecentActivitiesPage() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-activities'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/activities?limit=80`, { cache: 'no-store' });
      if (!res.ok) throw new Error('Failed to load activities');
      return (await res.json()) as ActivityResponse;
    },
  });

  return (
    <section className="space-y-6">
      <PageHeader
        title="Recent Activities"
        text="Staff actions saved in the audit log: courses, exams, theory, plans, and user changes."
      />
      <State isLoading={isLoading} isError={isError}>
        <Panel title={`${data?.total ?? 0} recorded actions`}>
          {!data?.items.length ? (
            <p className="text-sm text-slate-500">No admin actions have been recorded yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.items.map((item) => (
                <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-extrabold text-slate-700">
                      {item.action}
                    </span>
                    <span className="text-[11px] font-bold uppercase tracking-wide text-slate-400">{item.entityType}</span>
                    <span className="truncate font-semibold text-slate-900">{item.label || 'Untitled'}</span>
                  </div>
                  <span className="text-xs text-slate-400">{when(item.createdAt)}</span>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </State>
    </section>
  );
}

export function AdminQuickActionsPage() {
  return (
    <section className="space-y-6">
      <PageHeader title="Quick Actions" text="Open the live admin tools used to publish courses, lessons, and plans." />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {QUICK_ACTIONS.map((action) => {
          const Icon = action.Icon;
          return (
            <Link
              key={action.to}
              to={action.to}
              className="sw-tactile-card rounded-[24px] border border-black/[0.06] bg-white p-5 dark:border-white/10 dark:bg-[#1b1f27]"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-violet-50 text-violet-700">
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-base font-black text-[#111111] dark:text-white">
                {action.label}
              </h2>
              <p className="mt-1 text-xs font-medium text-neutral-500 dark:text-neutral-400">
                {action.detail}
              </p>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

export function AdminLearningAnalyticsPage() {
  const { data, isLoading, isError } = useAnalytics();
  const learning = data?.learning;
  return (
    <section className="space-y-6">
      <PageHeader
        title="Learning Analytics"
        text="Study activity from course progress, alphabet practice, reading practice, and daily XP."
      />
      <State isLoading={isLoading} isError={isError}>
        {learning && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Stat label="Active learners, 14 days" value={learning.activeLearners14d} />
              <Stat label="Course enrollments" value={learning.enrollments} />
              <Stat label="Levels completed" value={`${learning.completedLevels} / ${learning.offeredLevels}`} />
              <Stat label="XP earned" value={learning.xpEarned} />
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              <Panel title="Learners by day">
                <Bars rows={learning.series} valueKey="learners" />
              </Panel>
              <Panel title="Completion">
                <div className="space-y-3 text-sm">
                  <p><span className="font-extrabold">{learning.startedWithProgress}</span> enrollments have a completed level</p>
                  <p><span className="font-extrabold">{learning.fullyCompleted}</span> enrollments finished every level</p>
                  <p><span className="font-extrabold">{learning.alphabetSessions}</span> alphabet practice records</p>
                  <p><span className="font-extrabold">{learning.readingSessions}</span> reading practice records</p>
                  <p>
                    Reading accuracy:{' '}
                    <span className="font-extrabold">
                      {learning.averageReadingAccuracy === null ? 'No scored reading yet' : `${learning.averageReadingAccuracy}%`}
                    </span>
                  </p>
                </div>
              </Panel>
            </div>
          </>
        )}
      </State>
    </section>
  );
}

export function AdminStudentAnalyticsPage() {
  const { data, isLoading, isError } = useAnalytics();
  const students = data?.students;
  return (
    <section className="space-y-6">
      <PageHeader title="Student Analytics" text="Everyone on Knowmili. Open a person to see their courses, clocks, and full study record." />
      <State isLoading={isLoading} isError={isError}>
        {students && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Stat label="All accounts" value={students.totalUsers} />
              <Stat label="Students" value={students.totalStudents} />
              <Stat label="Doing a course" value={students.studying ?? 0} />
              <Stat label="Not doing a course" value={students.notStudying ?? 0} />
            </div>
            <Panel title="All users">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-xs uppercase tracking-wide text-slate-400">
                    <tr>
                      <th className="py-2">Name</th>
                      <th>Role</th>
                      <th>Plan</th>
                      <th>Courses</th>
                      <th>Study time</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(students.roster ?? []).map((person) => (
                      <tr key={person.id} className="border-t border-slate-100">
                        <td className="py-2">
                          <Link to={`/admin/student/${person.id}`} className="font-extrabold text-slate-900 hover:underline">
                            {person.name}
                          </Link>
                          <p className="text-xs text-slate-400">{person.email}</p>
                        </td>
                        <td>{person.role}</td>
                        <td>{person.planId}</td>
                        <td>{person.courses}</td>
                        <td className="font-mono text-xs">{formatStudyTime(person.studyMs)}</td>
                        <td className="text-xs font-bold">{person.studying ? 'Doing a course' : 'No course'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
            <div className="grid gap-4 lg:grid-cols-3">
              <Panel title="Plans"><Bars rows={students.plans} valueKey="count" /></Panel>
              <Panel title="Streaks"><Bars rows={students.streaks} valueKey="count" /></Panel>
              <Panel title="Tracks"><Bars rows={students.tracks} valueKey="count" /></Panel>
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              <Panel title="New students, last 14 days">
                <Bars rows={students.signups} valueKey="count" />
              </Panel>
              <Panel title="No course started">
                {!students.atRisk.length ? (
                  <p className="text-sm text-slate-500">Every student has started a course or holds a streak.</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {students.atRisk.map((student) => (
                      <div key={student.id} className="flex items-center justify-between py-2 text-sm">
                        <span className="font-semibold text-slate-900">{student.name}</span>
                        <span className="text-xs text-slate-500">{student.planId} · {student.track || 'No track'}</span>
                      </div>
                    ))}
                  </div>
                )}
              </Panel>
            </div>
          </>
        )}
      </State>
    </section>
  );
}

export function AdminContentAnalyticsPage() {
  const { data, isLoading, isError } = useAnalytics();
  const content = data?.content;
  return (
    <section className="space-y-6">
      <PageHeader title="Content Analytics" text="Published lessons, exam questions, theory, and learning paths currently in the database." />
      <State isLoading={isLoading} isError={isError}>
        {content && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Stat label="Courses" value={content.courses} />
              <Stat label="Published exam levels" value={`${content.publishedExamLevels} / ${content.examLevels}`} />
              <Stat label="Exam questions" value={content.examQuestions} />
              <Stat label="Theory lessons" value={content.theoryLessons} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Stat label="Learning paths" value={content.learningPaths} />
              <Stat label="Path templates" value={content.pathTemplates} />
              <Stat label="Alphabet practices" value={content.alphabetPractices} />
              <Stat label="Reading practices" value={content.readingPractices} />
            </div>
            <Panel title="Exam levels">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-xs uppercase tracking-wide text-slate-400">
                    <tr>
                      <th className="py-2">Course</th>
                      <th>Level</th>
                      <th>Questions</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {content.levels.map((level) => (
                      <tr key={level.id} className="border-t border-slate-100">
                        <td className="py-2 font-semibold">{level.course}</td>
                        <td>{level.levelNumber}. {level.title}</td>
                        <td>{level.questions}</td>
                        <td>{level.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          </>
        )}
      </State>
    </section>
  );
}

export function AdminCourseAnalyticsPage() {
  const { data, isLoading, isError } = useAnalytics();
  const courses = data?.courses;
  return (
    <section className="space-y-6">
      <PageHeader title="Course Analytics" text="Learners, level completion, and successful payments for each published course." />
      <State isLoading={isLoading} isError={isError}>
        {courses && (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Stat label="Successful payments" value={courses.succeededPayments} />
              <Stat label="Payment total" value={money(courses.revenueUsd)} />
            </div>
            <Panel title="Courses">
              {!courses.rows.length ? (
                <p className="text-sm text-slate-500">No published courses yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="text-xs uppercase tracking-wide text-slate-400">
                      <tr>
                        <th className="py-2">Course</th>
                        <th>Learners</th>
                        <th>Levels</th>
                        <th>Completed</th>
                        <th>Questions</th>
                        <th>XP</th>
                        <th>Last activity</th>
                      </tr>
                    </thead>
                    <tbody>
                      {courses.rows.map((row) => (
                        <tr key={row.id} className="border-t border-slate-100">
                          <td className="py-2 font-semibold">{row.title}</td>
                          <td>{row.learners}</td>
                          <td>{row.publishedLevels}</td>
                          <td>{row.completedLevels}</td>
                          <td>{row.questions}</td>
                          <td>{row.xp}</td>
                          <td className="text-xs text-slate-500">{when(row.lastActivity)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>
            <Panel title="Recent payments">
              {!courses.payments.length ? (
                <p className="text-sm text-slate-500">No successful payments yet.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {courses.payments.map((payment) => (
                    <div key={payment.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                      <div>
                        <p className="font-semibold text-slate-900">{payment.label}</p>
                        <p className="text-xs text-slate-500">{payment.course || payment.billing}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-extrabold">{money(payment.amountUsd)}</p>
                        <p className="text-xs text-slate-400">{when(payment.createdAt)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          </>
        )}
      </State>
    </section>
  );
}
