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

  const breadcrumbs = useMemo(() => {
    const parts = location.pathname.split('/').filter(Boolean);
    const items: Array<{ label: string; to: string }> = [];
    if (parts[0] === 'teacher') {
      items.push({ label: 'Teacher', to: `/teacher/${activeTeacherId}` });
      const subParts = parts.slice(2);
      if (subParts.length === 0) {
        items.push({ label: 'Overview', to: `/teacher/${activeTeacherId}` });
      } else {
        subParts.forEach((p, idx) => {
          items.push({
            label:
              p === 'live-classes'
                ? 'Class Management'
                : p
                    .replace(/-/g, ' ')
                    .replace(/\b\w/g, (ch) => ch.toUpperCase()),
            to: `/teacher/${activeTeacherId}/` + subParts.slice(0, idx + 1).join('/'),
          });
        });
      }
    }
    return items;
  }, [activeTeacherId, location.pathname]);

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

  const renderSidebarNav = (isMobile = false) => (
    <div className="flex h-full flex-col">
      {/* Brand Header */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200/80 px-4 dark:border-slate-800">
        <Link to="/" title="Knowmili Home" className="flex items-center gap-2.5">
          <img
            src="/images/knowmili-logo.jpg.png"
            alt="Knowmili"
            className="h-9 w-9 rounded-xl object-cover shadow-xs"
          />
          {(!collapsed || isMobile) && (
            <div>
              <span className="block text-sm font-black tracking-tight text-slate-900 dark:text-white">
                Knowmili
              </span>
              <span className="inline-block rounded-full bg-[#ADFF2F] px-2 py-0.5 text-[9px] font-extrabold tracking-wider text-black uppercase">
                Teacher Studio
              </span>
            </div>
          )}
        </Link>
        {isMobile ? (
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
            className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={() => setCollapsed((c) => !c)}
            className="mx-auto rounded-xl p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        )}
      </div>

      {/* Scrollable Menu Groups */}
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {navGroups.map((group) => (
          <div key={group.title}>
            {(!collapsed || isMobile) && (
              <p className="mb-1.5 px-2.5 text-[10px] font-extrabold tracking-wider text-slate-400 uppercase dark:text-slate-500">
                {group.title}
              </p>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.Icon;
                const badgeCount = item.badgeKey ? badges[item.badgeKey] : 0;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    title={collapsed && !isMobile ? item.label : undefined}
                    onClick={() => isMobile && setMobileOpen(false)}
                    className={({ isActive }) =>
                      `group relative flex items-center justify-between rounded-xl px-2.5 py-2 text-xs font-bold transition-all ${
                        collapsed && !isMobile ? 'justify-center px-0 py-2.5' : ''
                      } ${
                        isActive
                          ? 'bg-black text-[#ADFF2F] shadow-sm dark:bg-[#ADFF2F] dark:text-black'
                          : 'text-slate-600 hover:bg-[#F6FDE8] hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                      }`
                    }
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      <Icon className="h-4 w-4 shrink-0" />
                      {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
                    </div>
                    {badgeCount > 0 && (!collapsed || isMobile) && (
                      <span className="ml-2 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#ADFF2F] px-1.5 text-[10px] font-black text-black dark:bg-emerald-500 dark:text-white">
                        {badgeCount}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Logout Footer */}
      <div className="shrink-0 border-t border-slate-200/80 p-3 dark:border-slate-800">
        <button
          type="button"
          onClick={() => void handleLogout()}
          title="Logout"
          className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-extrabold text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40 ${
            collapsed && !isMobile ? 'justify-center px-0' : ''
          }`}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {(!collapsed || isMobile) && <span>Logout</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div
      className={`flex bg-[#F8FAFC] text-slate-900 antialiased dark:bg-slate-950 dark:text-slate-100 ${
        isCalendarPage ? 'h-screen overflow-hidden' : 'min-h-screen'
      }`}
    >
      {/* Desktop Sidebar */}
      <aside
        className={`sticky top-0 hidden h-screen shrink-0 border-r border-slate-200/80 bg-white transition-all duration-200 lg:block dark:border-slate-800 dark:bg-slate-900 ${
          collapsed ? 'w-[72px]' : 'w-64'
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
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 px-4 py-2.5 backdrop-blur-md sm:px-6 dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex items-center justify-between gap-3">
            {/* Left: Mobile Trigger + Breadcrumbs + Global Search */}
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <button
                type="button"
                aria-label="Open menu"
                onClick={() => setMobileOpen(true)}
                className="rounded-xl border border-slate-200 p-2 text-slate-600 lg:hidden dark:border-slate-800 dark:text-slate-300"
              >
                <Menu className="h-4 w-4" />
              </button>

              {/* Breadcrumbs */}
              <nav
                aria-label="Breadcrumb"
                className="hidden items-center gap-1 text-xs font-bold text-slate-500 xl:flex dark:text-slate-400"
              >
                {breadcrumbs.map((bc, idx) => (
                  <span key={`${bc.label}-${idx}`} className="flex items-center gap-1">
                    {idx > 0 && <ChevronRight className="h-3.5 w-3.5 opacity-50" />}
                    <Link
                      to={bc.to}
                      className={
                        idx === breadcrumbs.length - 1
                          ? 'font-extrabold text-slate-900 dark:text-white'
                          : 'hover:text-slate-900 dark:hover:text-white'
                      }
                    >
                      {bc.label}
                    </Link>
                  </span>
                ))}
              </nav>

              {/* Global Search */}
              <div className="relative max-w-xs flex-1 sm:max-w-sm">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={searchTerm}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search workspace, students, exams..."
                  aria-label="Global workspace search"
                  className="h-9 w-full rounded-full border border-slate-200 bg-slate-50 pr-3 pl-9 text-xs font-semibold text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                {searchFocused && searchMatches.length > 0 && (
                  <div className="absolute top-11 left-0 z-50 w-full rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-900">
                    {searchMatches.slice(0, 7).map((m) => (
                      <button
                        key={m.to}
                        type="button"
                        onClick={() => {
                          setSearchTerm('');
                          void navigate(m.to);
                        }}
                        className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-bold hover:bg-[#F6FDE8] dark:hover:bg-slate-800"
                      >
                        <span>{m.label}</span>
                        <span className="text-[10px] text-slate-400">{m.group}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right Controls */}
            <div className="flex items-center gap-2">
              {/* Online Availability Status Selector */}
              <div className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 sm:flex dark:border-slate-700 dark:bg-slate-800">
                <span
                  className={`h-2 w-2 rounded-full ${
                    onlineStatus === 'ONLINE'
                      ? 'bg-emerald-500'
                      : onlineStatus === 'AWAY'
                        ? 'bg-amber-500'
                        : 'bg-slate-400'
                  }`}
                />
                <select
                  aria-label="Online availability status"
                  value={onlineStatus}
                  onChange={(e) =>
                    presenceMutation.mutate(e.target.value as 'ONLINE' | 'AWAY' | 'OFFLINE')
                  }
                  className="bg-transparent text-[11px] font-extrabold text-slate-700 focus:outline-none dark:text-slate-200"
                >
                  <option value="ONLINE">Online</option>
                  <option value="AWAY">Away</option>
                  <option value="OFFLINE">Offline</option>
                </select>
              </div>

              {/* Quick Actions */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setQuickOpen((o) => !o)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-black px-3.5 text-xs font-extrabold text-[#ADFF2F] shadow-xs transition hover:bg-neutral-800 dark:bg-[#ADFF2F] dark:text-black"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">Quick Action</span>
                </button>
                {quickOpen && (
                  <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-900">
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
                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-bold text-slate-700 hover:bg-[#F6FDE8] hover:text-black dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          <QIcon className="h-3.5 w-3.5 text-emerald-600 dark:text-[#ADFF2F]" />
                          <span>{qa.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Language Selector */}
              <div className="hidden items-center gap-1 rounded-full border border-slate-200 px-2.5 py-1.5 md:flex dark:border-slate-700">
                <Globe className="h-3.5 w-3.5 text-slate-500" />
                <select
                  aria-label="Language selector"
                  value={uiLocale}
                  onChange={(e) => setUiLocale(e.target.value)}
                  className="bg-transparent text-[11px] font-extrabold text-slate-700 focus:outline-none dark:text-slate-200"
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
                className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {theme === 'dark' ? (
                  <Sun className="h-4 w-4 text-[#ADFF2F]" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </button>

              {/* Message Indicator */}
              <Link
                to={buildTeacherPath(activeTeacherId, 'messages')}
                title="Messages"
                aria-label="Messages"
                className="relative flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <MessageSquare className="h-4 w-4" />
                {badges.messages > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-500 px-1 text-[9px] font-black text-white">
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
                  className="relative flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <Bell className="h-4 w-4" />
                  {badges.notifications > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#ADFF2F] px-1 text-[9px] font-black text-black">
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

        {/* Workspace Content */}
        <main
          className={
            isCalendarPage
              ? 'flex min-h-0 flex-1 overflow-hidden bg-white'
              : 'mx-auto w-full max-w-[1480px] flex-1 p-4 sm:p-6 lg:p-8'
          }
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
}
