import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@/stores/auth.store';
import { ecoFetch } from '../api/ecosystemClient';
import {
  TeacherCatalogCoursePicker,
  type TeacherTeachingCatalog,
} from '../components/TeacherCatalogCoursePicker';

type SubjectSetupResponse = {
  selectedCourseIds: string[];
  subjectSetupSkipped: boolean;
  requests: Array<{
    id: string;
    subjectName: string;
    qualifications: string;
    requestAddToPlatform: boolean;
    status: string;
  }>;
};

export function TeacherSubjectSetupPage() {
  const { teacherId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const [subjectName, setSubjectName] = useState('');
  const [qualifications, setQualifications] = useState('');
  const [requestAddToPlatform, setRequestAddToPlatform] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['eco-teacher-subject-setup'],
    queryFn: () => ecoFetch<SubjectSetupResponse>('/teacher-ecosystem/teacher/subject-setup'),
    enabled: Boolean(accessToken && user?.role === 'TEACHER'),
  });

  const catalogQuery = useQuery({
    queryKey: ['eco-teacher-teaching-catalog', user?.id],
    queryFn: () => ecoFetch<TeacherTeachingCatalog>('/teacher-ecosystem/teacher/teaching-catalog'),
    enabled: Boolean(accessToken && user?.role === 'TEACHER'),
  });

  const addedIds = data?.selectedCourseIds ?? [];

  const saveMutation = useMutation({
    mutationFn: (courseIds: string[]) =>
      ecoFetch<SubjectSetupResponse>('/teacher-ecosystem/teacher/subjects', {
        method: 'POST',
        body: JSON.stringify({ courseIds }),
      }),
    onSuccess: (result) => {
      setFormError(null);
      setFormSuccess('Selected subjects were added.');
      void queryClient.setQueryData(['eco-teacher-subject-setup'], result);
      void queryClient.invalidateQueries({ queryKey: ['eco-teacher-courses'] });
      void queryClient.invalidateQueries({ queryKey: ['eco-teacher-teaching-catalog'] });
    },
    onError: (err: Error) => setFormError(err.message),
  });

  const scopeMutation = useMutation({
    mutationFn: (scope: { languages: string[]; countryCodes: string[]; allCountries: boolean }) =>
      ecoFetch<TeacherTeachingCatalog>('/teacher-ecosystem/teacher/teaching-scope', {
        method: 'PUT',
        body: JSON.stringify(scope),
      }),
    onSuccess: (catalog) => {
      queryClient.setQueryData(['eco-teacher-teaching-catalog', user?.id], catalog);
    },
    onError: (err: Error) => setFormError(err.message),
  });

  const skipMutation = useMutation({
    mutationFn: () =>
      ecoFetch('/teacher-ecosystem/teacher/subject-setup/skip', {
        method: 'POST',
      }),
    onSuccess: () => {
      void navigate(`/teacher/${user?.id ?? teacherId}`, { replace: true });
    },
    onError: (err: Error) => setFormError(err.message),
  });

  const requestMutation = useMutation({
    mutationFn: () =>
      ecoFetch('/teacher-ecosystem/teacher/subject-requests', {
        method: 'POST',
        body: JSON.stringify({
          subjectName: subjectName.trim(),
          qualifications: qualifications.trim(),
          requestAddToPlatform,
        }),
      }),
    onSuccess: () => {
      setFormError(null);
      setFormSuccess('Your subject request was sent to Knowmili.');
      setSubjectName('');
      setQualifications('');
      setRequestAddToPlatform(false);
      void queryClient.invalidateQueries({ queryKey: ['eco-teacher-subject-setup'] });
    },
    onError: (err: Error) => {
      setFormSuccess(null);
      setFormError(err.message);
    },
  });

  if (!accessToken || !user) {
    return <Navigate to={`/login?redirect=${encodeURIComponent(`/teacher/${teacherId ?? ''}/subject-setup`)}`} replace />;
  }
  if (user.role !== 'TEACHER' && user.role !== 'ADMIN') {
    return <Navigate to={`/${user.id}/dashboard`} replace />;
  }
  if (user.role === 'TEACHER' && teacherId && teacherId !== user.id) {
    return <Navigate to={`/teacher/${user.id}/subject-setup`} replace />;
  }

  return (
    <div className="min-h-screen bg-[#F6FDE8] px-4 py-8 text-black">
      <div className="mx-auto w-full max-w-3xl rounded-[28px] border border-[#ADFF2F]/50 bg-white p-6 shadow-xl sm:p-8">
        <p className="text-[11px] font-extrabold tracking-[0.18em] text-slate-500">TEACHER SETUP</p>
        <h1 className="mt-2 text-2xl font-black sm:text-3xl">Which subjects do you teach?</h1>
        <p className="mt-2 text-sm text-slate-600">
          Choose the language and countries you teach, then pick a main category and its real
          courses. If your course is missing, send a request with your qualifications.
        </p>

        <div className="mt-6">
          {isLoading || catalogQuery.isLoading ? (
            <div className="h-40 animate-pulse rounded-3xl bg-slate-100" />
          ) : isError || catalogQuery.isError || !catalogQuery.data ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm">
              <p className="font-bold">System courses could not load.</p>
              <button
                type="button"
                onClick={() => {
                  void refetch();
                  void catalogQuery.refetch();
                }}
                className="mt-3 rounded-full bg-black px-4 py-2 text-xs font-extrabold text-[#ADFF2F]"
              >
                Retry
              </button>
            </div>
          ) : (
            <TeacherCatalogCoursePicker
              catalog={catalogQuery.data}
              addedIds={addedIds}
              savingScope={scopeMutation.isPending}
              addingCourseId={saveMutation.isPending ? saveMutation.variables?.[0] ?? null : null}
              onSaveScope={(scope) => scopeMutation.mutateAsync(scope).then(() => undefined)}
              onAddCourse={(courseId) => saveMutation.mutateAsync([courseId]).then(() => undefined)}
            />
          )}
        </div>

        <div className="mt-6 rounded-3xl border border-slate-200 bg-slate-50 p-5">
          <h2 className="text-base font-extrabold">Request a missing subject</h2>
          <p className="mt-1 text-xs text-slate-500">
            Tell us the subject you want to teach and add your qualifications. If you are qualified,
            you can also ask Knowmili to add that subject.
          </p>
          <label className="mt-4 block text-xs font-bold">
            Subject
            <input
              value={subjectName}
              onChange={(e) => setSubjectName(e.target.value)}
              placeholder="Subject you want to teach"
              className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
            />
          </label>
          <label className="mt-3 block text-xs font-bold">
            Qualifications
            <textarea
              rows={4}
              value={qualifications}
              onChange={(e) => setQualifications(e.target.value)}
              placeholder="Degrees, certificates, teaching experience, and exam results"
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-3 text-sm"
            />
          </label>
          <label className="mt-3 flex items-start gap-2 text-xs font-bold">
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
            onClick={() => {
              setFormError(null);
              setFormSuccess(null);
              if (!subjectName.trim()) {
                setFormError('Enter the subject you want to teach.');
                return;
              }
              if (qualifications.trim().length < 10) {
                setFormError('Add your qualifications for this subject.');
                return;
              }
              requestMutation.mutate();
            }}
            className="mt-4 rounded-full bg-black px-5 py-2 text-xs font-extrabold text-[#ADFF2F] disabled:opacity-50"
          >
            {requestMutation.isPending ? 'Sending request...' : 'Send subject request'}
          </button>
        </div>

        {(data?.requests.length ?? 0) > 0 && (
          <div className="mt-5 space-y-2">
            <h2 className="text-sm font-extrabold">Your subject requests</h2>
            {data?.requests.map((request) => (
              <div key={request.id} className="rounded-2xl border border-slate-200 px-4 py-3 text-xs">
                <p className="font-extrabold">{request.subjectName}</p>
                <p className="mt-1 text-slate-500">{request.status}</p>
              </div>
            ))}
          </div>
        )}

        {formError && <p className="mt-4 text-sm font-semibold text-rose-600">{formError}</p>}
        {formSuccess && <p className="mt-4 text-sm font-semibold text-emerald-700">{formSuccess}</p>}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            disabled={skipMutation.isPending}
            onClick={() => skipMutation.mutate()}
            className="rounded-full border border-slate-200 px-5 py-2.5 text-xs font-extrabold text-slate-700"
          >
            {addedIds.length > 0 ? 'Continue to dashboard' : 'Skip for now'}
          </button>
        </div>
      </div>
    </div>
  );
}
