import { useEffect, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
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
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    dashboard: true,
    'course-management': true,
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

  if (!accessToken || !user) {
    return <Navigate to={`/login?redirect=${encodeURIComponent(location.pathname)}`} replace />;
  }

  const toggleGroup = (id: string) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const breadcrumbs = location.pathname
    .split('/')
    .filter(Boolean)
    .map((segment) => segment.replace(/-/g, ' '));

  const q = sidebarQuery.trim().toLowerCase();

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
          <Link to="/admin/dashboard" className="flex items-center gap-2.5 overflow-hidden">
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
                item.children.some((c) => c.label.toLowerCase().includes(q))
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
                    const isOpen = Boolean(openGroups[item.id]) || Boolean(q);
                    const firstTarget = item.children[0]?.to ?? '/admin/dashboard';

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
                              .filter((c) => !q || c.label.toLowerCase().includes(q))
                              .map((child) => (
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
                              ))}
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

            <button
              type="button"
              aria-label="Admin notifications"
              className="flex h-9 w-9 items-center justify-center rounded-xl  -slate-200 text-slate-600 hover:bg-slate-100"
            >
              <Bell className="h-4 w-4" />
            </button>

            <div className="hidden items-center gap-2 rounded-xl  -slate-200 px-2.5 py-1 md:flex">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#000000] text-[11px] font-extrabold text-white">
                AD
              </div>
              <div className="leading-tight">
                <p className="text-[11px] font-bold">Admin</p>
                <p className="text-[10px] text-slate-500">Super Admin</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                logout();
                void navigate('/login');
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
