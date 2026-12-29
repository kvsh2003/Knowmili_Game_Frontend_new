import { useEffect, useRef, useState } from 'react';
import { Bold, Italic, List, ListOrdered, Underline } from 'lucide-react';
import { sanitizeTheoryHtml } from '@/features/admin-theory/theoryDocShared';
import { teacherAuthFetch } from './teacherAuthFetch';

export interface TeacherTheoryRecord {
  id: string;
  title: string;
  summary: string;
  documentHtml: string;
  questionId?: string;
  paperTitle?: string;
  subCategoryTitle?: string;
  updatedAt?: string;
}

const EMPTY_PAGE =
  '<h1>Theory explanation</h1><p>Write the full explanation for this question.</p>';

export function TeacherQuestionTheoryEditor({
  questionId,
  theoryId,
  paperTitle,
  paperType,
  countryCode,
  categoryId,
  categoryTitle,
  subCategoryId,
  subCategoryTitle,
  onSaved,
  onDraft,
}: {
  questionId: string;
  theoryId?: string;
  paperTitle: string;
  paperType: string;
  countryCode: string;
  categoryId: string;
  categoryTitle: string;
  subCategoryId: string;
  subCategoryTitle: string;
  onSaved: (theory: TeacherTheoryRecord) => void;
  onDraft?: (draft: { title: string; summary: string; documentHtml: string }) => void;
}) {
  const editorRef = useRef<HTMLDivElement>(null);
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [html, setHtml] = useState(EMPTY_PAGE);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (!theoryId) {
        setTitle('');
        setSummary('');
        setHtml(EMPTY_PAGE);
        return;
      }
      const res = await teacherAuthFetch(`/teacher-ecosystem/teacher/theory/${theoryId}`);
      if (!res.ok || cancelled) return;
      const theory = (await res.json()) as TeacherTheoryRecord;
      if (cancelled) return;
      setTitle(theory.title ?? '');
      setSummary(theory.summary ?? '');
      setHtml(theory.documentHtml || EMPTY_PAGE);
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [theoryId]);

  useEffect(() => {
    if (editorRef.current && editorRef.current.innerHTML !== html) {
      editorRef.current.innerHTML = html;
    }
  }, [html]);

  const run = (command: string, value?: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false, value);
    setHtml(editorRef.current?.innerHTML ?? html);
  };

  const saveTheory = async () => {
    const nextTitle = title.trim();
    const documentHtml = sanitizeTheoryHtml(editorRef.current?.innerHTML ?? html);
    if (!nextTitle) {
      setError('Theory title is required.');
      return;
    }
    if (
      !documentHtml.replace(/<[^>]+>/g, '').trim() &&
      !/<(?:svg|table|img)\b/i.test(documentHtml)
    ) {
      setError('Write the theory explanation on the A4 page.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const res = await teacherAuthFetch('/teacher-ecosystem/teacher/theory', {
        method: 'PUT',
        body: JSON.stringify({
          id: theoryId || undefined,
          title: nextTitle,
          summary: summary.trim(),
          documentHtml,
          countryCode,
          categoryId,
          categoryTitle,
          subCategoryId,
          subCategoryTitle,
          questionId,
          paperTitle,
          paperType,
          status: 'PUBLISHED',
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string | string[] };
        const message = Array.isArray(body.message) ? body.message.join(' ') : body.message;
        throw new Error(message || 'Could not save this theory.');
      }
      const saved = (await res.json()) as TeacherTheoryRecord;
      setNotice('Theory saved to your Theory Library and connected to this question.');
      onSaved(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save this theory.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-3 space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
      <p className="text-xs font-extrabold uppercase tracking-wide text-slate-500">
        Full theory explanation
      </p>
      <label className="block">
        <span className="text-xs font-bold text-slate-700">Theory title *</span>
        <input
          value={title}
          onChange={(event) => {
            setTitle(event.target.value);
            onDraft?.({
              title: event.target.value,
              summary,
              documentHtml: editorRef.current?.innerHTML ?? html,
            });
          }}
          className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-black"
        />
      </label>
      <label className="block">
        <span className="text-xs font-bold text-slate-700">Summary</span>
        <textarea
          value={summary}
          onChange={(event) => {
            setSummary(event.target.value);
            onDraft?.({
              title,
              summary: event.target.value,
              documentHtml: editorRef.current?.innerHTML ?? html,
            });
          }}
          rows={2}
          className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-black"
        />
      </label>
      <div className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-slate-50 p-2">
        <button
          type="button"
          onClick={() => run('bold')}
          className="rounded-lg p-2 hover:bg-white"
          aria-label="Bold"
        >
          <Bold className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => run('italic')}
          className="rounded-lg p-2 hover:bg-white"
          aria-label="Italic"
        >
          <Italic className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => run('underline')}
          className="rounded-lg p-2 hover:bg-white"
          aria-label="Underline"
        >
          <Underline className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => run('formatBlock', 'H1')}
          className="rounded-lg px-2 py-1 text-xs font-bold hover:bg-white"
        >
          H1
        </button>
        <button
          type="button"
          onClick={() => run('formatBlock', 'H2')}
          className="rounded-lg px-2 py-1 text-xs font-bold hover:bg-white"
        >
          H2
        </button>
        <button
          type="button"
          onClick={() => run('insertUnorderedList')}
          className="rounded-lg p-2 hover:bg-white"
          aria-label="Bullet list"
        >
          <List className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => run('insertOrderedList')}
          className="rounded-lg p-2 hover:bg-white"
          aria-label="Numbered list"
        >
          <ListOrdered className="h-4 w-4" />
        </button>
      </div>
      <div className="overflow-x-auto rounded-2xl bg-slate-100 p-4">
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          onInput={() => {
            const nextHtml = editorRef.current?.innerHTML ?? '';
            setHtml(nextHtml);
            onDraft?.({ title, summary, documentHtml: nextHtml });
          }}
          className="mx-auto min-h-[720px] w-full max-w-[794px] bg-white px-12 py-14 text-[15px] leading-7 text-slate-900 shadow-md outline-none"
        />
      </div>
      {error && <p className="text-xs font-bold text-rose-600">{error}</p>}
      {notice && <p className="text-xs font-bold text-emerald-700">{notice}</p>}
      <button
        type="button"
        onClick={() => void saveTheory()}
        disabled={saving}
        className="rounded-xl bg-black px-4 py-2 text-xs font-extrabold text-white disabled:opacity-60"
      >
        {saving ? 'Saving theory...' : 'Save theory'}
      </button>
    </div>
  );
}
