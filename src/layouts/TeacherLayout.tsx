import { useEffect, useMemo, useState } from 'react';
import {
  Link,
  Navigate,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Award,
  BarChart3,
  Bell,
  Calendar,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  BookOpen,
  ClipboardCheck,
  ClipboardList,
  Clock,
  DollarSign,
  FileText,
  FolderOpen,
  Globe,
  GraduationCap,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  Moon,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Receipt,
  Route,
  Search,
  Settings,
  ShieldCheck,
  Star,
  Sun,
  UserCheck,
  UserCircle,
  Users,
  Video,
  Wallet,
  X,
} from 'lucide-react';
import { useAuthStore } from '@/stores/auth.store';
import { useThemeStore } from '@/stores/theme.store';
import { ecoFetch, useEcosystemRealtime } from '@/features/teacher-ecosystem/api/ecosystemClient';
import { useEcosystemToast } from '@/features/teacher-ecosystem/components/EcosystemUiPrimitives';
import {
  KNOWN_TEACHER_SECTIONS,
  buildTeacherPath,
} from '@/features/teacher-ecosystem/teacherRoutePaths';
import '@/features/teacher-ecosystem/styles/teacherStudioTheme.css';

interface NavEntrySpec {
  label: string;
  subPath: string;
  Icon: typeof LayoutDashboard;
  end?: boolean;
  badgeKey?: 'hireRequests' | 'messages' | 'notifications' | 'assignments';
}

const TEACHER_NAV_GROUP_SPECS: Array<{ title: string; items: NavEntrySpec[] }> = [
  {
    title: 'WORKSPACE',
    items: [
      { label: 'Overview', subPath: '', Icon: LayoutDashboard, end: true },
      { label: 'About me', subPath: 'about-me', Icon: UserCircle },
      { label: 'My Students', subPath: 'students', Icon: Users },
      {
        label: 'Hire Requests',
        subPath: 'hire-requests',
        Icon: UserCheck,
        badgeKey: 'hireRequests',
      },
      { label: 'My Courses', subPath: 'courses', Icon: GraduationCap },
      { label: 'Teaching Packages', subPath: 'packages', Icon: Package },
    ],
  },
  {
    title: 'TEACHING',
    items: [
      { label: 'Class Management', subPath: 'live-classes', Icon: Video },
      { label: 'Schedule & Calendar', subPath: 'calendar', Icon: Calendar },
    ],
  },
  {
    title: 'ASSESSMENTS',
    items: [
      { label: 'Exam Management', subPath: 'exams', Icon: ClipboardCheck },
      { label: 'Theory Library', subPath: 'theory', Icon: BookOpen },
      { label: 'Exam Results', subPath: 'exam-results', Icon: Award },
      { label: 'Student Analytics', subPath: 'analytics', Icon: BarChart3 },
      { label: 'Progress Reports', subPath: 'reports', Icon: FileText },
    ],
  },
  {
    title: 'COMMUNICATION',
    items: [{ label: 'Announcements', subPath: 'announcements', Icon: Megaphone }],
  },
  {
    title: 'BUSINESS',
    items: [
      { label: 'Earnings', subPath: 'earnings', Icon: DollarSign },
      { label: 'Transactions', subPath: 'transactions', Icon: Receipt },
      { label: 'Withdrawals', subPath: 'withdrawals', Icon: Wallet },
      { label: 'Reviews', subPath: 'reviews', Icon: Star },
    ],
  },
  {
    title: 'ACCOUNT',
    items: [
      { label: 'Settings', subPath: 'settings', Icon: Settings },
      { label: 'Help & Support', subPath: 'help', Icon: HelpCircle },
    ],
  },
];

const QUICK_ACTION_SPECS = [
  { label: 'Class Management', subPath: 'live-classes?create=1', Icon: Video },
  { label: 'Create Assignment', subPath: 'assignments?create=1', Icon: ClipboardList },
  { label: 'New Learning Plan', subPath: 'learning-plans?create=1', Icon: Route },
  { label: 'Upload Study Material', subPath: 'materials?create=1', Icon: FolderOpen },
  { label: 'Create Teaching Package', subPath: 'packages?create=1', Icon: Package },
  { label: 'New Exam / Mock Test', subPath: 'exams?create=1', Icon: ClipboardCheck },
  { label: 'Send Announcement', subPath: 'announcements?create=1', Icon: Megaphone },
];

/**
 * Strict gate mounted at `/teacher` (and legacy `/teacher/*` without teacherId):
 * - Blocks unauthenticated visitors -> `/login?redirect=...`
 * - Redirects authenticated TEACHER/ADMIN -> `/teacher/${user.id}`
 */
export function TeacherRootGate() {
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const location = useLocation();

  if (!accessToken || !user) {
    return (
      <Navigate
        to={`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`}
        replace
      />
    );
  }

  if (user.role !== 'TEACHER' && user.role !== 'ADMIN') {
    return <Navigate to={`/${user.id}/dashboard`} replace />;
  }

  return <Navigate to={buildTeacherPath(user.id, location.pathname + location.search)} replace />;
}

export function TeacherDashboardSubrouteRedirect() {
  const { teacherId } = useParams();
  const user = useAuthStore((s) => s.user);
  const tid = teacherId && !KNOWN_TEACHER_SECTIONS.has(teacherId) ? teacherId : (user?.id ?? '');
  return <Navigate to={tid ? `/teacher/${tid}` : '/teacher'} replace />;
}

export function TeacherLayout() {
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const logout = useAuthStore((s) => s.logout);
  const { theme, toggleTheme, uiLocale, setUiLocale } = useThemeStore();
  const { pushToast } = useEcosystemToast();
  const navigate = useNavigate();
  const location = useLocation();
  const params = useParams();
  const queryClient = useQueryClient();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const isCalendarPage = location.pathname.endsWith('/calendar');

  useEcosystemRealtime();

  useEffect(() => {
    if (isCalendarPage) setCollapsed(true);
  }, [isCalendarPage]);

  const canQuery = Boolean(
    accessToken && user && (user.role === 'TEACHER' || user.role === 'ADMIN'),
  );

  const { data: overviewData } = useQuery({
    queryKey: ['eco-teacher-overview'],
    queryFn: () =>
      ecoFetch<{
        profile: {
          fullName: string;
          avatarUrl: string;
          isVerified: boolean;
          verificationStatus: string;
          onlineStatus: 'ONLINE' | 'AWAY' | 'OFFLINE';
          onboardingCompleted: boolean;
        };
        kpis: {
          newHireRequests: number;
          pendingAssignments: number;
        };
      }>('/teacher-ecosystem/teacher/overview'),
    enabled: canQuery,
  });

  const { data: notifData } = useQuery({
    queryKey: ['eco-notifications'],
    queryFn: () =>
      ecoFetch<{
        unreadCount: number;
        notifications: Array<{
          id: string;
          title: string;
          body: string;
          actionUrl: string;
          isRead: boolean;
          createdAt: string;
        }>;
      }>('/teacher-ecosystem/notifications'),
    enabled: canQuery,
  });

  const { data: convoData } = useQuery({
    queryKey: ['eco-conversations'],
    queryFn: () =>
      ecoFetch<{ conversations: Array<{ unreadCount: number }> }>(
        '/teacher-ecosystem/messaging/conversations',
      ),
    enabled: canQuery,
  });

  const presenceMutation = useMutation({
    mutationFn: (status: 'ONLINE' | 'AWAY' | 'OFFLINE') =>
      ecoFetch('/teacher-ecosystem/teacher/profile', {
        method: 'PATCH',
        body: JSON.stringify({ onlineStatus: status }),
      }),
    onSuccess: (_res, status) => {
      void queryClient.invalidateQueries({ queryKey: ['eco-teacher-overview'] });
      pushToast({ title: `Availability set to ${status}`, tone: 'success' });
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: () =>
      ecoFetch('/teacher-ecosystem/notifications/read-all', { method: 'POST' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-notifications'] });
    },
  });

  const paramTeacherId = params.teacherId ?? '';
  const activeTeacherId =
    user && (user.role === 'ADMIN' && paramTeacherId && !KNOWN_TEACHER_SECTIONS.has(paramTeacherId))
      ? paramTeacherId
      : (user?.id ?? '');

  const navGroups = useMemo(
    () =>
      TEACHER_NAV_GROUP_SPECS.map((group) => ({
        title: group.title,
        items: group.items.map((item) => ({
          ...item,
          to: buildTeacherPath(activeTeacherId, item.subPath),
        })),
      })),
    [activeTeacherId],
  );

  const quickActions = useMemo(
    () =>
      QUICK_ACTION_SPECS.map((qa) => ({
        ...qa,
        to: buildTeacherPath(activeTeacherId, qa.subPath),
      })),
    [activeTeacherId],
  );

  const allSearchablePages = useMemo(
    () => navGroups.flatMap((g) => g.items.map((item) => ({ ...item, group: g.title }))),
    [navGroups],
  );

  const searchMatches = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return [];
    return allSearchablePages.filter(
      (i) => i.label.toLowerCase().includes(q) || i.group.toLowerCase().includes(q),
    );
  }, [allSearchablePages, searchTerm]);

  // 1. Strict Login Requirement: cannot visit `/teacher` or `/teacher/:teacherId` when logged out
  if (!accessToken || !user) {
    return (
      <Navigate
        to={`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`}
        replace
      />
    );
  }

  // 2. Role Enforcement: non-teacher/non-admin users are redirected to student dashboard
  if (user.role !== 'TEACHER' && user.role !== 'ADMIN') {
    return <Navigate to={`/${user.id}/dashboard`} replace />;
  }

  // 3. Enforce `/teacher/<teacherID>` URL shape & prevent cross-teacher URL spoofing
  if (
    !paramTeacherId ||
    KNOWN_TEACHER_SECTIONS.has(paramTeacherId) ||
    (user.role === 'TEACHER' && paramTeacherId !== user.id)
  ) {
    return (
      <Navigate
        to={buildTeacherPath(user.id, location.pathname + location.search)}
        replace
      />
    );
  }

  const unreadMessages = (convoData?.conversations ?? []).reduce(
    (sum, c) => sum + Number(c.unreadCount || 0),
    0,
  );
  const badges = {
    hireRequests: overviewData?.kpis.newHireRequests ?? 0,
    assignments: overviewData?.kpis.pendingAssignments ?? 0,
    messages: unreadMessages,
    notifications: notifData?.unreadCount ?? 0,
  };

  const onlineStatus = overviewData?.profile.onlineStatus ?? 'ONLINE';
  const displayName = overviewData?.profile.fullName || user.displayName || 'Teacher';
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() ?? '')
    .join('');

  const handleLogout = async () => {
    try {
      await ecoFetch('/auth/logout', { method: 'POST' });
    } catch {
      // proceed with client logout
    }
    logout();
    void navigate('/login');
  };

  const resolveNotifDestination = (rawUrl: string) => {
    if (!rawUrl) return '';
    if (rawUrl.startsWith('/teacher')) {
      return buildTeacherPath(activeTeacherId, rawUrl);
    }
    return rawUrl;
  };

  const railGroups = [
    { id: 'WORKSPACE', label: 'Workspace', Icon: LayoutDashboard, subPath: '' },
    { id: 'TEACHING', label: 'Teaching', Icon: Video, subPath: 'live-classes' },
    { id: 'ASSESSMENTS', label: 'Assessments', Icon: ClipboardCheck, subPath: 'exams' },
    { id: 'COMMUNICATION', label: 'Communication', Icon: Megaphone, subPath: 'announcements' },
    { id: 'BUSINESS', label: 'Business', Icon: Wallet, subPath: 'earnings' },
    { id: 'ACCOUNT', label: 'Account', Icon: Settings, subPath: 'settings' },
  ] as const;

  const activeGroupId = useMemo(() => {
    const sub = location.pathname.replace(`/teacher/${activeTeacherId}`, '').replace(/^\/+/, '');
    for (const g of TEACHER_NAV_GROUP_SPECS) {
      if (g.items.some((i) => (i.subPath === '' ? sub === '' : sub.startsWith(i.subPath)))) {
        return g.title;
      }
    }
    return 'WORKSPACE';
  }, [activeTeacherId, location.pathname]);

  const handleShellPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = (e.target as HTMLElement | null)?.closest?.('.ts-tactile-card') as HTMLElement | null;
    if (!target) return;
    const rect = target.getBoundingClientRect();
    target.style.setProperty('--ts-mx', `${e.clientX - rect.left}px`);
    target.style.setProperty('--ts-my', `${e.clientY - rect.top}px`);
  };

  const renderSidebarNav = (isMobile = false) => (
    <div className="flex h-full">
      {/* Far-Left Sleek Icon Rail (Exact Image 1 Architecture) */}
      {!isMobile && (
        <div className="flex w-[62px] shrink-0 flex-col items-center justify-between border-r border-black/[0.06] bg-[#F8F8FA] py-4 dark:border-white/8 dark:bg-[#13161c]">
          <div className="flex flex-col items-center gap-5">
            <Link
              to="/"
              title="Knowmili Home"
              className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-2xl bg-white shadow-xs transition hover:scale-105"
            >
              <img
                src="/images/knowmili-logo.jpg.png"
                alt="Knowmili"
                className="h-9 w-9 rounded-xl object-cover"
              />
            </Link>

            <div className="flex flex-col items-center gap-2">
              {railGroups.map((rg) => {
                const RIcon = rg.Icon;
                const isActiveGroup = activeGroupId === rg.id;
                return (
                  <button
                    key={rg.id}
                    type="button"
                    title={rg.label}
                    aria-label={rg.label}
                    onClick={() => {
                      if (collapsed) setCollapsed(false);
                      void navigate(buildTeacherPath(activeTeacherId, rg.subPath));
                    }}
                    className={`flex h-10 w-10 items-center justify-center rounded-full transition-all ${
                      isActiveGroup
                        ? 'bg-[#111111] text-white shadow-md dark:bg-white dark:text-[#111111]'
                        : 'text-neutral-500 hover:bg-black/[0.05] hover:text-[#111111] dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-white'
                    }`}
                  >
                    <RIcon className="h-[18px] w-[18px]" />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col items-center gap-2.5">
            <button
              type="button"
              title="Notifications"
              aria-label="Notifications"
              onClick={() => setNotifOpen((o) => !o)}
              className="relative flex h-9 w-9 items-center justify-center rounded-full text-neutral-500 transition hover:bg-black/[0.05] hover:text-[#111111] dark:text-neutral-400"
            >
              <Bell className="h-[17px] w-[17px]" />
              {badges.notifications > 0 && (
                <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#EC4899]" />
              )}
            </button>
            <Link
              to={buildTeacherPath(activeTeacherId, 'settings')}
              title="Settings"
              aria-label="Settings"
              className="flex h-9 w-9 items-center justify-center rounded-full text-neutral-500 transition hover:bg-black/[0.05] hover:text-[#111111] dark:text-neutral-400"
            >
              <Settings className="h-[17px] w-[17px]" />
            </Link>
            <button
              type="button"
              onClick={() => setProfileOpen((o) => !o)}
              title={displayName}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[#111111] text-[11px] font-black text-white shadow-xs transition hover:scale-105 dark:bg-white dark:text-[#111111]"
            >
              {initials || 'TS'}
            </button>
          </div>
        </div>
      )}

      {/* Inner Navigation Panel (Soft Off-White Drawer with Floating White Active Pill) */}
      {(!collapsed || isMobile) && (
        <div className="flex min-w-0 flex-1 flex-col bg-[#F4F4F7] dark:bg-[#161920]">
          {/* Drawer Header */}
          <div className="flex h-16 shrink-0 items-center justify-between px-4">
            <div className="flex items-center gap-2.5">
              {isMobile && (
                <img
                  src="/images/knowmili-logo.jpg.png"
                  alt="Knowmili"
                  className="h-8 w-8 rounded-xl object-cover"
                />
              )}
              <div>
                <span className="block text-[15px] font-extrabold tracking-tight text-[#111111] dark:text-white">
                  Teacher Studio
                </span>
                <span className="block text-[10px] font-semibold text-neutral-500">
                  Knowmili Workspace
                </span>
              </div>
            </div>
            {isMobile ? (
              <button
                type="button"
                aria-label="Close navigation"
                onClick={() => setMobileOpen(false)}
                className="rounded-full p-2 text-neutral-500 hover:bg-black/5"
              >
                <X className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                aria-label="Collapse sidebar"
                title="Collapse sidebar"
                onClick={() => setCollapsed(true)}
                className="rounded-full p-1.5 text-neutral-400 hover:bg-black/5 hover:text-[#111111] dark:hover:bg-white/10 dark:hover:text-white"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Scrollable Menu Groups */}
          <nav className="flex-1 space-y-4 overflow-y-auto px-3 pb-3">
            {navGroups.map((group) => (
              <div key={group.title}>
                <p className="mb-1.5 px-3 text-[10px] font-bold tracking-[0.12em] text-neutral-400 uppercase">
                  {group.title}
                </p>
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.Icon;
                    const badgeCount = item.badgeKey ? badges[item.badgeKey] : 0;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.end}
                        onClick={() => isMobile && setMobileOpen(false)}
                        className={({ isActive }) =>
                          `group relative flex items-center justify-between rounded-2xl px-3 py-2 text-[12.5px] outline-none transition-all focus-visible:ring-2 focus-visible:ring-black/15 ${
                            isActive
                              ? 'bg-white font-bold text-[#111111] shadow-[0_2px_10px_rgba(17,17,17,0.06)] dark:bg-[#232833] dark:text-white'
                              : 'font-medium text-neutral-600 hover:bg-white/60 hover:text-[#111111] dark:text-neutral-300 dark:hover:bg-white/5 dark:hover:text-white'
                          }`
                        }
                      >
                        <div className="flex items-center gap-2.5 truncate">
                          <Icon className="h-4 w-4 shrink-0 opacity-80" />
                          <span className="truncate">{item.label}</span>
                        </div>
                        {badgeCount > 0 && (
                          <span className="ml-2 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#111111] px-1.5 text-[10px] font-bold text-white dark:bg-white dark:text-[#111111]">
                            {badgeCount}
                          </span>
                        )}
                      </NavLink>
                    );
                  })}
                </div>
              </div>
            ))}

            {/* Signature Image 1 Warm Iridescent Assistant / Studio Card */}
            <div className="pt-2">
              <div className="ts-assistant-card rounded-[22px] p-4 text-[#111111]">
                <p className="text-[14px] font-black leading-snug">
                  Studio Flow
                  <br />
                  Board &amp; Schedule
                </p>
                <p className="mt-1 text-[11px] font-medium leading-relaxed text-[#111111]/75">
                  Drag cards, schedule live classes, and publish exams in seconds.
                </p>
                <Link
                  to={buildTeacherPath(activeTeacherId, 'live-classes?create=1')}
                  onClick={() => isMobile && setMobileOpen(false)}
                  className="mt-3.5 inline-flex h-9 w-full items-center justify-between rounded-full bg-[#111111] px-4 text-[11px] font-bold text-white shadow-sm transition hover:bg-neutral-800"
                >
                  <span>Schedule Class</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </nav>

          {/* Logout Footer */}
          <div className="shrink-0 border-t border-black/[0.06] px-3 py-2.5 dark:border-white/8">
            <button
              type="button"
              onClick={() => void handleLogout()}
              title="Logout"
              className="flex w-full items-center gap-2.5 rounded-2xl px-3 py-2 text-xs font-bold text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30"
            >
              <LogOut className="h-4 w-4 shrink-0" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div
      onPointerMove={handleShellPointerMove}
      className={`teacher-studio-shell flex bg-[#F1F2F6] text-[#111111] antialiased dark:bg-[#0f1115] dark:text-slate-100 ${
        isCalendarPage ? 'h-screen overflow-hidden' : 'min-h-screen'
      }`}
    >
      {/* Desktop Dual-Rail Sidebar */}
      <aside
        className={`sticky top-0 hidden h-screen shrink-0 border-r border-black/[0.06] bg-[#F4F4F7] transition-all duration-300 lg:block dark:border-white/8 dark:bg-[#161920] ${
          collapsed ? 'w-[62px]' : 'w-[298px]'
        }`}
      >
        {renderSidebarNav(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-72 bg-white shadow-2xl dark:bg-slate-900">
            {renderSidebarNav(true)}
          </div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className={`flex min-w-0 flex-1 flex-col ${isCalendarPage ? 'min-h-0 overflow-hidden' : ''}`}>
        {/* Top Navigation Bar — Tactile Floating Pills (Image 1 Style) */}
        <header className="sticky top-0 z-30 border-b border-black/[0.05] bg-[#F1F2F6]/85 px-4 py-3 backdrop-blur-md sm:px-6 dark:border-white/8 dark:bg-[#0f1115]/85">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Left: Mobile Trigger + Quick Switcher Tabs (Image 1 List/Board/Calendar style) + Search */}
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <button
                type="button"
                aria-label="Open menu"
                onClick={() => setMobileOpen(true)}
                className="rounded-full bg-white p-2 text-[#111111] shadow-xs lg:hidden dark:bg-[#1b1f27] dark:text-white"
              >
                <Menu className="h-4 w-4" />
              </button>

              {collapsed && (
                <button
                  type="button"
                  aria-label="Expand sidebar"
                  onClick={() => setCollapsed(false)}
                  className="hidden h-9 w-9 items-center justify-center rounded-full bg-white text-[#111111] shadow-xs hover:bg-neutral-50 lg:inline-flex dark:bg-[#1b1f27] dark:text-white"
                >
                  <PanelLeftOpen className="h-4 w-4" />
                </button>
              )}

              {/* Image 1 Top View Switcher Tabs */}
              <div className="hidden items-center gap-1 rounded-full bg-black/[0.04] p-1 xl:flex dark:bg-white/[0.05]">
                {[
                  { label: 'Board', subPath: '', Icon: LayoutDashboard, end: true },
                  { label: 'Students', subPath: 'students', Icon: Users },
                  { label: 'Classes', subPath: 'live-classes', Icon: Video },
                  { label: 'Calendar', subPath: 'calendar', Icon: Calendar },
                ].map((tab) => {
                  const TIcon = tab.Icon;
                  return (
                    <NavLink
                      key={tab.label}
                      to={buildTeacherPath(activeTeacherId, tab.subPath)}
                      end={tab.end}
                      className={({ isActive }) =>
                        `inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs transition ${
                          isActive
                            ? 'bg-white font-bold text-[#111111] shadow-xs dark:bg-[#232833] dark:text-white'
                            : 'font-medium text-neutral-500 hover:text-[#111111] dark:text-neutral-400 dark:hover:text-white'
                        }`
                      }
                    >
                      <TIcon className="h-3.5 w-3.5" />
                      <span>{tab.label}</span>
                    </NavLink>
                  );
                })}
              </div>

              {/* Pill Global Search */}
              <div className="relative max-w-xs flex-1 sm:max-w-sm">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
                <input
                  type="search"
                  value={searchTerm}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search workspace, students, exams..."
                  aria-label="Global workspace search"
                  className="h-9 w-full rounded-full border border-black/[0.06] bg-white pr-4 pl-9 text-xs font-medium text-[#111111] shadow-2xs placeholder:text-neutral-400 focus:border-[#111111] focus:outline-none dark:border-white/10 dark:bg-[#1b1f27] dark:text-white"
                />
                {searchFocused && searchMatches.length > 0 && (
                  <div className="absolute top-11 left-0 z-50 w-full rounded-2xl border border-black/10 bg-white p-2 shadow-xl dark:border-white/10 dark:bg-[#1b1f27]">
                    {searchMatches.slice(0, 7).map((m) => (
                      <button
                        key={m.to}
                        type="button"
                        onClick={() => {
                          setSearchTerm('');
                          void navigate(m.to);
                        }}
                        className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-bold hover:bg-[#F1F2F6] dark:hover:bg-white/10"
                      >
                        <span>{m.label}</span>
                        <span className="text-[10px] text-neutral-400">{m.group}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right Pill Controls */}
            <div className="flex items-center gap-2">
              {/* Online Availability Status Selector */}
              <div className="hidden items-center gap-1.5 rounded-full bg-white px-3 py-1.5 shadow-2xs sm:flex dark:bg-[#1b1f27]">
                <span
                  className={`h-2 w-2 rounded-full ${
                    onlineStatus === 'ONLINE'
                      ? 'bg-[#22C55E]'
                      : onlineStatus === 'AWAY'
                        ? 'bg-amber-400'
                        : 'bg-neutral-400'
                  }`}
                />
                <select
                  aria-label="Online availability status"
                  value={onlineStatus}
                  onChange={(e) =>
                    presenceMutation.mutate(e.target.value as 'ONLINE' | 'AWAY' | 'OFFLINE')
                  }
                  className="bg-transparent text-[11px] font-bold text-[#111111] focus:outline-none dark:text-white"
                >
                  <option value="ONLINE">Online</option>
                  <option value="AWAY">Away</option>
                  <option value="OFFLINE">Offline</option>
                </select>
              </div>

              {/* Matte Black Pill Primary CTA (Exact Image 1 "+ Add Task" button) */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setQuickOpen((o) => !o)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#111111] px-4 text-xs font-bold text-white shadow-sm transition hover:bg-neutral-800 dark:bg-white dark:text-[#111111]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">Quick Action</span>
                </button>
                {quickOpen && (
                  <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-black/10 bg-white p-2 shadow-xl dark:border-white/10 dark:bg-[#1b1f27]">
                    {quickActions.map((qa) => {
                      const QIcon = qa.Icon;
                      return (
                        <button
                          key={qa.to}
                          type="button"
                          onClick={() => {
                            setQuickOpen(false);
                            void navigate(qa.to);
                          }}
                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-bold text-[#111111] hover:bg-[#F1F2F6] dark:text-neutral-200 dark:hover:bg-white/10"
                        >
                          <QIcon className="h-3.5 w-3.5 text-[#7C3AED]" />
                          <span>{qa.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Language Selector */}
              <div className="hidden items-center gap-1 rounded-full bg-white px-2.5 py-1.5 shadow-2xs md:flex dark:bg-[#1b1f27]">
                <Globe className="h-3.5 w-3.5 text-neutral-500" />
                <select
                  aria-label="Language selector"
                  value={uiLocale}
                  onChange={(e) => setUiLocale(e.target.value)}
                  className="bg-transparent text-[11px] font-bold text-[#111111] focus:outline-none dark:text-white"
                >
                  <option value="en">EN</option>
                  <option value="ja">日本語</option>
                  <option value="si">සිංහල</option>
                  <option value="ta">தமிழ்</option>
                  <option value="vi">VI</option>
                  <option value="id">ID</option>
                  <option value="ne">NE</option>
                </select>
              </div>

              {/* Theme Switcher */}
              <button
                type="button"
                aria-label="Toggle dark mode"
                title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                onClick={toggleTheme}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#111111] shadow-2xs hover:bg-neutral-50 dark:bg-[#1b1f27] dark:text-white"
              >
                {theme === 'dark' ? (
                  <Sun className="h-4 w-4 text-amber-400" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </button>

              {/* Message Indicator */}
              <Link
                to={buildTeacherPath(activeTeacherId, 'messages')}
                title="Messages"
                aria-label="Messages"
                className="relative flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#111111] shadow-2xs hover:bg-neutral-50 dark:bg-[#1b1f27] dark:text-white"
              >
                <MessageSquare className="h-4 w-4" />
                {badges.messages > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#7C3AED] px-1 text-[9px] font-black text-white">
                    {badges.messages}
                  </span>
                )}
              </Link>

              {/* Notification Center */}
              <div className="relative">
                <button
                  type="button"
                  aria-label="Notifications"
                  onClick={() => setNotifOpen((o) => !o)}
                  className="relative flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#111111] shadow-2xs hover:bg-neutral-50 dark:bg-[#1b1f27] dark:text-white"
                >
                  <Bell className="h-4 w-4" />
                  {badges.notifications > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#EC4899] px-1 text-[9px] font-black text-white">
                      {badges.notifications}
                    </span>
                  )}
                </button>
                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
                    <div className="mb-2 flex items-center justify-between px-1">
                      <span className="text-xs font-extrabold">Notifications</span>
                      <button
                        type="button"
                        onClick={() => markAllReadMutation.mutate()}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 hover:underline dark:text-[#ADFF2F]"
                      >
                        <CheckCheck className="h-3.5 w-3.5" />
                        Mark all read
                      </button>
                    </div>
                    <div className="max-h-72 space-y-1.5 overflow-y-auto">
                      {(notifData?.notifications ?? []).length === 0 ? (
                        <p className="py-6 text-center text-xs text-slate-400">
                          You are all caught up!
                        </p>
                      ) : (
                        (notifData?.notifications ?? []).slice(0, 8).map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              setNotifOpen(false);
                              const dest = resolveNotifDestination(n.actionUrl);
                              if (dest) void navigate(dest);
                            }}
                            className={`w-full rounded-xl p-2.5 text-left text-xs transition ${
                              n.isRead
                                ? 'hover:bg-slate-50 dark:hover:bg-slate-800'
                                : 'bg-[#F6FDE8] dark:bg-emerald-950/30'
                            }`}
                          >
                            <p className="font-extrabold text-slate-900 dark:text-white">
                              {n.title}
                            </p>
                            <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-500 dark:text-slate-400">
                              {n.body}
                            </p>
                          </button>
                        ))
                      )}
                    </div>
                    <Link
                      to={buildTeacherPath(activeTeacherId, 'notifications')}
                      onClick={() => setNotifOpen(false)}
                      className="mt-2 block rounded-xl bg-slate-100 py-1.5 text-center text-[11px] font-extrabold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
                    >
                      View all notifications
                    </Link>
                  </div>
                )}
              </div>

              {/* Teacher Profile Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setProfileOpen((o) => !o)}
                  className="flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pr-2.5 pl-1 text-left transition hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#ADFF2F] text-[11px] font-black text-black">
                    {initials || 'TS'}
                  </span>
                  <span className="hidden max-w-[110px] truncate text-xs font-extrabold sm:inline">
                    {displayName}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                </button>

                {profileOpen && (
                  <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
                    <div className="border-b border-slate-100 px-3 py-2 dark:border-slate-800">
                      <p className="truncate text-xs font-extrabold">{displayName}</p>
                      <p className="truncate text-[11px] text-slate-400">{user.email}</p>
                    </div>
                    <div className="mt-1 space-y-0.5">
                      <Link
                        to={buildTeacherPath(activeTeacherId, 'profile')}
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <UserCircle className="h-4 w-4" />
                        Teacher Profile
                      </Link>
                      <Link
                        to={buildTeacherPath(activeTeacherId, 'availability')}
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <Clock className="h-4 w-4" />
                        Availability
                      </Link>
                      <Link
                        to={buildTeacherPath(activeTeacherId, 'verification')}
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <ShieldCheck className="h-4 w-4" />
                        Verification
                      </Link>
                      <Link
                        to={buildTeacherPath(activeTeacherId, 'settings')}
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <Settings className="h-4 w-4" />
                        Settings & Security
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setProfileOpen(false);
                          void handleLogout();
                        }}
                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-extrabold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30"
                      >
                        <LogOut className="h-4 w-4" />
                        Sign Out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Workspace Content with Smooth Page Entrance Animation */}
        <main
          className={
            isCalendarPage
              ? 'flex min-h-0 min-w-0 w-full flex-1 overflow-hidden bg-white'
              : 'w-full min-w-0 flex-1 p-4 sm:p-6 lg:p-7'
          }
        >
          <div
            key={location.pathname}
            className={
              isCalendarPage
                ? 'flex min-h-0 min-w-0 w-full flex-1 overflow-hidden'
                : 'ts-page-enter min-w-0'
            }
          >
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
