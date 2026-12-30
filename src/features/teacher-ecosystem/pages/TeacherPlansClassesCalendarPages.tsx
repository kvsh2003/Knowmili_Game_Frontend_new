import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ExternalLink,
  Plus,
  Route,
  Users,
} from 'lucide-react';
import { ecoFetch } from '../api/ecosystemClient';
import {
  EmptyStateCard,
  ModalShell,
  StatusBadge,
  useEcosystemToast,
} from '../components/EcosystemUiPrimitives';

// ============================================================================
// 12. PERSONALIZED LEARNING PLAN SYSTEM (/teacher/learning-plans)
// ============================================================================

const DAILY_TASK_TYPES = [
  'VOCABULARY_PRACTICE',
  'GRAMMAR_PRACTICE',
  'KANJI_PRACTICE',
  'READING_EXERCISE',
  'LISTENING_EXERCISE',
  'WATCH_LESSON',
  'READ_MATERIAL',
  'HOMEWORK',
  'PRACTICE_EXAM',
  'LIVE_CLASS',
  'REVISION_ACTIVITY',
];

export function TeacherLearningPlansPage() {
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { pushToast } = useEcosystemToast();

  const [tab, setTab] = useState<'student_plans' | 'templates'>('student_plans');
  const [createOpen, setCreateOpen] = useState(searchParams.get('create') === '1');
  const [taskModalPlan, setTaskModalPlan] = useState<{ id: string; contractId: string } | null>(
    null,
  );

  // Plan Form
  const [isTemplate, setIsTemplate] = useState(false);
  const [contractId, setContractId] = useState('');
  const [courseId, setCourseId] = useState('JLPT_N5');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [objectivesText, setObjectivesText] = useState('Master core grammar patterns\nWeekly mock test 80%+');
  const [targetExamDate, setTargetExamDate] = useState('');
  const [milestoneTitle, setMilestoneTitle] = useState('');
  const [milestoneDate, setMilestoneDate] = useState('');

  // Task Form
  const [taskTitle, setTaskTitle] = useState('');
  const [taskType, setTaskType] = useState('VOCABULARY_PRACTICE');
  const [scheduledDate, setScheduledDate] = useState(new Date().toISOString().slice(0, 10));
  const [estimatedMinutes, setEstimatedMinutes] = useState(30);
  const [recurrence, setRecurrence] = useState<'NONE' | 'DAILY' | 'WEEKDAYS' | 'WEEKLY'>('NONE');
  const [recurrenceOccurrences, setRecurrenceOccurrences] = useState(5);

  const { data: plansData, isLoading } = useQuery({
    queryKey: ['eco-learning-plans'],
    queryFn: () =>
      ecoFetch<{ plans: Array<Record<string, unknown>> }>(
        '/teacher-ecosystem/teacher/learning-plans',
      ),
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

  const { data: courses } = useQuery({
    queryKey: ['eco-release-courses'],
    queryFn: () =>
      ecoFetch<Array<{ courseId: string; title: string }>>('/teacher-ecosystem/courses'),
  });

  const createPlanMutation = useMutation({
    mutationFn: () =>
      ecoFetch('/teacher-ecosystem/teacher/learning-plans', {
        method: 'POST',
        body: JSON.stringify({
          isTemplate,
          contractId: isTemplate ? undefined : contractId,
          courseId,
          title,
          description,
          objectives: objectivesText
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean),
          targetExamDate: targetExamDate || undefined,
          milestones:
            milestoneTitle && milestoneDate
              ? [{ id: `ms_${Date.now()}`, title: milestoneTitle, targetDate: milestoneDate }]
              : [],
          status: 'ACTIVE',
        }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-learning-plans'] });
      pushToast({
        title: isTemplate ? 'Reusable template saved' : 'Student learning plan published',
        tone: 'success',
      });
      setCreateOpen(false);
      setTitle('');
    },
    onError: (err: Error) => {
      pushToast({ title: 'Could not create plan', description: err.message, tone: 'error' });
    },
  });

  const createTaskMutation = useMutation({
    mutationFn: () =>
      ecoFetch<{ createdCount?: number }>('/teacher-ecosystem/teacher/learning-tasks', {
        method: 'POST',
        body: JSON.stringify({
          planId: taskModalPlan?.id,
          contractId: taskModalPlan?.contractId,
          title: taskTitle,
          taskType,
          scheduledDate,
          estimatedMinutes,
          recurrence,
          recurrenceOccurrences,
        }),
      }),
    onSuccess: (res: { createdCount?: number }) => {
      void queryClient.invalidateQueries({ queryKey: ['eco-learning-plans'] });
      pushToast({
        title: `Scheduled ${res.createdCount ?? 1} task(s)`,
        description: 'Assigned tasks appear automatically on the Student Dashboard.',
        tone: 'success',
      });
      setTaskModalPlan(null);
      setTaskTitle('');
    },
  });

  const rescheduleTaskMutation = useMutation({
    mutationFn: (vars: { taskId: string; scheduledDate: string }) =>
      ecoFetch(`/teacher-ecosystem/teacher/learning-tasks/${vars.taskId}`, {
        method: 'PATCH',
        body: JSON.stringify({ scheduledDate: vars.scheduledDate }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-learning-plans'] });
      pushToast({ title: 'Task rescheduled', tone: 'success' });
    },
  });

  const allPlans = plansData?.plans ?? [];
  const filteredPlans = allPlans.filter((p) =>
    tab === 'templates' ? p.isTemplate === true : p.isTemplate !== true,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black">Personalized Learning Plans</h1>
          <p className="text-xs text-slate-500">
            Design daily & weekly learning roadmaps, milestones, recurring drills, and reusable
            templates.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-full bg-black px-5 py-2.5 text-xs font-extrabold text-[#ADFF2F] dark:bg-[#ADFF2F] dark:text-black"
        >
          <Plus className="h-4 w-4" />
          New Plan / Template
        </button>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab('student_plans')}
          className={`rounded-full px-4 py-1.5 text-xs font-extrabold ${
            tab === 'student_plans'
              ? 'bg-black text-[#ADFF2F]'
              : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900'
          }`}
        >
          Individual Student Roadmaps
        </button>
        <button
          type="button"
          onClick={() => setTab('templates')}
          className={`rounded-full px-4 py-1.5 text-xs font-extrabold ${
            tab === 'templates'
              ? 'bg-black text-[#ADFF2F]'
              : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900'
          }`}
        >
          Reusable Plan Templates
        </button>
      </div>

      {isLoading ? (
        <div className="ts-tactile-card h-48 animate-pulse rounded-3xl bg-white dark:bg-slate-900" />
      ) : filteredPlans.length === 0 ? (
        <EmptyStateCard
          title={
            tab === 'templates'
              ? 'No reusable templates yet'
              : 'No individual learning plans created yet'
          }
          description="Build structured daily & weekly study plans with automatic Student Dashboard sync."
          actionLabel="Create Learning Plan"
          onAction={() => setCreateOpen(true)}
        />
      ) : (
        <div className="space-y-4">
          {filteredPlans.map((plan) => {
            const pTasks = (plan.tasks as Array<Record<string, unknown>>) ?? [];
            return (
              <div
                key={String(plan.id)}
                className="ts-tactile-card rounded-3xl border border-slate-200/80 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-[#F6FDE8] px-2.5 py-0.5 text-[10px] font-extrabold text-[#2E7D1B]">
                        {String(plan.courseTitle ?? plan.courseId)}
                      </span>
                      <StatusBadge status={String(plan.status ?? 'ACTIVE')} />
                      <span className="text-xs font-extrabold text-emerald-700">
                        {String(plan.completionPercentage ?? 0)}% Complete
                      </span>
                    </div>
                    <h2 className="mt-1.5 flex items-center gap-2 text-lg font-extrabold">
                      <Route className="h-4 w-4 text-emerald-600" />
                      {String(plan.title)}
                    </h2>
                    <p className="text-xs text-slate-500">{String(plan.description ?? '')}</p>
                  </div>

                  {!plan.isTemplate && Boolean(plan.contractId) && (
                    <button
                      type="button"
                      onClick={() =>
                        setTaskModalPlan({
                          id: String(plan.id),
                          contractId: String(plan.contractId),
                        })
                      }
                      className="rounded-full bg-black px-4 py-2 text-xs font-extrabold text-[#ADFF2F]"
                    >
                      + Schedule Daily / Recurring Task
                    </button>
                  )}
                </div>

                {pTasks.length > 0 && (
                  <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {pTasks.map((t) => (
                      <div
                        key={String(t.id)}
                        draggable
                        className="flex flex-col justify-between rounded-2xl border border-slate-100 bg-slate-50/70 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/40"
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-extrabold text-emerald-700">
                              {String(t.taskType).replace(/_/g, ' ')}
                            </span>
                            <StatusBadge status={String(t.status)} />
                          </div>
                          <p className="mt-1 font-extrabold">{String(t.title)}</p>
                        </div>
                        <div className="mt-2 flex items-center justify-between pt-2 text-[11px] text-slate-500">
                          <input
                            type="date"
                            aria-label="Reschedule task date"
                            defaultValue={String(t.dayKey ?? '')}
                            onChange={(e) =>
                              e.target.value &&
                              rescheduleTaskMutation.mutate({
                                taskId: String(t.id),
                                scheduledDate: e.target.value,
                              })
                            }
                            className="rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[11px] dark:border-slate-700 dark:bg-slate-900"
                          />
                          <span>{String(t.estimatedMinutes ?? 30)}m</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create Plan Modal */}
      <ModalShell
        open={createOpen}
        title="Create Learning Plan or Reusable Template"
        onClose={() => setCreateOpen(false)}
      >
        <div className="space-y-4">
          <label className="flex items-center gap-2 text-xs font-extrabold">
            <input
              type="checkbox"
              checked={isTemplate}
              onChange={(e) => setIsTemplate(e.target.checked)}
            />
            Save as Reusable Course Template
          </label>

          {!isTemplate && (
            <label className="block text-xs font-bold">
              Assign to Student Contract *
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
                <option value="">Select active student contract...</option>
                {(studentsData?.students ?? []).map((s) => (
                  <option key={s.contractId} value={s.contractId}>
                    {s.student.displayName} — {s.courseTitle}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs font-bold">
              Course
              <select
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                {(courses ?? []).map((c) => (
                  <option key={c.courseId} value={c.courseId}>
                    {c.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-bold">
              Target Examination Date
              <input
                type="date"
                value={targetExamDate}
                onChange={(e) => setTargetExamDate(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </label>
          </div>

          <label className="block text-xs font-bold">
            Plan Title *
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., 8-Week JFT-Basic Intensive Study Plan"
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <label className="block text-xs font-bold">
            Plan Summary / Description
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Customized exam roadmap..."
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <label className="block text-xs font-bold">
            Course Objectives (one per line)
            <textarea
              rows={3}
              value={objectivesText}
              onChange={(e) => setObjectivesText(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs font-bold">
              First Key Milestone
              <input
                value={milestoneTitle}
                onChange={(e) => setMilestoneTitle(e.target.value)}
                placeholder="Complete Grammar Units 1-10"
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </label>
            <label className="block text-xs font-bold">
              Milestone Target Date
              <input
                type="date"
                value={milestoneDate}
                onChange={(e) => setMilestoneDate(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-full border border-slate-200 px-4 py-2 text-xs font-bold"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!title.trim() || (!isTemplate && !contractId) || createPlanMutation.isPending}
              onClick={() => createPlanMutation.mutate()}
              className="rounded-full bg-black px-5 py-2 text-xs font-extrabold text-[#ADFF2F] disabled:opacity-40"
            >
              Save Plan
            </button>
          </div>
        </div>
      </ModalShell>

      {/* Schedule Daily/Recurring Task Modal */}
      <ModalShell
        open={Boolean(taskModalPlan)}
        title="Schedule Daily or Recurring Learning Task"
        onClose={() => setTaskModalPlan(null)}
        maxWidthClass="max-w-lg"
      >
        <div className="space-y-4">
          <label className="block text-xs font-bold">
            Task Title *
            <input
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="e.g., JLPT N5 Kanji Chapter 3 Drill"
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs font-bold">
              Task Type
              <select
                value={taskType}
                onChange={(e) => setTaskType(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                {DAILY_TASK_TYPES.map((tt) => (
                  <option key={tt} value={tt}>
                    {tt.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-bold">
              Start Date
              <input
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </label>
            <label className="block text-xs font-bold">
              Recurrence Pattern
              <select
                value={recurrence}
                onChange={(e) =>
                  setRecurrence(e.target.value as 'NONE' | 'DAILY' | 'WEEKDAYS' | 'WEEKLY')
                }
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="NONE">One-Time Task</option>
                <option value="DAILY">Daily Recurring</option>
                <option value="WEEKDAYS">Weekdays (Mon–Fri)</option>
                <option value="WEEKLY">Weekly Recurring</option>
              </select>
            </label>
            <label className="block text-xs font-bold">
              {recurrence === 'NONE' ? 'Estimated Minutes' : 'Occurrences Count'}
              <input
                type="number"
                min={1}
                max={recurrence === 'NONE' ? 240 : 30}
                value={recurrence === 'NONE' ? estimatedMinutes : recurrenceOccurrences}
                onChange={(e) =>
                  recurrence === 'NONE'
                    ? setEstimatedMinutes(Number(e.target.value))
                    : setRecurrenceOccurrences(Number(e.target.value))
                }
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setTaskModalPlan(null)}
              className="rounded-full border border-slate-200 px-4 py-2 text-xs font-bold"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!taskTitle.trim() || createTaskMutation.isPending}
              onClick={() => createTaskMutation.mutate()}
              className="rounded-full bg-black px-5 py-2 text-xs font-extrabold text-[#ADFF2F]"
            >
              Schedule Task
            </button>
          </div>
        </div>
      </ModalShell>
    </div>
  );
}

// ============================================================================
// 13. LIVE CLASSROOM MANAGEMENT (/teacher/live-classes)
// ============================================================================

export function TeacherLiveClassesPage() {
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { pushToast } = useEcosystemToast();

  const [view, setView] = useState<'upcoming' | 'today' | 'history'>('upcoming');
  const [createOpen, setCreateOpen] = useState(searchParams.get('create') === '1');
  const [attendanceModal, setAttendanceModal] = useState<{
    id: string;
    title: string;
    students: Array<{ id: string; displayName: string }>;
  } | null>(null);
  const [attMap, setAttMap] = useState<Record<string, 'PRESENT' | 'LATE' | 'ABSENT' | 'EXCUSED'>>(
    {},
  );

  // Class Creation Form
  const [title, setTitle] = useState('');
  const [classType, setClassType] = useState('PRIVATE_ONE_TO_ONE');
  const [selectedContractId, setSelectedContractId] = useState(
    searchParams.get('contractId') || '',
  );
  const [courseId, setCourseId] = useState('JLPT_N5');
  const [dateStr, setDateStr] = useState(new Date().toISOString().slice(0, 10));
  const [startClock, setStartClock] = useState('18:00');
  const [endClock, setEndClock] = useState('19:00');
  const [meetingProvider, setMeetingProvider] = useState('ZOOM');
  const [meetingLink, setMeetingLink] = useState('');
  const [recurrence, setRecurrence] = useState<'NONE' | 'WEEKLY'>('NONE');
  const [instructions, setInstructions] = useState('');

  const { data: classesData, isLoading } = useQuery({
    queryKey: ['eco-live-classes', view],
    queryFn: () =>
      ecoFetch<{
        classes: Array<{
          id: string;
          title: string;
          courseTitle: string;
          classType: string;
          startTimeUtc: string;
          endTimeUtc: string;
          meetingProvider: string;
          meetingLink: string;
          status: string;
          students: Array<{ id: string; displayName: string }>;
        }>;
      }>(`/teacher-ecosystem/teacher/live-classes?view=${view}`),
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

  const createClassMutation = useMutation({
    mutationFn: () => {
      const startUtc = new Date(`${dateStr}T${startClock}:00`).toISOString();
      const endUtc = new Date(`${dateStr}T${endClock}:00`).toISOString();
      return ecoFetch('/teacher-ecosystem/teacher/live-classes', {
        method: 'POST',
        body: JSON.stringify({
          title,
          courseId,
          classType,
          contractIds: selectedContractId ? [selectedContractId] : [],
          startTimeUtc: startUtc,
          endTimeUtc: endUtc,
          meetingProvider,
          meetingLink,
          recurrence,
          recurrenceWeeks: recurrence === 'WEEKLY' ? 4 : 1,
          instructions,
        }),
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-live-classes'] });
      void queryClient.invalidateQueries({ queryKey: ['eco-calendar'] });
      pushToast({ title: 'Live class scheduled with conflict verification!', tone: 'success' });
      setCreateOpen(false);
      setTitle('');
    },
    onError: (err: Error) => {
      pushToast({ title: 'Scheduling conflict or error', description: err.message, tone: 'error' });
    },
  });

  const updateClassMutation = useMutation({
    mutationFn: (vars: { id: string; status: string }) =>
      ecoFetch(`/teacher-ecosystem/teacher/live-classes/${vars.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: vars.status }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-live-classes'] });
      pushToast({ title: 'Class status updated', tone: 'success' });
    },
  });

  const saveAttendanceMutation = useMutation({
    mutationFn: () =>
      ecoFetch(`/teacher-ecosystem/teacher/live-classes/${attendanceModal?.id}/attendance`, {
        method: 'POST',
        body: JSON.stringify({
          records: (attendanceModal?.students ?? []).map((st) => ({
            studentId: st.id,
            status: attMap[st.id] ?? 'PRESENT',
          })),
        }),
      }),
    onSuccess: () => {
      setAttendanceModal(null);
      pushToast({ title: 'Attendance marked', tone: 'success' });
    },
  });

  const classes = classesData?.classes ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black">Live Classroom Management</h1>
          <p className="text-xs text-slate-500">
            Schedule Zoom, Google Meet, external, or WebRTC-ready private & group sessions with
            conflict detection.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-full bg-black px-5 py-2.5 text-xs font-extrabold text-[#ADFF2F] dark:bg-[#ADFF2F] dark:text-black"
        >
          <Plus className="h-4 w-4" />
          Schedule Live Class
        </button>
      </div>

      <div className="flex gap-2">
        {(['upcoming', 'today', 'history'] as const).map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => setView(v)}
            className={`rounded-full px-4 py-1.5 text-xs font-extrabold capitalize ${
              view === v
                ? 'bg-black text-[#ADFF2F]'
                : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900'
            }`}
          >
            {v === 'today' ? "Today's Classes" : `${v} Classes`}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="ts-tactile-card h-48 animate-pulse rounded-3xl bg-white dark:bg-slate-900" />
      ) : classes.length === 0 ? (
        <EmptyStateCard
          title={`No ${view} classes`}
          description="Schedule private 1-on-1, group, trial, or mock exam review classes."
          actionLabel="Schedule Class"
          onAction={() => setCreateOpen(true)}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {classes.map((cls) => (
            <div
              key={cls.id}
              className="ts-tactile-card flex flex-col justify-between rounded-3xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-[#F6FDE8] px-2.5 py-0.5 text-[10px] font-extrabold text-[#2E7D1B]">
                    {cls.courseTitle} • {cls.classType.replace(/_/g, ' ')}
                  </span>
                  <StatusBadge status={cls.status} />
                </div>
                <h2 className="mt-2 text-base font-extrabold">{cls.title}</h2>
                <p className="mt-1 text-xs text-slate-500">
                  {new Date(cls.startTimeUtc).toLocaleString()} →{' '}
                  {new Date(cls.endTimeUtc).toLocaleTimeString()}
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                  <Users className="h-3.5 w-3.5" />
                  {cls.students.map((s) => s.displayName).join(', ') || 'Group Session'}
                </p>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                {cls.meetingLink && (
                  <a
                    href={cls.meetingLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-full bg-[#ADFF2F] px-4 py-1.5 text-xs font-black text-black"
                  >
                    Start / Join ({cls.meetingProvider})
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const defaults: Record<string, 'PRESENT'> = {};
                    cls.students.forEach((s) => {
                      defaults[s.id] = 'PRESENT';
                    });
                    setAttMap(defaults);
                    setAttendanceModal({
                      id: cls.id,
                      title: cls.title,
                      students: cls.students,
                    });
                  }}
                  className="rounded-full border border-slate-200 px-3.5 py-1.5 text-xs font-bold hover:bg-slate-50 dark:border-slate-700"
                >
                  Attendance
                </button>
                {cls.status === 'SCHEDULED' && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        updateClassMutation.mutate({ id: cls.id, status: 'COMPLETED' })
                      }
                      className="rounded-full border border-emerald-200 px-3 py-1.5 text-xs font-bold text-emerald-700"
                    >
                      Mark Done
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateClassMutation.mutate({ id: cls.id, status: 'CANCELLED' })
                      }
                      className="rounded-full border border-rose-200 px-3 py-1.5 text-xs font-bold text-rose-600"
                    >
                      Cancel
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Schedule Class Modal */}
      <ModalShell
        open={createOpen}
        title="Schedule Live Class"
        onClose={() => setCreateOpen(false)}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-xs font-bold sm:col-span-2">
            Class Title *
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., JLPT N5 Listening & Particle Coaching"
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <label className="block text-xs font-bold">
            Student Contract *
            <select
              value={selectedContractId}
              onChange={(e) => {
                setSelectedContractId(e.target.value);
                const st = (studentsData?.students ?? []).find(
                  (s) => s.contractId === e.target.value,
                );
                if (st) setCourseId(st.courseId);
              }}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="">Select assigned student...</option>
              {(studentsData?.students ?? []).map((s) => (
                <option key={s.contractId} value={s.contractId}>
                  {s.student.displayName} ({s.courseTitle})
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-bold">
            Class Type
            <select
              value={classType}
              onChange={(e) => setClassType(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="PRIVATE_ONE_TO_ONE">Private 1-on-1 Class</option>
              <option value="GROUP_CLASS">Group Class</option>
              <option value="TRIAL_CLASS">Trial Class</option>
              <option value="REVISION_CLASS">Revision Class</option>
              <option value="MOCK_EXAM_DISCUSSION">Mock Exam Discussion</option>
              <option value="STUDENT_CONSULTATION">Student Consultation</option>
            </select>
          </label>
          <label className="block text-xs font-bold">
            Date
            <input
              type="date"
              value={dateStr}
              onChange={(e) => setDateStr(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block text-xs font-bold">
              Start
              <input
                type="time"
                value={startClock}
                onChange={(e) => setStartClock(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </label>
            <label className="block text-xs font-bold">
              End
              <input
                type="time"
                value={endClock}
                onChange={(e) => setEndClock(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </label>
          </div>
          <label className="block text-xs font-bold">
            Meeting Provider
            <select
              value={meetingProvider}
              onChange={(e) => setMeetingProvider(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="ZOOM">Zoom</option>
              <option value="GOOGLE_MEET">Google Meet</option>
              <option value="EXTERNAL_LINK">Secure External Link</option>
              <option value="WEBRTC_READY">Knowmili WebRTC Room (Architecture Ready)</option>
            </select>
          </label>
          <label className="block text-xs font-bold">
            Schedule Recurrence
            <select
              value={recurrence}
              onChange={(e) => setRecurrence(e.target.value as 'NONE' | 'WEEKLY')}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="NONE">Single Session</option>
              <option value="WEEKLY">Repeat Weekly (4 Weeks)</option>
            </select>
          </label>
          <label className="block text-xs font-bold sm:col-span-2">
            Meeting Link
            <input
              value={meetingLink}
              onChange={(e) => setMeetingLink(e.target.value)}
              placeholder="https://zoom.us/j/... or https://meet.google.com/..."
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <label className="block text-xs font-bold sm:col-span-2">
            Pre-Class Instructions
            <textarea
              rows={2}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setCreateOpen(false)}
            className="rounded-full border border-slate-200 px-4 py-2 text-xs font-bold"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!title.trim() || !selectedContractId || createClassMutation.isPending}
            onClick={() => createClassMutation.mutate()}
            className="rounded-full bg-black px-5 py-2 text-xs font-extrabold text-[#ADFF2F] disabled:opacity-40"
          >
            {createClassMutation.isPending ? 'Checking Conflicts...' : 'Schedule Class'}
          </button>
        </div>
      </ModalShell>

      {/* Attendance Modal */}
      <ModalShell
        open={Boolean(attendanceModal)}
        title={`Attendance: ${attendanceModal?.title ?? ''}`}
        onClose={() => setAttendanceModal(null)}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-3">
          {(attendanceModal?.students ?? []).map((st) => (
            <div key={st.id} className="flex items-center justify-between text-xs">
              <span className="font-bold">{st.displayName}</span>
              <select
                value={attMap[st.id] ?? 'PRESENT'}
                onChange={(e) =>
                  setAttMap((prev) => ({
                    ...prev,
                    [st.id]: e.target.value as 'PRESENT' | 'LATE' | 'ABSENT' | 'EXCUSED',
                  }))
                }
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 font-bold dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="PRESENT">Present</option>
                <option value="LATE">Late</option>
                <option value="ABSENT">Absent</option>
                <option value="EXCUSED">Excused</option>
              </select>
            </div>
          ))}
          <div className="flex justify-end gap-2 pt-3">
            <button
              type="button"
              onClick={() => saveAttendanceMutation.mutate()}
              className="rounded-full bg-black px-5 py-2 text-xs font-extrabold text-[#ADFF2F]"
            >
              Save Attendance
            </button>
          </div>
        </div>
      </ModalShell>
    </div>
  );
}

// ============================================================================
// 14. INTERACTIVE CALENDAR & SCHEDULING (/teacher/calendar)
// ============================================================================
