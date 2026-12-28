import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Sun,
  X,
} from 'lucide-react';
import { env } from '@/config/env';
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
      segment === 'course-duration-management' ? 'Paid Course Duration Management' : segment.replace(/-/g, ' '),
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

  return (
    <div
      className={`flex min-h-screen ${
        darkMode ? 'bg-slate-950 text-slate-100' : 'bg-[#F4F5FA] text-slate-900'
      }`}
    >
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Collapsible Left Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex flex-col -r -slate-800 bg-[#0F172A] text-slate-100 transition-all duration-200 lg:sticky lg:top-0 lg:h-screen ${
          collapsed ? 'w-[72px]' : 'w-[272px]'
        } ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Brand Row */}
        <div className="flex h-16 shrink-0 items-center justify-between -b -slate-800 px-4">
          <Link to="/" title="Knowmili Home" className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#000000] text-sm font-extrabold text-white">
              K
            </div>
            {!collapsed && (
              <div className="truncate">
                <p className="text-sm font-extrabold tracking-tight text-white">Knowmili Studio</p>
                <p className="text-[10px] font-semibold text-neutral-500">Central Admin</p>
              </div>
            )}
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Sidebar Search */}
        {!collapsed && (
          <div className="-b -slate-800/80 p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={sidebarQuery}
                onChange={(e) => setSidebarQuery(e.target.value)}
                placeholder="Filter admin menu..."
                className="h-8 w-full rounded-lg  -slate-700 bg-slate-900/90 pr-3 pl-8 text-xs text-slate-100 placeholder:text-slate-500 focus: focus:outline-none"
              />
            </div>
          </div>
        )}

        {/* Independent Scrollable Nav */}
        <div className="flex-1 space-y-5 overflow-y-auto px-2.5 py-4">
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
                {!collapsed && (
                  <p className="mb-1.5 px-2.5 text-[10px] font-extrabold tracking-wider text-slate-500">
                    {sec.section}
                  </p>
                )}

                <div className="space-y-1">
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
                    const firstTarget =
                      item.children[0]?.to ??
                      item.children[0]?.children?.[0]?.to ??
                      '/admin/dashboard';

                    return (
                      <div key={item.id}>
                        <button
                          type="button"
                          title={collapsed ? item.label : undefined}
                          onClick={() => {
                            if (collapsed) {
                              void navigate(firstTarget);
                            } else {
                              toggleGroup(item.id);
                            }
                          }}
                          className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-xs font-semibold transition ${
                            collapsed ? 'justify-center' : ''
                          } text-slate-300 hover:bg-slate-800/80 hover:text-white`}
                        >
                          <div className="flex items-center gap-2.5 truncate">
                            <Icon className="h-4 w-4 shrink-0 text-neutral-500" />
                            {!collapsed && <span className="truncate">{item.label}</span>}
                          </div>
                          {!collapsed && (
                            <div className="flex items-center gap-1.5">
                              {item.planned && (
                                <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[9px] font-bold text-slate-400">
                                  Plan
                                </span>
                              )}
                              {isOpen ? (
                                <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
                              ) : (
                                <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
                              )}
                            </div>
                          )}
                        </button>

                        {!collapsed && isOpen && (
                          <div className="mt-1 ml-4 space-y-0.5 -l -slate-800 pl-3">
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
                                        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                                          hasActiveSub
                                            ? 'bg-slate-800/90 text-[#ADFF2F]'
                                            : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                                        }`}
                                      >
                                        <span className="truncate">{child.label}</span>
                                        {isSubOpen ? (
                                          <ChevronDown className="h-3 w-3 shrink-0 text-slate-400" />
                                        ) : (
                                          <ChevronRight className="h-3 w-3 shrink-0 text-slate-500" />
                                        )}
                                      </button>

                                      {isSubOpen && (
                                        <div className="mt-0.5 ml-3 space-y-0.5 pl-2.5">
                                          {visibleSubChildren.map((sub) =>
                                            sub.to ? (
                                              <NavLink
                                                key={sub.label}
                                                to={sub.to}
                                                onClick={() => setMobileOpen(false)}
                                                className={({ isActive }) =>
                                                  `flex items-center justify-between rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition ${
                                                    isActive
                                                      ? 'bg-[#000000] text-[#ADFF2F] font-bold'
                                                      : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100'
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
                                      `flex items-center justify-between rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition ${
                                        isActive
                                          ? 'bg-[#000000] text-white'
                                          : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100'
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
        </div>

        {/* Bottom Portal Link */}
        <div className="-t -slate-800 p-3">
          <Link
            to="/"
            title={collapsed ? 'Student Portal' : undefined}
            className="flex items-center justify-center rounded-xl bg-slate-800/70 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            {collapsed ? '←' : '← Student Portal'}
          </Link>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Enterprise Header */}
        <header
          className={`sticky top-0 z-30 flex h-16 items-center justify-between gap-4 -b px-4 backdrop-blur-md sm:px-6 ${
            darkMode
              ? '-slate-800 bg-slate-900/95 text-slate-100'
              : '-slate-200 bg-white/95 text-slate-900'
          }`}
        >
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden"
              aria-label="Open mobile menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              className="hidden rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:inline-flex"
              aria-label="Toggle sidebar"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>

            {/* Breadcrumbs */}
            <nav aria-label="Breadcrumb" className="hidden items-center gap-1.5 text-xs sm:flex">
              {breadcrumbs.map((crumb, idx) => (
                <span key={`${crumb}-${idx}`} className="flex items-center gap-1.5 capitalize">
                  {idx > 0 && <span className="text-slate-400">/</span>}
                  <span
                    className={
                      idx === breadcrumbs.length - 1
                        ? 'font-bold text-[#000000]'
                        : 'font-medium text-slate-500'
                    }
                  >
                    {crumb}
                  </span>
                </span>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Quick Create Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setQuickCreateOpen((v) => !v)}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#000000] px-3.5 text-xs font-bold text-white shadow-md shadow-black/5 hover:bg-[#6844BF]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Quick Create</span>
              </button>

              {quickCreateOpen && (
                <div className="absolute right-0 mt-2 w-48 rounded-xl  -slate-200 bg-white p-1.5 text-xs font-semibold text-slate-700 shadow-lg">
                  <Link
                    to="/admin/all-courses"
                    onClick={() => setQuickCreateOpen(false)}
                    className="block rounded-lg px-3 py-2 hover:bg-[#F6FDE8] hover:text-[#000000]"
                  >
                    + Create Course
                  </Link>
                  <Link
                    to="/admin/questions/create"
                    onClick={() => setQuickCreateOpen(false)}
                    className="block rounded-lg px-3 py-2 hover:bg-[#F6FDE8] hover:text-[#000000]"
                  >
                    + Create Question
                  </Link>
                  <Link
                    to="/admin/theory/create"
                    onClick={() => setQuickCreateOpen(false)}
                    className="block rounded-lg px-3 py-2 hover:bg-[#F6FDE8] hover:text-[#000000]"
                  >
                    + Create Theory
                  </Link>
                  <Link
                    to="/admin/lesson-sequence-builder"
                    onClick={() => setQuickCreateOpen(false)}
                    className="block rounded-lg px-3 py-2 hover:bg-[#F6FDE8] hover:text-[#000000]"
                  >
                    + Build Game Sequence
                  </Link>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label="Toggle theme"
              className="flex h-9 w-9 items-center justify-center rounded-xl  -slate-200 text-slate-600 hover:bg-slate-100"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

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
                className={`relative flex h-9 w-9 items-center justify-center rounded-xl transition ${
                  notificationsOpen
                    ? 'bg-black text-[#ADFF2F]'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Bell className="h-4 w-4" />
                {unreadAdminCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#ADFF2F] px-1 text-[10px] font-black text-black">
                    {unreadAdminCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div
                  role="dialog"
                  aria-label="Admin notifications list"
                  className="absolute top-full right-0 z-50 mt-2 w-80 overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl shadow-black/15 sm:w-96"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-4 py-3">
                    <div className="flex items-center gap-2">
                      <h3 className="text-xs font-extrabold text-slate-900">
                        Studio Notifications
                      </h3>
                      {unreadAdminCount > 0 && (
                        <span className="rounded-full bg-[#ADFF2F] px-2 py-0.5 text-[10px] font-black text-black">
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
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 hover:text-black"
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
                          className="text-[11px] font-bold text-slate-500 hover:text-rose-600"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>

                  {visibleAdminNotifications.length === 0 ? (
                    <div className="px-5 py-7 text-center">
                      <p className="text-xs font-extrabold text-slate-900">All caught up!</p>
                      <p className="mt-1 text-[11px] text-slate-500">
                        No unread studio alerts right now.
                      </p>
                      {dismissedAdminNotifIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => persistAdminDismissed([])}
                          className="mt-3 rounded-full border border-slate-200 px-3 py-1 text-[11px] font-bold text-slate-700 hover:border-black hover:text-black"
                        >
                          Restore alerts
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
                      {visibleAdminNotifications.map((item) => {
                        const isUnread = !readAdminNotifIds.includes(item.id);
                        return (
                          <div
                            key={item.id}
                            className={`flex items-start justify-between gap-2 px-4 py-3 transition hover:bg-slate-50 ${
                              isUnread ? 'bg-[#F6FDE8]/55' : 'bg-white'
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
                                  <span className="h-2 w-2 shrink-0 rounded-full bg-black" />
                                )}
                                <p className="truncate text-xs font-extrabold text-slate-900">
                                  {item.title}
                                </p>
                                <span className="ml-auto shrink-0 rounded-full bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-[#ADFF2F]">
                                  {item.badge}
                                </span>
                              </div>
                              <p className="mt-1 text-[11px] text-slate-600">{item.description}</p>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                persistAdminDismissed([...dismissedAdminNotifIds, item.id])
                              }
                              aria-label={`Dismiss ${item.title}`}
                              className="rounded-md p-1 text-slate-400 hover:bg-slate-200/60 hover:text-black"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="border-t border-slate-100 bg-slate-50 px-4 py-2.5">
                    <Link
                      to="/admin/notifications"
                      onClick={() => setNotificationsOpen(false)}
                      className="block text-center text-[11px] font-extrabold text-black hover:underline"
                    >
                      Open Notification Command Center →
                    </Link>
                  </div>
                </div>
              )}
            </div>

            <div className="hidden items-center gap-2 rounded-xl  -slate-200 px-2.5 py-1 md:flex">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#000000] text-[11px] font-extrabold text-white">
                AD
              </div>
              <div className="leading-tight">
                <p className="text-[11px] font-bold">{user.displayName || 'Admin'}</p>
                <p className="text-[10px] text-slate-500">Admin</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                logout();
                void navigate('/admin/login');
              }}
              aria-label="Logout"
              className="flex h-9 w-9 items-center justify-center rounded-xl  -slate-200 text-slate-600 hover:bg-rose-50 hover:text-[#EA596F]"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 p-5 sm:p-7">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
