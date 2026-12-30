import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, Plus, Video } from 'lucide-react';
import { ecoFetch } from '../api/ecosystemClient';
import {
  EmptyStateCard,
  ModalShell,
  StatusBadge,
  useEcosystemToast,
} from '../components/EcosystemUiPrimitives';

type ClassDocument = {
  id: string;
  title: string;
  driveUrl: string;
  kind: 'PRESENTATION' | 'NOTE';
  audience: 'PAID' | 'FREE' | 'BOTH';
  classDate?: string;
  sectionTitle?: string;
};

type ClassManagement = {
  googleMeetConnected: boolean;
  googleAccountEmail: string;
  personalMeetUrl: string;
  documents: ClassDocument[];
};

type LiveClass = {
  id: string;
  title: string;
  courseTitle: string;
  classType: string;
  startTimeUtc: string;
  endTimeUtc: string;
  meetingProvider: string;
  meetingLink: string;
  presentationDriveUrl?: string;
  presentationTitle?: string;
  sentDocuments?: Array<{ title: string; driveUrl: string }>;
  status: string;
  students: Array<{ id: string; displayName: string }>;
};

export function TeacherClassManagementPage() {
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { pushToast } = useEcosystemToast();
  const [view, setView] = useState<'upcoming' | 'today' | 'history'>('upcoming');
  const [createOpen, setCreateOpen] = useState(searchParams.get('create') === '1');
  const [googleAccountEmail, setGoogleAccountEmail] = useState('');
  const [personalMeetUrl, setPersonalMeetUrl] = useState('');
  const [docTitle, setDocTitle] = useState('');
  const [docUrl, setDocUrl] = useState('');
  const [docKind, setDocKind] = useState<'PRESENTATION' | 'NOTE'>('NOTE');
  const [docAudience, setDocAudience] = useState<'PAID' | 'FREE' | 'BOTH'>('PAID');
  const [docDate, setDocDate] = useState('');
  const [docSection, setDocSection] = useState('');
  const [title, setTitle] = useState('');
  const [selectedContractId, setSelectedContractId] = useState(searchParams.get('contractId') || '');
  const [courseId, setCourseId] = useState('');
  const [dateStr, setDateStr] = useState(new Date().toISOString().slice(0, 10));
  const [startClock, setStartClock] = useState('18:00');
  const [endClock, setEndClock] = useState('19:00');

  const managementQuery = useQuery({
    queryKey: ['teacher-class-management'],
    queryFn: async () => {
      const data = await ecoFetch<ClassManagement>('/teacher-ecosystem/teacher/class-management');
      setGoogleAccountEmail(data.googleAccountEmail ?? '');
      setPersonalMeetUrl(data.personalMeetUrl ?? '');
      return data;
    },
  });

  const { data: classesData, isLoading } = useQuery({
    queryKey: ['eco-live-classes', view],
    queryFn: () =>
      ecoFetch<{ classes: LiveClass[] }>(`/teacher-ecosystem/teacher/live-classes?view=${view}`),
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

  const saveMeet = useMutation({
    mutationFn: () =>
      ecoFetch('/teacher-ecosystem/teacher/class-management', {
        method: 'PUT',
        body: JSON.stringify({
          googleMeetConnected: true,
          googleAccountEmail,
          personalMeetUrl,
        }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['teacher-class-management'] });
      pushToast({ title: 'Personal Google Meet connected', tone: 'success' });
    },
    onError: (err: Error) => pushToast({ title: 'Could not connect Google Meet', description: err.message, tone: 'error' }),
  });

  const saveDocument = useMutation({
    mutationFn: () =>
      ecoFetch('/teacher-ecosystem/teacher/class-management/documents', {
        method: 'PUT',
        body: JSON.stringify({
          title: docTitle,
          driveUrl: docUrl,
          kind: docKind,
          audience: docAudience,
          classDate: docDate,
          sectionTitle: docSection,
        }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['teacher-class-management'] });
      setDocTitle('');
      setDocUrl('');
      pushToast({ title: 'Drive document saved', tone: 'success' });
    },
    onError: (err: Error) => pushToast({ title: 'Could not save Drive document', description: err.message, tone: 'error' }),
  });

  const deleteDocument = useMutation({
    mutationFn: (id: string) =>
      ecoFetch(`/teacher-ecosystem/teacher/class-management/documents/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['teacher-class-management'] });
    },
  });

  const createClassMutation = useMutation({
    mutationFn: () => {
      const startUtc = new Date(`${dateStr}T${startClock}:00`).toISOString();
      const endUtc = new Date(`${dateStr}T${endClock}:00`).toISOString();
      return ecoFetch('/teacher-ecosystem/teacher/live-classes', {
        method: 'POST',
        body: JSON.stringify({
          title,
          courseId: courseId || 'CLASS',
          classType: 'PRIVATE_ONE_TO_ONE',
          contractIds: selectedContractId ? [selectedContractId] : [],
          startTimeUtc: startUtc,
          endTimeUtc: endUtc,
          meetingProvider: 'GOOGLE_MEET',
          meetingLink: '',
          recurrence: 'NONE',
          recurrenceWeeks: 1,
        }),
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-live-classes'] });
      void queryClient.invalidateQueries({ queryKey: ['eco-calendar'] });
      pushToast({ title: 'Class scheduled. Google Meet link created automatically.', tone: 'success' });
      setCreateOpen(false);
      setTitle('');
    },
    onError: (err: Error) => pushToast({ title: 'Could not schedule class', description: err.message, tone: 'error' }),
  });

  const documents = managementQuery.data?.documents ?? [];
  const presentations = useMemo(() => documents.filter((item) => item.kind === 'PRESENTATION'), [documents]);
  const notes = useMemo(() => documents.filter((item) => item.kind === 'NOTE'), [documents]);
  const classes = classesData?.classes ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black">Class Management</h1>
          <p className="text-xs text-slate-500">
            Connect your personal Google Meet, attach Drive presentations and notes, and let booked
            classes create the Meet link automatically.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-full bg-black px-5 py-2.5 text-xs font-extrabold text-[#ADFF2F]"
        >
          <Plus className="h-4 w-4" />
          Schedule class
        </button>
      </div>

      <section className="ts-tactile-card rounded-3xl border border-slate-200 bg-white p-5">
        <h2 className="text-base font-extrabold">Personal Google Meet</h2>
        <p className="mt-1 text-xs text-slate-500">
          After you connect Meet, a booked class creates the Meet link and shows it to you and the student.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-bold">
            Google account email
            <input
              value={googleAccountEmail}
              onChange={(event) => setGoogleAccountEmail(event.target.value)}
              placeholder="teacher@gmail.com"
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
            />
          </label>
          <label className="block text-xs font-bold">
            Personal Google Meet link
            <input
              value={personalMeetUrl}
              onChange={(event) => setPersonalMeetUrl(event.target.value)}
              placeholder="https://meet.google.com/xxx-xxxx-xxx"
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
            />
          </label>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => saveMeet.mutate()}
            disabled={saveMeet.isPending}
            className="rounded-full bg-black px-4 py-2 text-xs font-extrabold text-[#ADFF2F]"
          >
            {managementQuery.data?.googleMeetConnected ? 'Update Google Meet' : 'Connect Google Meet'}
          </button>
          {managementQuery.data?.googleMeetConnected && (
            <span className="text-xs font-bold text-emerald-700">Google Meet connected</span>
          )}
        </div>
      </section>

      <section className="ts-tactile-card rounded-3xl border border-slate-200 bg-white p-5">
        <h2 className="text-base font-extrabold">Drive presentations and student notes</h2>
        <p className="mt-1 text-xs text-slate-500">
          Add a Drive link for that day’s presentation so you can open it directly. Add student notes
          in advance, then choose Paid student or Free student. When that student books the class,
          the matching documents are sent automatically.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-bold">
            Title
            <input
              value={docTitle}
              onChange={(event) => setDocTitle(event.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
            />
          </label>
          <label className="block text-xs font-bold">
            Drive link
            <input
              value={docUrl}
              onChange={(event) => setDocUrl(event.target.value)}
              placeholder="https://drive.google.com/..."
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
            />
          </label>
          <label className="block text-xs font-bold">
            Type
            <select
              value={docKind}
              onChange={(event) => setDocKind(event.target.value as 'PRESENTATION' | 'NOTE')}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
            >
              <option value="PRESENTATION">Presentation for the teacher</option>
              <option value="NOTE">Note to send to the student</option>
            </select>
          </label>
          <label className="block text-xs font-bold">
            Class date
            <input
              type="date"
              value={docDate}
              onChange={(event) => setDocDate(event.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
            />
          </label>
          <label className="block text-xs font-bold sm:col-span-2">
            Section
            <input
              value={docSection}
              onChange={(event) => setDocSection(event.target.value)}
              placeholder="e.g. Hiragana, N5 Grammar"
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
            />
          </label>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {(['PAID', 'FREE', 'BOTH'] as const).map((audience) => (
            <button
              key={audience}
              type="button"
              onClick={() => setDocAudience(audience)}
              className={`rounded-full px-4 py-1.5 text-xs font-extrabold ${
                docAudience === audience ? 'bg-black text-[#ADFF2F]' : 'border border-slate-200'
              }`}
            >
              {audience === 'PAID' ? 'Paid student' : audience === 'FREE' ? 'Free student' : 'Paid and free'}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => saveDocument.mutate()}
          disabled={!docTitle.trim() || !docUrl.trim() || saveDocument.isPending}
          className="mt-4 rounded-full bg-black px-4 py-2 text-xs font-extrabold text-[#ADFF2F] disabled:opacity-40"
        >
          Save Drive document
        </button>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <div>
            <h3 className="text-sm font-extrabold">Presentations</h3>
            {presentations.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">No presentation Drive links yet.</p>
            ) : (
              <div className="mt-2 space-y-2">
                {presentations.map((item) => (
                  <div key={item.id} className="rounded-2xl border border-slate-100 p-3 text-xs">
                    <p className="font-extrabold">{item.title}</p>
                    <p className="text-slate-500">
                      {item.classDate || 'Any date'} · {item.sectionTitle || 'Any section'}
                    </p>
                    <div className="mt-2 flex gap-2">
                      <a href={item.driveUrl} target="_blank" rel="noreferrer" className="font-bold text-emerald-700">
                        Open presentation
                      </a>
                      <button type="button" onClick={() => deleteDocument.mutate(item.id)} className="font-bold text-rose-600">
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div>
            <h3 className="text-sm font-extrabold">Student notes</h3>
            {notes.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">No student Drive notes yet.</p>
            ) : (
              <div className="mt-2 space-y-2">
                {notes.map((item) => (
                  <div key={item.id} className="rounded-2xl border border-slate-100 p-3 text-xs">
                    <p className="font-extrabold">{item.title}</p>
                    <p className="text-slate-500">
                      {item.audience === 'PAID' ? 'Paid student' : item.audience === 'FREE' ? 'Free student' : 'Paid and free'}
                      {' · '}
                      {item.classDate || 'Any date'}
                    </p>
                    <div className="mt-2 flex gap-2">
                      <a href={item.driveUrl} target="_blank" rel="noreferrer" className="font-bold text-emerald-700">
                        Open note
                      </a>
                      <button type="button" onClick={() => deleteDocument.mutate(item.id)} className="font-bold text-rose-600">
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="flex gap-2">
        {(['upcoming', 'today', 'history'] as const).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setView(item)}
            className={`rounded-full px-4 py-1.5 text-xs font-extrabold capitalize ${
              view === item ? 'bg-black text-[#ADFF2F]' : 'border border-slate-200 bg-white'
            }`}
          >
            {item === 'today' ? "Today's classes" : `${item} classes`}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="ts-tactile-card h-48 animate-pulse rounded-3xl bg-white" />
      ) : classes.length === 0 ? (
        <EmptyStateCard
          title={`No ${view} classes`}
          description="Student bookings and scheduled classes appear here with the Google Meet link."
          actionLabel="Schedule class"
          onAction={() => setCreateOpen(true)}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {classes.map((cls) => (
            <div key={cls.id} className="ts-tactile-card rounded-3xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-[#F6FDE8] px-2.5 py-0.5 text-[10px] font-extrabold text-[#2E7D1B]">
                  {cls.courseTitle}
                </span>
                <StatusBadge status={cls.status} />
              </div>
              <h2 className="mt-2 text-base font-extrabold">{cls.title}</h2>
              <p className="mt-1 text-xs text-slate-500">{new Date(cls.startTimeUtc).toLocaleString()}</p>
              <p className="mt-1 text-xs text-slate-500">
                {cls.students.map((student) => student.displayName).join(', ') || 'Booked class'}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {cls.meetingLink && (
                  <a
                    href={cls.meetingLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-full bg-[#ADFF2F] px-4 py-1.5 text-xs font-black text-black"
                  >
                    <Video className="h-3.5 w-3.5" />
                    Open Google Meet
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                {cls.presentationDriveUrl && (
                  <a
                    href={cls.presentationDriveUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-4 py-1.5 text-xs font-bold"
                  >
                    Open presentation
                  </a>
                )}
              </div>
              {(cls.sentDocuments ?? []).length > 0 && (
                <div className="mt-3 space-y-1 text-xs">
                  {(cls.sentDocuments ?? []).map((doc) => (
                    <a key={doc.driveUrl} href={doc.driveUrl} target="_blank" rel="noreferrer" className="block font-bold text-emerald-700">
                      Sent note: {doc.title}
                    </a>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <ModalShell open={createOpen} title="Schedule class" onClose={() => setCreateOpen(false)}>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-xs font-bold sm:col-span-2">
            Class title
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
            />
          </label>
          <label className="block text-xs font-bold sm:col-span-2">
            Student
            <select
              value={selectedContractId}
              onChange={(event) => {
                setSelectedContractId(event.target.value);
                const student = (studentsData?.students ?? []).find((item) => item.contractId === event.target.value);
                if (student) setCourseId(student.courseId);
              }}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
            >
              <option value="">Select assigned student...</option>
              {(studentsData?.students ?? []).map((student) => (
                <option key={student.contractId} value={student.contractId}>
                  {student.student.displayName} ({student.courseTitle})
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-bold">
            Date
            <input
              type="date"
              value={dateStr}
              onChange={(event) => setDateStr(event.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
            />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block text-xs font-bold">
              Start
              <input
                type="time"
                value={startClock}
                onChange={(event) => setStartClock(event.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-2 text-sm"
              />
            </label>
            <label className="block text-xs font-bold">
              End
              <input
                type="time"
                value={endClock}
                onChange={(event) => setEndClock(event.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-2 text-sm"
              />
            </label>
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={() => setCreateOpen(false)} className="rounded-full border border-slate-200 px-4 py-2 text-xs font-bold">
            Cancel
          </button>
          <button
            type="button"
            disabled={!title.trim() || !selectedContractId || createClassMutation.isPending}
            onClick={() => createClassMutation.mutate()}
            className="rounded-full bg-black px-5 py-2 text-xs font-extrabold text-[#ADFF2F] disabled:opacity-40"
          >
            {createClassMutation.isPending ? 'Creating Meet link...' : 'Schedule class'}
          </button>
        </div>
      </ModalShell>
    </div>
  );
}
