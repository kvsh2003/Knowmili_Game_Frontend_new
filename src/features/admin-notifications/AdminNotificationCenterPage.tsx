import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Bell,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Edit3,
  Eye,
  LayoutDashboard,
  Megaphone,
  Pause,
  Pin,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Send,
  Settings2,
  Trash2,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { GeminiIcon as Sparkles } from '@/components/ui/GeminiIcon';
import { env } from '@/config/env';
import {
  emitNotificationsUpdated,
  getToneBadgeClasses,
  getToneBannerClasses,
  type AdminNotificationsOverview,
  type AutomatedNotificationRule,
  type NotificationCampaignRecord,
  type NotificationChannels,
  type NotificationPriority,
  type NotificationSystemConfig,
  type NotificationTone,
} from '@/features/notifications/notificationsShared';

type StudioTab = 'CAMPAIGNS' | 'AUTOMATED' | 'CHANNELS' | 'ANALYTICS';

interface CampaignFormState {
  id?: string;
  title: string;
  message: string;
  badge: string;
  tone: NotificationTone;
  category: string;
  priority: NotificationPriority;
  channels: NotificationChannels;
  audienceType:
    | 'ALL_STUDENTS'
    | 'COURSE_CATEGORY'
    | 'TARGET_TRACK'
    | 'LEAGUE_TIER'
    | 'SPECIFIC_USERS'
    | 'INACTIVE_TODAY';
  audienceValue: string;
  audienceUserIds: string[];
  actionLabel: string;
  actionTarget: string;
  customRouteTarget: string;
  pinned: boolean;
  dismissible: boolean;
  status: 'ACTIVE' | 'DRAFT' | 'SCHEDULED' | 'PAUSED' | 'ARCHIVED';
  startsAt: string;
  expiresAt: string;
}

const TONE_OPTIONS: ReadonlyArray<{ value: NotificationTone; label: string; dot: string }> = [
  { value: 'lime', label: 'Neon Lime', dot: 'bg-[#ADFF2F]' },
  { value: 'sky', label: 'Sky Blue', dot: 'bg-sky-400' },
  { value: 'orange', label: 'Amber Flame', dot: 'bg-orange-400' },
  { value: 'rose', label: 'Rose Alert', dot: 'bg-rose-500' },
  { value: 'purple', label: 'Royal Purple', dot: 'bg-purple-500' },
  { value: 'neutral', label: 'Carbon Dark', dot: 'bg-neutral-800' },
];

const PRIORITY_OPTIONS: ReadonlyArray<{ value: NotificationPriority; label: string }> = [
  { value: 'URGENT', label: 'Urgent (Top)' },
  { value: 'HIGH', label: 'High' },
  { value: 'NORMAL', label: 'Normal' },
  { value: 'LOW', label: 'Low' },
];

const CATEGORY_OPTIONS = [
  'ANNOUNCEMENT',
  'COURSE_UPDATE',
  'EXAM_ALERT',
  'REWARD',
  'REMINDER',
  'SYSTEM',
] as const;

const DESTINATION_PRESETS: ReadonlyArray<{ value: string; label: string }> = [
  { value: 'COURSES', label: 'My Courses Page' },
  { value: 'GUIDE', label: 'Gamified Learning Guide' },
  { value: 'PRACTICE', label: 'Practice & Mistakes Hub' },
  { value: 'LEADERBOARDS', label: 'Weekly Leagues Leaderboard' },
  { value: 'MOCKS', label: 'Mock Exams Center' },
  { value: 'THEORY', label: 'Theory Library' },
  { value: 'VOCABULARY', label: 'Vocabulary Bank' },
  { value: 'KANJI', label: 'Kanji Bank' },
  { value: 'STREAK_MODAL', label: 'Open Streak Calendar Modal' },
  { value: 'HEARTS_MODAL', label: 'Open Hearts & Gem Shop Modal' },
  { value: 'SETTINGS', label: 'Student Account Settings' },
  { value: 'CUSTOM', label: 'Custom URL / Route Path' },
];

const TRACK_PRESETS = [
  'JLPT_N5',
  'JLPT_N4',
  'JLPT_N3',
  'JLPT_N2',
  'JLPT_N1',
  'SSW_CAREGIVER',
  'SSW_FOOD_SERVICE',
  'SSW_AGRICULTURE',
];

const LEAGUE_TIERS = ['BRONZE', 'SILVER', 'GOLD', 'SAPPHIRE', 'DIAMOND'] as const;

const PERSONALIZATION_TOKENS = [
  { token: '{name}', hint: 'Student First Name' },
  { token: '{track}', hint: 'Target Exam Track' },
  { token: '{streak}', hint: 'Current Day Streak' },
  { token: '{todayXp}', hint: 'XP Earned Today' },
  { token: '{hearts}', hint: 'Current Hearts' },
  { token: '{gems}', hint: 'Current Gems' },
  { token: '{leagueTier}', hint: 'Weekly League Tier' },
] as const;

const QUICK_CAMPAIGN_TEMPLATES: ReadonlyArray<{
  label: string;
  patch: Partial<CampaignFormState>;
}> = [
  {
    label: 'New Course / Lesson Launch',
    patch: {
      title: 'New {track} Lessons Published!',
      message:
        'Hi {name}, fresh interactive lessons and quizzes are now live in your learning path. Jump in to earn XP!',
      badge: 'New Content',
      tone: 'lime',
      category: 'COURSE_UPDATE',
      priority: 'HIGH',
      actionLabel: 'Explore Lessons',
      actionTarget: 'GUIDE',
      channels: { navbarDropdown: true, dashboardCard: true, topBanner: false },
    },
  },
  {
    label: 'Weekend Mock Exam Challenge',
    patch: {
      title: 'Live {track} Mock Exam Challenge',
      message:
        'Test your speed and accuracy on timed exam questions with full answer explanations.',
      badge: 'Exam Alert',
      tone: 'purple',
      category: 'EXAM_ALERT',
      priority: 'URGENT',
      actionLabel: 'Start Mock Exam',
      actionTarget: 'MOCKS',
      pinned: true,
      channels: { navbarDropdown: true, dashboardCard: true, topBanner: true },
    },
  },
  {
    label: 'Nudge Inactive Learners Today',
    patch: {
      title: 'Don’t Lose Your {streak}-Day Streak, {name}!',
      message:
        'Complete just 1 quick practice session today to keep your flame lit and climb the {leagueTier} League!',
      badge: 'Streak Alert',
      tone: 'orange',
      category: 'REMINDER',
      priority: 'HIGH',
      audienceType: 'INACTIVE_TODAY',
      actionLabel: 'Practice Now',
      actionTarget: 'PRACTICE',
      channels: { navbarDropdown: true, dashboardCard: true, topBanner: false },
    },
  },
  {
    label: 'Platform Maintenance Banner',
    patch: {
      title: 'Scheduled Studio Upgrade Tonight',
      message:
        'Knowmili will perform a brief 10-minute server optimization tonight. Your streak and progress remain 100% safe.',
      badge: 'System Notice',
      tone: 'sky',
      category: 'SYSTEM',
      priority: 'URGENT',
      actionLabel: 'View Dashboard',
      actionTarget: 'COURSES',
      pinned: true,
      dismissible: true,
      channels: { navbarDropdown: true, dashboardCard: true, topBanner: true },
    },
  },
];

function createEmptyCampaignForm(): CampaignFormState {
  return {
    title: '',
    message: '',
    badge: 'Announcement',
    tone: 'lime',
    category: 'ANNOUNCEMENT',
    priority: 'HIGH',
    channels: {
      navbarDropdown: true,
      dashboardCard: true,
      topBanner: false,
    },
    audienceType: 'ALL_STUDENTS',
    audienceValue: '',
    audienceUserIds: [],
    actionLabel: 'Open Now',
    actionTarget: 'COURSES',
    customRouteTarget: '/courses',
    pinned: false,
    dismissible: true,
    status: 'ACTIVE',
    startsAt: '',
    expiresAt: '',
  };
}

function toDatetimeLocalValue(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function renderSamplePreview(text: string): string {
  const sampleVars: Record<string, string> = {
    name: 'Sahan',
    track: 'JLPT N5',
    streak: '7',
    todayXp: '20',
    dailyGoalXp: '20',
    hearts: '4',
    maxHearts: '5',
    gems: '120',
    mistakesCount: '3',
    courseTitle: 'JLPT N5 Grammar',
    progressPercent: '65',
    leagueTier: 'Gold',
    freezes: '1',
    maxFreezes: '2',
  };
  return text.replace(/\{([a-zA-Z0-9_]+)\}/g, (full, key: string) => sampleVars[key] ?? full);
}

export function AdminNotificationCenterPage() {
  const [activeTab, setActiveTab] = useState<StudioTab>('CAMPAIGNS');
  const [overview, setOverview] = useState<AdminNotificationsOverview | null>(null);
  const [configDraft, setConfigDraft] = useState<NotificationSystemConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingConfig, setSavingConfig] = useState(false);
  const [savingCampaign, setSavingCampaign] = useState(false);
  const [bannerNotice, setBannerNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [form, setForm] = useState<CampaignFormState>(createEmptyCampaignForm);
  const [campaignSearch, setCampaignSearch] = useState('');
  const [campaignStatusFilter, setCampaignStatusFilter] = useState<string>('ALL');
  const [studentPickerQuery, setStudentPickerQuery] = useState('');
  const [expandedRuleKeys, setExpandedRuleKeys] = useState<Record<string, boolean>>({});
  const [ruleSearch, setRuleSearch] = useState('');

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/notifications/overview`, {
        cache: 'no-store',
      });
      if (!res.ok) throw new Error('Failed to load notification control data');
      const data = (await res.json()) as AdminNotificationsOverview;
      setOverview(data);
      setConfigDraft(data.config);
    } catch (err) {
      setBannerNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to load notification studio',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const showNotice = (type: 'success' | 'error', text: string) => {
    setBannerNotice({ type, text });
    window.setTimeout(() => {
      setBannerNotice((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  };

  const handleSaveSystemConfig = async (overrideConfig?: NotificationSystemConfig) => {
    const target = overrideConfig ?? configDraft;
    if (!target) return;
    setSavingConfig(true);
    try {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/notifications/config`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          masterNotificationsEnabled: target.masterNotificationsEnabled,
          enableNavbarBellDropdown: target.enableNavbarBellDropdown,
          enableDashboardFeedCard: target.enableDashboardFeedCard,
          enableTopStickyBanner: target.enableTopStickyBanner,
          enableBrowserPushAlerts: target.enableBrowserPushAlerts,
          maxDropdownItems: target.maxDropdownItems,
          respectStudentDailyReminderOptOut: target.respectStudentDailyReminderOptOut,
          automatedRules: target.automatedRules,
        }),
      });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(errBody.message ?? 'Failed to save notification rules');
      }
      const saved = (await res.json()) as NotificationSystemConfig;
      setConfigDraft(saved);
      emitNotificationsUpdated();
      await loadOverview();
      showNotice('success', 'Notification engine settings and automated triggers saved!');
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Failed to save settings');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleSaveCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.message.trim()) {
      showNotice('error', 'Please enter both a notification title and message.');
      return;
    }
    if (!form.channels.navbarDropdown && !form.channels.dashboardCard && !form.channels.topBanner) {
      showNotice('error', 'Select at least one delivery channel (Navbar, Dashboard Card, or Top Banner).');
      return;
    }
    if (form.audienceType === 'SPECIFIC_USERS' && form.audienceUserIds.length === 0) {
      showNotice('error', 'Select at least one student when targeting Specific Students.');
      return;
    }

    setSavingCampaign(true);
    try {
      const resolvedTarget =
        form.actionTarget === 'CUSTOM'
          ? form.customRouteTarget.trim() || '/courses'
          : form.actionTarget;

      const payload = {
        ...(form.id ? { id: form.id } : {}),
        title: form.title.trim(),
        message: form.message.trim(),
        badge: form.badge.trim() || 'Notice',
        tone: form.tone,
        category: form.category,
        priority: form.priority,
        channels: form.channels,
        audienceType: form.audienceType,
        audienceValue: form.audienceValue.trim(),
        audienceUserIds: form.audienceUserIds,
        actionLabel: form.actionLabel.trim() || 'Open Now',
        actionTarget: resolvedTarget,
        pinned: form.pinned,
        dismissible: form.dismissible,
        status: form.status,
        startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : null,
        expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : null,
      };

      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/notifications/campaigns`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(errBody.message ?? 'Failed to publish notification campaign');
      }

      emitNotificationsUpdated();
      await loadOverview();
      showNotice(
        'success',
        form.id
          ? 'Notification campaign updated and pushed live!'
          : 'New notification campaign published!',
      );
      setForm(createEmptyCampaignForm());
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Failed to save campaign');
    } finally {
      setSavingCampaign(false);
    }
  };

  const handleLoadCampaignIntoForm = (camp: NotificationCampaignRecord, asCopy = false) => {
    const isPresetTarget = DESTINATION_PRESETS.some(
      (p) => p.value !== 'CUSTOM' && p.value === camp.actionTarget,
    );
    setForm({
      id: asCopy ? undefined : camp.id,
      title: asCopy ? `${camp.title} (Copy)` : camp.title,
      message: camp.message,
      badge: camp.badge,
      tone: camp.tone,
      category: camp.category,
      priority: camp.priority,
      channels: { ...camp.channels },
      audienceType: camp.audienceType,
      audienceValue: camp.audienceValue,
      audienceUserIds: [...camp.audienceUserIds],
      actionLabel: camp.actionLabel,
      actionTarget: isPresetTarget ? camp.actionTarget : 'CUSTOM',
      customRouteTarget: isPresetTarget ? '/courses' : camp.actionTarget,
      pinned: camp.pinned,
      dismissible: camp.dismissible,
      status: camp.status,
      startsAt: toDatetimeLocalValue(camp.startsAt),
      expiresAt: toDatetimeLocalValue(camp.expiresAt),
    });
    setActiveTab('CAMPAIGNS');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCampaignStatusAction = async (
    id: string,
    body: { status?: string; retrigger?: boolean },
    successMessage: string,
  ) => {
    try {
      const res = await fetch(
        `${env.VITE_API_BASE_URL}/admin/notifications/campaigns/${id}/status`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        },
      );
      if (!res.ok) throw new Error('Failed to update campaign status');
      emitNotificationsUpdated();
      await loadOverview();
      showNotice('success', successMessage);
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Action failed');
    }
  };

  const handleDeleteCampaign = async (id: string, title: string) => {
    try {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/notifications/campaigns/${id}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete campaign');
      if (form.id === id) {
        setForm(createEmptyCampaignForm());
      }
      emitNotificationsUpdated();
      await loadOverview();
      showNotice('success', `Deleted "${title}".`);
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const estimatedAudienceCount = useMemo(() => {
    const students = overview?.students ?? [];
    if (form.audienceType === 'SPECIFIC_USERS') {
      const set = new Set(form.audienceUserIds);
      return students.filter((s) => set.has(s.id)).length;
    }
    if (form.audienceType === 'TARGET_TRACK') {
      const clean = form.audienceValue.trim().toUpperCase();
      if (!clean) return 0;
      return students.filter((s) => s.targetTrack.toUpperCase() === clean).length;
    }
    if (form.audienceType === 'LEAGUE_TIER') {
      const clean = form.audienceValue.trim().toUpperCase();
      if (!clean) return 0;
      return students.filter((s) => s.leagueTier === clean).length;
    }
    if (form.audienceType === 'INACTIVE_TODAY') {
      return students.filter((s) => !s.completedToday).length;
    }
    return students.length;
  }, [overview?.students, form.audienceType, form.audienceValue, form.audienceUserIds]);

  const filteredCampaigns = useMemo(() => {
    const list = overview?.campaigns ?? [];
    const q = campaignSearch.trim().toLowerCase();
    return list.filter((c) => {
      if (campaignStatusFilter !== 'ALL' && c.status !== campaignStatusFilter) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.message.toLowerCase().includes(q) ||
        c.badge.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q)
      );
    });
  }, [overview?.campaigns, campaignSearch, campaignStatusFilter]);

  const filteredStudentsForPicker = useMemo(() => {
    const list = overview?.students ?? [];
    const q = studentPickerQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (s) =>
        s.displayName.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.targetTrack.toLowerCase().includes(q),
    );
  }, [overview?.students, studentPickerQuery]);

  const filteredAutomatedRules = useMemo(() => {
    const rules = configDraft?.automatedRules ?? [];
    const q = ruleSearch.trim().toLowerCase();
    if (!q) return rules;
    return rules.filter(
      (r) =>
        r.label.toLowerCase().includes(q) ||
        r.ruleKey.toLowerCase().includes(q) ||
        r.titleTemplate.toLowerCase().includes(q) ||
        r.messageTemplate.toLowerCase().includes(q),
    );
  }, [configDraft?.automatedRules, ruleSearch]);

  const updateAutomatedRule = (
    ruleKey: string,
    updater: (rule: AutomatedNotificationRule) => AutomatedNotificationRule,
  ) => {
    setConfigDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        automatedRules: prev.automatedRules.map((r) =>
          r.ruleKey === ruleKey ? updater(r) : r,
        ),
      };
    });
  };

  const previewTitle = renderSamplePreview(
    form.title.trim() || 'Live {track} Practice Notification',
  );
  const previewMessage = renderSamplePreview(
    form.message.trim() ||
      'Hi {name}, your personalized study reminder or announcement appears here in real time.',
  );
  const previewBadge = renderSamplePreview(form.badge.trim() || 'Notice');

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Top Studio Header */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-md shadow-black/5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl bg-black text-[#ADFF2F] shadow-md">
              <Bell className="h-6 w-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-black tracking-tight text-slate-900">
                  Notification Command Center
                </h1>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-xs font-extrabold ${
                    configDraft?.masterNotificationsEnabled !== false
                      ? 'bg-[#ADFF2F] text-black'
                      : 'bg-rose-100 text-rose-700'
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      configDraft?.masterNotificationsEnabled !== false
                        ? 'bg-black'
                        : 'bg-rose-600'
                    }`}
                  />
                  {configDraft?.masterNotificationsEnabled !== false
                    ? 'Engine Active'
                    : 'All Notifications Paused'}
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-600">
                Centrally control Navbar Bell Dropdown alerts, User Dashboard notification feeds,
                Pinned Top Banners, 10 automated Duolingo-style triggers, and targeted student
                broadcasts.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {configDraft && (
              <button
                type="button"
                disabled={savingConfig}
                onClick={() => {
                  const toggled: NotificationSystemConfig = {
                    ...configDraft,
                    masterNotificationsEnabled: !configDraft.masterNotificationsEnabled,
                  };
                  setConfigDraft(toggled);
                  void handleSaveSystemConfig(toggled);
                }}
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-extrabold transition ${
                  configDraft.masterNotificationsEnabled
                    ? 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-rose-50 hover:text-rose-700'
                    : 'border-black bg-[#ADFF2F] text-black hover:bg-[#9ef01a]'
                }`}
              >
                {configDraft.masterNotificationsEnabled ? (
                  <>
                    <Pause className="h-3.5 w-3.5" />
                    <span>Pause All Notifications</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" />
                    <span>Resume All Notifications</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => void loadOverview()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {bannerNotice && (
          <div
            className={`mt-4 flex items-center justify-between rounded-2xl border px-4 py-3 text-xs font-bold ${
              bannerNotice.type === 'success'
                ? 'border-[#ADFF2F] bg-[#F6FDE8] text-black'
                : 'border-rose-200 bg-rose-50 text-rose-700'
            }`}
          >
            <span>{bannerNotice.text}</span>
            <button
              type="button"
              onClick={() => setBannerNotice(null)}
              className="rounded-lg p-1 hover:bg-black/5"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Real-Time KPI Summary Row */}
        <div className="mt-6 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Active Broadcasts
            </p>
            <p className="mt-1.5 text-2xl font-black text-slate-900">
              {overview?.summary.activeCampaigns ?? 0}
              <span className="ml-1.5 text-xs font-semibold text-slate-400">
                / {overview?.campaigns.length ?? 0} total
              </span>
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Automated Triggers ON
            </p>
            <p className="mt-1.5 text-2xl font-black text-slate-900">
              {configDraft?.automatedRules.filter((r) => r.enabled).length ??
                overview?.summary.enabledAutomatedRules ??
                0}
              <span className="ml-1.5 text-xs font-semibold text-slate-400">
                / {overview?.summary.totalAutomatedRules ?? 10}
              </span>
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Registered Students
            </p>
            <p className="mt-1.5 text-2xl font-black text-slate-900">
              {overview?.summary.totalStudents ?? 0}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Verified Reads
            </p>
            <p className="mt-1.5 text-2xl font-black text-emerald-700">
              {overview?.summary.totalReads ?? 0}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Action CTA Clicks
            </p>
            <p className="mt-1.5 text-2xl font-black text-sky-700">
              {overview?.summary.totalClicks ?? 0}
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-6 flex flex-wrap gap-2 border-t border-slate-100 pt-5">
          {[
            {
              id: 'CAMPAIGNS' as const,
              label: 'Broadcasts & Targeted Campaigns',
              Icon: Megaphone,
              badge: overview?.campaigns.length ?? 0,
            },
            {
              id: 'AUTOMATED' as const,
              label: 'Automated System Triggers',
              Icon: Zap,
              badge: `${configDraft?.automatedRules.filter((r) => r.enabled).length ?? 10}/10`,
            },
            {
              id: 'CHANNELS' as const,
              label: 'Global Channels & Delivery Rules',
              Icon: Settings2,
            },
            {
              id: 'ANALYTICS' as const,
              label: 'Engagement & Direct Student Roster',
              Icon: BarChart3,
            },
          ].map((tab) => {
            const Icon = tab.Icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition ${
                  active
                    ? 'bg-black text-[#ADFF2F] shadow-md shadow-black/10'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
                {tab.badge !== undefined && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                      active ? 'bg-[#ADFF2F] text-black' : 'bg-white text-slate-800'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: CUSTOM BROADCASTS & CAMPAIGNS */}
      {activeTab === 'CAMPAIGNS' && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left Composer Form */}
            <form
              onSubmit={(e) => void handleSaveCampaign(e)}
              className="space-y-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-md shadow-black/5 lg:col-span-7"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-base font-black text-slate-900">
                    {form.id ? 'Edit Notification Campaign' : 'Create New Notification / Broadcast'}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Publish to the Student Navbar Bell Dropdown, Dashboard Feed Card, or Top Banner.
                  </p>
                </div>
                {form.id && (
                  <button
                    type="button"
                    onClick={() => setForm(createEmptyCampaignForm())}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>New Campaign</span>
                  </button>
                )}
              </div>

              {/* Quick Starter Templates */}
              <div>
                <p className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  1-Click Quick Templates
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_CAMPAIGN_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.label}
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...createEmptyCampaignForm(),
                          id: prev.id,
                          ...tpl.patch,
                          channels: tpl.patch.channels
                            ? { ...tpl.patch.channels }
                            : { navbarDropdown: true, dashboardCard: true, topBanner: false },
                        }))
                      }
                      className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-bold text-slate-700 transition hover:border-black hover:bg-[#F6FDE8] hover:text-black"
                    >
                      <Sparkles className="h-3 w-3" />
                      <span>{tpl.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Title & Badge */}
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-extrabold text-slate-800">
                    Notification Title *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={160}
                    value={form.title}
                    onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                    placeholder="e.g. New {track} Mock Exam Published!"
                    className="h-10 w-full rounded-xl border border-slate-200 px-3.5 text-xs font-semibold text-slate-900 focus:border-black focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold text-slate-800">
                    Badge Pill
                  </label>
                  <input
                    type="text"
                    maxLength={32}
                    value={form.badge}
                    onChange={(e) => setForm((p) => ({ ...p, badge: e.target.value }))}
                    placeholder="Exam Alert"
                    className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-900 focus:border-black focus:outline-none"
                  />
                </div>
              </div>

              {/* Message + Variable Token Chips */}
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-extrabold text-slate-800">
                    Notification Message *
                  </label>
                  <span className="text-[10px] font-semibold text-slate-400">
                    {form.message.length}/600
                  </span>
                </div>
                <textarea
                  required
                  rows={3}
                  maxLength={600}
                  value={form.message}
                  onChange={(e) => setForm((p) => ({ ...p, message: e.target.value }))}
                  placeholder="Hi {name}, complete today's practice to earn bonus XP and protect your {streak}-day streak!"
                  className="w-full rounded-xl border border-slate-200 p-3 text-xs font-medium text-slate-900 focus:border-black focus:outline-none"
                />
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-bold text-slate-400">Insert variable:</span>
                  {PERSONALIZATION_TOKENS.map((t) => (
                    <button
                      key={t.token}
                      type="button"
                      title={t.hint}
                      onClick={() =>
                        setForm((p) => ({
                          ...p,
                          message: `${p.message}${p.message.endsWith(' ') || !p.message ? '' : ' '}${t.token}`,
                        }))
                      }
                      className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-700 hover:border-black hover:bg-[#ADFF2F] hover:text-black"
                    >
                      + {t.token}
                    </button>
                  ))}
                </div>
              </div>

              {/* Delivery Channels */}
              <div>
                <label className="mb-2 block text-xs font-extrabold text-slate-800">
                  Delivery Surfaces (Where Students See It)
                </label>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {[
                    {
                      key: 'navbarDropdown' as const,
                      title: 'Navbar Bell Dropdown',
                      sub: 'Top-right bell menu + badge',
                      Icon: Bell,
                    },
                    {
                      key: 'dashboardCard' as const,
                      title: 'Dashboard Feed Card',
                      sub: 'Student Dashboard bento list',
                      Icon: LayoutDashboard,
                    },
                    {
                      key: 'topBanner' as const,
                      title: 'Top Sticky Banner',
                      sub: 'Full-width alert bar above pages',
                      Icon: Megaphone,
                    },
                  ].map((ch) => {
                    const Icon = ch.Icon;
                    const checked = form.channels[ch.key];
                    return (
                      <button
                        key={ch.key}
                        type="button"
                        onClick={() =>
                          setForm((p) => ({
                            ...p,
                            channels: { ...p.channels, [ch.key]: !p.channels[ch.key] },
                          }))
                        }
                        className={`flex items-start gap-2.5 rounded-2xl border p-3 text-left transition ${
                          checked
                            ? 'border-black bg-[#F6FDE8]'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <Icon className="mt-0.5 h-4 w-4 shrink-0 text-black" />
                        <div>
                          <p className="text-xs font-extrabold text-slate-900">{ch.title}</p>
                          <p className="mt-0.5 text-[10px] text-slate-500">{ch.sub}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Audience Targeting */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-extrabold text-slate-900">
                    Target Audience Segment
                  </label>
                  <span className="inline-flex items-center gap-1 rounded-full bg-black px-2.5 py-0.5 text-[11px] font-extrabold text-[#ADFF2F]">
                    <Users className="h-3 w-3" />
                    <span>Reach: {estimatedAudienceCount} student(s)</span>
                  </span>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <select
                    value={form.audienceType}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        audienceType: e.target.value as CampaignFormState['audienceType'],
                        audienceValue: '',
                      }))
                    }
                    className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-900 focus:border-black focus:outline-none"
                  >
                    <option value="ALL_STUDENTS">All Active Registered Students</option>
                    <option value="COURSE_CATEGORY">Enrolled in Specific Course Category</option>
                    <option value="TARGET_TRACK">Specific Exam Track (JLPT / SSW)</option>
                    <option value="LEAGUE_TIER">Specific Weekly League Tier</option>
                    <option value="INACTIVE_TODAY">Inactive Today (Streak Not Completed)</option>
                    <option value="SPECIFIC_USERS">Specific Individual Student(s)</option>
                  </select>

                  {form.audienceType === 'COURSE_CATEGORY' && (
                    <select
                      value={form.audienceValue}
                      onChange={(e) => setForm((p) => ({ ...p, audienceValue: e.target.value }))}
                      className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900 focus:border-black focus:outline-none"
                    >
                      <option value="">Select Course Category...</option>
                      {(overview?.categories ?? []).map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.title} ({cat.countryCode})
                        </option>
                      ))}
                    </select>
                  )}

                  {form.audienceType === 'TARGET_TRACK' && (
                    <select
                      value={form.audienceValue}
                      onChange={(e) => setForm((p) => ({ ...p, audienceValue: e.target.value }))}
                      className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900 focus:border-black focus:outline-none"
                    >
                      <option value="">Select Target Track...</option>
                      {TRACK_PRESETS.map((tr) => (
                        <option key={tr} value={tr}>
                          {tr.replace(/_/g, ' ')}
                        </option>
                      ))}
                    </select>
                  )}

                  {form.audienceType === 'LEAGUE_TIER' && (
                    <select
                      value={form.audienceValue}
                      onChange={(e) => setForm((p) => ({ ...p, audienceValue: e.target.value }))}
                      className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900 focus:border-black focus:outline-none"
                    >
                      <option value="">Select Weekly League...</option>
                      {LEAGUE_TIERS.map((tier) => (
                        <option key={tier} value={tier}>
                          {tier} League
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {form.audienceType === 'SPECIFIC_USERS' && (
                  <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3">
                    <div className="relative">
                      <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                      <input
                        type="search"
                        value={studentPickerQuery}
                        onChange={(e) => setStudentPickerQuery(e.target.value)}
                        placeholder="Search students by name, email, or track..."
                        className="h-8 w-full rounded-lg border border-slate-200 pr-3 pl-8 text-xs focus:border-black focus:outline-none"
                      />
                    </div>
                    <div className="max-h-40 divide-y divide-slate-100 overflow-y-auto">
                      {filteredStudentsForPicker.length === 0 ? (
                        <p className="py-3 text-center text-xs text-slate-500">
                          No matching registered students found.
                        </p>
                      ) : (
                        filteredStudentsForPicker.map((stu) => {
                          const checked = form.audienceUserIds.includes(stu.id);
                          return (
                            <label
                              key={stu.id}
                              className="flex cursor-pointer items-center justify-between py-2 px-1.5 text-xs hover:bg-slate-50"
                            >
                              <div className="flex items-center gap-2.5">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    setForm((p) => ({
                                      ...p,
                                      audienceUserIds: checked
                                        ? p.audienceUserIds.filter((id) => id !== stu.id)
                                        : [...p.audienceUserIds, stu.id],
                                    }))
                                  }
                                  className="h-3.5 w-3.5 accent-black"
                                />
                                <div>
                                  <p className="font-bold text-slate-900">{stu.displayName}</p>
                                  <p className="text-[10px] text-slate-500">{stu.email}</p>
                                </div>
                              </div>
                              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                                {stu.targetTrack.replace(/_/g, ' ')} • {stu.leagueTier}
                              </span>
                            </label>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Tone, Priority, Category & Action CTA */}
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-extrabold text-slate-800">
                    Color Tone
                  </label>
                  <select
                    value={form.tone}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, tone: e.target.value as NotificationTone }))
                    }
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-900 focus:border-black focus:outline-none"
                  >
                    {TONE_OPTIONS.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold text-slate-800">
                    Priority Rank
                  </label>
                  <select
                    value={form.priority}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, priority: e.target.value as NotificationPriority }))
                    }
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-900 focus:border-black focus:outline-none"
                  >
                    {PRIORITY_OPTIONS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold text-slate-800">
                    Category Tag
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-900 focus:border-black focus:outline-none"
                  >
                    {CATEGORY_OPTIONS.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat.replace(/_/g, ' ')}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* CTA Button & Destination */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-extrabold text-slate-800">
                    Action CTA Button Text
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={form.actionLabel}
                    onChange={(e) => setForm((p) => ({ ...p, actionLabel: e.target.value }))}
                    placeholder="Start Practice"
                    className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-900 focus:border-black focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold text-slate-800">
                    When Clicked, Open
                  </label>
                  <select
                    value={form.actionTarget}
                    onChange={(e) => setForm((p) => ({ ...p, actionTarget: e.target.value }))}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-900 focus:border-black focus:outline-none"
                  >
                    {DESTINATION_PRESETS.map((d) => (
                      <option key={d.value} value={d.value}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {form.actionTarget === 'CUSTOM' && (
                <div>
                  <label className="mb-1 block text-xs font-extrabold text-slate-800">
                    Custom Route Path (supports `:uid` placeholder)
                  </label>
                  <input
                    type="text"
                    value={form.customRouteTarget}
                    onChange={(e) => setForm((p) => ({ ...p, customRouteTarget: e.target.value }))}
                    placeholder="/:uid/dashboard/vocabulary or /japanese-language"
                    className="h-10 w-full rounded-xl border border-slate-200 px-3 font-mono text-xs text-slate-900 focus:border-black focus:outline-none"
                  />
                </div>
              )}

              {/* Schedule Window & Switches */}
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-extrabold text-slate-800">
                    Publish Status
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        status: e.target.value as CampaignFormState['status'],
                      }))
                    }
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-900 focus:border-black focus:outline-none"
                  >
                    <option value="ACTIVE">Active Immediately</option>
                    <option value="SCHEDULED">Scheduled Window</option>
                    <option value="DRAFT">Save as Draft</option>
                    <option value="PAUSED">Paused</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 flex items-center gap-1 text-xs font-extrabold text-slate-800">
                    <Calendar className="h-3 w-3" />
                    <span>Starts At (Optional)</span>
                  </label>
                  <input
                    type="datetime-local"
                    value={form.startsAt}
                    onChange={(e) => setForm((p) => ({ ...p, startsAt: e.target.value }))}
                    className="h-10 w-full rounded-xl border border-slate-200 px-2.5 text-xs text-slate-900 focus:border-black focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 flex items-center gap-1 text-xs font-extrabold text-slate-800">
                    <Calendar className="h-3 w-3" />
                    <span>Expires At (Optional)</span>
                  </label>
                  <input
                    type="datetime-local"
                    value={form.expiresAt}
                    onChange={(e) => setForm((p) => ({ ...p, expiresAt: e.target.value }))}
                    className="h-10 w-full rounded-xl border border-slate-200 px-2.5 text-xs text-slate-900 focus:border-black focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-5 pt-1">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-800">
                  <input
                    type="checkbox"
                    checked={form.pinned}
                    onChange={(e) => setForm((p) => ({ ...p, pinned: e.target.checked }))}
                    className="h-4 w-4 accent-black"
                  />
                  <Pin className="h-3.5 w-3.5" />
                  <span>Pin to Top of Student Feed</span>
                </label>

                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-800">
                  <input
                    type="checkbox"
                    checked={form.dismissible}
                    onChange={(e) => setForm((p) => ({ ...p, dismissible: e.target.checked }))}
                    className="h-4 w-4 accent-black"
                  />
                  <span>Allow Students to Dismiss / Clear</span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
                {form.id && (
                  <button
                    type="button"
                    onClick={() => setForm(createEmptyCampaignForm())}
                    className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel Edit
                  </button>
                )}
                <button
                  type="submit"
                  disabled={savingCampaign}
                  className="inline-flex items-center gap-2 rounded-xl bg-black px-5 py-2.5 text-xs font-extrabold text-[#ADFF2F] shadow-md transition hover:bg-neutral-900 disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>
                    {savingCampaign
                      ? 'Publishing...'
                      : form.id
                        ? 'Save & Update Live Campaign'
                        : 'Publish Notification Campaign'}
                  </span>
                </button>
              </div>
            </form>

            {/* Right Live Multi-Surface Student Preview */}
            <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-md shadow-black/5 lg:col-span-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <Eye className="h-4 w-4 text-black" />
                  <h3 className="text-sm font-black text-slate-900">
                    Live Multi-Surface Student Preview
                  </h3>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-600">
                  Sample Student: Sahan (JLPT N5)
                </span>
              </div>

              {/* Surface 1: Navbar Bell Dropdown Item Preview */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-extrabold text-slate-600">
                  <span>1. Navbar Bell Dropdown Preview</span>
                  <span
                    className={
                      form.channels.navbarDropdown ? 'text-emerald-600' : 'text-slate-400'
                    }
                  >
                    {form.channels.navbarDropdown ? 'Enabled' : 'Hidden'}
                  </span>
                </div>
                <div
                  className={`rounded-2xl border border-neutral-200 bg-white shadow-lg transition ${
                    form.channels.navbarDropdown ? 'opacity-100' : 'opacity-40'
                  }`}
                >
                  <div className="flex items-center justify-between border-b border-neutral-100 bg-neutral-50 px-4 py-2.5">
                    <span className="text-xs font-extrabold text-black">Notifications</span>
                    <span className="rounded-full bg-[#ADFF2F] px-2 py-0.5 text-[10px] font-black text-black">
                      1 new
                    </span>
                  </div>
                  <div className="bg-[#F6FDE8]/55 px-4 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="h-2 w-2 shrink-0 rounded-full bg-black" />
                          {form.pinned && <Pin className="h-3 w-3 shrink-0 text-black" />}
                          <p className="truncate text-xs font-extrabold text-black">
                            {previewTitle}
                          </p>
                          <span
                            className={`ml-auto shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${getToneBadgeClasses(
                              form.tone,
                            )}`}
                          >
                            {previewBadge}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed text-neutral-600">
                          {previewMessage}
                        </p>
                        <span className="mt-1.5 inline-block text-[11px] font-extrabold text-black underline decoration-[#ADFF2F] decoration-2 underline-offset-2">
                          {form.actionLabel || 'Open Now'} →
                        </span>
                      </div>
                      {form.dismissible && (
                        <span className="rounded-md p-1 text-neutral-400">
                          <X className="h-3.5 w-3.5" />
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Surface 2: Top Sticky Dashboard Banner Preview */}
              <div className="space-y-1.5 pt-2">
                <div className="flex items-center justify-between text-[11px] font-extrabold text-slate-600">
                  <span>2. Top Sticky Dashboard Banner Preview</span>
                  <span className={form.channels.topBanner ? 'text-emerald-600' : 'text-slate-400'}>
                    {form.channels.topBanner ? 'Enabled' : 'Hidden'}
                  </span>
                </div>
                <div
                  className={`rounded-2xl border px-4 py-3 transition ${getToneBannerClasses(
                    form.tone,
                  )} ${form.channels.topBanner ? 'opacity-100' : 'opacity-40'}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Megaphone className="h-4 w-4 shrink-0" />
                      <span className="text-xs font-black">{previewTitle}</span>
                    </div>
                    <span className="rounded-full bg-black px-3 py-1 text-[10px] font-extrabold text-[#ADFF2F]">
                      {form.actionLabel || 'Open Now'}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] opacity-85">{previewMessage}</p>
                </div>
              </div>

              {/* Surface 3: Student Dashboard Bento Card Item */}
              <div className="space-y-1.5 pt-2">
                <div className="flex items-center justify-between text-[11px] font-extrabold text-slate-600">
                  <span>3. Dashboard Bento Card Item</span>
                  <span
                    className={form.channels.dashboardCard ? 'text-emerald-600' : 'text-slate-400'}
                  >
                    {form.channels.dashboardCard ? 'Enabled' : 'Hidden'}
                  </span>
                </div>
                <div
                  className={`rounded-2xl border border-neutral-200 bg-white p-3.5 transition ${
                    form.channels.dashboardCard ? 'opacity-100' : 'opacity-40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-extrabold text-black">{previewTitle}</p>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${getToneBadgeClasses(
                        form.tone,
                      )}`}
                    >
                      {previewBadge}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-neutral-600">{previewMessage}</p>
                </div>
              </div>
            </div>
          </div>

          {/* All Campaigns Management Ledger */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-md shadow-black/5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-black text-slate-900">
                  Published & Scheduled Campaigns ({filteredCampaigns.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Edit, pause, duplicate, delete, or re-trigger any campaign to reset read/dismiss
                  states across students.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={campaignSearch}
                    onChange={(e) => setCampaignSearch(e.target.value)}
                    placeholder="Filter campaigns..."
                    className="h-9 rounded-xl border border-slate-200 pr-3 pl-8 text-xs focus:border-black focus:outline-none"
                  />
                </div>

                <select
                  value={campaignStatusFilter}
                  onChange={(e) => setCampaignStatusFilter(e.target.value)}
                  className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 focus:border-black focus:outline-none"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="ACTIVE">Active</option>
                  <option value="SCHEDULED">Scheduled</option>
                  <option value="PAUSED">Paused</option>
                  <option value="DRAFT">Draft</option>
                </select>
              </div>
            </div>

            {filteredCampaigns.length === 0 ? (
              <div className="py-12 text-center">
                <Megaphone className="mx-auto h-8 w-8 text-slate-300" />
                <p className="mt-2 text-sm font-extrabold text-slate-800">
                  No custom notification campaigns yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Use the composer or 1-click templates above to broadcast your first targeted
                  student alert.
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {filteredCampaigns.map((camp) => (
                  <div
                    key={camp.id}
                    className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-slate-200 p-4 transition hover:border-slate-300"
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {camp.pinned && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-black px-2 py-0.5 text-[10px] font-black text-[#ADFF2F]">
                            <Pin className="h-2.5 w-2.5" /> Pinned
                          </span>
                        )}
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-black ${
                            camp.status === 'ACTIVE'
                              ? 'bg-emerald-100 text-emerald-800'
                              : camp.status === 'PAUSED'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {camp.status}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${getToneBadgeClasses(
                            camp.tone,
                          )}`}
                        >
                          {camp.badge}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                          Priority: {camp.priority}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                          Target: {camp.audienceType.replace(/_/g, ' ')}
                          {camp.audienceValue ? ` (${camp.audienceValue})` : ''}
                        </span>
                      </div>

                      <h3 className="text-sm font-black text-slate-900">{camp.title}</h3>
                      <p className="text-xs text-slate-600">{camp.message}</p>

                      <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] font-semibold text-slate-500">
                        <span>
                          Surfaces:{' '}
                          {[
                            camp.channels.navbarDropdown ? 'Navbar Bell' : null,
                            camp.channels.dashboardCard ? 'Dashboard Card' : null,
                            camp.channels.topBanner ? 'Top Banner' : null,
                          ]
                            .filter(Boolean)
                            .join(' • ')}
                        </span>
                        <span>•</span>
                        <span>Reach: {camp.metrics.targetReach}</span>
                        <span>•</span>
                        <span className="text-emerald-700">Reads: {camp.metrics.readCount}</span>
                        <span>•</span>
                        <span className="text-sky-700">Clicks: {camp.metrics.clickCount}</span>
                        <span>•</span>
                        <span>Dismissed: {camp.metrics.dismissCount}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleLoadCampaignIntoForm(camp, false)}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          void handleCampaignStatusAction(
                            camp.id,
                            { status: camp.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE' },
                            camp.status === 'ACTIVE'
                              ? `Paused "${camp.title}".`
                              : `Activated "${camp.title}".`,
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                      >
                        {camp.status === 'ACTIVE' ? (
                          <>
                            <Pause className="h-3.5 w-3.5" />
                            <span>Pause</span>
                          </>
                        ) : (
                          <>
                            <Play className="h-3.5 w-3.5" />
                            <span>Activate</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        title="Clear read/dismiss records so all eligible students receive this alert fresh"
                        onClick={() =>
                          void handleCampaignStatusAction(
                            camp.id,
                            { status: 'ACTIVE', retrigger: true },
                            `Re-triggered "${camp.title}" to all target students!`,
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-sky-700 hover:bg-sky-50"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Re-send</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleLoadCampaignIntoForm(camp, true)}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
                        title="Duplicate campaign"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleDeleteCampaign(camp.id, camp.title)}
                        className="inline-flex items-center gap-1 rounded-xl border border-rose-200 px-2.5 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50"
                        title="Delete campaign"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: AUTOMATED SYSTEM TRIGGERS */}
      {activeTab === 'AUTOMATED' && configDraft && (
        <div className="space-y-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-md shadow-black/5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-black text-slate-900">
                Automated Gamified System Triggers (10 Built-in Rules)
              </h2>
              <p className="text-xs text-slate-500">
                Toggle individual study triggers ON/OFF and customize their dynamic message
                templates, tones, channels, and CTA actions.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={ruleSearch}
                  onChange={(e) => setRuleSearch(e.target.value)}
                  placeholder="Search rules..."
                  className="h-9 rounded-xl border border-slate-200 pr-3 pl-8 text-xs focus:border-black focus:outline-none"
                />
              </div>

              <button
                type="button"
                onClick={() =>
                  setConfigDraft((prev) =>
                    prev
                      ? {
                          ...prev,
                          automatedRules: prev.automatedRules.map((r) => ({ ...r, enabled: true })),
                        }
                      : prev,
                  )
                }
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Enable All
              </button>

              <button
                type="button"
                onClick={() =>
                  setConfigDraft((prev) =>
                    prev
                      ? {
                          ...prev,
                          automatedRules: prev.automatedRules.map((r) => ({
                            ...r,
                            enabled: false,
                          })),
                        }
                      : prev,
                  )
                }
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Disable All
              </button>

              <button
                type="button"
                disabled={savingConfig}
                onClick={() => void handleSaveSystemConfig()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-black px-4 py-2 text-xs font-extrabold text-[#ADFF2F] shadow-sm hover:bg-neutral-900 disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{savingConfig ? 'Saving...' : 'Save All Rules'}</span>
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {filteredAutomatedRules.map((rule) => {
              const isExpanded = Boolean(expandedRuleKeys[rule.ruleKey]);
              return (
                <div
                  key={rule.ruleKey}
                  className={`rounded-2xl border transition ${
                    rule.enabled
                      ? 'border-slate-200 bg-white'
                      : 'border-slate-200/70 bg-slate-50/70 opacity-75'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={rule.enabled}
                        onChange={(e) =>
                          updateAutomatedRule(rule.ruleKey, (r) => ({
                            ...r,
                            enabled: e.target.checked,
                          }))
                        }
                        className="mt-1 h-4 w-4 accent-black"
                      />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-black text-slate-900">{rule.label}</h3>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${getToneBadgeClasses(
                              rule.tone,
                            )}`}
                          >
                            {rule.badgeTemplate}
                          </span>
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-600">
                            {rule.ruleKey}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">{rule.triggerDescription}</p>
                        <p className="mt-1 text-xs font-semibold text-slate-700">
                          Preview: &ldquo;{renderSamplePreview(rule.titleTemplate)}&rdquo; —{' '}
                          <span className="font-normal text-slate-600">
                            {renderSamplePreview(rule.messageTemplate)}
                          </span>
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setExpandedRuleKeys((p) => ({
                          ...p,
                          [rule.ruleKey]: !p[rule.ruleKey],
                        }))
                      }
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                    >
                      <span>{isExpanded ? 'Hide Template' : 'Customize Template'}</span>
                      {isExpanded ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="space-y-4 border-t border-slate-100 bg-slate-50/60 p-4">
                      <div className="grid gap-3 sm:grid-cols-3">
                        <div className="sm:col-span-2">
                          <label className="mb-1 block text-[11px] font-extrabold text-slate-700">
                            Title Template
                          </label>
                          <input
                            type="text"
                            value={rule.titleTemplate}
                            onChange={(e) =>
                              updateAutomatedRule(rule.ruleKey, (r) => ({
                                ...r,
                                titleTemplate: e.target.value,
                              }))
                            }
                            className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900"
                          />
                        </div>

                        <div>
                          <label className="mb-1 block text-[11px] font-extrabold text-slate-700">
                            Badge Template
                          </label>
                          <input
                            type="text"
                            value={rule.badgeTemplate}
                            onChange={(e) =>
                              updateAutomatedRule(rule.ruleKey, (r) => ({
                                ...r,
                                badgeTemplate: e.target.value,
                              }))
                            }
                            className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-extrabold text-slate-700">
                          Message Template
                        </label>
                        <textarea
                          rows={2}
                          value={rule.messageTemplate}
                          onChange={(e) =>
                            updateAutomatedRule(rule.ruleKey, (r) => ({
                              ...r,
                              messageTemplate: e.target.value,
                            }))
                          }
                          className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-slate-900"
                        />
                      </div>

                      <div className="grid gap-3 sm:grid-cols-4">
                        <div>
                          <label className="mb-1 block text-[11px] font-extrabold text-slate-700">
                            Tone
                          </label>
                          <select
                            value={rule.tone}
                            onChange={(e) =>
                              updateAutomatedRule(rule.ruleKey, (r) => ({
                                ...r,
                                tone: e.target.value as NotificationTone,
                              }))
                            }
                            className="h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold"
                          >
                            {TONE_OPTIONS.map((t) => (
                              <option key={t.value} value={t.value}>
                                {t.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="mb-1 block text-[11px] font-extrabold text-slate-700">
                            Priority
                          </label>
                          <select
                            value={rule.priority}
                            onChange={(e) =>
                              updateAutomatedRule(rule.ruleKey, (r) => ({
                                ...r,
                                priority: e.target.value as NotificationPriority,
                              }))
                            }
                            className="h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold"
                          >
                            {PRIORITY_OPTIONS.map((p) => (
                              <option key={p.value} value={p.value}>
                                {p.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="mb-1 block text-[11px] font-extrabold text-slate-700">
                            Action Button Text
                          </label>
                          <input
                            type="text"
                            value={rule.actionLabel}
                            onChange={(e) =>
                              updateAutomatedRule(rule.ruleKey, (r) => ({
                                ...r,
                                actionLabel: e.target.value,
                              }))
                            }
                            className="h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold"
                          />
                        </div>

                        <div>
                          <label className="mb-1 block text-[11px] font-extrabold text-slate-700">
                            Target Destination
                          </label>
                          <select
                            value={rule.actionTarget}
                            onChange={(e) =>
                              updateAutomatedRule(rule.ruleKey, (r) => ({
                                ...r,
                                actionTarget: e.target.value,
                              }))
                            }
                            className="h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold"
                          >
                            {DESTINATION_PRESETS.filter((d) => d.value !== 'CUSTOM').map((d) => (
                              <option key={d.value} value={d.value}>
                                {d.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-5 pt-1 text-xs font-bold text-slate-700">
                        <label className="inline-flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={rule.channels.navbarDropdown}
                            onChange={(e) =>
                              updateAutomatedRule(rule.ruleKey, (r) => ({
                                ...r,
                                channels: { ...r.channels, navbarDropdown: e.target.checked },
                              }))
                            }
                            className="h-3.5 w-3.5 accent-black"
                          />
                          <span>Navbar Bell Dropdown</span>
                        </label>

                        <label className="inline-flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={rule.channels.dashboardCard}
                            onChange={(e) =>
                              updateAutomatedRule(rule.ruleKey, (r) => ({
                                ...r,
                                channels: { ...r.channels, dashboardCard: e.target.checked },
                              }))
                            }
                            className="h-3.5 w-3.5 accent-black"
                          />
                          <span>Dashboard Feed Card</span>
                        </label>

                        <label className="inline-flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={rule.channels.topBanner}
                            onChange={(e) =>
                              updateAutomatedRule(rule.ruleKey, (r) => ({
                                ...r,
                                channels: { ...r.channels, topBanner: e.target.checked },
                              }))
                            }
                            className="h-3.5 w-3.5 accent-black"
                          />
                          <span>Top Sticky Banner</span>
                        </label>

                        <label className="inline-flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={rule.dismissible}
                            onChange={(e) =>
                              updateAutomatedRule(rule.ruleKey, (r) => ({
                                ...r,
                                dismissible: e.target.checked,
                              }))
                            }
                            className="h-3.5 w-3.5 accent-black"
                          />
                          <span>Dismissible</span>
                        </label>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: GLOBAL CHANNELS & DELIVERY CONTROLS */}
      {activeTab === 'CHANNELS' && configDraft && (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-md shadow-black/5 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-black text-slate-900">
                Global Delivery Channels & Governance
              </h2>
              <p className="text-xs text-slate-500">
                Control which notification surfaces are active platform-wide and how student
                preferences are applied.
              </p>
            </div>
            <button
              type="button"
              disabled={savingConfig}
              onClick={() => void handleSaveSystemConfig()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-black px-5 py-2.5 text-xs font-extrabold text-[#ADFF2F] shadow-sm hover:bg-neutral-900 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{savingConfig ? 'Saving...' : 'Save Channel Settings'}</span>
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {[
              {
                key: 'masterNotificationsEnabled' as const,
                title: 'Master Student Notification Engine',
                desc: 'Global master switch. Turning this off pauses all dropdown, card, and banner alerts across every student session.',
              },
              {
                key: 'enableNavbarBellDropdown' as const,
                title: 'Top Navbar Bell Dropdown & Unread Counter',
                desc: 'Displays live unread count badge and interactive dropdown when students click the Bell icon in the Navbar.',
              },
              {
                key: 'enableDashboardFeedCard' as const,
                title: 'Student Dashboard Notifications Bento Card',
                desc: 'Populates the Notifications card on the Student Dashboard home view with live alerts.',
              },
              {
                key: 'enableTopStickyBanner' as const,
                title: 'Pinned Top Sticky Dashboard Banners',
                desc: 'Allows urgent or pinned campaigns with Top Banner enabled to appear prominently above student dashboard pages.',
              },
              {
                key: 'respectStudentDailyReminderOptOut' as const,
                title: 'Respect Student "Daily Study Reminder" Toggle',
                desc: 'When enabled, routine daily reminders are muted for students who turn off Daily Reminders in Account Settings.',
              },
              {
                key: 'enableBrowserPushAlerts' as const,
                title: 'Browser Desktop Notification API Support',
                desc: 'Allows eligible high-priority alerts to trigger native browser desktop notifications when permitted by the user.',
              },
            ].map((item) => (
              <label
                key={item.key}
                className={`flex cursor-pointer items-start justify-between gap-4 rounded-2xl border p-4 transition ${
                  configDraft[item.key]
                    ? 'border-black bg-[#F6FDE8]/70'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div>
                  <p className="text-sm font-extrabold text-slate-900">{item.title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">{item.desc}</p>
                </div>
                <input
                  type="checkbox"
                  checked={configDraft[item.key]}
                  onChange={(e) =>
                    setConfigDraft((prev) =>
                      prev ? { ...prev, [item.key]: e.target.checked } : prev,
                    )
                  }
                  className="mt-1 h-5 w-5 shrink-0 accent-black"
                />
              </label>
            ))}
          </div>

          <div className="max-w-md rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
            <label className="block text-xs font-extrabold text-slate-900">
              Maximum Visible Items in Navbar Bell Dropdown ({configDraft.maxDropdownItems})
            </label>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Controls how many prioritized notifications appear inside the top navbar dropdown
              (1–30).
            </p>
            <input
              type="range"
              min={1}
              max={30}
              value={configDraft.maxDropdownItems}
              onChange={(e) =>
                setConfigDraft((prev) =>
                  prev ? { ...prev, maxDropdownItems: Number(e.target.value) } : prev,
                )
              }
              className="mt-3 w-full accent-black"
            />
          </div>
        </div>
      )}

      {/* TAB 4: ENGAGEMENT ANALYTICS & DIRECT STUDENT MESSAGING */}
      {activeTab === 'ANALYTICS' && (
        <div className="space-y-6">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-md shadow-black/5">
            <h2 className="text-base font-black text-slate-900">
              Registered Student Roster & 1-Click Direct Notification ({overview?.students.length ?? 0})
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Real MongoDB student accounts, their active study status today, reminder preferences,
              and instant 1-click direct messaging.
            </p>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 pr-4">Student</th>
                    <th className="py-2.5 px-3">Target Track</th>
                    <th className="py-2.5 px-3">League Tier</th>
                    <th className="py-2.5 px-3">Studied Today</th>
                    <th className="py-2.5 px-3">Daily Reminder</th>
                    <th className="py-2.5 pl-3 text-right">Direct Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(overview?.students ?? []).map((stu) => (
                    <tr key={stu.id} className="hover:bg-slate-50/80">
                      <td className="py-3 pr-4">
                        <p className="font-extrabold text-slate-900">{stu.displayName}</p>
                        <p className="text-[11px] text-slate-500">{stu.email}</p>
                      </td>
                      <td className="py-3 px-3 font-bold text-slate-700">
                        {stu.targetTrack.replace(/_/g, ' ')}
                      </td>
                      <td className="py-3 px-3">
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-extrabold text-slate-800">
                          {stu.leagueTier}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        {stu.completedToday ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-800">
                            <CheckCircle2 className="h-3 w-3" /> Active Today
                          </span>
                        ) : (
                          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-800">
                            Pending Today
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-600">
                        {stu.dailyReminder ? 'Opted In' : 'Muted Routine'}
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setForm({
                              ...createEmptyCampaignForm(),
                              title: `Personal Study Note for {name}`,
                              message: `Hi {name}, keep up your great progress on ${stu.targetTrack.replace(/_/g, ' ')}!`,
                              badge: 'Direct Note',
                              tone: 'lime',
                              priority: 'HIGH',
                              audienceType: 'SPECIFIC_USERS',
                              audienceUserIds: [stu.id],
                              actionLabel: 'Continue Learning',
                              actionTarget: 'GUIDE',
                            });
                            setActiveTab('CAMPAIGNS');
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                          className="inline-flex items-center gap-1 rounded-xl bg-black px-3 py-1.5 text-[11px] font-extrabold text-[#ADFF2F] hover:bg-neutral-900"
                        >
                          <Send className="h-3 w-3" />
                          <span>Notify Student</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
