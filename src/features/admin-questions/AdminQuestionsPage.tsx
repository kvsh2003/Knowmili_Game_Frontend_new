import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Plus, Search, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { env } from '@/config/env';

interface AdminQuestion {
  id: string;
  code: string;
  questionType: string;
  courseCode: string;
  difficulty: number;
  instruction: string;
  status: string;
  version: number;
}

export function AdminQuestionsPage({
  initialView = 'all',
}: {
  initialView?: 'all' | 'types' | 'import' | 'reported';
}) {
  const [search, setSearch] = useState('');
  const [importOpen, setImportOpen] = useState(initialView === 'import');
  const [csvText, setCsvText] = useState(
    'code,questionType,courseCode,instruction\nQ-N5-100,MULTIPLE_CHOICE,JLPT_N5,Select correct particle',
  );

  const { data: questions = [], isLoading } = useQuery<AdminQuestion[]>({
    queryKey: ['admin-questions'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/questions`);
      if (!res.ok) throw new Error('Failed to load questions');
      return (await res.json()) as AdminQuestion[];
    },
  });

  const filtered = questions.filter((q) => {
    const s = search.trim().toLowerCase();
    return (
      !s ||
      q.code.toLowerCase().includes(s) ||
      q.instruction.toLowerCase().includes(s) ||
      q.questionType.toLowerCase().includes(s)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            {initialView === 'types'
              ? 'Question Types'
              : initialView === 'import'
                ? 'Bulk Question Import'
                : initialView === 'reported'
                  ? 'Reported Questions'
                  : 'All Questions'}
          </h1>
          <p className="text-sm text-slate-500">
            Centralized, reusable questions across courses, lessons, and mock exams.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            onClick={() => setImportOpen((v) => !v)}
            className="rounded-xl text-xs font-bold"
          >
            <Upload className="mr-1.5 h-4 w-4" />
            Bulk Import (CSV / JSON)
          </Button>
          <Button asChild className="rounded-xl bg-[#000000] text-xs font-bold text-white">
            <Link to="/admin/questions/create">
              <Plus className="mr-1.5 h-4 w-4" />
              Create Question
            </Link>
          </Button>
        </div>
      </div>

      {importOpen && (
        <div className="rounded-2xl  -black/15 bg-white p-5 shadow-md shadow-black/5">
          <h2 className="text-sm font-extrabold text-slate-900">
            Bulk Import Preview (Imported items enter DRAFT state)
          </h2>
          <textarea
            rows={4}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="mt-3 w-full rounded-xl  -slate-200 p-3 font-mono text-xs"
          />
          <p className="mt-2 text-[11px] text-slate-500">
            Detected {Math.max(0, csvText.trim().split('\n').length - 1)} data row(s) ready for
            row-level validation.
          </p>
        </div>
      )}

      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by ID, instruction, or mechanic..."
          className="h-9 w-full rounded-xl  -slate-200 bg-white pr-3 pl-9 text-xs"
        />
      </div>

      <div className="overflow-hidden rounded-2xl  -slate-200 bg-white shadow-md shadow-black/5">
        <table className="w-full text-left text-xs">
          <thead className="-b -slate-200 bg-slate-50 font-bold text-slate-600">
            <tr>
              <th className="px-4 py-3">Code</th>
              <th className="px-4 py-3">Question Preview</th>
              <th className="px-4 py-3">Mechanic</th>
              <th className="px-4 py-3">Course</th>
              <th className="px-4 py-3">Diff</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-slate-400">
                  Loading question bank...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-slate-400">
                  No questions found. Click &ldquo;Create Question&rdquo; to open the Dynamic
                  Question Builder.
                </td>
              </tr>
            ) : (
              filtered.map((q) => (
                <tr key={q.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-bold text-slate-900">{q.code}</td>
                  <td className="px-4 py-3">{q.instruction}</td>
                  <td className="px-4 py-3">{q.questionType}</td>
                  <td className="px-4 py-3">{q.courseCode}</td>
                  <td className="px-4 py-3">{q.difficulty}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-[#F6FDE8] px-2.5 py-0.5 text-[10px] font-bold text-[#000000]">
                      {q.status}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
