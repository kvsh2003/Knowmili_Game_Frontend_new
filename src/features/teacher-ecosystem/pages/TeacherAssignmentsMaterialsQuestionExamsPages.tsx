import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Copy,
  Download,
  Eye,
  FileQuestion,
  FolderOpen,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { ecoDownloadFile, ecoFetch } from '../api/ecosystemClient';
import {
  EmptyStateCard,
  ModalShell,
  StatusBadge,
  useEcosystemToast,
} from '../components/EcosystemUiPrimitives';

// ============================================================================
// 15. ASSIGNMENT MANAGEMENT (/teacher/assignments)
// ============================================================================

export function TeacherAssignmentsPage() {
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { pushToast } = useEcosystemToast();

  const [createOpen, setCreateOpen] = useState(searchParams.get('create') === '1');
  const courseFilter = 'ALL';
  const [gradingSub, setGradingSub] = useState<{
    id: string;
    studentName: string;
    maxMarks: number;
    textAnswer: string;
  } | null>(null);
  const [gradeAction, setGradeAction] = useState<'GRADED' | 'RETURNED'>('GRADED');
  const [marksAwarded, setMarksAwarded] = useState(90);
  const [teacherFeedback, setTeacherFeedback] = useState('');

  // Create form
  const [title, setTitle] = useState('');
  const [courseId, setCourseId] = useState('JLPT_N5');
  const [instructions, setInstructions] = useState('');
  const [selectedContracts, setSelectedContracts] = useState<string[]>(
    searchParams.get('contractId') ? [searchParams.get('contractId')!] : [],
  );
  const [selectedQuestions, setSelectedQuestions] = useState<string[]>([]);
  const [deadlineDate, setDeadlineDate] = useState(
    new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
  );
  const [maxMarks, setMaxMarks] = useState(100);
  const [allowResubmission, setAllowResubmission] = useState(true);
  const [status, setStatus] = useState<'PUBLISHED' | 'DRAFT'>('PUBLISHED');

  const { data, isLoading } = useQuery({
    queryKey: ['eco-assignments', courseFilter],
    queryFn: () =>
      ecoFetch<{
        assignments: Array<{
          id: string;
          title: string;
          courseTitle: string;
          instructions: string;
          deadlineUtc: string;
          maxMarks: number;
          status: string;
          submissions: Array<{
            id: string;
            status: string;
            textAnswer: string;
            marksAwarded: number | null;
            gradePercentage: number | null;
            teacherFeedback: string;
            student: { displayName: string };
          }>;
        }>;
      }>(`/teacher-ecosystem/teacher/assignments?courseId=${courseFilter}`),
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

  const { data: qBank } = useQuery({
    queryKey: ['eco-questions-dropdown'],
    queryFn: () =>
      ecoFetch<{ questions: Array<{ id: string; prompt: string; courseId: string }> }>(
        '/teacher-ecosystem/teacher/questions',
      ),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      ecoFetch('/teacher-ecosystem/teacher/assignments', {
        method: 'POST',
        body: JSON.stringify({
          courseId,
          title,
          instructions,
          contractIds: selectedContracts,
          questionIds: selectedQuestions,
          deadlineUtc: new Date(`${deadlineDate}T23:59:00Z`).toISOString(),
          maxMarks,
          allowResubmission,
          status,
        }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-assignments'] });
      pushToast({ title: 'Assignment saved & assigned to students', tone: 'success' });
      setCreateOpen(false);
      setTitle('');
      setInstructions('');
    },
    onError: (err: Error) => {
      pushToast({ title: 'Failed to create assignment', description: err.message, tone: 'error' });
    },
  });

  const gradeMutation = useMutation({
    mutationFn: () =>
      ecoFetch(`/teacher-ecosystem/teacher/assignments/submissions/${gradingSub?.id}/grade`, {
        method: 'POST',
        body: JSON.stringify({
          action: gradeAction,
          marksAwarded,
          teacherFeedback,
        }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-assignments'] });
      void queryClient.invalidateQueries({ queryKey: ['eco-teacher-overview'] });
      pushToast({ title: 'Submission graded & student notified', tone: 'success' });
      setGradingSub(null);
      setTeacherFeedback('');
    },
  });

  const assignments = data?.assignments ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black">Assignment Management</h1>
          <p className="text-xs text-slate-500">
            Assign individual or multi-student homework, attach Question Bank drills, grade
            submissions, or return work for revision.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              void ecoDownloadFile(
                '/teacher-ecosystem/teacher/assignments/export.csv',
                'knowmili-assignment-grades.csv',
              )
            }
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-extrabold dark:border-slate-700 dark:bg-slate-900"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-black px-5 py-2.5 text-xs font-extrabold text-[#ADFF2F] dark:bg-[#ADFF2F] dark:text-black"
          >
            <Plus className="h-4 w-4" />
            Create Assignment
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="ts-tactile-card h-48 animate-pulse rounded-3xl bg-white dark:bg-slate-900" />
      ) : assignments.length === 0 ? (
        <EmptyStateCard
          title="No assignments created yet"
          description="Create homework assignments with deadlines and automated Student Dashboard delivery."
          actionLabel="Create First Assignment"
          onAction={() => setCreateOpen(true)}
        />
      ) : (
        <div className="space-y-4">
          {assignments.map((a) => (
            <div
              key={a.id}
              className="ts-tactile-card rounded-3xl border border-slate-200/80 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-[#F6FDE8] px-2.5 py-0.5 text-[10px] font-extrabold text-[#2E7D1B]">
                      {a.courseTitle}
                    </span>
                    <StatusBadge status={a.status} />
                  </div>
                  <h2 className="mt-1.5 text-lg font-extrabold">{a.title}</h2>
                  <p className="mt-1 text-xs text-slate-500">{a.instructions}</p>
                </div>
                <div className="text-right text-xs text-slate-500">
                  <p className="font-bold">Max Marks: {a.maxMarks}</p>
                  <p>Due: {new Date(a.deadlineUtc).toLocaleDateString()}</p>
                </div>
              </div>

              <div className="mt-4 divide-y divide-slate-100 rounded-2xl border border-slate-100 dark:divide-slate-800 dark:border-slate-800">
                {a.submissions.length === 0 ? (
                  <p className="p-3 text-xs text-slate-400">Draft — no student submissions yet.</p>
                ) : (
                  a.submissions.map((sub) => (
                    <div
                      key={sub.id}
                      className="flex flex-wrap items-center justify-between gap-3 p-3 text-xs"
                    >
                      <div>
                        <span className="font-extrabold">{sub.student.displayName}</span>
                        {sub.textAnswer && (
                          <p className="mt-0.5 line-clamp-1 text-slate-500">
                            Submission: {sub.textAnswer}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2.5">
                        <StatusBadge status={sub.status} />
                        {sub.marksAwarded !== null && (
                          <span className="font-black text-emerald-700">
                            {sub.marksAwarded}/{a.maxMarks} ({sub.gradePercentage}%)
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setGradingSub({
                              id: sub.id,
                              studentName: sub.student.displayName,
                              maxMarks: a.maxMarks,
                              textAnswer: sub.textAnswer,
                            });
                            setMarksAwarded(sub.marksAwarded ?? a.maxMarks);
                            setTeacherFeedback(sub.teacherFeedback ?? '');
                          }}
                          className="rounded-full bg-black px-3.5 py-1 text-[11px] font-extrabold text-[#ADFF2F]"
                        >
                          Review & Grade
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Assignment Modal */}
      <ModalShell
        open={createOpen}
        title="Create Homework Assignment"
        onClose={() => setCreateOpen(false)}
      >
        <div className="space-y-4">
          <label className="block text-xs font-bold">
            Assignment Title *
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., JLPT N5 Te-Form & Particle Worksheet"
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <label className="block text-xs font-bold">
            Instructions *
            <textarea
              rows={3}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </label>

          <div>
            <span className="block text-xs font-bold">Assign to Student Contracts *</span>
            <div className="mt-1.5 max-h-32 space-y-1 overflow-y-auto rounded-xl border border-slate-200 p-2.5 text-xs dark:border-slate-700">
              {(studentsData?.students ?? []).map((st) => (
                <label key={st.contractId} className="flex items-center gap-2 font-semibold">
                  <input
                    type="checkbox"
                    checked={selectedContracts.includes(st.contractId)}
                    onChange={(e) => {
                      setCourseId(st.courseId);
                      setSelectedContracts((prev) =>
                        e.target.checked
                          ? [...prev, st.contractId]
                          : prev.filter((x) => x !== st.contractId),
                      );
                    }}
                  />
                  {st.student.displayName} ({st.courseTitle})
                </label>
              ))}
            </div>
          </div>

          {(qBank?.questions ?? []).length > 0 && (
            <div>
              <span className="block text-xs font-bold">
                Attach Questions from Question Bank (Optional)
              </span>
              <div className="mt-1.5 max-h-28 space-y-1 overflow-y-auto rounded-xl border border-slate-200 p-2.5 text-xs dark:border-slate-700">
                {(qBank?.questions ?? []).slice(0, 15).map((q) => (
                  <label key={q.id} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={selectedQuestions.includes(q.id)}
                      onChange={(e) =>
                        setSelectedQuestions((prev) =>
                          e.target.checked ? [...prev, q.id] : prev.filter((x) => x !== q.id),
                        )
                      }
                    />
                    <span className="line-clamp-1">{q.prompt}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block text-xs font-bold">
              Deadline Date
              <input
                type="date"
                value={deadlineDate}
                onChange={(e) => setDeadlineDate(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </label>
            <label className="block text-xs font-bold">
              Maximum Marks
              <input
                type="number"
                min={1}
                value={maxMarks}
                onChange={(e) => setMaxMarks(Number(e.target.value))}
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </label>
            <label className="block text-xs font-bold">
              Status
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'PUBLISHED' | 'DRAFT')}
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="PUBLISHED">Publish Now</option>
                <option value="DRAFT">Save as Draft</option>
              </select>
            </label>
          </div>
          <label className="flex items-center gap-2 text-xs font-bold">
            <input
              type="checkbox"
              checked={allowResubmission}
              onChange={(e) => setAllowResubmission(e.target.checked)}
            />
            Allow student resubmission after review
          </label>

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
              disabled={
                !title.trim() ||
                !instructions.trim() ||
                selectedContracts.length === 0 ||
                createMutation.isPending
              }
              onClick={() => createMutation.mutate()}
              className="rounded-full bg-black px-5 py-2 text-xs font-extrabold text-[#ADFF2F] disabled:opacity-40"
            >
              Save Assignment
            </button>
          </div>
        </div>
      </ModalShell>

      {/* Grade Submission Modal */}
      <ModalShell
        open={Boolean(gradingSub)}
        title={`Review Submission — ${gradingSub?.studentName ?? ''}`}
        onClose={() => setGradingSub(null)}
        maxWidthClass="max-w-lg"
      >
        <div className="space-y-4">
          <div className="rounded-2xl bg-slate-50 p-3.5 text-xs dark:bg-slate-800">
            <span className="block font-extrabold text-slate-500">Student Answer:</span>
            <p className="mt-1 whitespace-pre-wrap">
              {gradingSub?.textAnswer || '(No text answer submitted yet)'}
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs font-bold">
              Outcome
              <select
                value={gradeAction}
                onChange={(e) => setGradeAction(e.target.value as 'GRADED' | 'RETURNED')}
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="GRADED">Grade & Complete</option>
                <option value="RETURNED">Return for Correction</option>
              </select>
            </label>
            <label className="block text-xs font-bold">
              Marks (Max {gradingSub?.maxMarks})
              <input
                type="number"
                min={0}
                max={gradingSub?.maxMarks ?? 100}
                value={marksAwarded}
                onChange={(e) => setMarksAwarded(Number(e.target.value))}
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </label>
          </div>
          <label className="block text-xs font-bold">
            Written Feedback *
            <textarea
              rows={3}
              value={teacherFeedback}
              onChange={(e) => setTeacherFeedback(e.target.value)}
              placeholder="Explain grammar corrections and praise strong points..."
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={!teacherFeedback.trim() || gradeMutation.isPending}
              onClick={() => gradeMutation.mutate()}
              className="rounded-full bg-black px-5 py-2 text-xs font-extrabold text-[#ADFF2F] disabled:opacity-40"
            >
              Submit Review
            </button>
          </div>
        </div>
      </ModalShell>
    </div>
  );
}

// ============================================================================
// 16. STUDY MATERIALS LIBRARY (/teacher/materials)
// ============================================================================

const MATERIAL_TYPES = [
  'PDF',
  'IMAGE',
  'VIDEO',
  'AUDIO',
  'EXTERNAL_LINK',
  'TEXT_NOTE',
  'VOCABULARY_SHEET',
  'KANJI_WORKSHEET',
  'GRAMMAR_EXPLANATION',
  'PRESENTATION',
];

export function TeacherStudyMaterialsPage() {
  const heading = 'Study Material Library';
  const subtitle =
    'Organize PDFs, videos, audio drills, kanji worksheets, and grammar sheets by folder and course with protected student permissions.';
  const addLabel = 'Add Study Material';
  const emptyTitle = 'Your study library is empty';
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { pushToast } = useEcosystemToast();

  const [q, setQ] = useState('');
  const [folderFilter, setFolderFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [createOpen, setCreateOpen] = useState(searchParams.get('create') === '1');
  const [previewItem, setPreviewItem] = useState<Record<string, unknown> | null>(null);

  const [title, setTitle] = useState('');
  const [courseId, setCourseId] = useState('JLPT_N5');
  const [folderName, setFolderName] = useState('Grammar & Notes');
  const [lessonTag, setLessonTag] = useState('Week 1');
  const [materialType, setMaterialType] = useState('GRAMMAR_EXPLANATION');
  const [visibility, setVisibility] = useState<'ALL_MY_STUDENTS' | 'PRIVATE'>('ALL_MY_STUDENTS');
  const [externalUrl, setExternalUrl] = useState('');
  const [textContent, setTextContent] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['eco-materials', q, folderFilter, typeFilter],
    queryFn: () => {
      const qs = new URLSearchParams();
      if (q) qs.set('q', q);
      if (folderFilter !== 'ALL') qs.set('folderName', folderFilter);
      if (typeFilter !== 'ALL') qs.set('materialType', typeFilter);
      return ecoFetch<{
        folders: string[];
        materials: Array<Record<string, unknown>>;
      }>(`/teacher-ecosystem/teacher/materials?${qs.toString()}`);
    },
  });

  const { data: courses } = useQuery({
    queryKey: ['eco-release-courses'],
    queryFn: () =>
      ecoFetch<Array<{ courseId: string; title: string }>>('/teacher-ecosystem/courses'),
  });

  const saveMutation = useMutation({
    mutationFn: () =>
      ecoFetch('/teacher-ecosystem/teacher/materials', {
        method: 'POST',
        body: JSON.stringify({
          courseId,
          folderName,
          lessonTag,
          title,
          materialType,
          visibility,
          externalUrl,
          fileUrl: externalUrl,
          textContent,
        }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-materials'] });
      pushToast({ title: 'Study material added to library', tone: 'success' });
      setCreateOpen(false);
      setTitle('');
      setTextContent('');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      ecoFetch(`/teacher-ecosystem/teacher/materials/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-materials'] });
      pushToast({ title: 'Material removed', tone: 'info' });
    },
  });

  const materials = data?.materials ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black">{heading}</h1>
          <p className="text-xs text-slate-500">{subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-full bg-black px-5 py-2.5 text-xs font-extrabold text-[#ADFF2F] dark:bg-[#ADFF2F] dark:text-black"
        >
          <Upload className="h-4 w-4" />
          {addLabel}
        </button>
      </div>

      {/* Search & Folder Filters */}
      <div className="ts-tactile-card grid gap-3 rounded-3xl border border-slate-200 bg-white p-4 sm:grid-cols-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search title, tag, or lesson..."
            className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
        <select
          value={folderFilter}
          onChange={(e) => setFolderFilter(e.target.value)}
          className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="ALL">All Folders</option>
          {(data?.folders ?? []).map((f) => (
            <option key={f} value={f}>
              Folder: {f}
            </option>
          ))}
        </select>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="ALL">All Material Types</option>
          {MATERIAL_TYPES.map((mt) => (
            <option key={mt} value={mt}>
              {mt.replace(/_/g, ' ')}
            </option>
          ))}
        </select>
      </div>

      {isLoading ? (
        <div className="ts-tactile-card h-48 animate-pulse rounded-3xl bg-white dark:bg-slate-900" />
      ) : materials.length === 0 ? (
        <EmptyStateCard
          title={emptyTitle}
          description="Upload vocabulary sheets, PDFs, audio drills, and grammar notes for your courses."
          actionLabel="Upload Material"
          onAction={() => setCreateOpen(true)}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {materials.map((m) => (
            <div
              key={String(m.id)}
              className="ts-tactile-card flex flex-col justify-between rounded-3xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#F6FDE8] px-2.5 py-0.5 text-[10px] font-extrabold text-[#2E7D1B]">
                    <FolderOpen className="h-3 w-3" />
                    {String(m.folderName)}
                  </span>
                  <span className="text-[10px] font-extrabold text-slate-400">
                    {String(m.materialType).replace(/_/g, ' ')}
                  </span>
                </div>
                <h2 className="mt-2 text-base font-extrabold">{String(m.title)}</h2>
                <p className="text-[11px] font-semibold text-emerald-700">
                  {String(m.courseTitle)} {m.lessonTag ? `• ${String(m.lessonTag)}` : ''}
                </p>
                {Boolean(m.textContent) && (
                  <p className="mt-2 line-clamp-2 text-xs text-slate-500">
                    {String(m.textContent)}
                  </p>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                <span className="text-[11px] text-slate-400">
                  {String(m.visibility).replace(/_/g, ' ')} • {String(m.completedCount ?? 0)} read
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPreviewItem(m)}
                    className="rounded-full border border-slate-200 p-1.5 hover:bg-slate-50 dark:border-slate-700"
                  >
                    <Eye className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteMutation.mutate(String(m.id))}
                    className="rounded-full border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Material Modal */}
      <ModalShell
        open={createOpen}
        title={addLabel}
        onClose={() => setCreateOpen(false)}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-xs font-bold sm:col-span-2">
            Title *
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., JLPT N5 Essential 100 Kanji Stroke Worksheet"
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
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
            Material Type
            <select
              value={materialType}
              onChange={(e) => setMaterialType(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              {MATERIAL_TYPES.map((mt) => (
                <option key={mt} value={mt}>
                  {mt.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-bold">
            Folder Name
            <input
              value={folderName}
              onChange={(e) => setFolderName(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <label className="block text-xs font-bold">
            Lesson / Unit Tag
            <input
              value={lessonTag}
              onChange={(e) => setLessonTag(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <label className="block text-xs font-bold">
            Access Permission
            <select
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as 'ALL_MY_STUDENTS' | 'PRIVATE')}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="ALL_MY_STUDENTS">All My Course Students</option>
              <option value="PRIVATE">Private Teacher Reference Only</option>
            </select>
          </label>
          <label className="block text-xs font-bold sm:col-span-2">
            File / Media / External Learning URL
            <input
              value={externalUrl}
              onChange={(e) => setExternalUrl(e.target.value)}
              placeholder="https://... (PDF, Video, Audio, Presentation)"
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <label className="block text-xs font-bold sm:col-span-2">
            Rich Study Content / Vocabulary / Grammar Notes
            <textarea
              rows={4}
              value={textContent}
              onChange={(e) => setTextContent(e.target.value)}
              placeholder="Write Japanese examples, furigana notes, or vocabulary rows..."
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            disabled={!title.trim() || saveMutation.isPending}
            onClick={() => saveMutation.mutate()}
            className="rounded-full bg-black px-5 py-2 text-xs font-extrabold text-[#ADFF2F] disabled:opacity-40"
          >
            Save Material
          </button>
        </div>
      </ModalShell>

      {/* Preview Modal */}
      <ModalShell
        open={Boolean(previewItem)}
        title={String(previewItem?.title ?? 'Material Preview')}
        subtitle={`${String(previewItem?.courseTitle ?? '')} • ${String(previewItem?.materialType ?? '')}`}
        onClose={() => setPreviewItem(null)}
      >
        <div className="space-y-4 text-xs">
          {Boolean(previewItem?.externalUrl) && (
            <a
              href={String(previewItem?.externalUrl)}
              target="_blank"
              rel="noreferrer"
              className="inline-block rounded-full bg-[#ADFF2F] px-4 py-2 font-black text-black"
            >
              Open Attached Resource ↗
            </a>
          )}
          <div className="rounded-2xl bg-slate-50 p-4 whitespace-pre-wrap dark:bg-slate-800">
            {String(previewItem?.textContent || 'Attached file resource ready for students.')}
          </div>
        </div>
      </ModalShell>
    </div>
  );
}

// ============================================================================
// 17A. QUESTION BANK (/teacher/question-bank — 10 QUESTION TYPES)
// ============================================================================

const QUESTION_TYPES = [
  'MULTIPLE_CHOICE',
  'MULTIPLE_SELECTION',
  'TRUE_OR_FALSE',
  'FILL_IN_BLANKS',
  'MATCHING',
  'SENTENCE_ORDERING',
  'READING_COMPREHENSION',
  'LISTENING_COMPREHENSION',
  'SHORT_ANSWER',
  'IMAGE_BASED',
];

export function TeacherQuestionBankPage() {
  const queryClient = useQueryClient();
  const { pushToast } = useEcosystemToast();

  const [courseFilter, setCourseFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [createOpen, setCreateOpen] = useState(false);

  const [courseId, setCourseId] = useState('JLPT_N5');
  const [subject, setSubject] = useState('GRAMMAR');
  const [topic, setTopic] = useState('Particles (は・が・を)');
  const [difficulty, setDifficulty] = useState<'EASY' | 'MEDIUM' | 'HARD'>('MEDIUM');
  const [questionType, setQuestionType] = useState('MULTIPLE_CHOICE');
  const [prompt, setPrompt] = useState('');
  const [readingPassage, setReadingPassage] = useState('');
  const [optA, setOptA] = useState('');
  const [optB, setOptB] = useState('');
  const [optC, setOptC] = useState('');
  const [optD, setOptD] = useState('');
  const [correctAnswer, setCorrectAnswer] = useState('A');
  const [explanation, setExplanation] = useState('');
  const [translation, setTranslation] = useState('');
  const [marks, setMarks] = useState(2);

  const { data, isLoading } = useQuery({
    queryKey: ['eco-questions', courseFilter, typeFilter],
    queryFn: () =>
      ecoFetch<{ questions: Array<Record<string, unknown>> }>(
        `/teacher-ecosystem/teacher/questions?courseId=${courseFilter}&questionType=${typeFilter}`,
      ),
  });

  const { data: courses } = useQuery({
    queryKey: ['eco-release-courses'],
    queryFn: () =>
      ecoFetch<Array<{ courseId: string; title: string }>>('/teacher-ecosystem/courses'),
  });

  const createQMutation = useMutation({
    mutationFn: () =>
      ecoFetch('/teacher-ecosystem/teacher/questions', {
        method: 'POST',
        body: JSON.stringify({
          courseId,
          subject,
          topic,
          difficulty,
          questionType,
          prompt,
          readingPassage,
          options: [
            { key: 'A', text: optA },
            { key: 'B', text: optB },
            { key: 'C', text: optC },
            { key: 'D', text: optD },
          ].filter((o) => o.text.trim()),
          correctAnswer:
            questionType === 'MULTIPLE_SELECTION' || questionType === 'SENTENCE_ORDERING'
              ? correctAnswer.split(',').map((s) => s.trim())
              : correctAnswer,
          explanation,
          translation,
          marks,
        }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-questions'] });
      pushToast({ title: 'Question saved to Question Bank', tone: 'success' });
      setCreateOpen(false);
      setPrompt('');
    },
  });

  const deleteQMutation = useMutation({
    mutationFn: (id: string) =>
      ecoFetch(`/teacher-ecosystem/teacher/questions/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-questions'] });
      pushToast({ title: 'Question deleted', tone: 'info' });
    },
  });

  const questions = data?.questions ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black">Question Bank</h1>
          <p className="text-xs text-slate-500">
            Extends Knowmili's exam question repository across all 10 language & technical SSW
            question structures.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-full bg-black px-5 py-2.5 text-xs font-extrabold text-[#ADFF2F] dark:bg-[#ADFF2F] dark:text-black"
        >
          <Plus className="h-4 w-4" />
          Author Question
        </button>
      </div>

      <div className="ts-tactile-card grid gap-3 rounded-3xl border border-slate-200 bg-white p-4 sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-900">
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
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="ALL">All 10 Question Types</option>
          {QUESTION_TYPES.map((qt) => (
            <option key={qt} value={qt}>
              {qt.replace(/_/g, ' ')}
            </option>
          ))}
        </select>
      </div>

      {isLoading ? (
        <div className="ts-tactile-card h-48 animate-pulse rounded-3xl bg-white dark:bg-slate-900" />
      ) : questions.length === 0 ? (
        <EmptyStateCard
          title="No questions matching this filter"
          description="Author custom JLPT, JFT-Basic, or SSW questions for assignments and mock exams."
          actionLabel="Author First Question"
          onAction={() => setCreateOpen(true)}
        />
      ) : (
        <div className="space-y-3">
          {questions.map((q) => (
            <div
              key={String(q.id)}
              className="ts-tactile-card flex items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#F6FDE8] px-2.5 py-0.5 text-[10px] font-extrabold text-[#2E7D1B]">
                    {String(q.courseId)} • {String(q.subject)}
                  </span>
                  <span className="text-[10px] font-bold text-slate-400">
                    {String(q.questionType).replace(/_/g, ' ')} • {String(q.difficulty)} (
                    {String(q.marks ?? 1)} pts)
                  </span>
                </div>
                <p className="mt-2 flex items-center gap-1.5 text-sm font-extrabold">
                  <FileQuestion className="h-4 w-4 shrink-0 text-emerald-600" />
                  {String(q.prompt)}
                </p>
                {Boolean(q.explanation) && (
                  <p className="mt-1 text-slate-500">Explanation: {String(q.explanation)}</p>
                )}
              </div>
              {q.source === 'TEACHER_BANK' && (
                <button
                  type="button"
                  onClick={() => deleteQMutation.mutate(String(q.id))}
                  className="rounded-full border border-rose-200 p-2 text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      <ModalShell
        open={createOpen}
        title="Author Question Bank Item"
        onClose={() => setCreateOpen(false)}
      >
        <div className="grid gap-3.5 sm:grid-cols-2">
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
            Question Type
            <select
              value={questionType}
              onChange={(e) => setQuestionType(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              {QUESTION_TYPES.map((qt) => (
                <option key={qt} value={qt}>
                  {qt.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-bold">
            Skill Subject
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="VOCABULARY">Vocabulary</option>
              <option value="GRAMMAR">Grammar</option>
              <option value="KANJI">Kanji</option>
              <option value="READING">Reading</option>
              <option value="LISTENING">Listening</option>
              <option value="TECHNICAL_SSW">Technical SSW</option>
            </select>
          </label>
          <label className="block text-xs font-bold">
            Topic & Difficulty
            <div className="mt-1 flex gap-2">
              <input
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="h-10 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as 'EASY' | 'MEDIUM' | 'HARD')}
                className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-2 text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="EASY">Easy</option>
                <option value="MEDIUM">Medium</option>
                <option value="HARD">Hard</option>
              </select>
            </div>
          </label>
          {questionType === 'READING_COMPREHENSION' && (
            <label className="block text-xs font-bold sm:col-span-2">
              Reading Passage
              <textarea
                rows={3}
                value={readingPassage}
                onChange={(e) => setReadingPassage(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </label>
          )}
          <label className="block text-xs font-bold sm:col-span-2">
            Question Prompt *
            <textarea
              rows={2}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="わたし（　　）まいにち日本語をべんきょうします。"
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <input
            value={optA}
            onChange={(e) => setOptA(e.target.value)}
            placeholder="Option A (e.g., は)"
            className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
          <input
            value={optB}
            onChange={(e) => setOptB(e.target.value)}
            placeholder="Option B (e.g., を)"
            className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
          <input
            value={optC}
            onChange={(e) => setOptC(e.target.value)}
            placeholder="Option C (e.g., に)"
            className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
          <input
            value={optD}
            onChange={(e) => setOptD(e.target.value)}
            placeholder="Option D (e.g., で)"
            className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
          <label className="block text-xs font-bold">
            Correct Answer (e.g. A, true, or comma-list)
            <input
              value={correctAnswer}
              onChange={(e) => setCorrectAnswer(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <label className="block text-xs font-bold">
            Marks
            <input
              type="number"
              min={1}
              value={marks}
              onChange={(e) => setMarks(Number(e.target.value))}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <label className="block text-xs font-bold">
            Explanation
            <input
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <label className="block text-xs font-bold">
            English Translation
            <input
              value={translation}
              onChange={(e) => setTranslation(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            disabled={!prompt.trim() || createQMutation.isPending}
            onClick={() => createQMutation.mutate()}
            className="rounded-full bg-black px-5 py-2 text-xs font-extrabold text-[#ADFF2F] disabled:opacity-40"
          >
            Save Question
          </button>
        </div>
      </ModalShell>
    </div>
  );
}

// ============================================================================
// 17B. EXAM MANAGEMENT & EXAM RESULTS (/teacher/exams & /teacher/exam-results)
// ============================================================================

export function TeacherExamsPage({ mode = 'builder' }: { mode?: 'builder' | 'results' }) {
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { pushToast } = useEcosystemToast();

  const [createOpen, setCreateOpen] = useState(searchParams.get('create') === '1');
  const [reviewAttempt, setReviewAttempt] = useState<{
    id: string;
    studentName: string;
    score: number;
    maxScore: number;
  } | null>(null);
  const [feedback, setFeedback] = useState('');

  const [title, setTitle] = useState('');
  const [courseId, setCourseId] = useState('JLPT_N5');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [passingScorePercent, setPassingScorePercent] = useState(70);
  const [randomizeQuestions, setRandomizeQuestions] = useState(true);
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<string[]>([]);
  const [selectedContractIds, setSelectedContractIds] = useState<string[]>([]);
  const [status, setStatus] = useState<'PUBLISHED' | 'DRAFT'>('PUBLISHED');

  const { data, isLoading } = useQuery({
    queryKey: ['eco-exams'],
    queryFn: () =>
      ecoFetch<{
        exams: Array<Record<string, unknown>>;
        attempts: Array<Record<string, unknown>>;
      }>('/teacher-ecosystem/teacher/exams'),
  });

  const { data: qBank } = useQuery({
    queryKey: ['eco-questions-for-exam'],
    queryFn: () =>
      ecoFetch<{ questions: Array<{ id: string; prompt: string; source: string }> }>(
        '/teacher-ecosystem/teacher/questions',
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

  const createExamMutation = useMutation({
    mutationFn: () =>
      ecoFetch('/teacher-ecosystem/teacher/exams', {
        method: 'POST',
        body: JSON.stringify({
          courseId,
          title,
          examType: 'MOCK_EXAM',
          durationMinutes,
          passingScorePercent,
          randomizeQuestions,
          contractIds: selectedContractIds,
          status,
          sections: [
            {
              id: 'sec_1',
              title: 'Main Assessment Section',
              questionIds: selectedQuestionIds,
            },
          ],
        }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-exams'] });
      pushToast({
        title: 'Exam created! Contract students take it with zero duplicate diamond charges.',
        tone: 'success',
      });
      setCreateOpen(false);
      setTitle('');
    },
  });

  const duplicateMutation = useMutation({
    mutationFn: (id: string) =>
      ecoFetch(`/teacher-ecosystem/teacher/exams/${id}/duplicate`, { method: 'POST' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-exams'] });
      pushToast({ title: 'Exam duplicated as draft', tone: 'success' });
    },
  });

  const reviewMutation = useMutation({
    mutationFn: () =>
      ecoFetch(`/teacher-ecosystem/teacher/exams/attempts/${reviewAttempt?.id}/review`, {
        method: 'POST',
        body: JSON.stringify({
          teacherFeedback: feedback,
          publishResult: true,
        }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-exams'] });
      pushToast({ title: 'Exam feedback published to student', tone: 'success' });
      setReviewAttempt(null);
      setFeedback('');
    },
  });

  if (mode === 'results') {
    const attempts = data?.attempts ?? [];
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-black">Exam Results & Evaluation</h1>
          <p className="text-xs text-slate-500">
            Review student mock exam attempts, inspect scores, and publish personalized written
            feedback.
          </p>
        </div>

        {isLoading ? (
          <div className="ts-tactile-card h-48 animate-pulse rounded-3xl bg-white dark:bg-slate-900" />
        ) : attempts.length === 0 ? (
          <EmptyStateCard
            title="No submitted exam attempts yet"
            description="When assigned students complete a mock exam, their automatic score and question breakdown appear here."
          />
        ) : (
          <div className="space-y-3">
            {attempts.map((att) => {
              const st = (att.student as { displayName?: string } | undefined)?.displayName ?? 'Student';
              return (
                <div
                  key={String(att.id)}
                  className="ts-tactile-card flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-5 text-xs dark:border-slate-800 dark:bg-slate-900"
                >
                  <div>
                    <span className="font-extrabold text-slate-900 dark:text-white">{st}</span>
                    <p className="mt-0.5 text-slate-500">
                      Course: {String(att.courseId)} • Score: {String(att.score)}/
                      {String(att.maxScore)} ({String(att.percentage)}%)
                    </p>
                    {Boolean(att.teacherFeedback) && (
                      <p className="mt-1 text-emerald-700">
                        Feedback: {String(att.teacherFeedback)}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={att.passed ? 'APPROVED' : 'NEEDS_ATTENTION'} />
                    <button
                      type="button"
                      onClick={() =>
                        setReviewAttempt({
                          id: String(att.id),
                          studentName: st,
                          score: Number(att.score ?? 0),
                          maxScore: Number(att.maxScore ?? 100),
                        })
                      }
                      className="rounded-full bg-black px-4 py-1.5 font-extrabold text-[#ADFF2F]"
                    >
                      Publish Feedback
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <ModalShell
          open={Boolean(reviewAttempt)}
          title={`Publish Exam Feedback — ${reviewAttempt?.studentName ?? ''}`}
          onClose={() => setReviewAttempt(null)}
          maxWidthClass="max-w-md"
        >
          <div className="space-y-4">
            <label className="block text-xs font-bold">
              Personalized Feedback *
              <textarea
                rows={3}
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                placeholder="Highlight strong sections and recommended revision topics..."
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </label>
            <div className="flex justify-end">
              <button
                type="button"
                disabled={!feedback.trim() || reviewMutation.isPending}
                onClick={() => reviewMutation.mutate()}
                className="rounded-full bg-black px-5 py-2 text-xs font-extrabold text-[#ADFF2F]"
              >
                Publish Result
              </button>
            </div>
          </div>
        </ModalShell>
      </div>
    );
  }

  const exams = data?.exams ?? [];
  const teacherQuestions = (qBank?.questions ?? []).filter((q) => q.source === 'TEACHER_BANK');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black">Exam Management & Mock Builder</h1>
          <p className="text-xs text-slate-500">
            Assemble timed mock exams from your Question Bank and assign them to students without
            charging extra Knowmili diamonds.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-full bg-black px-5 py-2.5 text-xs font-extrabold text-[#ADFF2F] dark:bg-[#ADFF2F] dark:text-black"
        >
          <Plus className="h-4 w-4" />
          Create Exam
        </button>
      </div>

      {isLoading ? (
        <div className="ts-tactile-card h-48 animate-pulse rounded-3xl bg-white dark:bg-slate-900" />
      ) : exams.length === 0 ? (
        <EmptyStateCard
          title="No teacher exams created yet"
          description="Build custom JLPT, JFT-Basic, and SSW mock tests with configurable timers and passing thresholds."
          actionLabel="Create First Exam"
          onAction={() => setCreateOpen(true)}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {exams.map((ex) => (
            <div
              key={String(ex.id)}
              className="ts-tactile-card flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-[#F6FDE8] px-2.5 py-0.5 text-[10px] font-extrabold text-[#2E7D1B]">
                    {String(ex.courseTitle ?? ex.courseId)}
                  </span>
                  <StatusBadge status={String(ex.status)} />
                </div>
                <h2 className="mt-2 text-base font-extrabold">{String(ex.title)}</h2>
                <p className="mt-1 text-xs text-slate-500">
                  Duration: {String(ex.durationMinutes)}m • Passing: {String(ex.passingScorePercent)}
                  % • Attempts: {String(ex.attemptCount ?? 0)}
                </p>
              </div>
              <div className="mt-4 flex justify-end border-t border-slate-100 pt-3 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => duplicateMutation.mutate(String(ex.id))}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3.5 py-1.5 text-xs font-bold hover:bg-slate-50 dark:border-slate-700"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Duplicate
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ModalShell open={createOpen} title="Create Mock / Practice Exam" onClose={() => setCreateOpen(false)}>
        <div className="space-y-4">
          <label className="block text-xs font-bold">
            Exam Title *
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., JLPT N5 Full Mid-Term Mock Test"
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block text-xs font-bold">
              Duration (Mins)
              <input
                type="number"
                min={5}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </label>
            <label className="block text-xs font-bold">
              Passing Score %
              <input
                type="number"
                min={10}
                max={100}
                value={passingScorePercent}
                onChange={(e) => setPassingScorePercent(Number(e.target.value))}
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </label>
            <label className="block text-xs font-bold">
              Status
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'PUBLISHED' | 'DRAFT')}
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="PUBLISHED">Published</option>
                <option value="DRAFT">Draft</option>
              </select>
            </label>
          </div>
          <label className="flex items-center gap-2 text-xs font-bold">
            <input
              type="checkbox"
              checked={randomizeQuestions}
              onChange={(e) => setRandomizeQuestions(e.target.checked)}
            />
            Randomize question order
          </label>

          <div>
            <span className="block text-xs font-bold">Select Questions from Question Bank</span>
            <div className="mt-1.5 max-h-32 space-y-1 overflow-y-auto rounded-xl border border-slate-200 p-2.5 text-xs dark:border-slate-700">
              {teacherQuestions.length === 0 ? (
                <p className="text-slate-400">Author questions in Question Bank first.</p>
              ) : (
                teacherQuestions.map((q) => (
                  <label key={q.id} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={selectedQuestionIds.includes(q.id)}
                      onChange={(e) =>
                        setSelectedQuestionIds((prev) =>
                          e.target.checked ? [...prev, q.id] : prev.filter((x) => x !== q.id),
                        )
                      }
                    />
                    <span className="line-clamp-1">{q.prompt}</span>
                  </label>
                ))
              )}
            </div>
          </div>

          <div>
            <span className="block text-xs font-bold">Assign to Student Contracts</span>
            <div className="mt-1.5 max-h-28 space-y-1 overflow-y-auto rounded-xl border border-slate-200 p-2.5 text-xs dark:border-slate-700">
              {(studentsData?.students ?? []).map((st) => (
                <label key={st.contractId} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={selectedContractIds.includes(st.contractId)}
                    onChange={(e) => {
                      setCourseId(st.courseId);
                      setSelectedContractIds((prev) =>
                        e.target.checked
                          ? [...prev, st.contractId]
                          : prev.filter((x) => x !== st.contractId),
                      );
                    }}
                  />
                  {st.student.displayName} ({st.courseTitle})
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={!title.trim() || createExamMutation.isPending}
              onClick={() => createExamMutation.mutate()}
              className="rounded-full bg-black px-5 py-2 text-xs font-extrabold text-[#ADFF2F] disabled:opacity-40"
            >
              Save Exam
            </button>
          </div>
        </div>
      </ModalShell>
    </div>
  );
}
