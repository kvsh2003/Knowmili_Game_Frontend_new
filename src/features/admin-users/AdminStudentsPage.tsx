import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Search, ShieldAlert, Trash2, UserCheck, Users } from 'lucide-react';
import { env } from '@/config/env';

interface AdminUserRecord {
  id: string;
  email: string;
  displayName: string;
  role: string;
  targetTrack: string;
  locale: string;
  isActive: boolean;
  coursesCount: number;
  totalXp: number;
  createdAt: string;
}

const TRACKS = ['JLPT_N5', 'JLPT_N4', 'JFT_BASIC', 'SSW_SKILL_TEST'] as const;

export function AdminStudentsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'SUSPENDED'>('ALL');

  const { data: students = [], isLoading } = useQuery<AdminUserRecord[]>({
    queryKey: ['admin-users', 'students'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/users?group=students`);
      if (!res.ok) throw new Error('Failed to load students');
      return (await res.json()) as AdminUserRecord[];
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Partial<AdminUserRecord> }) => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/users/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error('Failed to update student');
      return res.json();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/users/${id}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete student');
      return res.json();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    },
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students
      .filter((s) => {
        if (statusFilter === 'ACTIVE') return s.isActive;
        if (statusFilter === 'SUSPENDED') return !s.isActive;
        return true;
      })
      .filter(
        (s) =>
          !q ||
          s.displayName.toLowerCase().includes(q) ||
          s.email.toLowerCase().includes(q) ||
          s.targetTrack.toLowerCase().includes(q),
      );
  }, [search, statusFilter, students]);

  const activeCount = students.filter((s) => s.isActive).length;
  const totalXp = students.reduce((sum, s) => sum + (s.totalXp ?? 0), 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">All Students</h1>
        <p className="text-sm text-slate-500">
          Manage registered students, target exam tracks, account status, and XP balances.
        </p>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl  -slate-200 bg-white p-4 shadow-md shadow-black/5">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>Total Students</span>
            <Users className="h-4 w-4 text-[#000000]" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">{students.length}</p>
        </div>

        <div className="rounded-2xl  -slate-200 bg-white p-4 shadow-md shadow-black/5">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>Active Accounts</span>
            <UserCheck className="h-4 w-4 text-[#63BF47]" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">{activeCount}</p>
        </div>

        <div className="rounded-2xl  -slate-200 bg-white p-4 shadow-md shadow-black/5">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>Total Student XP</span>
            <CheckCircle2 className="h-4 w-4 text-[#F59E0B]" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">{totalXp}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl  -slate-200 bg-white p-4 shadow-md shadow-black/5">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search students by name, email, or track..."
            className="h-9 w-full rounded-xl  -slate-200 pr-3 pl-9 text-xs"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'SUSPENDED')}
          className="h-9 rounded-xl  -slate-200 px-3 text-xs font-semibold text-slate-700"
        >
          <option value="ALL">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="SUSPENDED">Suspended</option>
        </select>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-2xl  -slate-200 bg-white shadow-md shadow-black/5">
        {isLoading ? (
          <div className="p-10 text-center text-xs text-slate-500">Loading students...</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            No students found matching your filters.
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="-b -slate-200 bg-slate-50 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Target Track</th>
                <th className="px-4 py-3">Courses</th>
                <th className="px-4 py-3">XP</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((student) => (
                <tr key={student.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <p className="font-extrabold text-[#11183C]">{student.displayName}</p>
                    <p className="text-[11px] text-slate-500">{student.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={student.targetTrack}
                      onChange={(e) =>
                        updateMutation.mutate({
                          id: student.id,
                          patch: { targetTrack: e.target.value },
                        })
                      }
                      className="h-8 rounded-lg  -slate-200 bg-white px-2 text-xs font-semibold"
                    >
                      {TRACKS.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3 font-bold text-slate-700">{student.coursesCount}</td>
                  <td className="px-4 py-3 font-extrabold text-[#000000]">{student.totalXp} XP</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        student.isActive
                          ? 'bg-emerald-50 text-[#2E7D1B]'
                          : 'bg-rose-50 text-[#EA596F]'
                      }`}
                    >
                      {student.isActive ? 'Active' : 'Suspended'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() =>
                        updateMutation.mutate({
                          id: student.id,
                          patch: { isActive: !student.isActive },
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg  -slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                    >
                      <ShieldAlert className="h-3.5 w-3.5" />
                      {student.isActive ? 'Suspend' : 'Activate'}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteMutation.mutate(student.id)}
                      className="rounded-lg p-1.5 text-[#EA596F] hover:bg-rose-50"
                      aria-label="Delete student"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
