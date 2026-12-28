import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Database,
  Lock,
  Search,
  Server,
  Settings,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { env } from '@/config/env';
import { useAuthStore } from '@/stores/auth.store';

type SectionId = 'general' | 'security' | 'accounts' | 'services';

interface SystemSettings {
  platformName: string;
  supportEmail: string;
  maintenanceMode: boolean;
  allowRegistration: boolean;
  requireEmailVerification: boolean;
  defaultLocale: string;
  maxOtpAttempts: number;
  updatedAt: string;
}

interface ManagedUser {
  id: string;
  email: string;
  displayName: string;
  role: string;
  isActive: boolean;
  emailVerified: boolean;
  pendingApproval: boolean;
  otpStatus: string;
  planId: string;
  courses: number;
  levelsCompleted: number;
  xp: number;
}

interface HealthSnapshot {
  status: string;
  mongodb: { status: string };
  redis: { status: string };
  timestamp: string;
}

const SECTIONS: Array<{ id: SectionId; label: string; hint: string; keywords: string }> = [
  { id: 'general', label: 'General', hint: 'Platform name, support, language', keywords: 'name support email locale language general' },
  { id: 'security', label: 'Security and login', hint: 'Registration, Google OAuth, OTP, maintenance', keywords: 'otp password login security maintenance register verification google oauth client' },
  { id: 'accounts', label: 'Accounts', hint: 'Deactivate or permanently remove a user', keywords: 'delete remove user account deactivate people' },
  { id: 'services', label: 'Services and storage', hint: 'MongoDB and Redis', keywords: 'health mongo redis storage database' },
];

const ICONS = {
  general: Settings,
  security: Lock,
  accounts: Users,
  services: Server,
} as const;

export function AdminSystemSettingsPage() {
  const queryClient = useQueryClient();
  const actor = useAuthStore((state) => state.user);
  const [params] = useSearchParams();
  const requested = params.get('section');
  const requestedUser = params.get('user') ?? '';
  const [section, setSection] = useState<SectionId>(
    requested === 'security' || requested === 'accounts' || requested === 'services' ? requested : 'general',
  );
  const [menuQuery, setMenuQuery] = useState('');
  const [form, setForm] = useState<SystemSettings | null>(null);
  const [note, setNote] = useState('');
  const [accountQuery, setAccountQuery] = useState('');
  const [selectedId, setSelectedId] = useState(requestedUser);
  const [confirmEmail, setConfirmEmail] = useState('');
  const [googleClientIdInput, setGoogleClientIdInput] = useState('');

  const googleConfigQuery = useQuery({
    queryKey: ['admin-google-oauth-config'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/auth/google/config`, { cache: 'no-store' });
      if (!res.ok) throw new Error('Could not load Google OAuth configuration.');
      return (await res.json()) as { clientId: string; configured: boolean; source?: string };
    },
    enabled: section === 'security',
  });

  useEffect(() => {
    if (googleConfigQuery.data) {
      setGoogleClientIdInput(googleConfigQuery.data.clientId || '');
    }
  }, [googleConfigQuery.data]);

  const saveGoogleConfig = useMutation({
    mutationFn: async (clientId: string) => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/auth/google/config`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientId: clientId.trim() }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        clientId?: string;
        configured?: boolean;
        message?: string | string[];
      };
      if (!res.ok) {
        const msg = Array.isArray(body.message) ? body.message.join(' ') : body.message;
        throw new Error(msg || 'Could not save Google OAuth Client ID.');
      }
      return body;
    },
    onSuccess: async (saved) => {
      setGoogleClientIdInput(saved.clientId ?? '');
      setNote(
        saved.configured
          ? 'Google OAuth 2.0 Web Client ID saved. Sign in with Google and Sign up with Google are active.'
          : 'Stored Google OAuth Client ID cleared.',
      );
      await queryClient.invalidateQueries({ queryKey: ['admin-google-oauth-config'] });
    },
    onError: (error: Error) => setNote(error.message),
  });

  const settingsQuery = useQuery({
    queryKey: ['admin-system-settings'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/system-settings`, { cache: 'no-store' });
      if (!res.ok) throw new Error('Could not load system settings.');
      return (await res.json()) as SystemSettings;
    },
  });

  useEffect(() => {
    if (settingsQuery.data) setForm(settingsQuery.data);
  }, [settingsQuery.data]);

  const usersQuery = useQuery({
    queryKey: ['admin-user-management'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/user-management`, { cache: 'no-store' });
      if (!res.ok) throw new Error('Could not load users.');
      return (await res.json()) as { users: ManagedUser[] };
    },
    enabled: section === 'accounts',
  });

  const healthQuery = useQuery({
    queryKey: ['admin-health'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/health`, { cache: 'no-store' });
      if (!res.ok) throw new Error('Could not load service health.');
      return (await res.json()) as HealthSnapshot;
    },
    enabled: section === 'services',
  });

  const save = useMutation({
    mutationFn: async (payload: SystemSettings) => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/system-settings`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          platformName: payload.platformName,
          supportEmail: payload.supportEmail,
          maintenanceMode: payload.maintenanceMode,
          allowRegistration: payload.allowRegistration,
          requireEmailVerification: payload.requireEmailVerification,
          defaultLocale: payload.defaultLocale,
          maxOtpAttempts: payload.maxOtpAttempts,
        }),
      });
      if (!res.ok) throw new Error('Could not save settings.');
      return (await res.json()) as SystemSettings;
    },
    onSuccess: async (saved) => {
      setForm(saved);
      setNote('Settings saved. Login, registration, and OTP checks use these values now.');
      await queryClient.invalidateQueries({ queryKey: ['admin-system-settings'] });
    },
    onError: (error: Error) => setNote(error.message),
  });

  const patchUser = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/users/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive }),
      });
      if (!res.ok) throw new Error('Could not update this account.');
    },
    onSuccess: async () => {
      setNote('Account status updated. A deactivated person cannot sign in.');
      await queryClient.invalidateQueries({ queryKey: ['admin-user-management'] });
    },
    onError: (error: Error) => setNote(error.message),
  });

  const removeUser = useMutation({
    mutationFn: async ({ id, email }: { id: string; email: string }) => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/system-settings/remove-user`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: id, confirmEmail: email, actorUserId: actor?.id ?? '' }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { message?: string | string[] } | null;
        const message = Array.isArray(body?.message) ? body?.message.join(' ') : body?.message;
        throw new Error(message || 'Could not remove this account.');
      }
    },
    onSuccess: async () => {
      setSelectedId('');
      setConfirmEmail('');
      setNote('Account removed. Progress, wallet, bookmarks, and payments for that person were deleted.');
      await queryClient.invalidateQueries({ queryKey: ['admin-user-management'] });
    },
    onError: (error: Error) => setNote(error.message),
  });

  const visibleSections = useMemo(() => {
    const q = menuQuery.trim().toLowerCase();
    if (!q) return SECTIONS;
    return SECTIONS.filter((item) => `${item.label} ${item.hint} ${item.keywords}`.toLowerCase().includes(q));
  }, [menuQuery]);

  const users = usersQuery.data?.users ?? [];
  const visibleUsers = useMemo(() => {
    const q = accountQuery.trim().toLowerCase();
    return users.filter((user) => {
      if (!q) return true;
      return `${user.displayName} ${user.email} ${user.role}`.toLowerCase().includes(q);
    });
  }, [accountQuery, users]);
  const selected = users.find((user) => user.id === selectedId) ?? null;
  const isSelf = Boolean(selected && actor?.id === selected.id);

  return (
    <section className="space-y-4">
      <div>
        <h1 className="text-2xl font-black">System Settings</h1>
        <p className="text-sm text-slate-500">
          Platform controls in one place. Removing a person is done from Accounts.
        </p>
      </div>

      <div className="flex flex-col gap-4 lg:flex-row">
        <aside className="w-full shrink-0 rounded-[28px] bg-white p-3 shadow-md shadow-black/5 lg:w-72">
          <label className="mb-3 flex items-center gap-2 rounded-full bg-slate-100 px-3">
            <Search className="h-4 w-4 text-slate-400" />
            <input
              value={menuQuery}
              onChange={(event) => setMenuQuery(event.target.value)}
              placeholder="Search settings"
              className="h-10 w-full bg-transparent text-sm outline-none"
            />
          </label>
          <div className="space-y-1">
            {visibleSections.map((item) => {
              const Icon = ICONS[item.id];
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`flex w-full items-start gap-3 rounded-2xl px-3 py-3 text-left ${active ? 'bg-[#11183C] text-white' : 'hover:bg-slate-50'}`}
                >
                  <Icon className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    <span className="block text-sm font-extrabold">{item.label}</span>
                    <span className={`block text-xs ${active ? 'text-white/70' : 'text-slate-500'}`}>{item.hint}</span>
                  </span>
                </button>
              );
            })}
            {visibleSections.length === 0 && (
              <p className="px-3 py-6 text-sm text-slate-500">No settings match that search.</p>
            )}
          </div>
        </aside>

        <div className="min-w-0 flex-1 space-y-3">
          {note && <p className="rounded-2xl bg-[#ADFF2F]/30 px-4 py-3 text-sm font-bold">{note}</p>}

          {section === 'general' && form && (
            <SettingsCard title="General" subtitle="The name and contact people see for this platform.">
              <Field label="Platform name">
                <input value={form.platformName} onChange={(event) => setForm({ ...form, platformName: event.target.value })} className="field" />
              </Field>
              <Field label="Support email">
                <input value={form.supportEmail} onChange={(event) => setForm({ ...form, supportEmail: event.target.value })} className="field" />
              </Field>
              <Field label="Default language">
                <select value={form.defaultLocale} onChange={(event) => setForm({ ...form, defaultLocale: event.target.value })} className="field">
                  <option value="en">English</option>
                  <option value="ja">Japanese</option>
                  <option value="si">Sinhala</option>
                </select>
              </Field>
              <SaveRow saving={save.isPending} onSave={() => save.mutate(form)} updatedAt={form.updatedAt} />
            </SettingsCard>
          )}

          {section === 'security' && form && (
            <>
              <SettingsCard title="Security and login" subtitle="These switches change who can join and who must verify email.">
                <Toggle
                  label="Allow new registrations"
                  detail="When this is off, email and Google sign-up for new people is closed."
                  checked={form.allowRegistration}
                  onChange={(checked) => setForm({ ...form, allowRegistration: checked })}
                />
                <Toggle
                  label="Require email verification"
                  detail="New local accounts must enter the OTP before they can sign in."
                  checked={form.requireEmailVerification}
                  onChange={(checked) => setForm({ ...form, requireEmailVerification: checked })}
                />
                <Toggle
                  label="Maintenance mode"
                  detail="Students and teachers cannot sign in. Admin accounts still can."
                  checked={form.maintenanceMode}
                  onChange={(checked) => setForm({ ...form, maintenanceMode: checked })}
                />
                <Field label="OTP attempts before a new code is required">
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={form.maxOtpAttempts}
                    onChange={(event) => setForm({ ...form, maxOtpAttempts: Number(event.target.value) || 1 })}
                    className="field"
                  />
                </Field>
                <SaveRow saving={save.isPending} onSave={() => save.mutate(form)} updatedAt={form.updatedAt} />
              </SettingsCard>

              <SettingsCard
                title="Google Sign-In & Sign-Up (OAuth 2.0)"
                subtitle="Configure the Google Cloud OAuth 2.0 Web Client ID used by both Students and Teachers on Sign In and Create Account."
              >
                <Field label="Google OAuth 2.0 Web Client ID">
                  <input
                    type="text"
                    value={googleClientIdInput}
                    onChange={(event) => setGoogleClientIdInput(event.target.value)}
                    placeholder="1234567890-abcdefg.apps.googleusercontent.com"
                    className="field font-mono"
                  />
                </Field>
                <p className="text-xs text-slate-500">
                  Add your frontend origin (e.g.{' '}
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-bold">
                    {typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173'}
                  </code>{' '}
                  and{' '}
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-bold">
                    http://localhost
                  </code>
                  ) to <strong>Authorized JavaScript origins</strong> in Google Cloud Console.
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <p className="text-[11px] font-bold text-slate-400">
                    {googleConfigQuery.data?.configured
                      ? `Configured (${googleConfigQuery.data.source === 'env' ? 'from .env' : 'saved in database'})`
                      : 'Not configured yet'}
                  </p>
                  <button
                    type="button"
                    disabled={saveGoogleConfig.isPending}
                    onClick={() => saveGoogleConfig.mutate(googleClientIdInput)}
                    className="h-10 rounded-full bg-[#ADFF2F] px-5 text-xs font-extrabold text-black disabled:opacity-50"
                  >
                    {saveGoogleConfig.isPending ? 'Saving…' : 'Save Google Client ID'}
                  </button>
                </div>
              </SettingsCard>
            </>
          )}

          {section === 'accounts' && (
            <SettingsCard
              title="Accounts"
              subtitle="Search every user. Deactivate keeps the record. Permanent removal deletes the person and their progress."
            >
              <label className="mb-3 flex items-center gap-2 rounded-full bg-slate-100 px-3">
                <Search className="h-4 w-4 text-slate-400" />
                <input
                  value={accountQuery}
                  onChange={(event) => setAccountQuery(event.target.value)}
                  placeholder="Search name, email, or role"
                  className="h-10 w-full bg-transparent text-sm outline-none"
                />
              </label>
              <div className="grid gap-3 lg:grid-cols-2">
                <div className="max-h-[420px] space-y-1 overflow-auto rounded-2xl bg-slate-50 p-2">
                  {usersQuery.isLoading && <p className="px-2 py-4 text-sm text-slate-500">Loading accounts…</p>}
                  {visibleUsers.map((user) => (
                    <button
                      key={user.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(user.id);
                        setConfirmEmail('');
                      }}
                      className={`w-full rounded-xl px-3 py-2 text-left ${selectedId === user.id ? 'bg-white shadow-sm' : 'hover:bg-white/70'}`}
                    >
                      <span className="block text-sm font-extrabold">{user.displayName}</span>
                      <span className="block text-xs text-slate-500">{user.email}</span>
                      <span className="mt-1 block text-[11px] font-bold text-slate-400">
                        {user.role} · {user.isActive ? 'Active' : 'Deactivated'} · OTP {user.otpStatus}
                      </span>
                    </button>
                  ))}
                </div>

                <div className="rounded-2xl border border-slate-200 p-4">
                  {!selected ? (
                    <p className="text-sm text-slate-500">Select an account to deactivate or remove it.</p>
                  ) : (
                    <div className="space-y-3">
                      <div>
                        <h3 className="text-lg font-black">{selected.displayName}</h3>
                        <p className="text-sm text-slate-500">{selected.email}</p>
                      </div>
                      <p className="text-xs font-bold text-slate-500">
                        {selected.role} · {selected.planId} · {selected.courses} courses · {selected.levelsCompleted} levels · {selected.xp} XP
                      </p>
                      <p className="text-xs text-slate-500">
                        Email {selected.emailVerified ? 'verified' : 'not verified'} · OTP {selected.otpStatus}
                        {selected.pendingApproval ? ' · approval pending' : ''}
                      </p>
                      <Link to={`/admin/student/${selected.id}`} className="inline-flex text-xs font-extrabold text-[#11183C] underline">
                        Open progress report
                      </Link>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={patchUser.isPending || isSelf}
                          onClick={() => patchUser.mutate({ id: selected.id, isActive: !selected.isActive })}
                          className="h-10 rounded-full bg-slate-100 px-4 text-xs font-extrabold disabled:opacity-50"
                        >
                          {selected.isActive ? 'Deactivate' : 'Reactivate'}
                        </button>
                      </div>
                      <div className="rounded-2xl bg-rose-50 p-3">
                        <div className="mb-2 flex items-center gap-2 text-rose-700">
                          <ShieldAlert className="h-4 w-4" />
                          <p className="text-sm font-black">Permanently remove</p>
                        </div>
                        <p className="text-xs text-rose-800">
                          This deletes the account, wallet, course progress, bookmarks, lesson passes, and payments. It cannot be undone.
                        </p>
                        {isSelf ? (
                          <p className="mt-2 text-xs font-bold text-rose-700">This is the account you are signed in with. Removal is blocked.</p>
                        ) : (
                          <>
                            <input
                              value={confirmEmail}
                              onChange={(event) => setConfirmEmail(event.target.value)}
                              placeholder={selected.email}
                              className="mt-3 h-10 w-full rounded-xl border border-rose-200 bg-white px-3 text-sm"
                            />
                            <button
                              type="button"
                              disabled={removeUser.isPending || confirmEmail.trim().toLowerCase() !== selected.email.toLowerCase()}
                              onClick={() => removeUser.mutate({ id: selected.id, email: confirmEmail.trim() })}
                              className="mt-2 h-10 rounded-full bg-rose-600 px-4 text-xs font-extrabold text-white disabled:opacity-40"
                            >
                              Remove account
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </SettingsCard>
          )}

          {section === 'services' && (
            <SettingsCard title="Services and storage" subtitle="Live status of the services Knowmili uses.">
              {healthQuery.isLoading && <p className="text-sm text-slate-500">Checking services…</p>}
              {healthQuery.data && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <ServiceTile icon={Database} name="MongoDB" status={healthQuery.data.mongodb.status} />
                  <ServiceTile icon={Server} name="Redis" status={healthQuery.data.redis.status} />
                </div>
              )}
              <p className="text-xs text-slate-400">
                Overall {healthQuery.data?.status ?? '…'}
                {healthQuery.data?.timestamp ? ` · checked ${new Date(healthQuery.data.timestamp).toLocaleString()}` : ''}
              </p>
            </SettingsCard>
          )}

          {(section === 'general' || section === 'security') && settingsQuery.isLoading && (
            <p className="text-sm text-slate-500">Loading settings…</p>
          )}
        </div>
      </div>
      <style>{`
        .field { height: 2.5rem; width: 100%; border-radius: 0.75rem; border: 1px solid #e2e8f0; padding: 0 0.75rem; font-size: 0.875rem; font-weight: 700; color: #0f172a; background: white; }
      `}</style>
    </section>
  );
}

function SettingsCard({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="rounded-[28px] bg-white p-5 shadow-md shadow-black/5">
      <h2 className="text-lg font-black">{title}</h2>
      <p className="mb-4 text-sm text-slate-500">{subtitle}</p>
      <div className="space-y-3">{children}</div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block text-xs font-extrabold text-slate-500">
      {label}
      <div className="mt-1">{children}</div>
    </label>
  );
}

function Toggle({
  label,
  detail,
  checked,
  onChange,
}: {
  label: string;
  detail: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-4 rounded-2xl bg-slate-50 px-4 py-3 text-left"
    >
      <span>
        <span className="block text-sm font-extrabold text-slate-900">{label}</span>
        <span className="block text-xs text-slate-500">{detail}</span>
      </span>
      <span className={`relative h-6 w-11 shrink-0 rounded-full ${checked ? 'bg-[#11183C]' : 'bg-slate-300'}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition ${checked ? 'left-5' : 'left-0.5'}`} />
      </span>
    </button>
  );
}

function SaveRow({ saving, onSave, updatedAt }: { saving: boolean; onSave: () => void; updatedAt: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
      <p className="text-[11px] font-bold text-slate-400">
        {updatedAt ? `Last saved ${new Date(updatedAt).toLocaleString()}` : 'Not saved yet'}
      </p>
      <button type="button" disabled={saving} onClick={onSave} className="h-10 rounded-full bg-[#ADFF2F] px-5 text-xs font-extrabold text-black disabled:opacity-50">
        {saving ? 'Saving…' : 'Save'}
      </button>
    </div>
  );
}

function ServiceTile({
  icon: Icon,
  name,
  status,
}: {
  icon: typeof Database;
  name: string;
  status: string;
}) {
  const up = status === 'up';
  return (
    <div className="rounded-2xl bg-slate-50 p-4">
      <Icon className="h-4 w-4 text-slate-500" />
      <p className="mt-2 text-sm font-black">{name}</p>
      <p className={`text-xs font-extrabold ${up ? 'text-emerald-600' : 'text-rose-600'}`}>{up ? 'Running' : 'Down'}</p>
    </div>
  );
}
