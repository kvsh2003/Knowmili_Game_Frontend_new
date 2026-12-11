import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { env } from '@/config/env';

interface ManagedUser {
  id: string;
  email: string;
  displayName: string;
  role: string;
  targetTrack: string;
  locale: string;
  isActive: boolean;
  emailVerified: boolean;
  pendingApproval: boolean;
  authProvider: string;
  googleLinked: boolean;
  otpStatus: 'verified' | 'pending' | 'expired' | 'none';
  lastOtpSentAt: string | null;
  otpExpiresAt: string | null;
  otpAttempts: number;
  planId: string;
  hearts: number;
  gems: number;
  diamonds: number;
  streak: number;
  courses: number;
  xp: number;
  levelsCompleted: number;
  createdAt: string;
  updatedAt: string;
}

const ROLES = ['STUDENT', 'TEACHER', 'CONTENT_EDITOR', 'ADMIN'];

export function AdminUserManagementPage() {
  const queryClient = useQueryClient();
  const [query, setQuery] = useState('');
  const [role, setRole] = useState('ALL');
  const [pendingOnly, setPendingOnly] = useState(false);
  const [selectedId, setSelectedId] = useState('');
  const [note, setNote] = useState('');
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [newRole, setNewRole] = useState('STUDENT');

  const { data, isLoading } = useQuery({
    queryKey: ['admin-user-management'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/user-management`, { cache: 'no-store' });
      if (!res.ok) throw new Error('Could not load users.');
      return (await res.json()) as { users: ManagedUser[] };
    },
  });

  const users = data?.users ?? [];
  const selected = users.find((user) => user.id === selectedId) ?? null;
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((user) => {
      if (pendingOnly && !user.pendingApproval) return false;
      if (role !== 'ALL' && user.role !== role) return false;
      if (!q) return true;
      return `${user.displayName} ${user.email} ${user.role}`.toLowerCase().includes(q);
    });
  }, [pendingOnly, query, role, users]);

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['admin-user-management'] });
  };

  const approve = useMutation({
    mutationFn: async (userId: string) => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/user-management/${userId}/approve`, { method: 'POST' });
      if (!res.ok) throw new Error('Could not approve this user.');
    },
    onSuccess: async () => {
      setNote('User approved. The email OTP is cleared and the account can sign in.');
      await refresh();
    },
  });

  const patchUser = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: { role?: string; isActive?: boolean } }) => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/users/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error('Could not update this user.');
    },
    onSuccess: async () => {
      setNote('User updated.');
      await refresh();
    },
  });

  const createUser = useMutation({
    mutationFn: async () => {
      const email = newEmail.trim().toLowerCase();
      const displayName = newName.trim() || email.split('@')[0] || 'Learner';
      if (!email.includes('@')) throw new Error('Enter a valid email.');
      if (newPassword.length < 8) throw new Error('Password must be at least 8 characters.');
      if (newPassword !== confirmPassword) throw new Error('Password and confirmation do not match.');
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/users`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ displayName, email, password: newPassword, role: newRole }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { message?: string | string[] } | null;
        const message = Array.isArray(body?.message) ? body.message.join(' ') : body?.message;
        throw new Error(message || 'Could not add this user.');
      }
      return (await res.json()) as { id: string; email: string };
    },
    onSuccess: async (created) => {
      setNote(`${created.email} was added and verified. They can sign in with that email and password.`);
      setNewName('');
      setNewEmail('');
      setNewPassword('');
      setConfirmPassword('');
      setAdding(false);
      setSelectedId(created.id);
      await refresh();
    },
    onError: (error: Error) => setNote(error.message),
  });

  const pendingCount = users.filter((user) => user.pendingApproval).length;

  return (
    <section className="space-y-5">
      <div>
        <h1 className="text-2xl font-black">User Management</h1>
        <p className="text-sm text-slate-500">
          Every account in Knowmili. Add a verified user with email and password, approve pending people, and open each progress report.
        </p>
      </div>

      <div className="rounded-[28px] bg-white p-4 shadow-md shadow-black/5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-black">Add a verified user</h2>
            <p className="text-xs text-slate-500">The email is marked verified, so this person can sign in without an OTP.</p>
          </div>
          <button type="button" onClick={() => setAdding((current) => !current)} className="h-10 rounded-full bg-[#11183C] px-4 text-xs font-extrabold text-white">
            {adding ? 'Close' : 'Add user'}
          </button>
        </div>
        {adding && (
          <form
            className="mt-4 grid gap-3 md:grid-cols-2"
            onSubmit={(event) => {
              event.preventDefault();
              createUser.mutate();
            }}
          >
            <label className="text-xs font-extrabold text-slate-500">Name
              <input value={newName} onChange={(event) => setNewName(event.target.value)} placeholder="Optional" className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold text-black" />
            </label>
            <label className="text-xs font-extrabold text-slate-500">Email
              <input type="email" required value={newEmail} onChange={(event) => setNewEmail(event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold text-black" />
            </label>
            <label className="text-xs font-extrabold text-slate-500">Password
              <input type="password" required value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold text-black" />
            </label>
            <label className="text-xs font-extrabold text-slate-500">Confirm password
              <input type="password" required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold text-black" />
            </label>
            <label className="text-xs font-extrabold text-slate-500">Role
              <select value={newRole} onChange={(event) => setNewRole(event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold text-black">
                {ROLES.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
            <div className="flex items-end">
              <button type="submit" disabled={createUser.isPending} className="h-10 rounded-full bg-[#ADFF2F] px-5 text-xs font-extrabold text-black disabled:opacity-50">
                {createUser.isPending ? 'Adding…' : 'Verify and add'}
              </button>
            </div>
          </form>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        {[
          ['All users', String(users.length)],
          ['Pending approval', String(pendingCount)],
          ['Active', String(users.filter((user) => user.isActive).length)],
          ['Roles', String(new Set(users.map((user) => user.role)).size)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl bg-white p-4 shadow-md shadow-black/5">
            <p className="text-[11px] font-extrabold text-slate-400">{label}</p>
            <p className="mt-1 text-xl font-black">{value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search name or email"
          className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold"
        />
        <select value={role} onChange={(event) => setRole(event.target.value)} className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold">
          <option value="ALL">All roles</option>
          {ROLES.map((item) => (
            <option key={item} value={item}>{item}</option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => setPendingOnly((current) => !current)}
          className={`h-10 rounded-xl px-3 text-sm font-extrabold ${pendingOnly ? 'bg-[#11183C] text-[#ADFF2F]' : 'bg-white'}`}
        >
          Pending only
        </button>
      </div>
      {note && <p className="text-sm font-bold">{note}</p>}

      {isLoading ? (
        <p className="text-sm font-bold text-slate-500">Loading users…</p>
      ) : (
        <div className="grid gap-4 xl:grid-cols-[1.4fr_0.8fr]">
          <div className="overflow-x-auto rounded-[28px] bg-white shadow-md shadow-black/5">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="text-[11px] font-extrabold tracking-wide text-slate-400">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th>Role</th>
                  <th>Account</th>
                  <th>Email OTP</th>
                  <th>Progress</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((user) => (
                  <tr
                    key={user.id}
                    onClick={() => setSelectedId(user.id)}
                    className={`cursor-pointer border-t border-slate-100 ${selectedId === user.id ? 'bg-[#F6FDE8]' : ''}`}
                  >
                    <td className="px-4 py-3">
                      <p className="font-extrabold">{user.displayName || 'User'}</p>
                      <p className="text-xs text-slate-500">{user.email}</p>
                    </td>
                    <td className="font-bold">{user.role}</td>
                    <td>
                      {user.pendingApproval ? 'Pending approval' : user.isActive ? 'Active' : 'Inactive'}
                    </td>
                    <td className="font-bold">{user.otpStatus}</td>
                    <td>
                      {user.courses} courses · {user.levelsCompleted} levels · {user.xp} XP
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <aside className="rounded-[28px] bg-white p-5 shadow-md shadow-black/5">
            {!selected ? (
              <p className="text-sm text-slate-500">Select a user to see the full record, OTP, and progress.</p>
            ) : (
              <div className="space-y-4">
                <div>
                  <h2 className="text-lg font-black">{selected.displayName}</h2>
                  <p className="text-sm text-slate-500">{selected.email}</p>
                </div>
                <dl className="grid grid-cols-2 gap-2 text-xs">
                  {[
                    ['Role', selected.role],
                    ['Plan', selected.planId],
                    ['Track', selected.targetTrack || '—'],
                    ['Locale', selected.locale],
                    ['Provider', selected.authProvider],
                    ['Google', selected.googleLinked ? 'Linked' : 'No'],
                    ['Hearts', String(selected.hearts)],
                    ['Diamonds', String(selected.diamonds)],
                    ['Gems', String(selected.gems)],
                    ['Streak', `${selected.streak} days`],
                    ['Courses', String(selected.courses)],
                    ['Levels done', String(selected.levelsCompleted)],
                    ['XP', String(selected.xp)],
                    ['Joined', selected.createdAt ? new Date(selected.createdAt).toLocaleString() : '—'],
                    ['Updated', selected.updatedAt ? new Date(selected.updatedAt).toLocaleString() : '—'],
                    ['Email verified', selected.emailVerified ? 'Yes' : 'No'],
                    ['OTP', selected.otpStatus],
                    ['OTP attempts', String(selected.otpAttempts)],
                    ['OTP sent', selected.lastOtpSentAt ? new Date(selected.lastOtpSentAt).toLocaleString() : '—'],
                    ['OTP expires', selected.otpExpiresAt ? new Date(selected.otpExpiresAt).toLocaleString() : '—'],
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-xl bg-slate-50 px-3 py-2">
                      <dt className="font-extrabold text-slate-400">{label}</dt>
                      <dd className="font-bold">{value}</dd>
                    </div>
                  ))}
                </dl>
                <label className="block text-xs font-extrabold text-slate-500">
                  Role
                  <select
                    value={selected.role}
                    onChange={(event) => patchUser.mutate({ id: selected.id, patch: { role: event.target.value } })}
                    className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold text-black"
                  >
                    {ROLES.includes(selected.role) ? null : <option value={selected.role}>{selected.role}</option>}
                    {ROLES.map((item) => (
                      <option key={item} value={item}>{item}</option>
                    ))}
                  </select>
                </label>
                <div className="flex flex-wrap gap-2">
                  {selected.pendingApproval && (
                    <button type="button" onClick={() => approve.mutate(selected.id)} className="h-10 rounded-full bg-[#ADFF2F] px-4 text-xs font-extrabold text-black">
                      Approve user
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => patchUser.mutate({ id: selected.id, patch: { isActive: !selected.isActive } })}
                    className="h-10 rounded-full bg-slate-100 px-4 text-xs font-extrabold"
                  >
                    {selected.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                  <Link to={`/admin/student/${selected.id}`} className="inline-flex h-10 items-center rounded-full bg-[#11183C] px-4 text-xs font-extrabold text-white">
                    Progress report
                  </Link>
                  <Link
                    to={`/admin/system-settings?section=accounts&user=${selected.id}`}
                    className="inline-flex h-10 items-center rounded-full bg-rose-50 px-4 text-xs font-extrabold text-rose-700"
                  >
                    Remove in Settings
                  </Link>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}
    </section>
  );
}
