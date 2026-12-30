import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ban, CheckCircle2, Copy, MailPlus, Search, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { env } from '@/config/env';

interface InvitationRecord {
  id: string;
  email: string;
  role: string;
  note?: string;
  token: string;
  status: string;
  expiresAt: string;
  createdAt: string;
}

const INVITE_ROLES = ['TEACHER', 'CONTENT_EDITOR', 'REVIEWER', 'ADMIN'] as const;

export function AdminStaffInvitationsPage() {
  const queryClient = useQueryClient();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<string>('TEACHER');
  const [note, setNote] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [staffSearch, setStaffSearch] = useState('');
  const [staffRoleFilter, setStaffRoleFilter] = useState('ALL');

  const { data: invitations = [], isLoading } = useQuery<InvitationRecord[]>({
    queryKey: ['admin-staff-invitations'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/staff-invitations`);
      if (!res.ok) throw new Error('Failed to load invitations');
      return (await res.json()) as InvitationRecord[];
    },
  });

  const { data: staffMembers = [] } = useQuery<
    Array<{
      id: string;
      email: string;
      fullName?: string;
      name?: string;
      role: string;
      status?: string;
      createdAt?: string;
    }>
  >({
    queryKey: ['admin-staff-members-list'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/users?group=staff`);
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data) ? data : [];
    },
  });

  const filteredStaff = useMemo(() => {
    const q = staffSearch.trim().toLowerCase();
    return staffMembers.filter((st) => {
      if (staffRoleFilter !== 'ALL' && st.role !== staffRoleFilter) return false;
      if (!q) return true;
      const name = String(
        (st as { displayName?: string }).displayName || st.fullName || st.name || '',
      ).toLowerCase();
      return name.includes(q) || st.email.toLowerCase().includes(q) || st.role.toLowerCase().includes(q);
    });
  }, [staffMembers, staffSearch, staffRoleFilter]);

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/staff-invitations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, role, note }),
      });
      if (!res.ok) throw new Error('Failed to create invitation');
      return res.json();
    },
    onSuccess: () => {
      setEmail('');
      setNote('');
      void queryClient.invalidateQueries({ queryKey: ['admin-staff-invitations'] });
    },
  });

  const revokeMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/staff-invitations/${id}/revoke`, {
        method: 'PATCH',
      });
      if (!res.ok) throw new Error('Failed to revoke invitation');
      return res.json();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-staff-invitations'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/staff-invitations/${id}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete invitation');
      return res.json();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-staff-invitations'] });
    },
  });

  const copyInviteLink = (inv: InvitationRecord) => {
    const link = `${window.location.origin}/register?invite=${inv.token}&role=${inv.role}`;
    void navigator.clipboard?.writeText(link);
    setCopiedId(inv.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Staff Invitations</h1>
        <p className="text-sm text-slate-500">
          Generate time-limited role invitations for new teachers, editors, and reviewers.
        </p>
      </div>

      {/* Create Invitation */}
      <div className="rounded-2xl  -slate-200 bg-white p-5 shadow-md shadow-black/5 space-y-4">
        <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#000000]">
          Send Role Invitation
        </h2>
        <div className="grid gap-3 md:grid-cols-4">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Invitee Email"
            className="h-10 rounded-xl  -slate-200 px-3 text-xs"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="h-10 rounded-xl  -slate-200 px-3 text-xs font-semibold"
          >
            {INVITE_ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Note (e.g. JLPT N4 Editor)"
            className="h-10 rounded-xl  -slate-200 px-3 text-xs"
          />
          <Button
            type="button"
            onClick={() => createMutation.mutate()}
            disabled={createMutation.isPending || !email.trim()}
            className="h-10 rounded-xl bg-[#000000] text-xs font-bold text-white hover:bg-[#6844BF]"
          >
            <MailPlus className="mr-1.5 h-4 w-4" />
            {createMutation.isPending ? 'Generating...' : 'Generate Invite'}
          </Button>
        </div>
      </div>

      {/* Invitations List */}
      <div className="overflow-x-auto rounded-2xl  -slate-200 bg-white shadow-md shadow-black/5">
        {isLoading ? (
          <div className="p-10 text-center text-xs text-slate-500">Loading invitations...</div>
        ) : invitations.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            No staff invitations sent yet.
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="-b -slate-200 bg-slate-50 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Invitee</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Expires</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invitations.map((inv) => (
                <tr key={inv.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <p className="font-extrabold text-[#11183C]">{inv.email}</p>
                    {inv.note && <p className="text-[11px] text-slate-500">{inv.note}</p>}
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-[#ADFF2F] px-2.5 py-0.5 text-[11px] font-bold text-[#000000]">
                      {inv.role}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        inv.status === 'PENDING'
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-rose-50 text-[#EA596F]'
                      }`}
                    >
                      {inv.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-[11px] text-slate-500">
                    {inv.expiresAt ? new Date(inv.expiresAt).toLocaleDateString() : '-'}
                  </td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => copyInviteLink(inv)}
                      className="inline-flex items-center gap-1 rounded-lg  -slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                    >
                      {copiedId === inv.id ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#63BF47]" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Copy Link
                        </>
                      )}
                    </button>
                    {inv.status === 'PENDING' && (
                      <button
                        type="button"
                        onClick={() => revokeMutation.mutate(inv.id)}
                        className="inline-flex items-center gap-1 rounded-lg  -amber-200 px-2.5 py-1 text-[11px] font-bold text-amber-700 hover:bg-amber-50"
                      >
                        <Ban className="h-3.5 w-3.5" />
                        Revoke
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => deleteMutation.mutate(inv.id)}
                      className="rounded-lg p-1.5 text-[#EA596F] hover:bg-rose-50"
                      aria-label="Delete invitation"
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

      {/* All Staff Members */}
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-black text-slate-900">
            All Staff Members ({filteredStaff.length})
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-48">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={staffSearch}
                onChange={(e) => setStaffSearch(e.target.value)}
                placeholder="Search name or email..."
                className="h-8 w-full rounded-full border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs font-semibold outline-none focus:border-black"
              />
            </div>
            <select
              value={staffRoleFilter}
              onChange={(e) => setStaffRoleFilter(e.target.value)}
              className="h-8 rounded-full border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-800 outline-none focus:border-black"
            >
              <option value="ALL">All Roles</option>
              {INVITE_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        </div>
        {filteredStaff.length === 0 ? (
          <p className="py-4 text-xs font-semibold text-slate-500">No staff members found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-extrabold uppercase text-slate-400">
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">Email</th>
                  <th className="py-2 pr-3">Role</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStaff.map((st) => (
                  <tr key={st.id} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-3 font-extrabold text-slate-900">
                      {(st as { displayName?: string }).displayName || st.fullName || st.name || 'Staff'}
                    </td>
                    <td className="py-2.5 pr-3 font-semibold text-slate-700">{st.email}</td>
                    <td className="py-2.5 pr-3">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-700">
                        {st.role}
                      </span>
                    </td>
                    <td className="py-2.5">
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                        {st.status || 'ACTIVE'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
