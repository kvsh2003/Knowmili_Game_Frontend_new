import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  BookOpen,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  FileCheck2,
  Gamepad2,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { env } from '@/config/env';
import '@/styles/studioWorkspaceTheme.css';
import { ADMIN_NAV_SECTIONS } from './admin-nav.config';
import { useAuthStore } from '@/stores/auth.store';

export function AdminLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const logout = useAuthStore((s) => s.logout);
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);

  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('knowmili_admin_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarQuery, setSidebarQuery] = useState('');
  const [darkMode, setDarkMode] = useState(false);
  const [quickCreateOpen, setQuickCreateOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [readAdminNotifIds, setReadAdminNotifIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('knowmili_admin_nav_notif_read');
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [dismissedAdminNotifIds, setDismissedAdminNotifIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('knowmili_admin_nav_notif_dismissed');
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [studioSummary, setStudioSummary] = useState<{
    categoriesCount: number;
    subCategoriesCount: number;
    leagueStudentsCount: number;
  }>({
    categoriesCount: 0,
    subCategoriesCount: 0,
    leagueStudentsCount: 0,
  });
  const adminNotifRef = useRef<HTMLDivElement | null>(null);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    dashboard: true,
    'course-management': true,
    'foundation-level-management': true,
    'question-bank': true,
    'game-studio': true,
  });

  useEffect(() => {
    try {
      localStorage.setItem('knowmili_admin_sidebar_collapsed', String(collapsed));
    } catch {
      // ignore storage errors
    }
  }, [collapsed]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  useEffect(() => {
    setNotificationsOpen(false);
    setQuickCreateOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!notificationsOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (adminNotifRef.current && !adminNotifRef.current.contains(event.target as Node)) {
        setNotificationsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setNotificationsOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [notificationsOpen]);

  useEffect(() => {
    if (!accessToken || typeof fetch !== 'function') return;
    let active = true;
    const base = env.VITE_API_BASE_URL;
    void Promise.allSettled([
      fetch(`${base}/catalog/course-categories`, { cache: 'no-store' }),
      fetch(`${base}/catalog/sub-categories`, { cache: 'no-store' }),
      fetch(`${base}/admin/leaderboards`, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${accessToken}` },
      }),
    ]).then(async ([catsRes, subsRes, lbRes]) => {
      if (!active) return;
      const parseCount = async (res: PromiseSettledResult<Response>): Promise<number> => {
        if (res.status === 'fulfilled' && res.value.ok) {
          try {
            const data = (await res.value.json()) as unknown;
            return Array.isArray(data) ? data.length : 0;
          } catch {
            return 0;
          }
        }
        return 0;
      };
      const [categoriesCount, subCategoriesCount] = await Promise.all([
        parseCount(catsRes),
        parseCount(subsRes),
      ]);
      let leagueStudentsCount = 0;
      if (lbRes.status === 'fulfilled' && lbRes.value.ok) {
        try {
          const lbData = (await lbRes.value.json()) as {
            students?: unknown[];
          };
          leagueStudentsCount = Array.isArray(lbData.students) ? lbData.students.length : 0;
        } catch {
          leagueStudentsCount = 0;
        }
      }
      if (active) {
        setStudioSummary({ categoriesCount, subCategoriesCount, leagueStudentsCount });
      }
    });
    return () => {
      active = false;
    };
  }, [accessToken]);

  const railDomains = useMemo(
    () => [
      { id: 'OVERVIEW', label: 'Overview & Analytics', Icon: LayoutDashboard, to: '/admin/dashboard' },
      { id: 'ACADEMIC', label: 'Academic & Courses', Icon: Globe, to: '/admin/all-courses' },
      { id: 'CONTENT', label: 'Content & Theory', Icon: BookOpen, to: '/admin/all-theory' },
      { id: 'GAME', label: 'Game Studio', Icon: Gamepad2, to: '/admin/lesson-sequence-builder' },
      {
        id: 'EXAMS',
        label: 'Public Exams',
        Icon: FileCheck2,
        to: '/admin/public-exam-management/level-exam/vocabulary-papers',
      },
      { id: 'USERS', label: 'Users & Staff', Icon: Users, to: '/admin/all-students' },
      { id: 'SYSTEM', label: 'System & Settings', Icon: Settings, to: '/admin/system-settings' },
    ],
    [],
  );

  const activeRailId = useMemo(() => {
    const p = location.pathname;
    if (
      p.includes('/all-courses') ||
      p.includes('/country-management') ||
      p.includes('/course-') ||
      p.includes('/foundation/') ||
      p.includes('/exam-management') ||
      p.includes('/explore-menu') ||
      p.includes('/learning-path') ||
      p.includes('/path-templates')
    ) {
      return 'ACADEMIC';
    }
    if (
      p.includes('/theory') ||
      p.includes('/vocabulary-bank') ||
      p.includes('/kanji-bank') ||
      p.includes('/alphabet-bank') ||
      p.includes('/translation') ||
      p.includes('/language-coverage') ||
      p.includes('/media') ||
      p.includes('/images-diagrams') ||
      p.includes('/audio-video')
    ) {
      return 'CONTENT';
    }
    if (
      p.includes('/lesson-sequence') ||
      p.includes('/all-games') ||
      p.includes('/game-') ||
      p.includes('/wrong-answer') ||
      p.includes('/xp-hearts') ||
      p.includes('/shop') ||
      p.includes('/challenges') ||
      p.includes('/achievements') ||
      p.includes('/leaderboards')
    ) {
      return 'GAME';
    }
    if (p.includes('/public-exam-management') || p.includes('/certificate')) {
      return 'EXAMS';
    }
    if (
      p.includes('/all-students') ||
      p.includes('/enrollments') ||
      p.includes('/administrators') ||
      p.includes('/staff-invitations') ||
      p.includes('/teacher-') ||
      p.includes('/teaching-contracts') ||
      p.includes('/roles-permissions')
    ) {
      return 'USERS';
    }
    if (
      p.includes('/system-settings') ||
      p.includes('/audit-logs') ||
      p.includes('/notifications') ||
      p.includes('/reports') ||
      p.includes('/marketing') ||
      p.includes('/ads-manager') ||
      p.includes('/price-discounts')
    ) {
      return 'SYSTEM';
    }
    return 'OVERVIEW';
  }, [location.pathname]);

  if (!accessToken || !user || user.role !== 'ADMIN') {
    const next = `${location.pathname}${location.search}`;
    return <Navigate to={`/admin/login?redirect=${encodeURIComponent(next)}`} replace />;
  }

  const toggleGroup = (id: string) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const breadcrumbs = location.pathname
    .split('/')
    .filter(Boolean)
    .map((segment) =>
      segment === 'course-duration-management'
        ? 'Paid Course Duration Management'
        : segment.replace(/-/g, ' '),
    );

  const q = sidebarQuery.trim().toLowerCase();

  const persistAdminRead = (ids: string[]) => {
    setReadAdminNotifIds(ids);
    try {
      localStorage.setItem('knowmili_admin_nav_notif_read', JSON.stringify(ids));
    } catch {
      // ignore storage errors
    }
  };

  const persistAdminDismissed = (ids: string[]) => {
    setDismissedAdminNotifIds(ids);
    try {
      localStorage.setItem('knowmili_admin_nav_notif_dismissed', JSON.stringify(ids));
    } catch {
      // ignore storage errors
    }
  };

  const adminNotifications = [
    {
      id: 'admin-leagues-live',
      title: 'Weekly Leagues Live Status',
      description: `${studioSummary.leagueStudentsCount} registered student${studioSummary.leagueStudentsCount === 1 ? '' : 's'} active across Weekly Leagues.`,
      badge: 'Leagues',
      to: '/admin/leaderboards',
    },
    {
      id: 'admin-catalog-status',
      title: 'Course Catalog Overview',
      description: `${studioSummary.categoriesCount} course categories and ${studioSummary.subCategoriesCount} sub-categories configured.`,
      badge: 'Catalog',
      to: '/admin/course-categories',
    },
    {
      id: 'admin-economy-rules',
      title: 'Hearts, Gems & Streak Engine',
      description: 'Review auto-refill timers, Gem shop prices, and Daily XP Streak settings.',
      badge: 'Economy',
      to: '/admin/xp-hearts-streaks',
    },
  ];

  const visibleAdminNotifications = adminNotifications.filter(
    (item) => !dismissedAdminNotifIds.includes(item.id),
  );
  const unreadAdminCount = visibleAdminNotifications.filter(
    (item) => !readAdminNotifIds.includes(item.id),
  ).length;

  const initials = (user.displayName || 'Admin')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('') || 'AD';

  const handleShellPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = (e.target as HTMLElement | null)?.closest?.(
      '.sw-tactile-card',
    ) as HTMLElement | null;
    if (!target) return;
    const rect = target.getBoundingClientRect();
    target.style.setProperty('--sw-mx', `${e.clientX - rect.left}px`);
    target.style.setProperty('--sw-my', `${e.clientY - rect.top}px`);
  };

  const renderDrawerBody = (isMobile = false) => (
    <div className="flex min-w-0 flex-1 flex-col bg-[#F4F4F7] dark:bg-[#161920]">
      {/* Brand Row */}
      <div className="flex h-16 shrink-0 items-center justify-between px-4">
        <Link to="/" title="Knowmili Home" className="flex items-center gap-2.5 overflow-hidden">
          {isMobile && (
            <img
              src="/images/knowmili-logo.jpg.png"
              alt="Knowmili"
              className="h-8 w-8 shrink-0 rounded-xl object-cover shadow-xs"
            />
          )}
          <div className="truncate">
            <p className="text-[15px] font-extrabold tracking-tight text-[#111111] dark:text-white">
              Knowmili Studio
            </p>
            <p className="text-[10px] font-semibold text-neutral-500">Central Admin</p>
          </div>
        </Link>

        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-full p-2 text-neutral-500 hover:bg-black/5 dark:hover:bg-white/10"
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
            className="rounded-full p-1.5 text-neutral-400 hover:bg-black/5 hover:text-[#111111] dark:hover:bg-white/10 dark:hover:text-white"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Pill Sidebar Search */}
      <div className="px-3 pb-2">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
          <input
            type="search"
            value={sidebarQuery}
            onChange={(e) => setSidebarQuery(e.target.value)}
            placeholder="Filter admin menu..."
            className="h-9 w-full rounded-full border border-black/[0.06] bg-white pr-3 pl-8 text-xs font-medium text-[#111111] shadow-2xs placeholder:text-neutral-400 focus:border-[#111111] focus:outline-none dark:border-white/10 dark:bg-[#1b1f27] dark:text-white"
          />
        </div>
      </div>

      {/* Independent Scrollable Nav */}
      <div className="flex-1 space-y-4 overflow-y-auto px-3 py-2">
        {ADMIN_NAV_SECTIONS.map((sec) => {
          const visibleItems = sec.items.filter((item) => {
            if (!q) return true;
            return (
              item.label.toLowerCase().includes(q) ||
              item.children.some(
                (c) =>
                  c.label.toLowerCase().includes(q) ||
                  (c.children ?? []).some((sub) => sub.label.toLowerCase().includes(q)),
              )
            );
          });
          if (visibleItems.length === 0) return null;

          return (
            <div key={sec.section}>
              <p className="mb-1.5 px-3 text-[10px] font-bold tracking-[0.12em] text-neutral-400 uppercase">
                {sec.section}
              </p>

              <div className="space-y-0.5">
                {visibleItems.map((item) => {
                  const Icon = item.Icon;
                  const hasActiveChild = item.children.some(
                    (child) =>
                      (child.to && location.pathname.startsWith(child.to)) ||
                      (child.children ?? []).some(
                        (sub) => sub.to && location.pathname.startsWith(sub.to),
                      ),
                  );
                  const isOpen = Boolean(openGroups[item.id]) || Boolean(q) || hasActiveChild;

                  return (
                    <div key={item.id}>
                      <button
                        type="button"
                        onClick={() => toggleGroup(item.id)}
                        className={`flex w-full items-center justify-between rounded-2xl px-3 py-2 text-[12.5px] transition-all ${
                          hasActiveChild
                            ? 'bg-white/80 font-bold text-[#111111] shadow-2xs dark:bg-white/10 dark:text-white'
                            : 'font-medium text-neutral-600 hover:bg-white/60 hover:text-[#111111] dark:text-neutral-300 dark:hover:bg-white/5 dark:hover:text-white'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 truncate">
                          <Icon className="h-4 w-4 shrink-0 opacity-80" />
                          <span className="truncate">{item.label}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {item.planned && (
                            <span className="rounded-full bg-black/[0.06] px-1.5 py-0.5 text-[9px] font-bold text-neutral-500">
                              Plan
                            </span>
                          )}
                          {isOpen ? (
                            <ChevronDown className="h-3.5 w-3.5 text-neutral-400" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5 text-neutral-400" />
                          )}
                        </div>
                      </button>

                      {isOpen && (
                        <div className="mt-1 ml-3.5 space-y-0.5 border-l border-black/[0.08] pl-2.5 dark:border-white/10">
                          {item.children
                            .filter(
                              (c) =>
                                !q ||
                                c.label.toLowerCase().includes(q) ||
                                (c.children ?? []).some((sub) =>
                                  sub.label.toLowerCase().includes(q),
                                ),
                            )
                            .map((child) => {
                              if (child.children && child.children.length > 0) {
                                const subGroupId = child.id ?? child.label;
                                const hasActiveSub = child.children.some(
                                  (sub) => sub.to && location.pathname.startsWith(sub.to),
                                );
                                const isSubOpen =
                                  Boolean(openGroups[subGroupId]) || hasActiveSub || Boolean(q);
                                const visibleSubChildren = child.children.filter(
                                  (sub) =>
                                    !q ||
                                    child.label.toLowerCase().includes(q) ||
                                    sub.label.toLowerCase().includes(q),
                                );

                                return (
                                  <div key={subGroupId} className="py-0.5">
                                    <button
                                      type="button"
                                      onClick={() => toggleGroup(subGroupId)}
                                      className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-[11.5px] font-semibold transition ${
                                        hasActiveSub
                                          ? 'bg-white/75 text-[#111111] dark:bg-white/10 dark:text-white'
                                          : 'text-neutral-600 hover:bg-white/60 hover:text-[#111111] dark:text-neutral-300 dark:hover:bg-white/5'
                                      }`}
                                    >
                                      <span className="truncate">{child.label}</span>
                                      {isSubOpen ? (
                                        <ChevronDown className="h-3 w-3 shrink-0 text-neutral-400" />
                                      ) : (
                                        <ChevronRight className="h-3 w-3 shrink-0 text-neutral-400" />
                                      )}
                                    </button>

                                    {isSubOpen && (
                                      <div className="mt-0.5 ml-2.5 space-y-0.5 border-l border-black/[0.06] pl-2 dark:border-white/10">
                                        {visibleSubChildren.map((sub) =>
                                          sub.to ? (
                                            <NavLink
                                              key={sub.label}
                                              to={sub.to}
                                              onClick={() => setMobileOpen(false)}
                                              className={({ isActive }) =>
                                                `flex items-center justify-between rounded-xl px-2.5 py-1.5 text-[11px] transition ${
                                                  isActive
                                                    ? 'bg-white font-bold text-[#111111] shadow-[0_2px_8px_rgba(17,17,17,0.06)] dark:bg-[#232833] dark:text-white'
                                                    : 'font-medium text-neutral-500 hover:bg-white/60 hover:text-[#111111] dark:text-neutral-400 dark:hover:bg-white/5 dark:hover:text-white'
                                                }`
                                              }
                                            >
                                              <span className="truncate">{sub.label}</span>
                                            </NavLink>
                                          ) : null,
                                        )}
                                      </div>
                                    )}
                                  </div>
                                );
                              }

                              if (!child.to) return null;

                              return (
                                <NavLink
                                  key={child.label}
                                  to={child.to}
                                  onClick={() => setMobileOpen(false)}
                                  className={({ isActive }) =>
                                    `flex items-center justify-between rounded-xl px-2.5 py-1.5 text-[11.5px] transition ${
                                      isActive
                                        ? 'bg-white font-bold text-[#111111] shadow-[0_2px_10px_rgba(17,17,17,0.06)] dark:bg-[#232833] dark:text-white'
                                        : 'font-medium text-neutral-600 hover:bg-white/60 hover:text-[#111111] dark:text-neutral-400 dark:hover:bg-white/5 dark:hover:text-white'
                                    }`
                                  }
                                >
                                  <span className="truncate">{child.label}</span>
                                </NavLink>
                              );
                            })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}

        {/* Signature Warm Iridescent Admin Command Card */}
        <div className="pt-2">
          <div className="sw-assistant-card rounded-[22px] p-4 text-[#111111]">
            <p className="text-[14px] font-black leading-snug">
              Central Studio
              <br />
              Content &amp; Ops
            </p>
            <p className="mt-1 text-[11px] font-medium leading-relaxed text-[#111111]/75">
              {studioSummary.categoriesCount} categories &amp; {studioSummary.leagueStudentsCount}{' '}
              active learners live.
            </p>
            <Link
              to="/admin/all-courses"
              onClick={() => setMobileOpen(false)}
              className="mt-3.5 inline-flex h-9 w-full items-center justify-between rounded-full bg-[#111111] px-4 text-[11px] font-bold text-white shadow-sm transition hover:bg-neutral-800"
            >
              <span>Manage Courses</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* Bottom Portal Link */}
      <div className="shrink-0 border-t border-black/[0.06] px-3 py-2.5 dark:border-white/8">
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="flex items-center justify-center rounded-2xl bg-white px-3 py-2 text-xs font-bold text-[#111111] shadow-2xs transition hover:bg-neutral-50 dark:bg-[#232833] dark:text-white"
        >
          ← Student Portal
        </Link>
      </div>
    </div>
  );

  return (
    <div
      onPointerMove={handleShellPointerMove}
      className={`studio-workspace-shell flex min-h-screen w-full antialiased ${
        darkMode ? 'bg-[#0f1115] text-slate-100' : 'bg-[#F1F2F6] text-[#111111]'
      }`}
    >
      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex w-72 flex-col bg-[#F4F4F7] shadow-2xl dark:bg-[#161920]">
            {renderDrawerBody(true)}
          </aside>
        </div>
      )}

      {/* Desktop Dual-Rail Sidebar (Exact Teacher Studio Architecture) */}
      <aside
        className={`sticky top-0 hidden h-screen shrink-0 border-r border-black/[0.06] bg-[#F4F4F7] transition-all duration-300 lg:flex dark:border-white/8 dark:bg-[#161920] ${
          collapsed ? 'w-[62px]' : 'w-[306px]'
        }`}
      >
        {/* Far-Left Sleek Icon Rail */}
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
              {railDomains.map((rd) => {
                const RIcon = rd.Icon;
                const isActive = activeRailId === rd.id;
                return (
                  <button
                    key={rd.id}
                    type="button"
                    title={rd.label}
                    aria-label={rd.label}
                    onClick={() => {
                      if (collapsed) setCollapsed(false);
                      void navigate(rd.to);
                    }}
                    className={`flex h-10 w-10 items-center justify-center rounded-full transition-all ${
                      isActive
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
              title="Admin notifications"
              aria-label="Admin notifications"
              onClick={() => setNotificationsOpen((o) => !o)}
              className="relative flex h-9 w-9 items-center justify-center rounded-full text-neutral-500 transition hover:bg-black/[0.05] hover:text-[#111111] dark:text-neutral-400"
            >
              <Bell className="h-[17px] w-[17px]" />
              {unreadAdminCount > 0 && (
                <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#EC4899]" />
              )}
            </button>
            <Link
              to="/admin/system-settings"
              title="System Settings"
              aria-label="System Settings"
              className="flex h-9 w-9 items-center justify-center rounded-full text-neutral-500 transition hover:bg-black/[0.05] hover:text-[#111111] dark:text-neutral-400"
            >
              <Settings className="h-[17px] w-[17px]" />
            </Link>
            <button
              type="button"
              onClick={() => {
                logout();
                void navigate('/admin/login');
              }}
              title="Logout"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[#111111] text-[11px] font-black text-white shadow-xs transition hover:scale-105 dark:bg-white dark:text-[#111111]"
            >
              {initials}
            </button>
          </div>
        </div>

        {/* Inner Soft Off-White Drawer */}
        {!collapsed && renderDrawerBody(false)}
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Tactile Floating-Pill Header (Exact Teacher Studio Style) */}
        <header
          className={`sticky top-0 z-30 border-b px-4 py-3 backdrop-blur-md sm:px-6 ${
            darkMode
              ? 'border-white/8 bg-[#0f1115]/85 text-slate-100'
              : 'border-black/[0.05] bg-[#F1F2F6]/85 text-[#111111]'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="rounded-full bg-white p-2 text-[#111111] shadow-xs lg:hidden dark:bg-[#1b1f27] dark:text-white"
                aria-label="Open mobile menu"
              >
                <Menu className="h-4 w-4" />
              </button>

              {collapsed && (
                <button
                  type="button"
                  onClick={() => setCollapsed(false)}
                  className="hidden h-9 w-9 items-center justify-center rounded-full bg-white text-[#111111] shadow-xs hover:bg-neutral-50 lg:inline-flex dark:bg-[#1b1f27] dark:text-white"
                  aria-label="Toggle sidebar"
                >
                  <PanelLeftOpen className="h-4 w-4" />
                </button>
              )}

              {/* Segmented Pill Quick Switcher */}
              <div className="hidden items-center gap-1 rounded-full bg-black/[0.04] p-1 xl:flex dark:bg-white/[0.05]">
                {[
                  { label: 'Overview', to: '/admin/dashboard', Icon: LayoutDashboard },
                  { label: 'Courses', to: '/admin/all-courses', Icon: Globe },
                  { label: 'Users', to: '/admin/all-students', Icon: Users },
                  { label: 'Analytics', to: '/admin/learning-analytics', Icon: BarChart3 },
                ].map((tab) => {
                  const TIcon = tab.Icon;
                  return (
                    <NavLink
                      key={tab.label}
                      to={tab.to}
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

              {/* Breadcrumbs Pill */}
              <nav
                aria-label="Breadcrumb"
                className="hidden min-w-0 items-center gap-1.5 truncate rounded-full bg-white/80 px-3.5 py-1.5 text-xs shadow-2xs sm:flex dark:bg-[#1b1f27]"
              >
                {breadcrumbs.map((crumb, idx) => (
                  <span key={`${crumb}-${idx}`} className="flex items-center gap-1.5 capitalize">
                    {idx > 0 && <span className="text-neutral-400">/</span>}
                    <span
                      className={
                        idx === breadcrumbs.length - 1
                          ? 'font-bold text-[#111111] dark:text-white'
                          : 'font-medium text-neutral-500 dark:text-neutral-400'
                      }
                    >
                      {crumb}
                    </span>
                  </span>
                ))}
              </nav>
            </div>

            <div className="flex items-center gap-2">
              {/* Matte Black Pill Quick Create Menu */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setQuickCreateOpen((v) => !v)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#111111] px-4 text-xs font-bold text-white shadow-sm transition hover:bg-neutral-800 dark:bg-white dark:text-[#111111]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Quick Create</span>
                </button>

                {quickCreateOpen && (
                  <div className="absolute right-0 mt-2 w-52 rounded-[20px] border border-black/10 bg-white p-2 text-xs font-bold text-[#111111] shadow-2xl dark:border-white/10 dark:bg-[#1b1f27] dark:text-white">
                    <Link
                      to="/admin/all-courses"
                      onClick={() => setQuickCreateOpen(false)}
                      className="block rounded-xl px-3 py-2 hover:bg-[#F1F2F6] dark:hover:bg-white/10"
                    >
                      + Create Course
                    </Link>
                    <Link
                      to="/admin/questions/create"
                      onClick={() => setQuickCreateOpen(false)}
                      className="block rounded-xl px-3 py-2 hover:bg-[#F1F2F6] dark:hover:bg-white/10"
                    >
                      + Create Question
                    </Link>
                    <Link
                      to="/admin/theory/create"
                      onClick={() => setQuickCreateOpen(false)}
                      className="block rounded-xl px-3 py-2 hover:bg-[#F1F2F6] dark:hover:bg-white/10"
                    >
                      + Create Theory
                    </Link>
                    <Link
                      to="/admin/lesson-sequence-builder"
                      onClick={() => setQuickCreateOpen(false)}
                      className="block rounded-xl px-3 py-2 hover:bg-[#F1F2F6] dark:hover:bg-white/10"
                    >
                      + Build Game Sequence
                    </Link>
                  </div>
                )}
              </div>

              {/* Theme Toggle Pill */}
              <button
                type="button"
                onClick={() => setDarkMode((d) => !d)}
                aria-label="Toggle theme"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#111111] shadow-2xs hover:bg-neutral-50 dark:bg-[#1b1f27] dark:text-white"
              >
                {darkMode ? (
                  <Sun className="h-4 w-4 text-amber-400" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </button>

              {/* Notifications Pill & Popover */}
              <div ref={adminNotifRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setQuickCreateOpen(false);
                    setNotificationsOpen((prev) => !prev);
                  }}
                  aria-label="Admin notifications"
                  aria-expanded={notificationsOpen}
                  aria-haspopup="dialog"
                  className={`relative flex h-9 w-9 items-center justify-center rounded-full shadow-2xs transition ${
                    notificationsOpen
                      ? 'bg-[#111111] text-white'
                      : 'bg-white text-[#111111] hover:bg-neutral-50 dark:bg-[#1b1f27] dark:text-white'
                  }`}
                >
                  <Bell className="h-4 w-4" />
                  {unreadAdminCount > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#EC4899] px-1 text-[9px] font-black text-white ring-2 ring-[#F1F2F6]">
                      {unreadAdminCount}
                    </span>
                  )}
                </button>

                {notificationsOpen && (
                  <div
                    role="dialog"
                    aria-label="Admin notifications list"
                    className="absolute top-full right-0 z-50 mt-2 w-80 overflow-hidden rounded-[22px] border border-black/[0.08] bg-white text-[#111111] shadow-2xl shadow-black/15 sm:w-96 dark:border-white/10 dark:bg-[#1b1f27] dark:text-white"
                  >
                    <div className="flex items-center justify-between border-b border-black/[0.06] bg-[#F8F8FA] px-4 py-3 dark:border-white/10 dark:bg-[#161920]">
                      <div className="flex items-center gap-2">
                        <h3 className="text-xs font-extrabold">Studio Notifications</h3>
                        {unreadAdminCount > 0 && (
                          <span className="rounded-full bg-[#111111] px-2 py-0.5 text-[10px] font-black text-white">
                            {unreadAdminCount} new
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        {unreadAdminCount > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              persistAdminRead(
                                Array.from(
                                  new Set([
                                    ...readAdminNotifIds,
                                    ...visibleAdminNotifications.map((n) => n.id),
                                  ]),
                                ),
                              )
                            }
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-neutral-600 hover:text-[#111111] dark:text-neutral-300"
                          >
                            <CheckCheck className="h-3.5 w-3.5" />
                            <span>Mark read</span>
                          </button>
                        )}
                        {visibleAdminNotifications.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              persistAdminDismissed(
                                Array.from(
                                  new Set([
                                    ...dismissedAdminNotifIds,
                                    ...visibleAdminNotifications.map((n) => n.id),
                                  ]),
                                ),
                              )
                            }
                            className="text-[11px] font-bold text-neutral-500 hover:text-rose-600"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    </div>

                    {visibleAdminNotifications.length === 0 ? (
                      <div className="px-5 py-7 text-center">
                        <p className="text-xs font-extrabold">All caught up!</p>
                        <p className="mt-1 text-[11px] text-neutral-500">
                          No unread studio alerts right now.
                        </p>
                        {dismissedAdminNotifIds.length > 0 && (
                          <button
                            type="button"
                            onClick={() => persistAdminDismissed([])}
                            className="mt-3 rounded-full border border-black/10 px-3 py-1 text-[11px] font-bold hover:border-[#111111]"
                          >
                            Restore alerts
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="max-h-80 divide-y divide-black/[0.05] overflow-y-auto dark:divide-white/8">
                        {visibleAdminNotifications.map((item) => {
                          const isUnread = !readAdminNotifIds.includes(item.id);
                          return (
                            <div
                              key={item.id}
                              className={`flex items-start justify-between gap-2 px-4 py-3 transition hover:bg-[#F8F8FA] dark:hover:bg-white/5 ${
                                isUnread ? 'bg-[#F4F4F7]/70 dark:bg-white/[0.04]' : ''
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  if (!readAdminNotifIds.includes(item.id)) {
                                    persistAdminRead([...readAdminNotifIds, item.id]);
                                  }
                                  setNotificationsOpen(false);
                                  void navigate(item.to);
                                }}
                                className="min-w-0 flex-1 text-left"
                              >
                                <div className="flex items-center gap-2">
                                  {isUnread && (
                                    <span className="h-2 w-2 shrink-0 rounded-full bg-[#7C3AED]" />
                                  )}
                                  <p className="truncate text-xs font-extrabold">{item.title}</p>
                                  <span className="ml-auto shrink-0 rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-bold text-violet-800">
                                    {item.badge}
                                  </span>
                                </div>
                                <p className="mt-1 text-[11px] text-neutral-500 dark:text-neutral-400">
                                  {item.description}
                                </p>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  persistAdminDismissed([...dismissedAdminNotifIds, item.id])
                                }
                                aria-label={`Dismiss ${item.title}`}
                                className="rounded-md p-1 text-neutral-400 hover:bg-black/5 hover:text-[#111111]"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <div className="border-t border-black/[0.06] bg-[#F8F8FA] px-4 py-2.5 dark:border-white/10 dark:bg-[#161920]">
                      <Link
                        to="/admin/notifications"
                        onClick={() => setNotificationsOpen(false)}
                        className="block text-center text-[11px] font-extrabold hover:underline"
                      >
                        Open Notification Command Center →
                      </Link>
                    </div>
                  </div>
                )}
              </div>

              {/* Admin Profile Pill */}
              <div className="hidden items-center gap-2 rounded-full border border-black/[0.06] bg-white py-1 pr-3 pl-1 shadow-2xs md:flex dark:border-white/10 dark:bg-[#1b1f27]">
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#111111] text-[11px] font-black text-white dark:bg-white dark:text-[#111111]">
                  {initials}
                </div>
                <div className="leading-tight">
                  <p className="text-[11px] font-extrabold">{user.displayName || 'Admin'}</p>
                  <p className="text-[9.5px] font-semibold text-neutral-400">Admin</p>
                </div>
              </div>

              {/* Logout Pill */}
              <button
                type="button"
                onClick={() => {
                  logout();
                  void navigate('/admin/login');
                }}
                aria-label="Logout"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-neutral-600 shadow-2xs hover:bg-rose-50 hover:text-rose-600 dark:bg-[#1b1f27] dark:text-neutral-300"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </header>

        <main className="min-w-0 w-full flex-1 p-4 sm:p-6 lg:p-7">
          <div key={location.pathname} className="sw-page-enter min-w-0">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
