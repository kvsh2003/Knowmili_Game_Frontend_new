import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Ban,
  Bell,
  CheckCheck,
  Download,
  Flag,
  Megaphone,
  Printer,
  Send,
  ShieldCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { GeminiIcon as Sparkles } from '@/components/ui/GeminiIcon';
import { ecoFetch, useEcosystemRealtime } from '../api/ecosystemClient';
import { useTeacherPath } from '../teacherRoutePaths';
import {
  BarTrendChart,
  EmptyStateCard,
  ModalShell,
  StatusBadge,
  useEcosystemToast,
} from '../components/EcosystemUiPrimitives';

// ============================================================================
// 18. STUDENT PERFORMANCE & ANALYTICS (/teacher/analytics & /teacher/reports)
// ============================================================================

export function TeacherAnalyticsPage() {
  const { toTeacher } = useTeacherPath();
  const [courseFilter, setCourseFilter] = useState('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const { data: courses } = useQuery({
    queryKey: ['eco-release-courses'],
    queryFn: () =>
      ecoFetch<Array<{ courseId: string; title: string }>>('/teacher-ecosystem/courses'),
  });

  const { data, isLoading } = useQuery({
    queryKey: ['eco-analytics', courseFilter, fromDate, toDate],
    queryFn: () => {
      const qs = new URLSearchParams();
      if (courseFilter !== 'ALL') qs.set('courseId', courseFilter);
      if (fromDate) qs.set('from', fromDate);
      if (toDate) qs.set('to', toDate);
      return ecoFetch<{
        hasData: boolean;
        summary: {
          totalContracts: number;
          studentRetentionRate: number | null;
          courseCompletionRate: number | null;
          attendanceRate: number | null;
          assignmentCompletionRate: number | null;
          teacherWorkload: {
            scheduledClassesCount: number;
            completedClassesCount: number;
            pendingGradingCount: number;
            activePlansCount: number;
          };
        };
        studentComparison: Array<{
          contractId: string;
          studentName: string;
          courseTitle: string;
          examAverage: number | null;
          assignmentAverage: number | null;
          attendanceRate: number | null;
          status: string;
        }>;
        coursePerformance: Array<{
          courseId: string;
          courseTitle: string;
          studentCount: number;
          averageScore: number | null;
        }>;
        examScoreTrends: Array<{
          attemptId: string;
          studentName: string;
          percentage: number;
          date: string;
        }>;
        weakTopics: Array<{
          topic: string;
          attempts: number;
          wrongCount: number;
          errorRatePercent: number;
        }>;
        activityHeatmap: Array<{ day: string; count: number }>;
      }>(`/teacher-ecosystem/teacher/analytics?${qs.toString()}`);
    },
  });

  const exportAnalyticsCsv = () => {
    const rows = data?.studentComparison ?? [];
    const header = 'Student,Course,Status,ExamAverage%,AssignmentAverage%,AttendanceRate%';
    const lines = rows.map((r) =>
      [
        `"${r.studentName}"`,
        `"${r.courseTitle}"`,
        r.status,
        r.examAverage ?? '',
        r.assignmentAverage ?? '',
        r.attendanceRate ?? '',
      ].join(','),
    );
    const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'knowmili-student-analytics.csv';
    a.click();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black">Student Performance & Real-Data Analytics</h1>
          <p className="text-xs text-slate-500">
            100% real academic metrics computed from recorded exams, assignments, attendance, and
            tasks.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportAnalyticsCsv}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-extrabold dark:border-slate-700 dark:bg-slate-900"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-full bg-black px-4 py-2 text-xs font-extrabold text-[#ADFF2F]"
          >
            <Printer className="h-3.5 w-3.5" />
            Print Report
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="ts-tactile-card grid gap-3 rounded-3xl border border-slate-200 bg-white p-4 sm:grid-cols-3 dark:border-slate-800 dark:bg-slate-900">
        <select
          value={courseFilter}
          onChange={(e) => setCourseFilter(e.target.value)}
          className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="ALL">All Courses</option>
          {(courses ?? []).map((c) => (
            <option key={c.courseId} value={c.courseId}>
              {c.title}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
          aria-label="From date"
          className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
        />
        <input
          type="date"
          value={toDate}
          onChange={(e) => setToDate(e.target.value)}
          aria-label="To date"
          className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
        />
      </div>

      {isLoading || !data ? (
        <div className="ts-tactile-card h-48 animate-pulse rounded-3xl bg-white dark:bg-slate-900" />
      ) : !data.hasData ? (
        <EmptyStateCard
          title="No student performance data recorded yet"
          description="Analytics strictly reflect real verified student contracts, exam scores, attendance, and graded assignments without invented numbers."
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="ts-tactile-card rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <span className="text-[11px] font-bold text-slate-500">Student Retention</span>
              <p className="mt-2 text-2xl font-black">
                {data.summary.studentRetentionRate !== null
                  ? `${data.summary.studentRetentionRate}%`
                  : '—'}
              </p>
            </div>
            <div className="ts-tactile-card rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <span className="text-[11px] font-bold text-slate-500">Course Completion Rate</span>
              <p className="mt-2 text-2xl font-black">
                {data.summary.courseCompletionRate !== null
                  ? `${data.summary.courseCompletionRate}%`
                  : '—'}
              </p>
            </div>
            <div className="ts-tactile-card rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <span className="text-[11px] font-bold text-slate-500">Attendance Rate</span>
              <p className="mt-2 text-2xl font-black">
                {data.summary.attendanceRate !== null ? `${data.summary.attendanceRate}%` : '—'}
              </p>
            </div>
            <div className="ts-tactile-card rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <span className="text-[11px] font-bold text-slate-500">Assignment Completion</span>
              <p className="mt-2 text-2xl font-black">
                {data.summary.assignmentCompletionRate !== null
                  ? `${data.summary.assignmentCompletionRate}%`
                  : '—'}
              </p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="ts-tactile-card rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-sm font-extrabold">Examination Score Trends</h2>
              <BarTrendChart
                data={data.examScoreTrends.map((t) => ({
                  label: `${t.studentName.split(' ')[0]} (${t.date.slice(5)})`,
                  value: t.percentage,
                }))}
                unitSuffix="%"
                emptyLabel="No exam score trend points recorded yet"
              />
            </div>

            <div className="ts-tactile-card rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-sm font-extrabold">Detected Weak Topics Across Cohort</h2>
              {data.weakTopics.length === 0 ? (
                <p className="mt-4 text-xs text-slate-400">No weak topic clusters detected yet.</p>
              ) : (
                <div className="mt-4 space-y-2">
                  {data.weakTopics.slice(0, 6).map((wt) => (
                    <div
                      key={wt.topic}
                      className="flex items-center justify-between rounded-2xl bg-rose-50/70 p-3 text-xs dark:bg-rose-950/30"
                    >
                      <span className="font-bold">{wt.topic}</span>
                      <span className="font-black text-rose-600">
                        {wt.errorRatePercent}% error ({wt.wrongCount}/{wt.attempts})
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Student Comparison Table */}
          <div className="ts-tactile-card overflow-x-auto rounded-3xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50 text-[11px] font-extrabold text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-800/50">
                <tr>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Course</th>
                  <th className="px-4 py-3">Exam Avg</th>
                  <th className="px-4 py-3">Assignment Avg</th>
                  <th className="px-4 py-3">Attendance</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.studentComparison.map((row) => (
                  <tr key={row.contractId}>
                    <td className="px-4 py-3 font-extrabold">
                      <Link
                        to={toTeacher(`students/${row.contractId}`)}
                        className="hover:underline"
                      >
                        {row.studentName}
                      </Link>
                    </td>
                    <td className="px-4 py-3">{row.courseTitle}</td>
                    <td className="px-4 py-3 font-bold">
                      {row.examAverage !== null ? `${row.examAverage}%` : '—'}
                    </td>
                    <td className="px-4 py-3 font-bold">
                      {row.assignmentAverage !== null ? `${row.assignmentAverage}%` : '—'}
                    </td>
                    <td className="px-4 py-3 font-bold">
                      {row.attendanceRate !== null ? `${row.attendanceRate}%` : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={row.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

export function TeacherProgressReportsPage() {
  const { toTeacher } = useTeacherPath();
  const { data, isLoading } = useQuery({
    queryKey: ['eco-progress-reports'],
    queryFn: () =>
      ecoFetch<{
        reports: Array<{
          id: string;
          contractId: string;
          studentName: string;
          courseTitle: string;
          title: string;
          summary: string;
          estimatedReadinessPercent: number | null;
          createdAt: string;
        }>;
      }>('/teacher-ecosystem/teacher/reports'),
  });

  const reports = data?.reports ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black">Published Progress Reports</h1>
        <p className="text-xs text-slate-500">
          Central archive of academic evaluations shared with your assigned students.
        </p>
      </div>
      {isLoading ? (
        <div className="ts-tactile-card h-48 animate-pulse rounded-3xl bg-white dark:bg-slate-900" />
      ) : reports.length === 0 ? (
        <EmptyStateCard
          title="No progress reports published yet"
          description="Open any student's workspace → Reports tab to author and publish a milestone evaluation."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {reports.map((r) => (
            <div
              key={r.id}
              className="ts-tactile-card rounded-3xl border border-slate-200 bg-white p-5 text-xs dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-emerald-700">
                  {r.studentName} • {r.courseTitle}
                </span>
                {r.estimatedReadinessPercent !== null && (
                  <span className="rounded-full bg-[#F6FDE8] px-2.5 py-0.5 text-[10px] font-extrabold text-[#2E7D1B]">
                    Est. Readiness: {r.estimatedReadinessPercent}%
                  </span>
                )}
              </div>
              <h2 className="mt-1.5 text-base font-extrabold">{r.title}</h2>
              <p className="mt-1.5 text-slate-600 dark:text-slate-300">{r.summary}</p>
              <Link
                to={toTeacher(`students/${r.contractId}`)}
                className="mt-3 inline-block font-extrabold text-black underline dark:text-[#ADFF2F]"
              >
                Open Student Workspace →
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 19. AI LEARNING ASSISTANT (/teacher/ai-assistant — TEACHER APPROVAL GATED)
// ============================================================================

export function TeacherAiAssistantPage() {
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { pushToast } = useEcosystemToast();

  const [task, setTask] = useState('STUDENT_SUMMARY');
  const [contractId, setContractId] = useState(searchParams.get('contractId') || '');
  const [courseId, setCourseId] = useState('JLPT_N5');
  const [topic, setTopic] = useState('Te-form & Conditional Grammar');
  const [teacherContext, setTeacherContext] = useState('');
  const [draftResult, setDraftResult] = useState<Record<string, unknown> | null>(null);
  const [editablePlanTitle, setEditablePlanTitle] = useState('');
  const [editableSummary, setEditableSummary] = useState('');

  const { data: aiStatus } = useQuery({
    queryKey: ['eco-ai-status'],
    queryFn: () =>
      ecoFetch<{
        providerConfigured: boolean;
        mode: string;
        model: string;
        privacyProtection: string;
      }>('/teacher-ecosystem/teacher/ai/status'),
  });

  const { data: studentsData } = useQuery({
    queryKey: ['eco-teacher-students-dropdown'],
    queryFn: () =>
      ecoFetch<{
        students: Array<{
          contractId: string;
          courseId: string;
          courseTitle: string;
          student: { displayName: string };
        }>;
      }>('/teacher-ecosystem/teacher/students'),
  });

  const generateMutation = useMutation({
    mutationFn: () =>
      ecoFetch<Record<string, unknown>>('/teacher-ecosystem/teacher/ai/assist', {
        method: 'POST',
        body: JSON.stringify({
          task,
          contractId: contractId || undefined,
          courseId,
          topic,
          teacherContext,
        }),
      }),
    onSuccess: (res) => {
      setDraftResult(res);
      const lp = res.draftLearningPlan as { title?: string } | undefined;
      setEditablePlanTitle(lp?.title ?? 'Personalized Study Roadmap');
      setEditableSummary(String(res.narrativeSummary ?? ''));
    },
  });

  const approvePlanMutation = useMutation({
    mutationFn: () => {
      const lp = (draftResult?.draftLearningPlan as Record<string, unknown>) ?? {};
      return ecoFetch('/teacher-ecosystem/teacher/learning-plans', {
        method: 'POST',
        body: JSON.stringify({
          contractId: contractId || undefined,
          isTemplate: !contractId,
          courseId,
          title: editablePlanTitle,
          description: editableSummary,
          objectives: lp.objectives ?? [],
          status: 'ACTIVE',
        }),
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-learning-plans'] });
      pushToast({
        title: 'Teacher-approved Learning Plan published!',
        tone: 'success',
      });
    },
  });

  const approveQuestionsMutation = useMutation({
    mutationFn: () => {
      const qs =
        (draftResult?.draftQuestions as Array<Record<string, unknown>> | undefined) ?? [];
      return ecoFetch('/teacher-ecosystem/teacher/questions/import', {
        method: 'POST',
        body: JSON.stringify({ questions: qs }),
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-questions'] });
      pushToast({
        title: 'Approved draft questions added to Question Bank!',
        tone: 'success',
      });
    },
  });

  return (
    <div className="space-y-6">
      <div className="ts-tactile-card rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ADFF2F] px-3 py-1 text-[11px] font-black text-black">
              <Sparkles className="h-3.5 w-3.5" />
              AI Teaching Co-Pilot
            </span>
            <h1 className="mt-2 text-2xl font-black">AI Learning Assistant</h1>
            <p className="text-xs text-slate-500">
              All generated recommendations are editable drafts. Explicit teacher approval is
              required before publishing to students.
            </p>
          </div>
          <div className="rounded-2xl border border-emerald-200 bg-[#F6FDE8] px-4 py-2.5 text-xs dark:border-emerald-800 dark:bg-emerald-950/40">
            <p className="flex items-center gap-1.5 font-extrabold text-[#2E7D1B] dark:text-[#ADFF2F]">
              <ShieldCheck className="h-4 w-4" />
              Engine: {aiStatus?.mode?.replace(/_/g, ' ') ?? 'RULE BASED ENGINE'}
            </p>
            <p className="mt-0.5 text-[10px] text-slate-600 dark:text-slate-300">
              {aiStatus?.privacyProtection}
            </p>
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <label className="block text-xs font-bold">
            Assistance Mode
            <select
              value={task}
              onChange={(e) => setTask(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="STUDENT_SUMMARY">Summarize Student Performance & Weaknesses</option>
              <option value="DRAFT_LEARNING_PLAN">Generate Draft Learning Plan & Daily Tasks</option>
              <option value="DRAFT_PRACTICE_QUESTIONS">Draft Practice Questions</option>
              <option value="DRAFT_PROGRESS_REPORT">Generate Draft Progress Report</option>
            </select>
          </label>
          <label className="block text-xs font-bold">
            Student Contract (Optional — Anonymized Metrics Only)
            <select
              value={contractId}
              onChange={(e) => {
                setContractId(e.target.value);
                const st = (studentsData?.students ?? []).find(
                  (s) => s.contractId === e.target.value,
                );
                if (st) setCourseId(st.courseId);
              }}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="">General Course Template</option>
              {(studentsData?.students ?? []).map((s) => (
                <option key={s.contractId} value={s.contractId}>
                  {s.student.displayName} ({s.courseTitle})
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-bold">
            Focus Topic
            <input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <label className="block text-xs font-bold">
            Pedagogical Guidance Notes
            <input
              value={teacherContext}
              onChange={(e) => setTeacherContext(e.target.value)}
              placeholder="e.g., Focus on polite speech & listening speed"
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
        </div>

        <button
          type="button"
          disabled={generateMutation.isPending}
          onClick={() => generateMutation.mutate()}
          className="mt-5 inline-flex items-center gap-2 rounded-full bg-black px-6 py-2.5 text-xs font-extrabold text-[#ADFF2F]"
        >
          <Sparkles className="h-4 w-4" />
          {generateMutation.isPending ? 'Generating Editable Draft...' : 'Generate Draft'}
        </button>
      </div>

      {draftResult && (
        <div className="ts-tactile-card space-y-4 rounded-3xl border border-lime-300 bg-white p-6 dark:border-emerald-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold">Teacher-Editable Draft Output</h2>
            <span className="rounded-full bg-amber-100 px-3 py-0.5 text-[10px] font-extrabold text-amber-800">
              Requires Teacher Approval Before Publishing
            </span>
          </div>

          <label className="block text-xs font-bold">
            Editable Summary / Plan Description
            <textarea
              rows={3}
              value={editableSummary}
              onChange={(e) => setEditableSummary(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </label>

          <label className="block text-xs font-bold">
            Editable Learning Plan Title
            <input
              value={editablePlanTitle}
              onChange={(e) => setEditablePlanTitle(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </label>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl bg-slate-50 p-4 text-xs dark:bg-slate-800">
              <p className="font-extrabold">Recommended Teacher Actions:</p>
              <ul className="mt-2 list-disc space-y-1 pl-4">
                {((draftResult.recommendedTeacherActions as string[]) ?? []).map((act) => (
                  <li key={act}>{act}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4 text-xs dark:bg-slate-800">
              <p className="font-extrabold">Draft Practice Questions:</p>
              <ul className="mt-2 space-y-1.5">
                {(
                  (draftResult.draftQuestions as Array<{ prompt: string }> | undefined) ?? []
                ).map((dq, idx) => (
                  <li key={idx} className="font-semibold">
                    {idx + 1}. {dq.prompt}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              type="button"
              disabled={approvePlanMutation.isPending}
              onClick={() => approvePlanMutation.mutate()}
              className="rounded-full bg-black px-5 py-2 text-xs font-extrabold text-[#ADFF2F]"
            >
              Approve & Publish Learning Plan
            </button>
            <button
              type="button"
              disabled={approveQuestionsMutation.isPending}
              onClick={() => approveQuestionsMutation.mutate()}
              className="rounded-full border border-slate-200 px-5 py-2 text-xs font-extrabold hover:bg-slate-50 dark:border-slate-700"
            >
              Approve & Save Draft Questions to Bank
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 20 & 21. REAL-TIME MESSAGING, ANNOUNCEMENTS & NOTIFICATIONS
// ============================================================================

export function TeacherMessagesPage() {
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { pushToast } = useEcosystemToast();
  const { typingConversationIds } = useEcosystemRealtime();

  const [selectedId, setSelectedId] = useState(searchParams.get('c') || '');
  const [searchMsg, setSearchMsg] = useState('');
  const [input, setInput] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [msgType, setMsgType] = useState<'TEXT' | 'IMAGE' | 'PDF' | 'AUDIO'>('TEXT');
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');

  const { data: convoList } = useQuery({
    queryKey: ['eco-conversations'],
    queryFn: () =>
      ecoFetch<{
        conversations: Array<{
          id: string;
          courseTitle: string;
          lastMessageText: string;
          unreadCount: number;
          isMuted: boolean;
          blockedBy: string | null;
          peer: { id: string; displayName: string };
          peerPresence: { status: string };
        }>;
      }>('/teacher-ecosystem/messaging/conversations'),
  });

  const activeConvoId = selectedId || convoList?.conversations?.[0]?.id || '';
  const activeConvo = (convoList?.conversations ?? []).find((c) => c.id === activeConvoId);

  const { data: msgBundle } = useQuery({
    queryKey: ['eco-messages', activeConvoId, searchMsg],
    queryFn: () =>
      ecoFetch<{
        messages: Array<{
          id: string;
          senderRole: string;
          messageType: string;
          content: string;
          attachments: Array<{ url?: string; name?: string }>;
          readAt: string | null;
          createdAt: string;
        }>;
      }>(
        `/teacher-ecosystem/messaging/conversations/${activeConvoId}/messages${
          searchMsg ? `?q=${encodeURIComponent(searchMsg)}` : ''
        }`,
      ),
    enabled: Boolean(activeConvoId),
  });

  const sendMutation = useMutation({
    mutationFn: () =>
      ecoFetch('/teacher-ecosystem/messaging/messages', {
        method: 'POST',
        body: JSON.stringify({
          conversationId: activeConvoId,
          messageType: msgType,
          content: input || `[${msgType} Attachment]`,
          attachments: attachmentUrl ? [{ name: msgType, url: attachmentUrl }] : [],
        }),
      }),
    onSuccess: () => {
      setInput('');
      setAttachmentUrl('');
      setMsgType('TEXT');
      void queryClient.invalidateQueries({ queryKey: ['eco-messages', activeConvoId] });
      void queryClient.invalidateQueries({ queryKey: ['eco-conversations'] });
    },
    onError: (err: Error) => {
      pushToast({ title: 'Message not sent', description: err.message, tone: 'error' });
    },
  });

  const controlMutation = useMutation({
    mutationFn: (action: 'MUTE' | 'UNMUTE' | 'BLOCK' | 'UNBLOCK') =>
      ecoFetch(`/teacher-ecosystem/messaging/conversations/${activeConvoId}/controls`, {
        method: 'PATCH',
        body: JSON.stringify({ action }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-conversations'] });
      pushToast({ title: 'Conversation preferences updated', tone: 'info' });
    },
  });

  const reportMutation = useMutation({
    mutationFn: () =>
      ecoFetch('/teacher-ecosystem/safety/report', {
        method: 'POST',
        body: JSON.stringify({
          targetType: 'CONVERSATION',
          targetId: activeConvoId,
          reason: reportReason,
        }),
      }),
    onSuccess: () => {
      setReportOpen(false);
      setReportReason('');
      pushToast({ title: 'Safety report submitted to Administration', tone: 'success' });
    },
  });

  const emitTyping = () => {
    if (!activeConvoId) return;
    void ecoFetch(`/teacher-ecosystem/messaging/conversations/${activeConvoId}/typing`, {
      method: 'POST',
      body: JSON.stringify({ isTyping: true }),
    });
  };

  return (
    <div className="grid min-h-[600px] gap-4 lg:grid-cols-12">
      {/* Left Conversations List */}
      <div className="ts-tactile-card rounded-3xl border border-slate-200 bg-white p-4 lg:col-span-4 dark:border-slate-800 dark:bg-slate-900">
        <h1 className="px-2 text-base font-black">Course Conversations</h1>
        <div className="mt-3 space-y-1.5">
          {(convoList?.conversations ?? []).length === 0 ? (
            <p className="p-4 text-xs text-slate-400">
              Private student-course threads appear automatically once a contract is active.
            </p>
          ) : (
            (convoList?.conversations ?? []).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedId(c.id)}
                className={`flex w-full items-start justify-between rounded-2xl p-3 text-left text-xs transition ${
                  c.id === activeConvoId
                    ? 'bg-black text-white dark:bg-[#ADFF2F] dark:text-black'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`h-2 w-2 rounded-full ${
                        c.peerPresence?.status === 'ONLINE' ? 'bg-emerald-400' : 'bg-slate-400'
                      }`}
                    />
                    <span className="truncate font-extrabold">{c.peer.displayName}</span>
                  </div>
                  <p className="text-[10px] opacity-75">{c.courseTitle}</p>
                  <p className="mt-1 truncate opacity-80">{c.lastMessageText}</p>
                </div>
                {c.unreadCount > 0 && (
                  <span className="rounded-full bg-[#ADFF2F] px-2 py-0.5 text-[10px] font-black text-black">
                    {c.unreadCount}
                  </span>
                )}
              </button>
            ))
          )}
        </div>
      </div>

      {/* Right Chat Stream */}
      <div className="ts-tactile-card flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
        {!activeConvo ? (
          <EmptyStateCard
            title="Select a course conversation"
            description="Communicate securely with your assigned students with real-time delivery and read receipts."
          />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div>
                <h2 className="text-sm font-extrabold">{activeConvo.peer.displayName}</h2>
                <p className="text-[11px] text-slate-500">
                  {activeConvo.courseTitle} • {activeConvo.peerPresence?.status ?? 'OFFLINE'}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  value={searchMsg}
                  onChange={(e) => setSearchMsg(e.target.value)}
                  placeholder="Search chat..."
                  className="h-8 rounded-full border border-slate-200 bg-slate-50 px-3 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
                <button
                  type="button"
                  title={activeConvo.isMuted ? 'Unmute' : 'Mute'}
                  onClick={() =>
                    controlMutation.mutate(activeConvo.isMuted ? 'UNMUTE' : 'MUTE')
                  }
                  className="rounded-full border border-slate-200 p-2 dark:border-slate-700"
                >
                  {activeConvo.isMuted ? (
                    <VolumeX className="h-3.5 w-3.5" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  title={activeConvo.blockedBy ? 'Unblock' : 'Safety Block'}
                  onClick={() =>
                    controlMutation.mutate(activeConvo.blockedBy ? 'UNBLOCK' : 'BLOCK')
                  }
                  className="rounded-full border border-slate-200 p-2 text-rose-600 dark:border-slate-700"
                >
                  <Ban className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  title="Report Conversation"
                  onClick={() => setReportOpen(true)}
                  className="rounded-full border border-slate-200 p-2 text-amber-600 dark:border-slate-700"
                >
                  <Flag className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="my-4 max-h-[380px] flex-1 space-y-2.5 overflow-y-auto pr-1">
              {(msgBundle?.messages ?? []).map((m) => {
                const isMe = m.senderRole === 'TEACHER';
                return (
                  <div key={m.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-md rounded-2xl px-4 py-2.5 text-xs ${
                        isMe
                          ? 'bg-black text-[#ADFF2F]'
                          : 'border border-slate-200 bg-slate-50 text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white'
                      }`}
                    >
                      <p>{m.content}</p>
                      {m.attachments?.map((att, i) =>
                        att.url ? (
                          <a
                            key={i}
                            href={att.url}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-1 block underline"
                          >
                            View {m.messageType} Attachment ↗
                          </a>
                        ) : null,
                      )}
                      <span className="mt-1 block text-[9px] opacity-70">
                        {new Date(m.createdAt).toLocaleString()}
                        {isMe && m.readAt ? ' • Read ✓✓' : ''}
                      </span>
                    </div>
                  </div>
                );
              })}
              {typingConversationIds[activeConvoId] && (
                <p className="text-[11px] font-semibold text-emerald-600 italic">
                  {activeConvo.peer.displayName} is typing...
                </p>
              )}
            </div>

            <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
              <div className="flex gap-2">
                <select
                  value={msgType}
                  onChange={(e) =>
                    setMsgType(e.target.value as 'TEXT' | 'IMAGE' | 'PDF' | 'AUDIO')
                  }
                  className="h-9 rounded-full border border-slate-200 bg-slate-50 px-3 text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="TEXT">Text</option>
                  <option value="IMAGE">Image</option>
                  <option value="PDF">PDF</option>
                  <option value="AUDIO">Audio</option>
                </select>
                {msgType !== 'TEXT' && (
                  <input
                    value={attachmentUrl}
                    onChange={(e) => setAttachmentUrl(e.target.value)}
                    placeholder="Attachment URL..."
                    className="h-9 flex-1 rounded-full border border-slate-200 bg-slate-50 px-3 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                )}
              </div>
              <div className="flex gap-2">
                <input
                  value={input}
                  onChange={(e) => {
                    setInput(e.target.value);
                    emitTyping();
                  }}
                  onKeyDown={(e) =>
                    e.key === 'Enter' &&
                    (input.trim() || attachmentUrl.trim()) &&
                    sendMutation.mutate()
                  }
                  placeholder="Write a message..."
                  className="h-10 flex-1 rounded-full border border-slate-200 bg-slate-50 px-4 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
                />
                <button
                  type="button"
                  disabled={(!input.trim() && !attachmentUrl.trim()) || sendMutation.isPending}
                  onClick={() => sendMutation.mutate()}
                  className="inline-flex h-10 items-center gap-1.5 rounded-full bg-black px-5 text-xs font-extrabold text-[#ADFF2F] disabled:opacity-40"
                >
                  <Send className="h-3.5 w-3.5" />
                  Send
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      <ModalShell
        open={reportOpen}
        title="Report Conversation for Safety Review"
        onClose={() => setReportOpen(false)}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <textarea
            rows={3}
            value={reportReason}
            onChange={(e) => setReportReason(e.target.value)}
            placeholder="Describe the safety or policy concern..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
          <div className="flex justify-end">
            <button
              type="button"
              disabled={reportReason.trim().length < 5 || reportMutation.isPending}
              onClick={() => reportMutation.mutate()}
              className="rounded-full bg-rose-600 px-5 py-2 text-xs font-extrabold text-white"
            >
              Submit Report
            </button>
          </div>
        </div>
      </ModalShell>
    </div>
  );
}

export function TeacherAnnouncementsPage() {
  const queryClient = useQueryClient();
  const { pushToast } = useEcosystemToast();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [courseId, setCourseId] = useState('ALL');

  const { data } = useQuery({
    queryKey: ['eco-announcements'],
    queryFn: () =>
      ecoFetch<{
        announcements: Array<{
          id: string;
          title: string;
          body: string;
          courseId: string;
          recipientCount: number;
          createdAt: string;
        }>;
      }>('/teacher-ecosystem/teacher/announcements'),
  });

  const { data: courses } = useQuery({
    queryKey: ['eco-release-courses'],
    queryFn: () =>
      ecoFetch<Array<{ courseId: string; title: string }>>('/teacher-ecosystem/courses'),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      ecoFetch('/teacher-ecosystem/teacher/announcements', {
        method: 'POST',
        body: JSON.stringify({ title, body, courseId }),
      }),
    onSuccess: () => {
      setTitle('');
      setBody('');
      void queryClient.invalidateQueries({ queryKey: ['eco-announcements'] });
      pushToast({ title: 'Announcement delivered to active students', tone: 'success' });
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black">Course Announcements</h1>
        <p className="text-xs text-slate-500">
          Broadcast exam reminders, schedule updates, and study tips to your active students.
        </p>
      </div>

      <div className="ts-tactile-card space-y-3 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="grid gap-3 sm:grid-cols-2">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Announcement Headline..."
            className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
          />
          <select
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="ALL">All My Active Students</option>
            {(courses ?? []).map((c) => (
              <option key={c.courseId} value={c.courseId}>
                Course: {c.title}
              </option>
            ))}
          </select>
        </div>
        <textarea
          rows={3}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Write your announcement..."
          className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-700 dark:bg-slate-800"
        />
        <button
          type="button"
          disabled={!title.trim() || body.trim().length < 5 || createMutation.isPending}
          onClick={() => createMutation.mutate()}
          className="inline-flex items-center gap-1.5 rounded-full bg-black px-5 py-2.5 text-xs font-extrabold text-[#ADFF2F] disabled:opacity-40"
        >
          <Megaphone className="h-3.5 w-3.5" />
          Broadcast Announcement
        </button>
      </div>

      <div className="space-y-3">
        {(data?.announcements ?? []).map((a) => (
          <div
            key={a.id}
            className="ts-tactile-card rounded-3xl border border-slate-200 bg-white p-5 text-xs dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between">
              <span className="font-extrabold">{a.title}</span>
              <span className="text-[11px] text-slate-400">
                Sent to {a.recipientCount} student(s) • {new Date(a.createdAt).toLocaleDateString()}
              </span>
            </div>
            <p className="mt-1.5 text-slate-600 dark:text-slate-300">{a.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function TeacherNotificationsPage() {
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: ['eco-notifications'],
    queryFn: () =>
      ecoFetch<{
        unreadCount: number;
        notifications: Array<{
          id: string;
          category: string;
          title: string;
          body: string;
          isRead: boolean;
          createdAt: string;
        }>;
      }>('/teacher-ecosystem/notifications'),
  });

  const markAllMutation = useMutation({
    mutationFn: () =>
      ecoFetch('/teacher-ecosystem/notifications/read-all', { method: 'POST' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-notifications'] });
    },
  });

  const markOneMutation = useMutation({
    mutationFn: (id: string) =>
      ecoFetch(`/teacher-ecosystem/notifications/${id}/read`, { method: 'PATCH' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-notifications'] });
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black">Notification Center</h1>
          <p className="text-xs text-slate-500">
            In-app and email alerts across hire requests, payments, classes, assignments, and
            payouts.
          </p>
        </div>
        <button
          type="button"
          onClick={() => markAllMutation.mutate()}
          className="inline-flex items-center gap-1.5 rounded-full bg-black px-4 py-2 text-xs font-extrabold text-[#ADFF2F]"
        >
          <CheckCheck className="h-3.5 w-3.5" />
          Mark All Read
        </button>
      </div>

      {(data?.notifications ?? []).length === 0 ? (
        <EmptyStateCard
          title="No notifications yet"
          description="Real-time alerts appear here as students interact with your courses."
        />
      ) : (
        <div className="space-y-2.5">
          {(data?.notifications ?? []).map((n) => (
            <div
              key={n.id}
              onClick={() => !n.isRead && markOneMutation.mutate(n.id)}
              className={`cursor-pointer rounded-2xl border p-4 text-xs transition ${
                n.isRead
                  ? 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                  : 'border-lime-300 bg-[#F6FDE8] dark:border-emerald-800 dark:bg-emerald-950/30'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-extrabold">
                  <Bell className="h-3.5 w-3.5 text-emerald-600" />
                  {n.title}
                </span>
                <span className="text-[10px] text-slate-400">
                  {new Date(n.createdAt).toLocaleString()}
                </span>
              </div>
              <p className="mt-1 text-slate-600 dark:text-slate-300">{n.body}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
