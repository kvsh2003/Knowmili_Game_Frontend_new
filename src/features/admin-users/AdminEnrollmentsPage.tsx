import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Flame, RotateCcw, Search, Trophy } from 'lucide-react';
import { env } from '@/config/env';

interface EnrollmentRecord {
  id: string;
  userId: string;
  studentName: string;
  studentEmail: string;
  subCategoryId: string;
  subCategoryTitle: string;
  totalLevels: number;
  completedLevelNumbers: number[];
  lastLevelNumber: number;
  xpEarned: number;
  updatedAt: string;
}

export function AdminEnrollmentsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');

  const { data: enrollments = [], isLoading } = useQuery<EnrollmentRecord[]>({
    queryKey: ['admin-enrollments'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/enrollments`);
      if (!res.ok) throw new Error('Failed to load enrollments');
      return (await res.json()) as EnrollmentRecord[];
    },
  });

  const resetMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/enrollments/${id}/reset`, {
        method: 'POST',
      });
      if (!res.ok) throw new Error('Failed to reset progress');
      return res.json();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-enrollments'] });
    },
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrollments.filter(
      (e) =>
        !q ||
        e.studentName.toLowerCase().includes(q) ||
        e.studentEmail.toLowerCase().includes(q) ||
        e.subCategoryTitle.toLowerCase().includes(q),
    );
  }, [enrollments, search]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Enrollments &amp; Progress</h1>
        <p className="text-sm text-slate-500">
          Inspect per-student course progress, completed levels, XP earned, and reset progress if
          needed.
        </p>
      </div>

      <div className="rounded-2xl  -slate-200 bg-white p-4 shadow-md shadow-black/5">
        <div className="relative max-w-md">
          <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by student name, email, or course..."
            className="h-9 w-full rounded-xl  -slate-200 pr-3 pl-9 text-xs"
          />
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl  -slate-200 bg-white shadow-md shadow-black/5">
        {isLoading ? (
          <div className="p-10 text-center text-xs text-slate-500">Loading enrollments...</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            No student course enrollments recorded yet.
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="-b -slate-200 bg-slate-50 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Course / Sub-Category</th>
                <th className="px-4 py-3">Progress</th>
                <th className="px-4 py-3">Active Level</th>
                <th className="px-4 py-3">XP Earned</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((item) => {
                const completed = item.completedLevelNumbers?.length ?? 0;
                const total = Math.max(1, item.totalLevels ?? 1);
                const pct = Math.min(100, Math.round((completed / total) * 100));

                return (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-extrabold text-[#11183C]">{item.studentName}</p>
                      <p className="text-[11px] text-slate-500">{item.studentEmail}</p>
                    </td>
                    <td className="px-4 py-3 font-bold text-[#11183C]">
                      {item.subCategoryTitle || item.subCategoryId}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-[#58CC02]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="font-bold text-slate-700">
                          {completed}/{total} ({pct}%)
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#ADFF2F] px-2.5 py-0.5 text-[11px] font-bold text-[#000000]">
                        <Trophy className="h-3 w-3" />
                        Level {item.lastLevelNumber}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-extrabold text-[#FF7A00]">
                      <span className="inline-flex items-center gap-1">
                        <Flame className="h-3.5 w-3.5" />
                        {item.xpEarned} XP
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => resetMutation.mutate(item.id)}
                        disabled={resetMutation.isPending}
                        className="inline-flex items-center gap-1 rounded-lg  -slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Reset
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
