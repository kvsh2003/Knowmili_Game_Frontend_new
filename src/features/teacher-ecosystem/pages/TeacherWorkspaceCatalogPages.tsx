import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, X } from 'lucide-react';
import { useAuthStore } from '@/stores/auth.store';
import { ecoFetch } from '../api/ecosystemClient';
import {
  TeacherCatalogCoursePicker,
  type TeacherTeachingCatalog,
} from '../components/TeacherCatalogCoursePicker';
import {
  EmptyStateCard,
  ModalShell,
  StatusBadge,
  formatMoney,
  useEcosystemToast,
} from '../components/EcosystemUiPrimitives';

// ============================================================================
// 1. HIRE REQUESTS PAGE (/teacher/hire-requests)
// ============================================================================

export function TeacherHireRequestsPage() {
  const queryClient = useQueryClient();
  const { pushToast } = useEcosystemToast();
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [respondingReq, setRespondingReq] = useState<{
    id: string;
    studentName: string;
    decision: 'ACCEPT' | 'REJECT';
  } | null>(null);
  const [responseNote, setResponseNote] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['eco-hire-requests', statusFilter],
    queryFn: () =>
      ecoFetch<{
        requests: Array<{
          id: string;
          courseTitle: string;
          learningGoals: string;
          preferredExamDate: string | null;
          preferredScheduleNotes: string;
          status: string;
          createdAt: string;
          packageSnapshot: {
            name: string;
            price: number;
            currency: string;
            liveClassesCount: number;
            durationDays: number;
          };
          student: { displayName: string; email: string };
        }>;
      }>(`/teacher-ecosystem/teacher/hire-requests?status=${encodeURIComponent(statusFilter)}`),
  });

  const respondMutation = useMutation({
    mutationFn: (vars: { id: string; decision: 'ACCEPT' | 'REJECT'; note: string }) =>
      ecoFetch(`/teacher-ecosystem/teacher/hire-requests/${vars.id}/respond`, {
        method: 'POST',
        body: JSON.stringify({ decision: vars.decision, note: vars.note }),
      }),
    onSuccess: (_res, vars) => {
      void queryClient.invalidateQueries({ queryKey: ['eco-hire-requests'] });
      void queryClient.invalidateQueries({ queryKey: ['eco-teacher-overview'] });
      pushToast({
        title:
          vars.decision === 'ACCEPT'
            ? 'Request accepted — student notified for checkout'
            : 'Hire request declined',
        tone: 'success',
      });
      setRespondingReq(null);
      setResponseNote('');
    },
    onError: (err: Error) => {
      pushToast({ title: 'Action failed', description: err.message, tone: 'error' });
    },
  });

  const requests = data?.requests ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black">Student Hire Requests</h1>
          <p className="text-xs text-slate-500">
            Review student learning goals and target exam dates. Accepted requests proceed to
            verified payment before contract activation.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {['ALL', 'PENDING', 'AWAITING_PAYMENT', 'ACTIVE', 'REJECTED', 'CANCELLED'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
                statusFilter === st
                  ? 'bg-black text-[#ADFF2F] dark:bg-[#ADFF2F] dark:text-black'
                  : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {st.replace(/_/g, ' ')}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="ts-tactile-card h-48 animate-pulse rounded-3xl bg-white dark:bg-slate-900" />
      ) : requests.length === 0 ? (
        <EmptyStateCard
          title="No hire requests matching this filter"
          description="Publish teaching packages on your verified profile so students can request personalized mentorship."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {requests.map((req) => (
            <div
              key={req.id}
              className="ts-tactile-card flex flex-col justify-between rounded-3xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="rounded-full bg-[#F6FDE8] px-2.5 py-0.5 text-[11px] font-extrabold text-[#2E7D1B]">
                      {req.courseTitle}
                    </span>
                    <h2 className="mt-1.5 text-base font-extrabold">{req.student.displayName}</h2>
                  </div>
                  <StatusBadge status={req.status} />
                </div>

                <div className="mt-3 rounded-2xl bg-slate-50 p-3.5 text-xs dark:bg-slate-800/60">
                  <div className="flex items-center justify-between font-extrabold">
                    <span>{req.packageSnapshot?.name}</span>
                    <span>
                      {formatMoney(req.packageSnapshot?.price, req.packageSnapshot?.currency)}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {req.packageSnapshot?.durationDays} days •{' '}
                    {req.packageSnapshot?.liveClassesCount} live classes
                  </p>
                </div>

                <div className="mt-3 space-y-1.5 text-xs">
                  <p className="font-bold text-slate-700 dark:text-slate-200">Learning Goals:</p>
                  <p className="text-slate-600 dark:text-slate-300">{req.learningGoals}</p>
                  {req.preferredExamDate && (
                    <p className="text-[11px] font-semibold text-emerald-700 dark:text-[#ADFF2F]">
                      Target Exam Date: {new Date(req.preferredExamDate).toLocaleDateString()}
                    </p>
                  )}
                </div>
              </div>

              {req.status === 'PENDING' && (
                <div className="mt-5 flex items-center gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() =>
                      setRespondingReq({
                        id: req.id,
                        studentName: req.student.displayName,
                        decision: 'ACCEPT',
                      })
                    }
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-black py-2.5 text-xs font-extrabold text-[#ADFF2F] hover:bg-neutral-800 dark:bg-[#ADFF2F] dark:text-black"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Accept Request
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setRespondingReq({
                        id: req.id,
                        studentName: req.student.displayName,
                        decision: 'REJECT',
                      })
                    }
                    className="inline-flex items-center justify-center gap-1.5 rounded-full border border-rose-200 px-4 py-2.5 text-xs font-bold text-rose-600 hover:bg-rose-50 dark:border-rose-800 dark:hover:bg-rose-950/30"
                  >
                    <X className="h-3.5 w-3.5" />
                    Decline
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <ModalShell
        open={Boolean(respondingReq)}
        title={
          respondingReq?.decision === 'ACCEPT'
            ? `Accept ${respondingReq.studentName}'s Request`
            : `Decline ${respondingReq?.studentName}'s Request`
        }
        onClose={() => setRespondingReq(null)}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <label className="block text-xs font-bold">
            {respondingReq?.decision === 'ACCEPT'
              ? 'Welcome Note for Student (Optional)'
              : 'Reason for Declining'}
            <textarea
              rows={3}
              value={responseNote}
              onChange={(e) => setResponseNote(e.target.value)}
              placeholder={
                respondingReq?.decision === 'ACCEPT'
                  ? 'Looking forward to helping you pass your target exam!'
                  : 'Currently fully booked for evening slots.'
              }
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRespondingReq(null)}
              className="rounded-full border border-slate-200 px-4 py-2 text-xs font-bold"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={respondMutation.isPending}
              onClick={() =>
                respondingReq &&
                respondMutation.mutate({
                  id: respondingReq.id,
                  decision: respondingReq.decision,
                  note: responseNote,
                })
              }
              className={`rounded-full px-5 py-2 text-xs font-extrabold ${
                respondingReq?.decision === 'ACCEPT'
                  ? 'bg-black text-[#ADFF2F]'
                  : 'bg-rose-600 text-white'
              }`}
            >
              {respondMutation.isPending ? 'Submitting...' : 'Confirm'}
            </button>
          </div>
        </div>
      </ModalShell>
    </div>
  );
}

// ============================================================================
// 2. MY COURSES PAGE (/teacher/courses)
// ============================================================================

export function TeacherCoursesPage() {
  const queryClient = useQueryClient();
  const { pushToast } = useEcosystemToast();
  const teacherId = useAuthStore((s) => s.user?.id);
  const [editingCourse, setEditingCourse] = useState<{
    courseId: string;
    title: string;
    supportsPrivate: boolean;
    supportsGroup: boolean;
    teachingMethodology: string;
    isActive: boolean;
  } | null>(null);
  const [requestSubject, setRequestSubject] = useState('');
  const [requestQualifications, setRequestQualifications] = useState('');
  const [requestAddToPlatform, setRequestAddToPlatform] = useState(false);

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['eco-teacher-courses', teacherId],
    queryFn: () =>
      ecoFetch<{
        services: Array<{
          id: string;
          courseId: string;
          courseTitle: string;
          supportsPrivate: boolean;
          supportsGroup: boolean;
          teachingMethodology: string;
          isActive: boolean;
        }>;
      }>('/teacher-ecosystem/teacher/courses'),
    retry: 3,
    refetchOnWindowFocus: true,
  });

  const catalogQuery = useQuery({
    queryKey: ['eco-teacher-teaching-catalog', teacherId],
    queryFn: () => ecoFetch<TeacherTeachingCatalog>('/teacher-ecosystem/teacher/teaching-catalog'),
    retry: 3,
  });

  const scopeMutation = useMutation({
    mutationFn: (scope: { languages: string[]; countryCodes: string[]; allCountries: boolean }) =>
      ecoFetch<TeacherTeachingCatalog>('/teacher-ecosystem/teacher/teaching-scope', {
        method: 'PUT',
        body: JSON.stringify(scope),
      }),
    onSuccess: (catalog) => {
      queryClient.setQueryData(['eco-teacher-teaching-catalog', teacherId], catalog);
    },
    onError: (err: Error) => {
      pushToast({ title: 'Could not save language and countries', description: err.message, tone: 'error' });
    },
  });

  const saveMutation = useMutation({
    mutationFn: (course: {
      courseId: string;
      supportsPrivate: boolean;
      supportsGroup: boolean;
      teachingMethodology: string;
      isActive: boolean;
    }) =>
      ecoFetch('/teacher-ecosystem/teacher/courses', {
        method: 'PUT',
        body: JSON.stringify({
          courseId: course.courseId,
          supportsPrivate: course.supportsPrivate,
          supportsGroup: course.supportsGroup,
          teachingMethodology: course.teachingMethodology,
          isActive: course.isActive,
        }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-teacher-courses'] });
      void queryClient.invalidateQueries({ queryKey: ['eco-teacher-teaching-catalog'] });
      void queryClient.invalidateQueries({ queryKey: ['eco-teacher-profile'] });
      pushToast({ title: 'Course teaching service updated', tone: 'success' });
      setEditingCourse(null);
    },
    onError: (err: Error) => {
      pushToast({ title: 'Failed to update course', description: err.message, tone: 'error' });
    },
  });

  const requestMutation = useMutation({
    mutationFn: () =>
      ecoFetch('/teacher-ecosystem/teacher/subject-requests', {
        method: 'POST',
        body: JSON.stringify({
          subjectName: requestSubject.trim(),
          qualifications: requestQualifications.trim(),
          requestAddToPlatform,
        }),
      }),
    onSuccess: () => {
      pushToast({ title: 'Subject request sent to Knowmili', tone: 'success' });
      setRequestSubject('');
      setRequestQualifications('');
      setRequestAddToPlatform(false);
    },
    onError: (err: Error) => {
      pushToast({ title: 'Could not send subject request', description: err.message, tone: 'error' });
    },
  });

  const serviceByCourse = new Map((data?.services ?? []).map((s) => [s.courseId, s]));
  const activeCourseCount = (data?.services ?? []).filter((service) => service.isActive).length;
  const addedIds = (data?.services ?? [])
    .filter((service) => service.isActive)
    .map((service) => service.courseId);
  const coursesLoading = isLoading || catalogQuery.isLoading;
  const coursesFailed = isError || catalogQuery.isError;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black">My Teaching Courses</h1>
        <p className="text-xs text-slate-500">
          Choose the language and countries you teach, then pick a main category and its real
          courses. Students can see you after you add a course.
        </p>
      </div>

      {activeCourseCount === 0 && !coursesLoading && !coursesFailed && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-800">
          You are hidden from students until you add at least one subject.
        </div>
      )}

      {coursesLoading ? (
        <div className="ts-tactile-card h-48 animate-pulse rounded-3xl bg-white dark:bg-slate-900" />
      ) : coursesFailed || !catalogQuery.data ? (
        <div className="rounded-3xl border border-rose-200 bg-rose-50 p-5 text-sm dark:border-rose-900 dark:bg-rose-950/40">
          <p className="font-extrabold text-rose-800 dark:text-rose-200">System courses could not load.</p>
          <p className="mt-1 text-xs text-rose-700 dark:text-rose-300">
            {error instanceof Error
              ? error.message
              : catalogQuery.error instanceof Error
                ? catalogQuery.error.message
                : 'The course list request failed.'}
          </p>
          <button
            type="button"
            onClick={() => {
              void refetch();
              void catalogQuery.refetch();
            }}
            className="mt-3 rounded-full bg-black px-4 py-2 text-xs font-extrabold text-[#ADFF2F]"
          >
            {isFetching || catalogQuery.isFetching ? 'Retrying…' : 'Retry'}
          </button>
        </div>
      ) : (
        <TeacherCatalogCoursePicker
          catalog={catalogQuery.data}
          addedIds={addedIds}
          savingScope={scopeMutation.isPending}
          addingCourseId={saveMutation.isPending ? saveMutation.variables?.courseId ?? null : null}
          onSaveScope={(scope) => scopeMutation.mutateAsync(scope).then(() => undefined)}
          onAddCourse={(courseId) =>
            saveMutation.mutateAsync({
              courseId,
              supportsPrivate: true,
              supportsGroup: false,
              teachingMethodology: '',
              isActive: true,
            }).then(() => undefined)
          }
          onConfigureCourse={(course) => {
            const svc = serviceByCourse.get(course.id);
            setEditingCourse({
              courseId: course.id,
              title: course.title,
              supportsPrivate: svc?.supportsPrivate ?? true,
              supportsGroup: svc?.supportsGroup ?? false,
              teachingMethodology: svc?.teachingMethodology ?? '',
              isActive: true,
            });
          }}
        />
      )}

      <div className="ts-tactile-card rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-sm font-extrabold">Request a missing subject</h2>
        <p className="mt-1 text-xs text-slate-500">
          Add the subject you want and your qualifications. If you are qualified, you can also ask
          Knowmili to add that subject.
        </p>
        <input
          value={requestSubject}
          onChange={(e) => setRequestSubject(e.target.value)}
          placeholder="Subject you want to teach"
          className="mt-3 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
        />
        <textarea
          rows={3}
          value={requestQualifications}
          onChange={(e) => setRequestQualifications(e.target.value)}
          placeholder="Your qualifications for this subject"
          className="mt-2 w-full rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-700 dark:bg-slate-800"
        />
        <label className="mt-2 flex items-start gap-2 text-xs font-bold">
          <input
            type="checkbox"
            checked={requestAddToPlatform}
            onChange={(e) => setRequestAddToPlatform(e.target.checked)}
            className="mt-0.5"
          />
          I have the qualifications and want Knowmili to add this subject
        </label>
        <button
          type="button"
          disabled={requestMutation.isPending}
          onClick={() => requestMutation.mutate()}
          className="mt-3 rounded-full bg-black px-4 py-2 text-xs font-extrabold text-[#ADFF2F]"
        >
          {requestMutation.isPending ? 'Sending...' : 'Send subject request'}
        </button>
      </div>

      <ModalShell
        open={Boolean(editingCourse)}
        title={`Configure ${editingCourse?.title ?? ''}`}
        onClose={() => setEditingCourse(null)}
        maxWidthClass="max-w-lg"
      >
        {editingCourse && (
          <div className="space-y-4">
            <label className="flex items-center gap-2 text-xs font-extrabold">
              <input
                type="checkbox"
                checked={editingCourse.isActive}
                onChange={(e) =>
                  setEditingCourse({ ...editingCourse, isActive: e.target.checked })
                }
              />
              Offer this course on my Teacher Profile
            </label>
            <div className="flex gap-4">
              <label className="flex items-center gap-2 text-xs font-bold">
                <input
                  type="checkbox"
                  checked={editingCourse.supportsPrivate}
                  onChange={(e) =>
                    setEditingCourse({ ...editingCourse, supportsPrivate: e.target.checked })
                  }
                />
                Private 1-on-1 Classes
              </label>
              <label className="flex items-center gap-2 text-xs font-bold">
                <input
                  type="checkbox"
                  checked={editingCourse.supportsGroup}
                  onChange={(e) =>
                    setEditingCourse({ ...editingCourse, supportsGroup: e.target.checked })
                  }
                />
                Group Classes
              </label>
            </div>
            <label className="block text-xs font-bold">
              Course-Specific Teaching Methodology
              <textarea
                rows={3}
                value={editingCourse.teachingMethodology}
                onChange={(e) =>
                  setEditingCourse({ ...editingCourse, teachingMethodology: e.target.value })
                }
                placeholder="How do you prepare students for this specific exam?"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingCourse(null)}
                className="rounded-full border border-slate-200 px-4 py-2 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saveMutation.isPending}
                onClick={() => saveMutation.mutate(editingCourse)}
                className="rounded-full bg-black px-5 py-2 text-xs font-extrabold text-[#ADFF2F]"
              >
                Save Service
              </button>
            </div>
          </div>
        )}
      </ModalShell>
    </div>
  );
}
