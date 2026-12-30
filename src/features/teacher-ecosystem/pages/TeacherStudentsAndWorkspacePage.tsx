import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  ExternalLink,
  FileText,
  Flame,
  Kanban,
  LayoutGrid,
  List,
  MessageSquare,
  Plus,
  Search,
  Send,
  Trash2,
  Video,
} from 'lucide-react';
import { GeminiIcon as Sparkles } from '@/components/ui/GeminiIcon';
import { ecoFetch } from '../api/ecosystemClient';
import { useTeacherPath } from '../teacherRoutePaths';
import {
  BarTrendChart,
  EmptyStateCard,
  ModalShell,
  RadialProgressRing,
  StatusBadge,
  formatMoney,
  useEcosystemToast,
} from '../components/EcosystemUiPrimitives';
import {
  TeacherWorkspaceBoard,
  type WorkspaceBoardItem,
} from '../components/TeacherWorkspaceBoard';

// ============================================================================
// 10. MY STUDENTS PAGE (/teacher/students)
// ============================================================================

export function TeacherStudentsPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { toTeacher } = useTeacherPath();
  const [q, setQ] = useState('');
  const [courseId, setCourseId] = useState('ALL');
  const [status, setStatus] = useState(searchParams.get('status') || 'ALL');
  const [performanceBand, setPerformanceBand] = useState('');
  const [sort, setSort] = useState('recent');
  const [viewMode, setViewMode] = useState<'board' | 'grid' | 'table'>('board');
  const { pushToast } = useEcosystemToast();

  const { data: courses } = useQuery({
    queryKey: ['eco-release-courses'],
    queryFn: () =>
      ecoFetch<Array<{ courseId: string; title: string }>>('/teacher-ecosystem/courses'),
  });

  const { data, isLoading } = useQuery({
    queryKey: ['eco-teacher-students', q, courseId, status, performanceBand, sort],
    queryFn: () => {
      const qs = new URLSearchParams();
      if (q) qs.set('q', q);
      if (courseId !== 'ALL') qs.set('courseId', courseId);
      if (status !== 'ALL') qs.set('status', status);
      if (performanceBand) qs.set('performanceBand', performanceBand);
      if (sort) qs.set('sort', sort);
      return ecoFetch<{
        students: Array<{
          contractId: string;
          contractNumber: string;
          student: { id: string; displayName: string; email: string };
          courseId: string;
          courseTitle: string;
          packageName: string;
          status: string;
          startDate: string;
          endDate: string;
          targetExamDate: string | null;
          progressPercent: number;
          attendancePercent: number;
          performanceScore: number | null;
          classesIncluded: number;
          classesCompleted: number;
          learningGoals?: string;
          bookedClasses?: Array<{
            id: string;
            title: string;
            classType: string;
            status: string;
            startTimeUtc: string;
            endTimeUtc: string;
            timezone: string;
            meetingLink: string;
            presentationDriveUrl?: string;
            tuteLinks?: Array<{ id?: string; title: string; driveUrl: string }>;
          }>;
          nextClass?: {
            id: string;
            title: string;
            startTimeUtc: string;
            endTimeUtc: string;
            meetingLink: string;
            status: string;
          } | null;
          paymentSummary?: {
            totalPaid: number;
            currency: string;
            latestReceiptNumber: string;
            paidAt: string;
          } | null;
          conversationId: string | null;
        }>;
      }>(`/teacher-ecosystem/teacher/students?${qs.toString()}`);
    },
  });

  const students = data?.students ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black">My Assigned Students</h1>
          <p className="text-xs text-slate-500">
            Access authorized course contracts, individual learning workspaces, exam countdowns, and
            progress analytics.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-full bg-white p-1 shadow-xs dark:bg-[#1b1f27]">
          <button
            type="button"
            aria-label="Board view"
            onClick={() => setViewMode('board')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition ${
              viewMode === 'board'
                ? 'bg-[#111111] text-white'
                : 'text-neutral-500 hover:text-[#111111]'
            }`}
          >
            <Kanban className="h-3.5 w-3.5" />
            Board
          </button>
          <button
            type="button"
            aria-label="Grid view"
            onClick={() => setViewMode('grid')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition ${
              viewMode === 'grid'
                ? 'bg-[#111111] text-white'
                : 'text-neutral-500 hover:text-[#111111]'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            Cards
          </button>
          <button
            type="button"
            aria-label="Table view"
            onClick={() => setViewMode('table')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition ${
              viewMode === 'table'
                ? 'bg-[#111111] text-white'
                : 'text-neutral-500 hover:text-[#111111]'
            }`}
          >
            <List className="h-3.5 w-3.5" />
            List
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="grid gap-3 rounded-3xl border border-slate-200/80 bg-white p-4 sm:grid-cols-2 lg:grid-cols-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search student or package..."
            className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
        <select
          aria-label="Filter by course"
          value={courseId}
          onChange={(e) => setCourseId(e.target.value)}
          className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="ALL">All Courses</option>
          {(courses ?? []).map((c) => (
            <option key={c.courseId} value={c.courseId}>
              {c.title}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by learning status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="ALL">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="PENDING">Pending</option>
          <option value="ON_HOLD">On Hold</option>
          <option value="NEEDS_ATTENTION">Needs Attention</option>
          <option value="COMPLETED">Completed</option>
          <option value="EXPIRED">Expired</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
        <select
          aria-label="Filter by performance"
          value={performanceBand}
          onChange={(e) => setPerformanceBand(e.target.value)}
          className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="">All Performance Bands</option>
          <option value="HIGH">High (80%+)</option>
          <option value="MEDIUM">Medium (60–79%)</option>
          <option value="LOW">Needs Boost (&lt;60%)</option>
        </select>
        <select
          aria-label="Sort students"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="recent">Sort: Most Recent</option>
          <option value="exam_date">Sort: Closest Exam Date</option>
          <option value="progress">Sort: Course Progress</option>
          <option value="performance">Sort: Academic Score</option>
        </select>
      </div>

      {isLoading ? (
        <div className="h-48 animate-pulse rounded-3xl bg-white dark:bg-slate-900" />
      ) : students.length === 0 ? (
        <EmptyStateCard
          title="No assigned student contracts found"
          description="Once a student hires you for a course and payment is verified, their personal learning workspace appears here."
        />
      ) : viewMode === 'board' ? (
        <TeacherWorkspaceBoard
          storageKey="knowmili_teacher_students_board_v1"
          initialItems={students.map<WorkspaceBoardItem>((st) => {
            const init =
              st.student.displayName
                .split(' ')
                .filter(Boolean)
                .slice(0, 2)
                .map((p) => p[0]?.toUpperCase() ?? '')
                .join('') || 'ST';
            const col =
              st.status === 'COMPLETED'
                ? 'completed'
                : st.status === 'NEEDS_ATTENTION'
                  ? 'review'
                  : st.status === 'PENDING'
                    ? 'todo'
                    : 'in_progress';
            return {
              id: st.contractId,
              column: col,
              tags: [
                { label: st.courseTitle || 'Course', tone: 'blue' },
                { label: st.packageName || 'Contract', tone: 'purple' },
              ],
              title: st.student.displayName,
              description:
                st.learningGoals ||
                `${st.classesCompleted}/${st.classesIncluded} classes completed • Attendance ${st.attendancePercent}%`,
              progress: st.progressPercent,
              attachmentsCount: st.bookedClasses?.length ?? st.classesCompleted,
              commentsCount: st.performanceScore ? 1 : 0,
              avatars: [init],
              to: toTeacher(`students/${st.contractId}`),
            };
          })}
          onCardMoved={(item, col) =>
            pushToast({
              title: `Moved ${item.title}`,
              description: `Student board column updated to ${col.replace('_', ' ')}`,
              tone: 'info',
            })
          }
        />
      ) : viewMode === 'grid' ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {students.map((st) => (
            <div
              key={st.contractId}
              className="ts-tactile-card flex flex-col justify-between rounded-[22px] border border-black/[0.05] bg-white p-5 dark:border-white/10 dark:bg-[#1b1f27]"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-[#DBEAFE] px-2.5 py-0.5 text-[10px] font-bold text-[#1D4ED8]">
                        {st.courseTitle}
                      </span>
                      {st.paymentSummary && (
                        <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[10px] font-bold text-[#15803D]">
                          Paid{' '}
                          {formatMoney(st.paymentSummary.totalPaid, st.paymentSummary.currency)}
                        </span>
                      )}
                    </div>
                    <h2 className="mt-1.5 text-base font-extrabold">{st.student.displayName}</h2>
                    {st.student.email && (
                      <p className="text-[11px] font-medium text-slate-500">{st.student.email}</p>
                    )}
                    <p className="text-[11px] text-slate-400">
                      {st.packageName}
                      {st.contractNumber ? ` · #${st.contractNumber}` : ''}
                    </p>
                  </div>
                  <StatusBadge status={st.status} />
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-slate-50 p-3 text-center text-xs dark:bg-slate-800/60">
                  <div>
                    <span className="block text-[10px] text-slate-400">Booked Classes</span>
                    <strong className="font-black">
                      {(st.bookedClasses ?? []).length || st.classesIncluded}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[10px] text-slate-400">Attendance</span>
                    <strong className="font-black">{st.attendancePercent}%</strong>
                  </div>
                  <div>
                    <span className="block text-[10px] text-slate-400">Progress</span>
                    <strong className="font-black">{st.progressPercent}%</strong>
                  </div>
                </div>

                {(st.bookedClasses ?? []).length > 0 && (
                  <div className="mt-3 rounded-2xl border border-emerald-200/70 bg-emerald-50/40 p-3 text-[11px] dark:border-slate-700 dark:bg-slate-800/50">
                    <p className="flex items-center gap-1.5 font-extrabold text-emerald-900 dark:text-emerald-300">
                      <CalendarDays className="h-3.5 w-3.5" />
                      Booked Sessions ({(st.bookedClasses ?? []).length})
                    </p>
                    <div className="mt-1.5 max-h-28 space-y-1.5 overflow-y-auto">
                      {(st.bookedClasses ?? []).map((cls) => (
                        <div
                          key={cls.id}
                          className="flex items-center justify-between gap-2 rounded-xl bg-white px-2.5 py-1.5 dark:bg-slate-900"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-bold text-slate-800 dark:text-slate-100">
                              {cls.startTimeUtc
                                ? new Date(cls.startTimeUtc).toLocaleString([], {
                                    month: 'short',
                                    day: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })
                                : cls.title}
                            </p>
                            <p className="truncate text-[10px] text-slate-500">{cls.title}</p>
                          </div>
                          {cls.meetingLink && (
                            <a
                              href={cls.meetingLink}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#ADFF2F] px-2.5 py-1 text-[10px] font-black text-black"
                            >
                              Join <ExternalLink className="h-2.5 w-2.5" />
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-3 space-y-1 text-[11px] text-slate-500">
                  {st.paymentSummary?.latestReceiptNumber && (
                    <p className="font-semibold text-slate-600">
                      Receipt: {st.paymentSummary.latestReceiptNumber}
                    </p>
                  )}
                  <p>
                    Contract: {st.startDate ? new Date(st.startDate).toLocaleDateString() : '—'} →{' '}
                    {st.endDate ? new Date(st.endDate).toLocaleDateString() : '—'}
                  </p>
                  {st.targetExamDate && (
                    <p className="font-bold text-emerald-700 dark:text-[#ADFF2F]">
                      Target Exam: {new Date(st.targetExamDate).toLocaleDateString()}
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3.5 dark:border-slate-800">
                {st.nextClass?.meetingLink && (
                  <a
                    href={st.nextClass.meetingLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1 rounded-full bg-[#ADFF2F] px-3.5 py-2 text-xs font-black text-black"
                  >
                    <Video className="h-3.5 w-3.5" />
                    Join Class
                  </a>
                )}
                <Link
                  to={toTeacher(`students/${st.contractId}`)}
                  className="flex-1 rounded-full bg-black py-2 text-center text-xs font-extrabold text-[#ADFF2F] hover:bg-neutral-800 dark:bg-[#ADFF2F] dark:text-black"
                >
                  Open Workspace
                </Link>
                {st.conversationId && (
                  <button
                    type="button"
                    title="Direct Message"
                    onClick={() => void navigate(toTeacher(`messages?c=${st.conversationId}`))}
                    className="rounded-full border border-slate-200 p-2 hover:bg-slate-50 dark:border-slate-700"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  title="Assign Homework"
                  onClick={() =>
                    void navigate(toTeacher(`assignments?create=1&contractId=${st.contractId}`))
                  }
                  className="rounded-full border border-slate-200 p-2 hover:bg-slate-50 dark:border-slate-700"
                >
                  <ClipboardList className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  title="Schedule Private Class"
                  onClick={() =>
                    void navigate(toTeacher(`live-classes?create=1&contractId=${st.contractId}`))
                  }
                  className="rounded-full border border-slate-200 p-2 hover:bg-slate-50 dark:border-slate-700"
                >
                  <Video className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-3xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50 text-[11px] font-extrabold text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-800/50">
              <tr>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Course & Package</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Progress</th>
                <th className="px-4 py-3">Attendance</th>
                <th className="px-4 py-3">Target Exam</th>
                <th className="px-4 py-3 text-right">Workspace</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {students.map((st) => (
                <tr key={st.contractId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                  <td className="px-4 py-3">
                    <span className="font-extrabold">{st.student.displayName}</span>
                    {st.student.email && (
                      <span className="block text-[11px] text-slate-400">{st.student.email}</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-bold">{st.courseTitle}</span>
                    <span className="block text-[11px] text-slate-400">{st.packageName}</span>
                    {st.paymentSummary && (
                      <span className="text-[10px] font-extrabold text-emerald-700">
                        Paid {formatMoney(st.paymentSummary.totalPaid, st.paymentSummary.currency)}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={st.status} />
                  </td>
                  <td className="px-4 py-3 font-bold">
                    {(st.bookedClasses ?? []).length > 0
                      ? `${(st.bookedClasses ?? []).length} booked`
                      : `${st.progressPercent}%`}
                  </td>
                  <td className="px-4 py-3 font-bold">{st.attendancePercent}%</td>
                  <td className="px-4 py-3 text-slate-500">
                    {st.nextClass?.startTimeUtc
                      ? new Date(st.nextClass.startTimeUtc).toLocaleString([], {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : st.targetExamDate
                        ? new Date(st.targetExamDate).toLocaleDateString()
                        : '—'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {st.nextClass?.meetingLink && (
                        <a
                          href={st.nextClass.meetingLink}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-full bg-[#ADFF2F] px-3 py-1.5 text-[11px] font-black text-black"
                        >
                          Join Class
                        </a>
                      )}
                      <Link
                        to={toTeacher(`students/${st.contractId}`)}
                        className="rounded-full bg-black px-3.5 py-1.5 text-[11px] font-extrabold text-[#ADFF2F]"
                      >
                        Workspace →
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 11. INDIVIDUAL STUDENT WORKSPACE (/teacher/students/:contractId — 13 TABS)
// ============================================================================

const WORKSPACE_TABS = [
  { id: 'overview', label: '1. Overview' },
  { id: 'plan', label: '2. Learning Plan' },
  { id: 'lessons', label: '3. Lessons' },
  { id: 'classes', label: '4. Live Classes' },
  { id: 'assignments', label: '5. Assignments' },
  { id: 'exams', label: '6. Exams' },
  { id: 'performance', label: '7. Performance' },
  { id: 'materials', label: '8. Study Materials' },
  { id: 'notes', label: '9. Teacher Notes' },
  { id: 'messages', label: '10. Messages' },
  { id: 'attendance', label: '11. Attendance' },
  { id: 'reports', label: '12. Reports' },
  { id: 'contract', label: '13. Contract Details' },
] as const;

type WorkspaceTabId = (typeof WORKSPACE_TABS)[number]['id'];

export function IndividualStudentWorkspacePage() {
  const { contractId = '' } = useParams();
  const navigate = useNavigate();
  const { toTeacher } = useTeacherPath();
  const queryClient = useQueryClient();
  const { pushToast } = useEcosystemToast();
  const [activeTab, setActiveTab] = useState<WorkspaceTabId>('overview');

  // Quick modals & inline forms inside workspace
  const [noteText, setNoteText] = useState('');
  const [noteVisibleToStudent, setNoteVisibleToStudent] = useState(true);
  const [reportTitle, setReportTitle] = useState('');
  const [reportSummary, setReportSummary] = useState('');
  const [reportReadiness, setReportReadiness] = useState(75);

  const [quickPlanTitle, setQuickPlanTitle] = useState('');
  const [quickTaskTitle, setQuickTaskTitle] = useState('');
  const [quickTaskType, setQuickTaskType] = useState('VOCABULARY_PRACTICE');
  const [quickTaskDate, setQuickTaskDate] = useState(new Date().toISOString().slice(0, 10));

  const [chatInput, setChatInput] = useState('');
  const [gradingModal, setGradingModal] = useState<{
    submissionId: string;
    title: string;
    maxMarks: number;
  } | null>(null);
  const [gradeMarks, setGradeMarks] = useState(90);
  const [gradeFeedback, setGradeFeedback] = useState('');
  const [gradeAction, setGradeAction] = useState<'GRADED' | 'RETURNED'>('GRADED');

  // Session Join Link, Tutes (Google Drive links) & Notes editor state
  const [editingClassId, setEditingClassId] = useState<string | null>(null);
  const [editMeetLink, setEditMeetLink] = useState('');
  const [editPresTitle, setEditPresTitle] = useState('');
  const [editPresUrl, setEditPresUrl] = useState('');
  const [editClassNotes, setEditClassNotes] = useState('');
  const [editRecordingUrl, setEditRecordingUrl] = useState('');
  const [editTutes, setEditTutes] = useState<Array<{ title: string; driveUrl: string }>>([]);
  const [newTuteTitle, setNewTuteTitle] = useState('');
  const [newTuteUrl, setNewTuteUrl] = useState('');

  const { data: ws, isLoading } = useQuery({
    queryKey: ['eco-workspace', contractId],
    queryFn: () =>
      ecoFetch<Record<string, unknown>>(
        `/teacher-ecosystem/teacher/students/${contractId}/workspace`,
      ),
    enabled: Boolean(contractId),
  });

  const conversationId = String(
    (ws?.header as Record<string, unknown> | undefined)?.conversationId ?? '',
  );

  const { data: chatData } = useQuery({
    queryKey: ['eco-messages', conversationId],
    queryFn: () =>
      ecoFetch<{
        messages: Array<{
          id: string;
          senderRole: string;
          content: string;
          createdAt: string;
          readAt: string | null;
        }>;
      }>(`/teacher-ecosystem/messaging/conversations/${conversationId}/messages`),
    enabled: Boolean(conversationId && activeTab === 'messages'),
  });

  const statusMutation = useMutation({
    mutationFn: (nextStatus: string) =>
      ecoFetch(`/teacher-ecosystem/teacher/students/${contractId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-workspace', contractId] });
      pushToast({ title: 'Student status updated', tone: 'success' });
    },
  });

  const updateClassResourcesMutation = useMutation({
    mutationFn: (payload: {
      classId: string;
      meetingLink: string;
      presentationTitle: string;
      presentationDriveUrl: string;
      classNotes: string;
      recordingUrl: string;
      tuteLinks: Array<{ title: string; driveUrl: string }>;
    }) =>
      ecoFetch(`/teacher-ecosystem/teacher/live-classes/${payload.classId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          meetingLink: payload.meetingLink,
          presentationTitle: payload.presentationTitle,
          presentationDriveUrl: payload.presentationDriveUrl,
          classNotes: payload.classNotes,
          recordingUrl: payload.recordingUrl,
          tuteLinks: payload.tuteLinks,
        }),
      }),
    onSuccess: () => {
      setEditingClassId(null);
      void queryClient.invalidateQueries({ queryKey: ['eco-workspace', contractId] });
      void queryClient.invalidateQueries({ queryKey: ['eco-teacher-students'] });
      void queryClient.invalidateQueries({ queryKey: ['eco-my-teachers'] });
      pushToast({
        title: 'Session link, Drive tutes & notes updated for student',
        tone: 'success',
      });
    },
    onError: (err: Error) => {
      pushToast({
        title: 'Could not update session resources',
        description: err.message,
        tone: 'error',
      });
    },
  });

  const addNoteMutation = useMutation({
    mutationFn: () =>
      ecoFetch(`/teacher-ecosystem/teacher/students/${contractId}/notes`, {
        method: 'POST',
        body: JSON.stringify({
          content: noteText,
          visibleToStudent: noteVisibleToStudent,
        }),
      }),
    onSuccess: () => {
      setNoteText('');
      void queryClient.invalidateQueries({ queryKey: ['eco-workspace', contractId] });
      pushToast({ title: 'Workspace note saved', tone: 'success' });
    },
  });

  const addReportMutation = useMutation({
    mutationFn: () =>
      ecoFetch(`/teacher-ecosystem/teacher/students/${contractId}/reports`, {
        method: 'POST',
        body: JSON.stringify({
          title: reportTitle,
          summary: reportSummary,
          estimatedReadinessPercent: reportReadiness,
        }),
      }),
    onSuccess: () => {
      setReportTitle('');
      setReportSummary('');
      void queryClient.invalidateQueries({ queryKey: ['eco-workspace', contractId] });
      pushToast({ title: 'Progress report published to student', tone: 'success' });
    },
  });

  const createQuickPlanMutation = useMutation({
    mutationFn: (courseId: string) =>
      ecoFetch('/teacher-ecosystem/teacher/learning-plans', {
        method: 'POST',
        body: JSON.stringify({
          contractId,
          courseId,
          title: quickPlanTitle || 'Personalized Study Roadmap',
          status: 'ACTIVE',
        }),
      }),
    onSuccess: () => {
      setQuickPlanTitle('');
      void queryClient.invalidateQueries({ queryKey: ['eco-workspace', contractId] });
      pushToast({ title: 'Learning plan created', tone: 'success' });
    },
  });

  const createQuickTaskMutation = useMutation({
    mutationFn: (planId: string) =>
      ecoFetch('/teacher-ecosystem/teacher/learning-tasks', {
        method: 'POST',
        body: JSON.stringify({
          planId,
          contractId,
          title: quickTaskTitle,
          taskType: quickTaskType,
          scheduledDate: quickTaskDate,
          estimatedMinutes: 30,
        }),
      }),
    onSuccess: () => {
      setQuickTaskTitle('');
      void queryClient.invalidateQueries({ queryKey: ['eco-workspace', contractId] });
      pushToast({ title: 'Daily task assigned to student dashboard', tone: 'success' });
    },
  });

  const sendMsgMutation = useMutation({
    mutationFn: () =>
      ecoFetch('/teacher-ecosystem/messaging/messages', {
        method: 'POST',
        body: JSON.stringify({ conversationId, content: chatInput }),
      }),
    onSuccess: () => {
      setChatInput('');
      void queryClient.invalidateQueries({ queryKey: ['eco-messages', conversationId] });
    },
  });

  const gradeMutation = useMutation({
    mutationFn: () =>
      ecoFetch(
        `/teacher-ecosystem/teacher/assignments/submissions/${gradingModal?.submissionId}/grade`,
        {
          method: 'POST',
          body: JSON.stringify({
            action: gradeAction,
            marksAwarded: gradeMarks,
            teacherFeedback: gradeFeedback,
          }),
        },
      ),
    onSuccess: () => {
      setGradingModal(null);
      setGradeFeedback('');
      void queryClient.invalidateQueries({ queryKey: ['eco-workspace', contractId] });
      pushToast({ title: 'Assignment review saved', tone: 'success' });
    },
  });

  if (isLoading || !ws) {
    return <div className="h-96 animate-pulse rounded-3xl bg-white dark:bg-slate-900" />;
  }

  const header = ws.header as Record<string, unknown>;
  const student = (header.student as Record<string, unknown>) ?? {};
  const pkgSnap = (header.packageSnapshot as Record<string, unknown>) ?? {};
  const analytics = ws.analytics as Record<string, unknown>;
  const skills = (analytics.skills as Record<string, number | null>) ?? {};
  const tabs = ws.tabs as Record<string, unknown>;
  const plans = (tabs.learningPlans as Array<Record<string, unknown>>) ?? [];
  const tasks = (tabs.learningTasks as Array<Record<string, unknown>>) ?? [];
  const lessons = (tabs.lessons as Array<Record<string, unknown>>) ?? [];
  const classes = (tabs.liveClasses as Array<Record<string, unknown>>) ?? [];
  const assignments = (tabs.assignments as Array<Record<string, unknown>>) ?? [];
  const exams = (tabs.exams as Array<Record<string, unknown>>) ?? [];
  const materials = (tabs.studyMaterials as Array<Record<string, unknown>>) ?? [];
  const notes = (tabs.teacherNotes as Array<Record<string, unknown>>) ?? [];
  const attendance = (tabs.attendance as Array<Record<string, unknown>>) ?? [];
  const reports = (tabs.progressReports as Array<Record<string, unknown>>) ?? [];
  const contractDetails = (tabs.contractDetails as Record<string, unknown>) ?? {};

  return (
    <div className="space-y-6">
      <Link
        to={toTeacher('students')}
        className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-black dark:hover:text-white"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to My Students
      </Link>

      {/* Workspace Header */}
      <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="flex items-center gap-4">
            <RadialProgressRing
              percentage={Number(header.courseCompletionPercentage ?? 0)}
              label="Completion"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#ADFF2F] px-3 py-0.5 text-[11px] font-black text-black">
                  {String(header.courseTitle)}
                </span>
                <StatusBadge status={String(header.status)} />
                {header.remainingDays !== null && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                    <Clock className="h-3 w-3" />
                    {String(header.remainingDays)} days to target exam
                  </span>
                )}
              </div>
              <h1 className="mt-1.5 text-2xl font-black">{String(student.displayName)}</h1>
              <p className="text-xs text-slate-500">
                Package: <strong>{String(pkgSnap.name ?? 'Personal Guidance')}</strong> • Target
                Exam:{' '}
                {header.targetExamDate
                  ? new Date(String(header.targetExamDate)).toLocaleDateString()
                  : 'Not set'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Update learning status"
              value={String(header.status)}
              onChange={(e) => statusMutation.mutate(e.target.value)}
              className="h-9 rounded-full border border-slate-200 bg-slate-50 px-3 text-xs font-extrabold dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="ACTIVE">Status: Active</option>
              <option value="NEEDS_ATTENTION">Status: Needs Attention</option>
              <option value="ON_HOLD">Status: On Hold</option>
              <option value="COMPLETED">Status: Completed</option>
            </select>
            <button
              type="button"
              onClick={() => setActiveTab('messages')}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 px-4 text-xs font-extrabold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              Quick Message
            </button>
            <button
              type="button"
              onClick={() =>
                void navigate(toTeacher(`live-classes?create=1&contractId=${contractId}`))
              }
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-black px-4 text-xs font-extrabold text-[#ADFF2F] dark:bg-[#ADFF2F] dark:text-black"
            >
              <Video className="h-3.5 w-3.5" />
              Schedule Class
            </button>
            <button
              type="button"
              onClick={() => void navigate(toTeacher(`ai-assistant?contractId=${contractId}`))}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#F6FDE8] px-3.5 text-xs font-extrabold text-[#2E7D1B]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              AI Assist
            </button>
          </div>
        </div>

        {/* 13 Tabs Strip */}
        <div className="mt-6 flex gap-1.5 overflow-x-auto border-t border-slate-100 pt-4 pb-1 dark:border-slate-800">
          {WORKSPACE_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
                activeTab === tab.id
                  ? 'bg-black text-[#ADFF2F] dark:bg-[#ADFF2F] dark:text-black'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1 & 7: OVERVIEW & PERFORMANCE ANALYTICS */}
      {(activeTab === 'overview' || activeTab === 'performance') && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <span className="text-[11px] font-bold text-slate-500">Overall Performance</span>
              <p className="mt-2 text-2xl font-black">
                {analytics.overallPerformance !== null
                  ? `${String(analytics.overallPerformance)}%`
                  : 'No grades yet'}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <span className="text-[11px] font-bold text-slate-500">Learning Streak</span>
              <p className="mt-2 flex items-center gap-1.5 text-2xl font-black text-orange-500">
                <Flame className="h-5 w-5" />
                {String(analytics.learningStreak ?? 0)} days
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <span className="text-[11px] font-bold text-slate-500">Attendance Rate</span>
              <p className="mt-2 text-2xl font-black">
                {analytics.attendancePercentage !== null
                  ? `${String(analytics.attendancePercentage)}%`
                  : '—'}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <span className="text-[11px] font-bold text-slate-500">Assignment Completion</span>
              <p className="mt-2 text-2xl font-black">
                {analytics.assignmentCompletionPercentage !== null
                  ? `${String(analytics.assignmentCompletionPercentage)}%`
                  : '—'}
              </p>
            </div>
            <div className="rounded-2xl border border-lime-300 bg-[#F6FDE8] p-4 dark:border-emerald-800 dark:bg-emerald-950/30">
              <span className="text-[11px] font-extrabold text-[#2E7D1B] dark:text-[#ADFF2F]">
                Estimated Exam Readiness
              </span>
              <p className="mt-2 text-2xl font-black text-slate-900 dark:text-white">
                {analytics.estimatedExamReadiness !== null
                  ? `${String(analytics.estimatedExamReadiness)}% (Est.)`
                  : 'Pending assessments'}
              </p>
            </div>
          </div>

          <p className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-[11px] text-slate-500 dark:border-slate-800 dark:bg-slate-900">
            {String(analytics.estimatedReadinessDisclaimer)}
          </p>

          {/* 6 Skill Performance Bars & Daily Study Time */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-sm font-extrabold">Skill-by-Skill Performance Breakdown</h2>
              <div className="mt-4 space-y-3">
                {[
                  { label: 'Vocabulary', val: skills.vocabulary },
                  { label: 'Grammar', val: skills.grammar },
                  { label: 'Kanji', val: skills.kanji },
                  { label: 'Listening', val: skills.listening },
                  { label: 'Reading', val: skills.reading },
                  { label: 'Course-Specific / SSW Skill', val: skills.courseSpecific },
                ].map((sk) => (
                  <div key={sk.label}>
                    <div className="flex justify-between text-xs font-bold">
                      <span>{sk.label}</span>
                      <span>
                        {sk.val !== null && sk.val !== undefined ? `${sk.val}%` : 'No attempts yet'}
                      </span>
                    </div>
                    <div className="mt-1 h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        style={{ width: `${sk.val ?? 0}%` }}
                        className="h-2.5 rounded-full bg-emerald-500 transition-all"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-sm font-extrabold">Daily Study Time (Minutes)</h2>
              <BarTrendChart
                data={(
                  (analytics.dailyStudyTime as Array<{ day: string; minutes: number }>) ?? []
                ).map((d) => ({ label: d.day.slice(5), value: d.minutes }))}
                unitSuffix="m"
                emptyLabel="Daily study clock populates as the student studies in Knowmili"
              />
            </div>
          </div>

          {/* Weak Topics & Frequently Incorrect Questions */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-sm font-extrabold">Detected Weak Topics</h2>
              {(
                (analytics.weakTopics as Array<{
                  topic: string;
                  errorRatePercent: number;
                  wrongCount: number;
                }>) ?? []
              ).length === 0 ? (
                <p className="mt-3 text-xs text-slate-400">
                  No recurring weak topics detected yet.
                </p>
              ) : (
                <div className="mt-3 space-y-2">
                  {(
                    analytics.weakTopics as Array<{
                      topic: string;
                      errorRatePercent: number;
                      wrongCount: number;
                    }>
                  ).map((wt, i) => (
                    <div
                      key={`${wt.topic}-${i}`}
                      className="flex items-center justify-between rounded-2xl bg-rose-50/60 px-3.5 py-2.5 text-xs dark:bg-rose-950/30"
                    >
                      <span className="font-bold">{wt.topic}</span>
                      <span className="font-black text-rose-600">
                        {wt.errorRatePercent}% error ({wt.wrongCount}x)
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-sm font-extrabold">Frequently Incorrect Questions (SRS Inbox)</h2>
              {(
                (analytics.frequentlyIncorrectQuestions as Array<{
                  id: string;
                  prompt: string;
                  wrongCount: number;
                }>) ?? []
              ).length === 0 ? (
                <p className="mt-3 text-xs text-slate-400">
                  No mistake questions recorded in the student's SRS inbox yet.
                </p>
              ) : (
                <div className="mt-3 space-y-2">
                  {(
                    analytics.frequentlyIncorrectQuestions as Array<{
                      id: string;
                      prompt: string;
                      wrongCount: number;
                    }>
                  ).map((mq) => (
                    <div
                      key={mq.id}
                      className="flex items-center justify-between rounded-2xl border border-slate-100 p-3 text-xs dark:border-slate-800"
                    >
                      <span className="line-clamp-1 font-semibold">{mq.prompt}</span>
                      <span className="ml-2 shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-800">
                        {mq.wrongCount} mistakes
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: LEARNING PLAN & DAILY TASKS */}
      {activeTab === 'plan' && (
        <div className="space-y-6">
          {plans.length === 0 ? (
            <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-base font-extrabold">Initialize Personalized Learning Plan</h2>
              <p className="mt-1 text-xs text-slate-500">
                Create a structured roadmap for {String(student.displayName)}'s{' '}
                {String(header.courseTitle)} goal.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <input
                  value={quickPlanTitle}
                  onChange={(e) => setQuickPlanTitle(e.target.value)}
                  placeholder="e.g., 60-Day JLPT N5 Exam Mastery Plan"
                  className="h-10 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
                />
                <button
                  type="button"
                  onClick={() => createQuickPlanMutation.mutate(String(header.courseId))}
                  className="rounded-full bg-black px-5 py-2 text-xs font-extrabold text-[#ADFF2F]"
                >
                  Create Learning Plan
                </button>
              </div>
            </div>
          ) : (
            plans.map((plan) => (
              <div
                key={String(plan.id)}
                className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-extrabold">{String(plan.title)}</h2>
                    <p className="text-xs text-slate-500">{String(plan.description ?? '')}</p>
                  </div>
                  <StatusBadge status={String(plan.status ?? 'ACTIVE')} />
                </div>

                {/* Add Daily Task Directly */}
                <div className="mt-4 grid gap-2 rounded-2xl bg-slate-50 p-3.5 sm:grid-cols-4 dark:bg-slate-800/60">
                  <input
                    value={quickTaskTitle}
                    onChange={(e) => setQuickTaskTitle(e.target.value)}
                    placeholder="Daily task title..."
                    className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
                  />
                  <select
                    value={quickTaskType}
                    onChange={(e) => setQuickTaskType(e.target.value)}
                    className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="VOCABULARY_PRACTICE">Vocabulary Practice</option>
                    <option value="GRAMMAR_PRACTICE">Grammar Practice</option>
                    <option value="KANJI_PRACTICE">Kanji Practice</option>
                    <option value="READING_EXERCISE">Reading Exercise</option>
                    <option value="LISTENING_EXERCISE">Listening Exercise</option>
                    <option value="WATCH_LESSON">Watch Lesson</option>
                    <option value="READ_MATERIAL">Read Study Material</option>
                    <option value="HOMEWORK">Homework</option>
                    <option value="PRACTICE_EXAM">Practice Examination</option>
                    <option value="REVISION_ACTIVITY">Revision Activity</option>
                  </select>
                  <input
                    type="date"
                    value={quickTaskDate}
                    onChange={(e) => setQuickTaskDate(e.target.value)}
                    className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold dark:border-slate-700 dark:bg-slate-900"
                  />
                  <button
                    type="button"
                    disabled={!quickTaskTitle.trim() || createQuickTaskMutation.isPending}
                    onClick={() => createQuickTaskMutation.mutate(String(plan.id))}
                    className="inline-flex h-9 items-center justify-center gap-1 rounded-xl bg-black text-xs font-extrabold text-[#ADFF2F] disabled:opacity-40"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Assign Task
                  </button>
                </div>

                {/* Tasks List */}
                <div className="mt-4 space-y-2">
                  {tasks.filter((t) => String(t.planId) === String(plan.id)).length === 0 ? (
                    <p className="text-xs text-slate-400">
                      No daily tasks scheduled yet. Assigned tasks appear automatically on the
                      student's dashboard!
                    </p>
                  ) : (
                    tasks
                      .filter((t) => String(t.planId) === String(plan.id))
                      .map((t) => (
                        <div
                          key={String(t.id)}
                          className="flex items-center justify-between rounded-2xl border border-slate-100 p-3 text-xs dark:border-slate-800"
                        >
                          <div className="flex items-center gap-2.5">
                            <CheckCircle2
                              className={`h-4 w-4 ${
                                t.status === 'COMPLETED' ? 'text-emerald-500' : 'text-slate-300'
                              }`}
                            />
                            <div>
                              <p className="font-extrabold">{String(t.title)}</p>
                              <p className="text-[11px] text-slate-400">
                                {String(t.taskType).replace(/_/g, ' ')} • {String(t.dayKey)}
                              </p>
                            </div>
                          </div>
                          <StatusBadge status={String(t.status)} />
                        </div>
                      ))
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 3: LESSONS */}
      {activeTab === 'lessons' && (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-extrabold">Assigned Watch & Read Lessons</h2>
          {lessons.length === 0 ? (
            <p className="mt-3 text-xs text-slate-400">
              Schedule "Watch Lesson" or "Read Study Material" tasks in the Learning Plan tab to
              populate structured lesson milestones here.
            </p>
          ) : (
            <div className="mt-4 space-y-2">
              {lessons.map((l) => (
                <div
                  key={String(l.id)}
                  className="flex items-center justify-between rounded-2xl border border-slate-100 p-3 text-xs dark:border-slate-800"
                >
                  <span className="font-bold">{String(l.title)}</span>
                  <StatusBadge status={String(l.status)} />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: LIVE CLASSES */}
      {activeTab === 'classes' && (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold">Scheduled & Past Live Classes</h2>
              <p className="text-xs text-slate-500">
                Join booked classes and attach Google Meet links, Drive tutes, slides, or lesson
                notes so the student sees everything in My Teachers.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                void navigate(toTeacher(`live-classes?create=1&contractId=${contractId}`))
              }
              className="rounded-full bg-black px-4 py-1.5 text-xs font-extrabold text-[#ADFF2F]"
            >
              + Schedule Class
            </button>
          </div>
          {classes.length === 0 ? (
            <p className="mt-4 text-xs text-slate-400">
              No live classes scheduled for this contract yet.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {classes.map((cls) => {
                const clsId = String(cls.id);
                const isEditing = editingClassId === clsId;
                const existingTutes = [
                  ...(Array.isArray(cls.tuteLinks)
                    ? (cls.tuteLinks as Array<{ title?: string; driveUrl?: string }>)
                    : []),
                  ...(Array.isArray(cls.sentDocuments)
                    ? (cls.sentDocuments as Array<{ title?: string; driveUrl?: string }>)
                    : []),
                ].filter((d) => Boolean(d.driveUrl));
                const seenUrls = new Set<string>();
                const dedupedTutes = existingTutes.filter((d) => {
                  const u = String(d.driveUrl);
                  if (seenUrls.has(u)) return false;
                  seenUrls.add(u);
                  return true;
                });

                return (
                  <div
                    key={clsId}
                    className="rounded-2xl border border-slate-200 p-4 text-xs dark:border-slate-800"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-extrabold">{String(cls.title)}</p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {cls.startTimeUtc
                            ? new Date(String(cls.startTimeUtc)).toLocaleString()
                            : ''}
                          {cls.endTimeUtc
                            ? ` – ${new Date(String(cls.endTimeUtc)).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}`
                            : ''}{' '}
                          • {String(cls.meetingProvider || 'LIVE')}
                        </p>
                        {Boolean(cls.presentationDriveUrl) && (
                          <a
                            href={String(cls.presentationDriveUrl)}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-1.5 inline-flex items-center gap-1 font-bold text-[#1A73E8] hover:underline"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            Slides: {String(cls.presentationTitle || 'Open Drive Presentation')}
                          </a>
                        )}
                        {dedupedTutes.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-2">
                            {dedupedTutes.map((doc) => (
                              <a
                                key={String(doc.driveUrl)}
                                href={String(doc.driveUrl)}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800 hover:underline"
                              >
                                <FileText className="h-3 w-3" />
                                {String(doc.title || 'Session Tute')}
                              </a>
                            ))}
                          </div>
                        )}
                        {Boolean(cls.classNotes) && (
                          <p className="mt-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                            <strong>Session note:</strong> {String(cls.classNotes)}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={String(cls.status)} />
                        <button
                          type="button"
                          onClick={() => {
                            if (isEditing) {
                              setEditingClassId(null);
                              return;
                            }
                            setEditingClassId(clsId);
                            setEditMeetLink(String(cls.meetingLink ?? ''));
                            setEditPresTitle(String(cls.presentationTitle ?? ''));
                            setEditPresUrl(String(cls.presentationDriveUrl ?? ''));
                            setEditClassNotes(String(cls.classNotes ?? ''));
                            setEditRecordingUrl(String(cls.recordingUrl ?? ''));
                            setEditTutes(
                              dedupedTutes.map((d) => ({
                                title: String(d.title || 'Session Tute'),
                                driveUrl: String(d.driveUrl || ''),
                              })),
                            );
                            setNewTuteTitle('');
                            setNewTuteUrl('');
                          }}
                          className="rounded-full border border-slate-300 px-3 py-1 text-[11px] font-bold hover:bg-slate-50 dark:border-slate-700"
                        >
                          {isEditing ? 'Cancel' : 'Add / Edit Link & Tutes'}
                        </button>
                        {Boolean(cls.meetingLink) && (
                          <a
                            href={String(cls.meetingLink)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-full bg-[#ADFF2F] px-3.5 py-1.5 text-[11px] font-black text-black"
                          >
                            <Video className="h-3.5 w-3.5" />
                            Join Class
                          </a>
                        )}
                      </div>
                    </div>

                    {isEditing && (
                      <div className="mt-4 space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/60">
                        <div className="grid gap-3 sm:grid-cols-2">
                          <label className="block text-[11px] font-bold">
                            Class Join Link (Google Meet / Zoom)
                            <input
                              value={editMeetLink}
                              onChange={(e) => setEditMeetLink(e.target.value)}
                              placeholder="https://meet.google.com/..."
                              className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900"
                            />
                          </label>
                          <label className="block text-[11px] font-bold">
                            Recording Link (optional, after class)
                            <input
                              value={editRecordingUrl}
                              onChange={(e) => setEditRecordingUrl(e.target.value)}
                              placeholder="https://drive.google.com/..."
                              className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900"
                            />
                          </label>
                          <label className="block text-[11px] font-bold">
                            Presentation / Slides Title
                            <input
                              value={editPresTitle}
                              onChange={(e) => setEditPresTitle(e.target.value)}
                              placeholder="Lesson Slides"
                              className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900"
                            />
                          </label>
                          <label className="block text-[11px] font-bold">
                            Presentation Google Drive URL
                            <input
                              value={editPresUrl}
                              onChange={(e) => setEditPresUrl(e.target.value)}
                              placeholder="https://drive.google.com/..."
                              className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900"
                            />
                          </label>
                        </div>

                        <div>
                          <span className="block text-[11px] font-bold">
                            Session Tutes / Google Drive Documents for Student
                          </span>
                          {editTutes.length > 0 && (
                            <div className="mt-1.5 space-y-1.5">
                              {editTutes.map((t, idx) => (
                                <div
                                  key={`${t.driveUrl}-${idx}`}
                                  className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-1.5 dark:bg-slate-900"
                                >
                                  <span className="truncate font-semibold">
                                    {t.title} — <span className="text-slate-400">{t.driveUrl}</span>
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setEditTutes((prev) => prev.filter((_, i) => i !== idx))
                                    }
                                    className="text-rose-600"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                          <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_1.4fr_auto]">
                            <input
                              value={newTuteTitle}
                              onChange={(e) => setNewTuteTitle(e.target.value)}
                              placeholder="Tute title (e.g. N5 Grammar Tute 01)"
                              className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900"
                            />
                            <input
                              value={newTuteUrl}
                              onChange={(e) => setNewTuteUrl(e.target.value)}
                              placeholder="https://drive.google.com/..."
                              className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (!newTuteUrl.trim()) return;
                                setEditTutes((prev) => [
                                  ...prev,
                                  {
                                    title: newTuteTitle.trim() || 'Session Tute',
                                    driveUrl: newTuteUrl.trim(),
                                  },
                                ]);
                                setNewTuteTitle('');
                                setNewTuteUrl('');
                              }}
                              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-extrabold hover:bg-slate-100 dark:bg-slate-900"
                            >
                              + Add Tute
                            </button>
                          </div>
                        </div>

                        <label className="block text-[11px] font-bold">
                          Extra Notes / Preparation Instructions for Student
                          <textarea
                            rows={2}
                            value={editClassNotes}
                            onChange={(e) => setEditClassNotes(e.target.value)}
                            placeholder="e.g. Download Tute 01 before joining..."
                            className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                          />
                        </label>

                        <div className="flex justify-end">
                          <button
                            type="button"
                            disabled={updateClassResourcesMutation.isPending}
                            onClick={() => {
                              const pendingTutes = newTuteUrl.trim()
                                ? [
                                    ...editTutes,
                                    {
                                      title: newTuteTitle.trim() || 'Session Tute',
                                      driveUrl: newTuteUrl.trim(),
                                    },
                                  ]
                                : editTutes;
                              updateClassResourcesMutation.mutate({
                                classId: clsId,
                                meetingLink: editMeetLink,
                                presentationTitle: editPresTitle,
                                presentationDriveUrl: editPresUrl,
                                classNotes: editClassNotes,
                                recordingUrl: editRecordingUrl,
                                tuteLinks: pendingTutes,
                              });
                            }}
                            className="rounded-full bg-black px-5 py-2 text-xs font-extrabold text-[#ADFF2F]"
                          >
                            {updateClassResourcesMutation.isPending
                              ? 'Saving...'
                              : 'Save for Student'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: ASSIGNMENTS */}
      {activeTab === 'assignments' && (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold">Homework & Assignments</h2>
            <button
              type="button"
              onClick={() =>
                void navigate(toTeacher(`assignments?create=1&contractId=${contractId}`))
              }
              className="rounded-full bg-black px-4 py-1.5 text-xs font-extrabold text-[#ADFF2F]"
            >
              + Assign Homework
            </button>
          </div>
          {assignments.length === 0 ? (
            <p className="mt-4 text-xs text-slate-400">No assignments given to this student yet.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {assignments.map((a) => {
                const sub = a.submission as Record<string, unknown> | null;
                return (
                  <div
                    key={String(a.id)}
                    className="rounded-2xl border border-slate-100 p-4 text-xs dark:border-slate-800"
                  >
                    <div className="flex items-center justify-between">
                      <p className="font-extrabold">{String(a.title)}</p>
                      <StatusBadge status={String(sub?.status ?? 'PENDING')} />
                    </div>
                    <p className="mt-1 text-slate-500">{String(a.instructions)}</p>
                    {Boolean(sub?.textAnswer) && (
                      <div className="mt-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
                        <span className="font-bold">Student Answer: </span>
                        {String(sub?.textAnswer)}
                      </div>
                    )}
                    {sub && (
                      <div className="mt-3 flex items-center justify-between">
                        <span className="text-[11px] font-bold text-emerald-700">
                          {sub.marksAwarded !== null && sub.marksAwarded !== undefined
                            ? `Grade: ${String(sub.marksAwarded)}/${String(a.maxMarks)} (${String(sub.gradePercentage)}%)`
                            : 'Awaiting grading'}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setGradingModal({
                              submissionId: String(sub.id),
                              title: String(a.title),
                              maxMarks: Number(a.maxMarks ?? 100),
                            });
                            setGradeMarks(Number(sub.marksAwarded ?? a.maxMarks ?? 100));
                            setGradeFeedback(String(sub.teacherFeedback ?? ''));
                          }}
                          className="rounded-full bg-black px-3.5 py-1 text-[11px] font-extrabold text-[#ADFF2F]"
                        >
                          Grade / Feedback
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 6: EXAMS */}
      {activeTab === 'exams' && (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold">Mock & Practice Examinations</h2>
            <button
              type="button"
              onClick={() => void navigate(toTeacher('exams'))}
              className="rounded-full bg-black px-4 py-1.5 text-xs font-extrabold text-[#ADFF2F]"
            >
              Exam Builder
            </button>
          </div>
          {exams.length === 0 ? (
            <p className="mt-4 text-xs text-slate-400">No exams assigned to this contract yet.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {exams.map((ex) => {
                const attempts = (ex.attempts as Array<Record<string, unknown>>) ?? [];
                return (
                  <div
                    key={String(ex.id)}
                    className="rounded-2xl border border-slate-100 p-4 text-xs dark:border-slate-800"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold">{String(ex.title)}</span>
                      <StatusBadge status={String(ex.status)} />
                    </div>
                    <p className="mt-1 text-slate-500">
                      Duration: {String(ex.durationMinutes)}m • Passing:{' '}
                      {String(ex.passingScorePercent)}% • Attempts: {attempts.length}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 8: STUDY MATERIALS */}
      {activeTab === 'materials' && (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold">Shared Study Materials</h2>
            <button
              type="button"
              onClick={() => void navigate(toTeacher('materials'))}
              className="rounded-full bg-black px-4 py-1.5 text-xs font-extrabold text-[#ADFF2F]"
            >
              Manage Library
            </button>
          </div>
          {materials.length === 0 ? (
            <p className="mt-4 text-xs text-slate-400">
              No study materials shared with this student yet.
            </p>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {materials.map((m) => (
                <div
                  key={String(m.id)}
                  className="flex items-center justify-between rounded-2xl border border-slate-100 p-3.5 text-xs dark:border-slate-800"
                >
                  <div>
                    <p className="font-extrabold">{String(m.title)}</p>
                    <p className="text-[11px] text-slate-400">{String(m.materialType)}</p>
                  </div>
                  <StatusBadge status={m.isCompletedByStudent ? 'COMPLETED' : 'PENDING'} />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 9: TEACHER NOTES */}
      {activeTab === 'notes' && (
        <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-extrabold">Teacher Pedagogical Notes</h2>
          <div className="space-y-2.5 rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/50">
            <textarea
              rows={3}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Write lesson observations, revision reminders, or private teaching notes..."
              className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs dark:border-slate-700 dark:bg-slate-900"
            />
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 text-xs font-bold">
                <input
                  type="checkbox"
                  checked={noteVisibleToStudent}
                  onChange={(e) => setNoteVisibleToStudent(e.target.checked)}
                />
                Share note with student in their workspace
              </label>
              <button
                type="button"
                disabled={!noteText.trim() || addNoteMutation.isPending}
                onClick={() => addNoteMutation.mutate()}
                className="rounded-full bg-black px-4 py-1.5 text-xs font-extrabold text-[#ADFF2F] disabled:opacity-40"
              >
                Save Note
              </button>
            </div>
          </div>
          <div className="space-y-2">
            {notes.map((n) => (
              <div
                key={String(n.id)}
                className="rounded-2xl border border-slate-100 p-3.5 text-xs dark:border-slate-800"
              >
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-emerald-700">
                    {n.visibleToStudent ? 'Shared with Student' : 'Private Teacher Note'}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {n.createdAt ? new Date(String(n.createdAt)).toLocaleString() : ''}
                  </span>
                </div>
                <p className="mt-1.5 text-slate-700 dark:text-slate-200">{String(n.content)}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 10: MESSAGES */}
      {activeTab === 'messages' && (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-extrabold">Course Direct Messaging</h2>
          <div className="mt-4 max-h-80 space-y-2.5 overflow-y-auto rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/50">
            {(chatData?.messages ?? []).length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">
                Start your course conversation with {String(student.displayName)}!
              </p>
            ) : (
              (chatData?.messages ?? []).map((m) => {
                const mine = m.senderRole === 'TEACHER';
                return (
                  <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-md rounded-2xl px-4 py-2.5 text-xs ${
                        mine
                          ? 'bg-black text-[#ADFF2F]'
                          : 'border border-slate-200 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-white'
                      }`}
                    >
                      <p>{m.content}</p>
                      <span className="mt-1 block text-[9px] opacity-70">
                        {new Date(m.createdAt).toLocaleTimeString()}
                        {mine && m.readAt ? ' • Read' : ''}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
          <div className="mt-3 flex gap-2">
            <input
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && chatInput.trim() && sendMsgMutation.mutate()}
              placeholder="Write a message..."
              className="h-10 flex-1 rounded-full border border-slate-200 bg-slate-50 px-4 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
            />
            <button
              type="button"
              disabled={!chatInput.trim() || sendMsgMutation.isPending}
              onClick={() => sendMsgMutation.mutate()}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-black px-5 text-xs font-extrabold text-[#ADFF2F] disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5" />
              Send
            </button>
          </div>
        </div>
      )}

      {/* TAB 11: ATTENDANCE */}
      {activeTab === 'attendance' && (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-extrabold">Live Class Attendance Log</h2>
          {attendance.length === 0 ? (
            <p className="mt-3 text-xs text-slate-400">No attendance records logged yet.</p>
          ) : (
            <div className="mt-4 space-y-2">
              {attendance.map((att) => (
                <div
                  key={String(att.id)}
                  className="flex items-center justify-between rounded-2xl border border-slate-100 p-3 text-xs dark:border-slate-800"
                >
                  <div>
                    <p className="font-bold">Duration: {String(att.durationMinutes ?? 60)} mins</p>
                    <p className="text-[11px] text-slate-400">{String(att.teacherRemark ?? '')}</p>
                  </div>
                  <StatusBadge status={String(att.status)} />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 12: REPORTS */}
      {activeTab === 'reports' && (
        <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-extrabold">Academic Progress Reports</h2>
          <div className="grid gap-3 rounded-2xl bg-slate-50 p-4 sm:grid-cols-2 dark:bg-slate-800/50">
            <input
              value={reportTitle}
              onChange={(e) => setReportTitle(e.target.value)}
              placeholder="Report Title (e.g., Month 1 JLPT N5 Diagnostic)"
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold dark:border-slate-700 dark:bg-slate-900"
            />
            <label className="flex items-center gap-2 text-xs font-bold">
              Est. Readiness %:
              <input
                type="number"
                min={0}
                max={100}
                value={reportReadiness}
                onChange={(e) => setReportReadiness(Number(e.target.value))}
                className="h-10 w-24 rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
            </label>
            <textarea
              rows={3}
              value={reportSummary}
              onChange={(e) => setReportSummary(e.target.value)}
              placeholder="Detailed evaluation of strengths, weak grammar/kanji areas, and next month's focus..."
              className=" rounded-xl border border-slate-200 bg-white p-3 text-xs sm:col-span-2 dark:border-slate-700 dark:bg-slate-900"
            />
            <div className="sm:col-span-2">
              <button
                type="button"
                disabled={
                  !reportTitle.trim() ||
                  reportSummary.trim().length < 10 ||
                  addReportMutation.isPending
                }
                onClick={() => addReportMutation.mutate()}
                className="rounded-full bg-black px-5 py-2 text-xs font-extrabold text-[#ADFF2F] disabled:opacity-40"
              >
                Publish Progress Report
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            {reports.map((rep) => (
              <div
                key={String(rep.id)}
                className="rounded-2xl border border-slate-100 p-4 text-xs dark:border-slate-800"
              >
                <div className="flex items-center justify-between">
                  <span className="font-extrabold">{String(rep.title)}</span>
                  {rep.estimatedReadinessPercent !== null && (
                    <span className="rounded-full bg-[#F6FDE8] px-2.5 py-0.5 text-[11px] font-extrabold text-[#2E7D1B]">
                      Est. Readiness: {String(rep.estimatedReadinessPercent)}%
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-slate-600 dark:text-slate-300">{String(rep.summary)}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 13: CONTRACT DETAILS */}
      {activeTab === 'contract' && (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 text-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-extrabold">Teaching Contract Specification</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800">
              <span className="text-slate-400">Contract Number</span>
              <p className="mt-1 font-black">{String(contractDetails.contractNumber)}</p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800">
              <span className="text-slate-400">Live Classes Quota</span>
              <p className="mt-1 font-black">
                {String(contractDetails.classesCompleted)} /{' '}
                {String(contractDetails.classesIncluded)} completed
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800">
              <span className="text-slate-400">Assignments Quota</span>
              <p className="mt-1 font-black">
                {String(contractDetails.assignmentsCompleted)} /{' '}
                {String(contractDetails.assignmentsIncluded)} graded
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800">
              <span className="text-slate-400">Start Date</span>
              <p className="mt-1 font-bold">
                {contractDetails.startDate
                  ? new Date(String(contractDetails.startDate)).toLocaleDateString()
                  : '—'}
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800">
              <span className="text-slate-400">Expiration Date</span>
              <p className="mt-1 font-bold">
                {contractDetails.endDate
                  ? new Date(String(contractDetails.endDate)).toLocaleDateString()
                  : '—'}
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800">
              <span className="text-slate-400">Package Renewals</span>
              <p className="mt-1 font-bold">{String(contractDetails.renewalCount ?? 0)}</p>
            </div>
          </div>
        </div>
      )}

      {/* Inline Grade Modal */}
      <ModalShell
        open={Boolean(gradingModal)}
        title={`Grade: ${gradingModal?.title ?? ''}`}
        onClose={() => setGradingModal(null)}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <label className="block text-xs font-bold">
            Evaluation Outcome
            <select
              value={gradeAction}
              onChange={(e) => setGradeAction(e.target.value as 'GRADED' | 'RETURNED')}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="GRADED">Grade & Complete</option>
              <option value="RETURNED">Return for Student Correction</option>
            </select>
          </label>
          <label className="block text-xs font-bold">
            Marks Awarded (Max {gradingModal?.maxMarks})
            <input
              type="number"
              min={0}
              max={gradingModal?.maxMarks ?? 100}
              value={gradeMarks}
              onChange={(e) => setGradeMarks(Number(e.target.value))}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <label className="block text-xs font-bold">
            Written Teacher Feedback *
            <textarea
              rows={3}
              value={gradeFeedback}
              onChange={(e) => setGradeFeedback(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setGradingModal(null)}
              className="rounded-full border border-slate-200 px-4 py-2 text-xs font-bold"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!gradeFeedback.trim() || gradeMutation.isPending}
              onClick={() => gradeMutation.mutate()}
              className="rounded-full bg-black px-5 py-2 text-xs font-extrabold text-[#ADFF2F]"
            >
              Save Evaluation
            </button>
          </div>
        </div>
      </ModalShell>
    </div>
  );
}
