import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  Bell,
  CheckCircle2,
  Globe,
  KeyRound,
  LogOut,
  Save,
  Settings,
  User,
  Volume2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { env } from '@/config/env';
import { useAuthStore, type UserRole } from '@/stores/auth.store';

interface ProfileResponse {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  targetTrack: string;
  locale: string;
  dailyGoalXp: number;
  soundEnabled: boolean;
  dailyReminder: boolean;
}

const TRACK_OPTIONS = [
  { value: 'JLPT_N5', label: 'JLPT N5 Foundation' },
  { value: 'JLPT_N4', label: 'JLPT N4 Core' },
  { value: 'JFT_BASIC', label: 'JFT-Basic A2' },
  { value: 'SSW_SKILL_TEST', label: 'SSW Skill Test' },
] as const;

const LOCALE_OPTIONS = [
  { value: 'en', label: 'English (EN)' },
  { value: 'si', label: 'Sinhala (සිංහල)' },
  { value: 'ta', label: 'Tamil (தமிழ்)' },
  { value: 'vi', label: 'Vietnamese (Tiếng Việt)' },
  { value: 'id', label: 'Indonesian (Bahasa)' },
  { value: 'ne', label: 'Nepali (नेपाली)' },
] as const;

const DAILY_GOALS = [15, 30, 50, 100] as const;

export function UserSettingsPage() {
  const { userId } = useParams();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const setSession = useAuthStore((s) => s.setSession);
  const logout = useAuthStore((s) => s.logout);

  const effectiveUserId = user?.id ?? userId ?? '';

  const { data: profile } = useQuery<ProfileResponse>({
    queryKey: ['user-profile-settings', effectiveUserId],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/auth/profile/${effectiveUserId}`);
      if (!res.ok) throw new Error('Failed to load profile');
      return (await res.json()) as ProfileResponse;
    },
    enabled: Boolean(effectiveUserId && effectiveUserId !== 'userID'),
  });

  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [targetTrack, setTargetTrack] = useState(user?.targetTrack ?? 'JLPT_N5');
  const [locale, setLocale] = useState(user?.locale ?? 'en');
  const [dailyGoalXp, setDailyGoalXp] = useState(30);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [dailyReminder, setDailyReminder] = useState(true);

  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordNotice, setPasswordNotice] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setTargetTrack(profile.targetTrack);
      setLocale(profile.locale);
      setDailyGoalXp(profile.dailyGoalXp ?? 30);
      setSoundEnabled(profile.soundEnabled !== false);
      setDailyReminder(profile.dailyReminder !== false);
    }
  }, [profile]);

  const saveProfileMutation = useMutation({
    mutationFn: async () => {
      setProfileNotice(null);
      setProfileError(null);
      if (!effectiveUserId || effectiveUserId === 'userID') {
        throw new Error('Please sign in to save your account settings.');
      }
      const res = await fetch(`${env.VITE_API_BASE_URL}/auth/profile/${effectiveUserId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName: displayName.trim(),
          targetTrack,
          locale,
          dailyGoalXp,
          soundEnabled,
          dailyReminder,
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(data.message ?? 'Failed to save settings');
      }
      return (await res.json()) as ProfileResponse;
    },
    onSuccess: (updated) => {
      if (accessToken) {
        setSession(
          {
            id: updated.id,
            email: updated.email,
            displayName: updated.displayName,
            role: updated.role,
            targetTrack: updated.targetTrack,
            locale: updated.locale,
          },
          accessToken,
        );
      }
      setProfileNotice('Account settings and learning preferences saved!');
    },
    onError: (err: Error) => setProfileError(err.message),
  });

  const changePasswordMutation = useMutation({
    mutationFn: async () => {
      setPasswordNotice(null);
      setPasswordError(null);
      if (!effectiveUserId || effectiveUserId === 'userID') {
        throw new Error('Please sign in to change your password.');
      }
      if (newPassword.length < 8) {
        throw new Error('New password must be at least 8 characters.');
      }
      if (newPassword !== confirmPassword) {
        throw new Error('New passwords do not match.');
      }
      const res = await fetch(`${env.VITE_API_BASE_URL}/auth/change-password/${effectiveUserId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(data.message ?? 'Failed to change password');
      }
      return res.json();
    },
    onSuccess: () => {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordNotice('Password updated successfully!');
    },
    onError: (err: Error) => setPasswordError(err.message),
  });

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl  -neutral-200/70/80 bg-white p-6 shadow-md shadow-black/5">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#ADFF2F]/30 text-black">
            <Settings className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-black">Account Settings</h1>
            <p className="text-sm text-[#5A6282]">
              Manage your profile, target exam track, daily XP goal, audio, and password.
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={() => {
            logout();
            void navigate('/login');
          }}
          className="rounded-xl -rose-200 text-xs font-bold text-[#EA596F] hover:bg-rose-50"
        >
          <LogOut className="mr-1.5 h-4 w-4" />
          Sign Out
        </Button>
      </div>

      {/* Profile & Learning Preferences */}
      <div className="rounded-2xl  -neutral-200/70/80 bg-white p-6 shadow-md shadow-black/5 space-y-5">
        <div className="flex items-center gap-2 -b -slate-100 pb-3">
          <User className="h-4 w-4 text-black" />
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-black">
            Profile &amp; Learning Preferences
          </h2>
        </div>

        {profileNotice && (
          <div className="flex items-center gap-2 rounded-xl  -emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-[#2E7D1B]">
            <CheckCircle2 className="h-4 w-4" />
            <span>{profileNotice}</span>
          </div>
        )}
        {profileError && (
          <div className="rounded-xl  -rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-700">
            {profileError}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="text-xs font-bold text-slate-700">Display Name</label>
            <input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Your name"
              className="mt-1 h-10 w-full rounded-xl  -slate-200 px-3 text-xs font-semibold"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">Email Address</label>
            <input
              value={profile?.email ?? user?.email ?? ''}
              disabled
              className="mt-1 h-10 w-full rounded-xl  -slate-200 bg-slate-50 px-3 text-xs text-slate-500"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">Target Exam Track</label>
            <select
              value={targetTrack}
              onChange={(e) => setTargetTrack(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl  -slate-200 px-3 text-xs font-semibold"
            >
              {TRACK_OPTIONS.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <Globe className="h-3.5 w-3.5 text-black" />
              Preferred Language
            </label>
            <select
              value={locale}
              onChange={(e) => setLocale(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl  -slate-200 px-3 text-xs font-semibold"
            >
              {LOCALE_OPTIONS.map((loc) => (
                <option key={loc.value} value={loc.value}>
                  {loc.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Daily XP Goal */}
        <div>
          <label className="text-xs font-bold text-slate-700">Daily Study Goal</label>
          <div className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {DAILY_GOALS.map((goal) => (
              <button
                key={goal}
                type="button"
                onClick={() => setDailyGoalXp(goal)}
                className={`rounded-xl  py-2.5 text-xs font-extrabold transition ${
                  dailyGoalXp === goal
                    ? '-neutral-200/80 bg-[#F6FDE8] text-black'
                    : '-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {goal} XP / day
              </button>
            ))}
          </div>
        </div>

        {/* Toggles */}
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex cursor-pointer items-center justify-between rounded-xl  -slate-200 p-3.5">
            <div className="flex items-center gap-2.5">
              <Volume2 className="h-4 w-4 text-black" />
              <div>
                <p className="text-xs font-extrabold text-black">Pronunciation Audio</p>
                <p className="text-[11px] text-slate-500">
                  Enable Japanese speech in listening drills
                </p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={soundEnabled}
              onChange={(e) => setSoundEnabled(e.target.checked)}
              className="h-4 w-4 accent-black"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between rounded-xl  -slate-200 p-3.5">
            <div className="flex items-center gap-2.5">
              <Bell className="h-4 w-4 text-black" />
              <div>
                <p className="text-xs font-extrabold text-black">Daily Study Reminder</p>
                <p className="text-[11px] text-slate-500">Keep your daily learning streak active</p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={dailyReminder}
              onChange={(e) => setDailyReminder(e.target.checked)}
              className="h-4 w-4 accent-black"
            />
          </label>
        </div>

        <div className="flex justify-end">
          <Button
            type="button"
            onClick={() => saveProfileMutation.mutate()}
            disabled={saveProfileMutation.isPending || displayName.trim().length < 2}
            className="rounded-xl bg-[#ADFF2F] text-black px-5 text-xs font-bold text-white hover:bg-[#171717]"
          >
            <Save className="mr-1.5 h-4 w-4" />
            {saveProfileMutation.isPending ? 'Saving...' : 'Save Settings'}
          </Button>
        </div>
      </div>

      {/* Security / Change Password */}
      <div className="rounded-2xl  -neutral-200/70/80 bg-white p-6 shadow-md shadow-black/5 space-y-4">
        <div className="flex items-center gap-2 -b -slate-100 pb-3">
          <KeyRound className="h-4 w-4 text-black" />
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-black">
            Security &amp; Password
          </h2>
        </div>

        {passwordNotice && (
          <div className="flex items-center gap-2 rounded-xl  -emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-[#2E7D1B]">
            <CheckCircle2 className="h-4 w-4" />
            <span>{passwordNotice}</span>
          </div>
        )}
        {passwordError && (
          <div className="rounded-xl  -rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-700">
            {passwordError}
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-3">
          <input
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Current Password"
            className="h-10 rounded-xl  -slate-200 px-3 text-xs"
          />
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New Password (min 8 chars)"
            className="h-10 rounded-xl  -slate-200 px-3 text-xs"
          />
          <input
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Confirm New Password"
            className="h-10 rounded-xl  -slate-200 px-3 text-xs"
          />
        </div>

        <div className="flex justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => changePasswordMutation.mutate()}
            disabled={
              changePasswordMutation.isPending || !currentPassword || newPassword.length < 8
            }
            className="rounded-xl text-xs font-bold text-black"
          >
            {changePasswordMutation.isPending ? 'Updating...' : 'Update Password'}
          </Button>
        </div>
      </div>
    </div>
  );
}
