import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpen, Trash2 } from 'lucide-react';
import { sanitizeTheoryHtml } from '@/features/admin-theory/theoryDocShared';
import { teacherAuthFetch } from '../teacherAuthFetch';
import type { TeacherTheoryRecord } from '../TeacherQuestionTheoryEditor';

export function TeacherTheoryLibraryPage() {
  const { teacherId = '' } = useParams();
  const queryClient = useQueryClient();
  const [openId, setOpenId] = useState('');

  const { data: items = [], isLoading } = useQuery<TeacherTheoryRecord[]>({
    queryKey: ['teacher-theory-library', teacherId],
    queryFn: async () => {
      const res = await teacherAuthFetch('/teacher-ecosystem/teacher/theory');
      if (!res.ok) throw new Error('Could not load Theory Library.');
      return (await res.json()) as TeacherTheoryRecord[];
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await teacherAuthFetch(`/teacher-ecosystem/teacher/theory/${id}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Could not delete this theory.');
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['teacher-theory-library', teacherId] });
    },
  });

  const openTheory = useMemo(
    () => items.find((item) => item.id === openId) ?? null,
    [items, openId],
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Theory Library</h1>
        <p className="mt-1 text-sm text-slate-600">
          Full theory explanations saved from Exam Management stay here under your teacher account.
        </p>
      </div>

      {isLoading ? (
        <p className="text-sm text-slate-600">Loading theory...</p>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <BookOpen className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-3 text-sm font-bold text-slate-800">No theory saved yet</p>
          <p className="mt-1 text-xs text-slate-500">
            In Exam Management, tick Brief explanation on a question and save the theory.
          </p>
          <Link
            to={`/teacher/${teacherId}/exams`}
            className="mt-4 inline-block text-sm font-bold text-[#a435f0]"
          >
            Open Exam Management
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <div className="space-y-3">
            {items.map((item) => (
              <div key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4">
                <button
                  type="button"
                  onClick={() => setOpenId(item.id)}
                  className="w-full text-left"
                >
                  <p className="text-sm font-extrabold text-slate-900">{item.title}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {item.subCategoryTitle || 'Exam theory'}
                    {item.paperTitle ? ` · ${item.paperTitle}` : ''}
                  </p>
                  {item.summary && <p className="mt-2 text-sm text-slate-600">{item.summary}</p>}
                </button>
                <button
                  type="button"
                  onClick={() => deleteMutation.mutate(item.id)}
                  className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              </div>
            ))}
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            {openTheory ? (
              <article
                className="theory-docs-scope mx-auto min-h-[640px] max-w-[794px] bg-white px-10 py-12 shadow-md"
                dangerouslySetInnerHTML={{ __html: sanitizeTheoryHtml(openTheory.documentHtml) }}
              />
            ) : (
              <p className="text-sm text-slate-600">Select a theory to read the A4 explanation.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
