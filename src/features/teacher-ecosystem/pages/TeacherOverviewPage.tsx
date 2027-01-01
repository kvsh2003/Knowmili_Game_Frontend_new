import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Calendar,
  CheckCircle2,
  ClipboardList,
  DollarSign,
  Kanban,
  LayoutGrid,
  MessageSquare,
  Plus,
  ShieldCheck,
  Star,
  TrendingUp,
  UserCheck,
  Users,
  Video,
  Wallet,
} from 'lucide-react';
import { GeminiIcon as Sparkles } from '@/components/ui/GeminiIcon';
import { ecoFetch } from '../api/ecosystemClient';
import { useTeacherPath } from '../teacherRoutePaths';
import {
  BarTrendChart,
  EmptyStateCard,
  KpiGridSkeleton,
  StatusBadge,
  formatMoney,
  useEcosystemToast,
} from '../components/EcosystemUiPrimitives';
import {
  TeacherWorkspaceBoard,
  type WorkspaceBoardItem,
} from '../components/TeacherWorkspaceBoard';

interface OverviewResponse {
  profile: {
    userId: string;
    fullName: string;
    professionalTitle: string;
    isVerified: boolean;
    verificationStatus: string;
    onboardingCompleted: boolean;
    onboardingStep: number;
  };
  kpis: {
    totalAssignedStudents: number;
    activeStudents: number;
    completedStudents: number;
    newHireRequests: number;
    todaysClasses: number;
    pendingAssignments: number;
    monthlyEarnings: number;
    availableBalance: number;
    currency: string;
    averageStudentPerformance: number;
    teacherRating: number;
    ratingCount: number;
  };
  widgets: {
    earningsChart: Array<{ month: string; net: number; gross: number }>;
    enrollmentTrends: Array<{ month: string; enrollments: number }>;
    upcomingClasses: Array<{
      id: string;
      title: string;
      courseTitle: string;
      classType: string;
      startTimeUtc: string;
      meetingProvider: string;
      meetingLink: string;
    }>;
    weeklyTeachingCalendar: Array<{
      id: string;
      title: string;
      startTimeUtc: string;
      classType: string;
    }>;
    recentMessages: Array<{
      conversationId: string;
      studentName: string;
      courseTitle: string;
      lastMessageText: string;
      unreadCount: number;
      lastMessageAt: string;
    }>;
    pendingHireRequests: Array<{
      id: string;
      studentName: string;
      courseTitle: string;
      packageName: string;
      learningGoals: string;
      createdAt: string;
    }>;
    studentPerformanceOverview: Array<{
      contractId: string;
      studentName: string;
      courseTitle: string;
      status: string;
      averageScore: number | null;
    }>;
    studentsNeedingAttention: Array<{
      contractId: string;
      studentName: string;
      courseTitle: string;
      averageScore: number | null;
      overdueCount: number;
    }>;
    upcomingExamDates: Array<{
      contractId: string;
      studentName: string;
      courseTitle: string;
      targetExamDate: string | null;
    }>;
    assignmentSubmissionSummary: {
      totalAssigned: number;
      submittedAwaitingReview: number;
      graded: number;
      returnedForCorrection: number;
      overdue: number;
    };
    recentActivityFeed: Array<{
      id: string;
      action: string;
      label: string;
      createdAt: string;
    }>;
    recommendations: Array<{
      title: string;
      detail: string;
      actionUrl: string;
    }>;
  };
}

export function TeacherOverviewPage() {
  const navigate = useNavigate();
  const { toTeacher } = useTeacherPath();
  const { pushToast } = useEcosystemToast();
  const [viewMode, setViewMode] = useState<'board' | 'analytics'>('board');
  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['eco-teacher-overview'],
    queryFn: () => ecoFetch<OverviewResponse>('/teacher-ecosystem/teacher/overview'),
    retry: 3,
    refetchOnWindowFocus: true,
    refetchInterval: (query) => (query.state.status === 'error' ? 3000 : false),
  });

  const widgets = useMemo(
    () => ({
      earningsChart: data?.widgets?.earningsChart ?? [],
      enrollmentTrends: data?.widgets?.enrollmentTrends ?? [],
      upcomingClasses: data?.widgets?.upcomingClasses ?? [],
      weeklyTeachingCalendar: data?.widgets?.weeklyTeachingCalendar ?? [],
      recentMessages: data?.widgets?.recentMessages ?? [],
      pendingHireRequests: data?.widgets?.pendingHireRequests ?? [],
      studentPerformanceOverview: data?.widgets?.studentPerformanceOverview ?? [],
      studentsNeedingAttention: data?.widgets?.studentsNeedingAttention ?? [],
      upcomingExamDates: data?.widgets?.upcomingExamDates ?? [],
      assignmentSubmissionSummary: data?.widgets?.assignmentSubmissionSummary ?? {
        totalAssigned: 0,
        submittedAwaitingReview: 0,
        graded: 0,
        returnedForCorrection: 0,
        overdue: 0,
      },
      recentActivityFeed: data?.widgets?.recentActivityFeed ?? [],
      recommendations: data?.widgets?.recommendations ?? [],
    }),
    [data?.widgets],
  );
  const firstName = (data?.profile?.fullName || 'Sensei').split(' ')[0] || 'Sensei';

  const boardItems = useMemo<WorkspaceBoardItem[]>(() => {
    const out: WorkspaceBoardItem[] = [];
    const toInit = (name: string) =>
      name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() ?? '')
        .join('') || 'ST';

    widgets.pendingHireRequests.forEach((req) => {
      out.push({
        id: `hire-${req.id}`,
        column: 'todo',
        tags: [
          { label: 'Hire Request', tone: 'blue' },
          { label: req.courseTitle || 'Course', tone: 'purple' },
        ],
        title: `${req.studentName} — ${req.packageName}`,
        description: req.learningGoals || 'New student request waiting for your review and schedule approval.',
        progress: 15,
        attachmentsCount: 1,
        commentsCount: 1,
        avatars: [toInit(req.studentName)],
        to: toTeacher('hire-requests'),
      });
    });

    widgets.upcomingClasses.forEach((cls) => {
      out.push({
        id: `class-${cls.id}`,
        column: 'in_progress',
        tags: [
          { label: 'Live Class', tone: 'green' },
          { label: cls.classType || 'Session', tone: 'mint' },
        ],
        title: cls.title,
        description: `${cls.courseTitle} • Scheduled ${new Date(cls.startTimeUtc).toLocaleString()}`,
        progress: 55,
        attachmentsCount: 2,
        commentsCount: 1,
        avatars: [toInit(firstName), 'CL'],
        to: toTeacher('live-classes'),
      });
    });

    widgets.studentsNeedingAttention.forEach((st) => {
      out.push({
        id: `attn-${st.contractId}`,
        column: 'review',
        tags: [
          { label: 'Review', tone: 'pink' },
          { label: st.courseTitle || 'Student', tone: 'amber' },
        ],
        title: `Follow up with ${st.studentName}`,
        description: `${st.overdueCount} overdue task(s) • Current average score ${st.averageScore ?? 'N/A'}%`,
        progress: Math.max(20, st.averageScore ?? 40),
        attachmentsCount: st.overdueCount,
        commentsCount: 2,
        avatars: [toInit(st.studentName)],
        to: toTeacher(`students/${st.contractId}`),
      });
    });

    widgets.studentPerformanceOverview.forEach((st) => {
      const done = st.status === 'COMPLETED';
      out.push({
        id: `perf-${st.contractId}`,
        column: done ? 'completed' : 'in_progress',
        tags: [
          { label: done ? 'Completed' : 'Active Student', tone: done ? 'blue' : 'green' },
          { label: st.courseTitle || 'Track', tone: 'purple' },
        ],
        title: st.studentName,
        description: `${st.courseTitle} • Ongoing guided study & exam preparation workspace.`,
        progress: done ? 100 : Math.max(35, st.averageScore ?? 65),
        attachmentsCount: 3,
        commentsCount: 2,
        avatars: [toInit(st.studentName), toInit(firstName)],
        to: toTeacher(`students/${st.contractId}`),
      });
    });

    if (out.length === 0) {
      out.push(
        {
          id: 'starter-course',
          column: 'todo',
          tags: [{ label: 'Setup', tone: 'blue' }],
          title: 'Configure Your Teaching Courses',
          description: 'Select the JLPT, JFT-Basic, or SSW tracks you want to teach students.',
          progress: 20,
          attachmentsCount: 1,
          commentsCount: 0,
          avatars: [toInit(firstName)],
          to: toTeacher('courses'),
        },
        {
          id: 'starter-packages',
          column: 'in_progress',
          tags: [
            { label: 'Packages', tone: 'green' },
            { label: 'Pricing', tone: 'mint' },
          ],
          title: 'Publish 1-on-1 & Group Packages',
          description: 'Set hourly rates, session bundles, and trial availability for learners.',
          progress: 50,
          attachmentsCount: 2,
          commentsCount: 1,
          avatars: [toInit(firstName)],
          to: toTeacher('packages'),
        },
        {
          id: 'starter-exams',
          column: 'review',
          tags: [{ label: 'Assessments', tone: 'pink' }],
          title: 'Build Practice Exams & Theory Notes',
          description: 'Create custom mock papers and grammar notes for your enrolled students.',
          progress: 70,
          attachmentsCount: 3,
          commentsCount: 1,
          avatars: [toInit(firstName)],
          to: toTeacher('exams'),
        },
        {
          id: 'starter-profile',
          column: 'completed',
          tags: [{ label: 'Profile', tone: 'purple' }],
          title: 'Public Educator Profile Live',
          description: 'Preview how global learners discover and book your classes.',
          progress: 100,
          attachmentsCount: 1,
          commentsCount: 2,
          avatars: [toInit(firstName)],
          to: toTeacher('about-me'),
        },
      );
    }

    return out;
  }, [
    firstName,
    toTeacher,
    widgets.pendingHireRequests,
    widgets.studentPerformanceOverview,
    widgets.studentsNeedingAttention,
    widgets.upcomingClasses,
  ]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <KpiGridSkeleton count={10} />
      </div>
    );
  }

  if (isError || !data?.profile || !data.kpis || !data.widgets) {
    return (
      <div className="rounded-3xl border border-slate-200/80 bg-white p-8 text-center shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h1 className="text-xl font-black text-slate-900 dark:text-white">Overview could not load</h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          {error instanceof Error ? error.message : 'The teacher overview request did not return dashboard data.'}
        </p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="mt-5 inline-flex items-center rounded-full bg-black px-4 py-2.5 text-xs font-extrabold text-[#ADFF2F] hover:bg-neutral-800"
        >
          {isFetching ? 'Retrying…' : 'Retry overview'}
        </button>
      </div>
    );
  }

  const { profile, kpis } = data;

  const kpiCards = [
    {
      label: 'Total Assigned Students',
      value: kpis.totalAssignedStudents,
      Icon: Users,
      accent: 'bg-[#DBEAFE] text-[#1D4ED8]',
      to: toTeacher('students'),
    },
    {
      label: 'Active Students',
      value: kpis.activeStudents,
      Icon: CheckCircle2,
      accent: 'bg-[#DCFCE7] text-[#15803D]',
      to: toTeacher('students?status=ACTIVE'),
    },
    {
      label: 'Completed Students',
      value: kpis.completedStudents,
      Icon: Award,
      accent: 'bg-[#CCFBF1] text-[#0F766E]',
      to: toTeacher('students?status=COMPLETED'),
    },
    {
      label: 'New Hire Requests',
      value: kpis.newHireRequests,
      Icon: UserCheck,
      accent: 'bg-[#EDE9FE] text-[#6D28D2]',
      to: toTeacher('hire-requests'),
    },
    {
      label: "Today's Classes",
      value: kpis.todaysClasses,
      Icon: Video,
      accent: 'bg-[#FCE7F3] text-[#BE185D]',
      to: toTeacher('live-classes'),
    },
    {
      label: 'Pending Assignments',
      value: kpis.pendingAssignments,
      Icon: ClipboardList,
      accent: 'bg-[#FEF3C7] text-[#B45309]',
      to: toTeacher('assignments'),
    },
    {
      label: 'Monthly Earnings',
      value: formatMoney(kpis.monthlyEarnings, kpis.currency),
      Icon: DollarSign,
      accent: 'bg-[#DCFCE7] text-[#15803D]',
      to: toTeacher('earnings'),
    },
    {
      label: 'Available Balance',
      value: formatMoney(kpis.availableBalance, kpis.currency),
      Icon: Wallet,
      accent: 'bg-[#DBEAFE] text-[#1D4ED8]',
      to: toTeacher('withdrawals'),
    },
    {
      label: 'Avg Student Performance',
      value: `${kpis.averageStudentPerformance}%`,
      Icon: TrendingUp,
      accent: 'bg-[#EDE9FE] text-[#6D28D2]',
      to: toTeacher('analytics'),
    },
    {
      label: 'Teacher Rating',
      value: kpis.ratingCount > 0 ? `${Number(kpis.teacherRating || 0).toFixed(1)} ★` : 'New',
      Icon: Star,
      accent: 'bg-[#FEF3C7] text-[#B45309]',
      to: toTeacher('reviews'),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Tactile Workspace Header (Clean Image 1 Aesthetic — No Mascot GIF) */}
      <div className="ts-tactile-card flex flex-col justify-between gap-4 rounded-[24px] border border-black/[0.05] bg-white p-6 lg:flex-row lg:items-center dark:border-white/10 dark:bg-[#1b1f27]">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EDE9FE] px-3 py-1 text-[11px] font-bold text-[#6D28D2]">
              <Sparkles className="h-3 w-3" />
              Educator Studio
            </span>
            <StatusBadge status={profile.isVerified ? 'VERIFIED' : profile.verificationStatus} />
          </div>
          <h1 className="mt-2 text-2xl font-black tracking-tight text-[#111111] sm:text-[26px] dark:text-white">
            Welcome back, {firstName}
          </h1>
          <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
            {profile.professionalTitle ||
              'Drag cards across your workflow board, manage live classes, and monitor student mastery.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Board / Analytics Switcher Pill */}
          <div className="inline-flex items-center gap-1 rounded-full bg-[#F1F2F6] p-1 dark:bg-white/10">
            <button
              type="button"
              onClick={() => setViewMode('board')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                viewMode === 'board'
                  ? 'bg-white text-[#111111] shadow-xs dark:bg-[#2a303d] dark:text-white'
                  : 'text-neutral-500 hover:text-[#111111]'
              }`}
            >
              <Kanban className="h-3.5 w-3.5" />
              Board
            </button>
            <button
              type="button"
              onClick={() => setViewMode('analytics')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                viewMode === 'analytics'
                  ? 'bg-white text-[#111111] shadow-xs dark:bg-[#2a303d] dark:text-white'
                  : 'text-neutral-500 hover:text-[#111111]'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Analytics
            </button>
          </div>

          {!profile.onboardingCompleted && (
            <Link
              to={toTeacher('onboarding')}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#EDE9FE] px-4 py-2 text-xs font-bold text-[#6D28D2] hover:bg-[#DDD6FE]"
            >
              <ShieldCheck className="h-4 w-4" />
              Resume Setup ({profile.onboardingStep}/7)
            </Link>
          )}
          <Link
            to={toTeacher('live-classes')}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#111111] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-neutral-800 dark:bg-white dark:text-[#111111]"
          >
            <Plus className="h-3.5 w-3.5" />
            Schedule Class
          </Link>
          <Link
            to={`/teachers/${profile.userId}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-4 py-2 text-xs font-bold text-[#111111] hover:bg-[#F1F2F6] dark:border-white/10 dark:bg-[#232833] dark:text-white"
          >
            Public Profile
          </Link>
        </div>
      </div>

      {/* 10 Tactile KPI Cards */}
      <div className="grid gap-3.5 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
        {kpiCards.map((kpi) => {
          const Icon = kpi.Icon;
          return (
            <Link
              key={kpi.label}
              to={kpi.to}
              className="ts-tactile-card group flex flex-col justify-between rounded-[22px] border border-black/[0.05] bg-white p-4 dark:border-white/10 dark:bg-[#1b1f27]"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400">
                  {kpi.label}
                </span>
                <span className={`flex h-8 w-8 items-center justify-center rounded-xl ${kpi.accent}`}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 text-2xl font-black tracking-tight text-[#111111] dark:text-white">
                {kpi.value}
              </p>
            </Link>
          );
        })}
      </div>

      {/* Interactive Drag-and-Drop Teaching Workflow Board (Exact Image 1 Experience) */}
      {viewMode === 'board' && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold text-[#111111] dark:text-white">
                Interactive Teaching Workflow Board
              </h2>
              <p className="text-xs text-neutral-500">
                Drag and drop any card between columns to organize your daily teaching workflow.
              </p>
            </div>
          </div>
          <TeacherWorkspaceBoard
            storageKey={`knowmili_teacher_overview_board_${profile.userId}`}
            initialItems={boardItems}
            onCardMoved={(item, col) =>
              pushToast({
                title: `Moved "${item.title}"`,
                description: `Column updated to ${col.replace('_', ' ')}`,
                tone: 'info',
              })
            }
          />
        </section>
      )}

      {/* Personalized Teacher Recommendations */}
      {widgets.recommendations.length > 0 && (
        <div className="grid gap-3 md:grid-cols-2">
          {widgets.recommendations.map((rec) => (
            <div
              key={rec.title}
              className="flex items-center justify-between gap-4 rounded-2xl border border-lime-300/70 bg-[#F6FDE8] p-4 dark:border-emerald-800/60 dark:bg-emerald-950/30"
            >
              <div>
                <p className="text-xs font-extrabold text-slate-900 dark:text-white">{rec.title}</p>
                <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                  {rec.detail}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  void navigate(
                    rec.actionUrl.startsWith('/teacher') ? toTeacher(rec.actionUrl) : rec.actionUrl,
                  )
                }
                className="shrink-0 rounded-full bg-black px-3.5 py-1.5 text-[11px] font-extrabold text-[#ADFF2F] dark:bg-[#ADFF2F] dark:text-black"
              >
                Open
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Charts Row: Earnings Analytics & Student Enrollment Trends */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-3xl border border-slate-200/80 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-extrabold">Earnings Analytics</h2>
              <p className="text-xs text-slate-500">Monthly net earnings from verified payments</p>
            </div>
            <Link
              to={toTeacher('earnings')}
              className="text-xs font-bold text-emerald-700 hover:underline dark:text-[#ADFF2F]"
            >
              Full Ledger →
            </Link>
          </div>
          <BarTrendChart
            data={widgets.earningsChart.map((m) => ({ label: m.month, value: m.net }))}
            unitPrefix={kpis.currency === 'USD' ? '$' : '¥'}
            emptyLabel="Earnings chart populates automatically when student payments settle"
          />
        </div>

        <div className="rounded-3xl border border-slate-200/80 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-extrabold">Student Enrollment Trends</h2>
              <p className="text-xs text-slate-500">New personal teaching contracts per month</p>
            </div>
            <Link
              to={toTeacher('students')}
              className="text-xs font-bold text-emerald-700 hover:underline dark:text-[#ADFF2F]"
            >
              My Students →
            </Link>
          </div>
          <BarTrendChart
            data={widgets.enrollmentTrends.map((m) => ({ label: m.month, value: m.enrollments }))}
            emptyLabel="No enrolled student contracts recorded yet"
          />
        </div>
      </div>

      {/* Middle Trio: Pending Hire Requests, Upcoming Classes, Recent Messages */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Pending Hire Requests */}
        <div className="rounded-3xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-extrabold">Pending Hire Requests</h2>
            <Link to={toTeacher('hire-requests')} className="text-xs font-bold text-emerald-700 dark:text-[#ADFF2F]">
              View All
            </Link>
          </div>
          {widgets.pendingHireRequests.length === 0 ? (
            <EmptyStateCard
              title="No pending requests"
              description="Incoming student requests for your courses appear here."
              mascot="/images_hero/sitting_waving.png"
            />
          ) : (
            <div className="space-y-2.5">
              {widgets.pendingHireRequests.map((req) => (
                <Link
                  key={req.id}
                  to={toTeacher('hire-requests')}
                  className="block rounded-2xl border border-slate-100 bg-slate-50/70 p-3 hover:border-lime-300 dark:border-slate-800 dark:bg-slate-800/50"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold">{req.studentName}</span>
                    <span className="rounded-full bg-[#ADFF2F] px-2 py-0.5 text-[10px] font-black text-black">
                      {req.courseTitle}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    {req.packageName}
                  </p>
                  <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-400">
                    {req.learningGoals}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Upcoming Classes & Weekly Schedule */}
        <div className="rounded-3xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-extrabold">Upcoming Classes</h2>
            <Link to={toTeacher('live-classes')} className="text-xs font-bold text-emerald-700 dark:text-[#ADFF2F]">
              Schedule
            </Link>
          </div>
          {widgets.upcomingClasses.length === 0 ? (
            <EmptyStateCard
              title="No upcoming classes"
              description="Schedule 1-on-1 or group classes with your assigned students."
              actionLabel="Schedule Class"
              onAction={() => void navigate(toTeacher('live-classes'))}
            />
          ) : (
            <div className="space-y-2.5">
              {widgets.upcomingClasses.slice(0, 4).map((cls) => (
                <div
                  key={cls.id}
                  className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs font-extrabold">{cls.title}</p>
                    <span className="text-[10px] font-bold text-emerald-600">
                      {cls.meetingProvider}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {cls.courseTitle} • {new Date(cls.startTimeUtc).toLocaleString()}
                  </p>
                  {cls.meetingLink && (
                    <a
                      href={cls.meetingLink}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-flex items-center gap-1 rounded-full bg-black px-3 py-1 text-[10px] font-extrabold text-[#ADFF2F]"
                    >
                      Start / Join <ArrowRight className="h-3 w-3" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Messages */}
        <div className="rounded-3xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-extrabold">Recent Messages</h2>
            <Link to={toTeacher('messages')} className="text-xs font-bold text-emerald-700 dark:text-[#ADFF2F]">
              Open Chat
            </Link>
          </div>
          {widgets.recentMessages.length === 0 ? (
            <EmptyStateCard
              title="No conversations yet"
              description="Course conversations open automatically when contracts become active."
              mascot="/images_hero/greeting.png"
            />
          ) : (
            <div className="space-y-2.5">
              {widgets.recentMessages.map((msg) => (
                <Link
                  key={msg.conversationId}
                  to={toTeacher(`messages?c=${msg.conversationId}`)}
                  className="flex items-start justify-between gap-2 rounded-2xl border border-slate-100 p-3 hover:bg-[#F6FDE8]/60 dark:border-slate-800 dark:hover:bg-slate-800"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <MessageSquare className="h-3.5 w-3.5 text-emerald-600" />
                      <span className="truncate text-xs font-extrabold">{msg.studentName}</span>
                    </div>
                    <p className="text-[10px] font-bold text-slate-400">{msg.courseTitle}</p>
                    <p className="mt-1 truncate text-xs text-slate-600 dark:text-slate-300">
                      {msg.lastMessageText}
                    </p>
                  </div>
                  {msg.unreadCount > 0 && (
                    <span className="rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-black text-white">
                      {msg.unreadCount}
                    </span>
                  )}
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Grid: Students Requiring Attention, Assignment Summary, Upcoming Exams & Activity */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Students Requiring Attention */}
        <div className="rounded-3xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-500" />
            <h2 className="text-sm font-extrabold">Students Requiring Attention</h2>
          </div>
          {widgets.studentsNeedingAttention.length === 0 ? (
            <p className="rounded-2xl bg-emerald-50/70 p-4 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300">
              All active students are currently on track with no overdue assignments or low averages.
            </p>
          ) : (
            <div className="space-y-2">
              {widgets.studentsNeedingAttention.map((st) => (
                <Link
                  key={st.contractId}
                  to={toTeacher(`students/${st.contractId}`)}
                  className="flex items-center justify-between rounded-2xl border border-rose-100 bg-rose-50/40 p-3 dark:border-rose-900/40 dark:bg-rose-950/20"
                >
                  <div>
                    <p className="text-xs font-extrabold">{st.studentName}</p>
                    <p className="text-[11px] text-slate-500">{st.courseTitle}</p>
                  </div>
                  <div className="text-right">
                    {st.averageScore !== null && (
                      <span className="block text-xs font-black text-rose-600">
                        {st.averageScore}% avg
                      </span>
                    )}
                    {st.overdueCount > 0 && (
                      <span className="text-[10px] font-bold text-rose-500">
                        {st.overdueCount} overdue
                      </span>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Assignment Submission Summary & Upcoming Exam Dates */}
        <div className="rounded-3xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-3 text-sm font-extrabold">Assignment & Target Exam Summary</h2>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-slate-50 p-3 dark:bg-slate-800">
              <span className="text-[10px] font-bold text-slate-500">Awaiting Grading</span>
              <p className="mt-1 text-xl font-black">
                {widgets.assignmentSubmissionSummary.submittedAwaitingReview}
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-3 dark:bg-slate-800">
              <span className="text-[10px] font-bold text-slate-500">Graded</span>
              <p className="mt-1 text-xl font-black text-emerald-600">
                {widgets.assignmentSubmissionSummary.graded}
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-3 dark:bg-slate-800">
              <span className="text-[10px] font-bold text-slate-500">Returned</span>
              <p className="mt-1 text-xl font-black text-amber-600">
                {widgets.assignmentSubmissionSummary.returnedForCorrection}
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-3 dark:bg-slate-800">
              <span className="text-[10px] font-bold text-slate-500">Overdue</span>
              <p className="mt-1 text-xl font-black text-rose-600">
                {widgets.assignmentSubmissionSummary.overdue}
              </p>
            </div>
          </div>

          <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-extrabold">
              <Calendar className="h-3.5 w-3.5 text-emerald-600" />
              Upcoming Student Exam Targets
            </p>
            {widgets.upcomingExamDates.length === 0 ? (
              <p className="text-xs text-slate-400">No target examination dates set yet.</p>
            ) : (
              <div className="space-y-1.5">
                {widgets.upcomingExamDates.map((ex) => (
                  <Link
                    key={ex.contractId}
                    to={toTeacher(`students/${ex.contractId}`)}
                    className="flex items-center justify-between text-xs hover:underline"
                  >
                    <span className="font-bold">
                      {ex.studentName} ({ex.courseTitle})
                    </span>
                    <span className="text-slate-500">
                      {ex.targetExamDate ? new Date(ex.targetExamDate).toLocaleDateString() : ''}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Recent Activity Feed */}
        <div className="rounded-3xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-3 text-sm font-extrabold">Recent Workspace Activity</h2>
          {widgets.recentActivityFeed.length === 0 ? (
            <p className="text-xs text-slate-400">
              Your recent actions across classes, plans, and verifications will appear here.
            </p>
          ) : (
            <div className="space-y-2.5">
              {widgets.recentActivityFeed.slice(0, 6).map((act) => (
                <div
                  key={act.id}
                  className="flex items-center justify-between border-b border-slate-100 pb-2 text-xs last:border-none dark:border-slate-800"
                >
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {act.label.replace(/_/g, ' ')}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {act.createdAt ? new Date(act.createdAt).toLocaleDateString() : ''}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
