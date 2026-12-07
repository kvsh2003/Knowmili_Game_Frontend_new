import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Plus, ShieldAlert, Trash2, UserCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { env } from '@/config/env';

interface StaffRecord {
  id: string;
  email: string;
  displayName: string;
  role: string;
  isActive: boolean;
  createdAt: string;
}

const STAFF_ROLES = ['ADMIN', 'TEACHER', 'CONTENT_EDITOR', 'REVIEWER'] as const;

export function AdminStaffPage() {
  const queryClient = useQueryClient();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<string>('TEACHER');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { data: staff = [], isLoading } = useQuery<StaffRecord[]>({
    queryKey: ['admin-users', 'staff'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/users?group=staff`);
      if (!res.ok) throw new Error('Failed to load staff');
      return (await res.json()) as StaffRecord[];
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      setError(null);
      setNotice(null);
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/users`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ displayName, email, password, role }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(data.message ?? 'Failed to create staff account');
      }
      return res.json();
    },
    onSuccess: () => {
      setDisplayName('');
      setEmail('');
      setPassword('');
      setNotice('Staff / Teacher account created successfully!');
      void queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    },
    onError: (err: Error) => setError(err.message),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Partial<StaffRecord> }) => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/users/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error('Failed to update staff member');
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
      if (!res.ok) throw new Error('Failed to delete staff member');
      return res.json();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Administrators &amp; Creators</h1>
        <p className="text-sm text-slate-500">
          Create and manage Administrators, Teachers, Content Creators, and Reviewers.
        </p>
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-2xl  -emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-[#2E7D1B]">
          <CheckCircle2 className="h-4 w-4" />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div className="rounded-2xl  -rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700">
          {error}
        </div>
      )}

      {/* Create Staff Form */}
      <div className="rounded-2xl  -slate-200 bg-white p-5 shadow-md shadow-black/5 space-y-4">
        <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#000000]">
          Add Staff / Teacher Account
        </h2>
        <div className="grid gap-3 md:grid-cols-5">
          <input
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Full Name (e.g. Kenji Sensei)"
            className="h-10 rounded-xl  -slate-200 px-3 text-xs"
          />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email Address"
            className="h-10 rounded-xl  -slate-200 px-3 text-xs"
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password (min 8 chars)"
            className="h-10 rounded-xl  -slate-200 px-3 text-xs"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="h-10 rounded-xl  -slate-200 px-3 text-xs font-semibold"
          >
            {STAFF_ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <Button
            type="button"
            onClick={() => createMutation.mutate()}
            disabled={
              createMutation.isPending ||
              !displayName.trim() ||
              !email.trim() ||
              password.length < 8
            }
            className="h-10 rounded-xl bg-[#000000] text-xs font-bold text-white hover:bg-[#6844BF]"
          >
            <Plus className="mr-1.5 h-4 w-4" />
            {createMutation.isPending ? 'Creating...' : 'Create Staff'}
          </Button>
        </div>
      </div>

      {/* Staff Directory */}
      <div className="overflow-x-auto rounded-2xl  -slate-200 bg-white shadow-md shadow-black/5">
        {isLoading ? (
          <div className="p-10 text-center text-xs text-slate-500">Loading staff directory...</div>
        ) : staff.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500 space-y-2">
            <UserCheck className="mx-auto h-7 w-7 text-[#000000]" />
            <p>No staff or teacher accounts created yet. Use the form above to add one.</p>
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="-b -slate-200 bg-slate-50 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Staff Member</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {staff.map((member) => (
                <tr key={member.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <p className="font-extrabold text-[#11183C]">{member.displayName}</p>
                    <p className="text-[11px] text-slate-500">{member.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={member.role}
                      onChange={(e) =>
                        updateMutation.mutate({
                          id: member.id,
                          patch: { role: e.target.value },
                        })
                      }
                      className="h-8 rounded-lg  -slate-200 bg-white px-2 text-xs font-bold text-[#000000]"
                    >
                      {STAFF_ROLES.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                      <option value="STUDENT">STUDENT</option>
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        member.isActive
                          ? 'bg-emerald-50 text-[#2E7D1B]'
                          : 'bg-rose-50 text-[#EA596F]'
                      }`}
                    >
                      {member.isActive ? 'Active' : 'Suspended'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() =>
                        updateMutation.mutate({
                          id: member.id,
                          patch: { isActive: !member.isActive },
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg  -slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                    >
                      <ShieldAlert className="h-3.5 w-3.5" />
                      {member.isActive ? 'Suspend' : 'Activate'}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteMutation.mutate(member.id)}
                      className="rounded-lg p-1.5 text-[#EA596F] hover:bg-rose-50"
                      aria-label="Delete staff member"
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
