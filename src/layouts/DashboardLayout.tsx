import { useState } from 'react';
import {
  Link,
  Navigate,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router-dom';
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Bookmark,
  ClipboardCheck,
  Flame,
  Gamepad2,
  GraduationCap,
  HelpCircle,
  LayoutDashboard,
  Layers,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  X,
} from 'lucide-react';
import { useAuthStore } from '@/stores/auth.store';

export function DashboardLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const location = useLocation();
  const navigate = useNavigate();
  const params = useParams();
  const user = useAuthStore((state) => state.user);
  const accessToken = useAuthStore((state) => state.accessToken);
  const logout = useAuthStore((state) => state.logout);

  if (!accessToken || !user) {
    return <Navigate to={`/login?redirect=${encodeURIComponent(location.pathname)}`} replace />;
  }

  if (params.userId && params.userId !== user.id) {
    return <Navigate to={`/${user.id}/dashboard`} replace />;
  }

  const uid = user.id;
  const displayName = user.displayName ?? 'John Doe';
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const primaryNav = [
    { label: 'Dashboard', to: `/${uid}/dashboard`, Icon: LayoutDashboard, end: true },
    { label: 'My Courses', to: `/${uid}/dashboard/courses`, Icon: GraduationCap },
    { label: 'Practice', to: `/${uid}/dashboard/practice`, Icon: Gamepad2 },
    { label: 'Learning Guide', to: `/${uid}/dashboard/guide`, Icon: BookOpen },
    { label: 'Theory Library', to: `/${uid}/dashboard/theory`, Icon: Layers },
    { label: 'Mock Exams', to: `/${uid}/dashboard/mocks`, Icon: ClipboardCheck },
    { label: 'Progress', to: `/${uid}/dashboard/progress`, Icon: BarChart3 },
    { label: 'Bookmarks', to: `/${uid}/dashboard/bookmarks`, Icon: Bookmark },
    { label: 'Achievements', to: `/${uid}/dashboard/achievements`, Icon: Award },
  ];

  const secondaryNav = [
    { label: 'Settings', to: `/${uid}/dashboard/settings`, Icon: Settings },
    { label: 'Help & Support', to: `/${uid}/dashboard/help`, Icon: HelpCircle },
  ];

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim().toLowerCase();
    if (!q) return;
    if (q.includes('mock') || q.includes('exam')) {
      void navigate(`/${uid}/dashboard/mocks`);
    } else if (q.includes('theory') || q.includes('grammar') || q.includes('kanji')) {
      void navigate(`/${uid}/dashboard/theory`);
    } else if (q.includes('guide')) {
      void navigate(`/${uid}/dashboard/guide`);
    } else if (q.includes('practice') || q.includes('game')) {
      void navigate(`/${uid}/dashboard/practice`);
    } else {
      void navigate(`/${uid}/dashboard/courses`);
    }
    setSearchQuery('');
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-white text-black antialiased">
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Mobile Drawer */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col justify-between overflow-y-auto bg-white px-4 py-5 shadow-2xl transition-transform duration-200 lg:hidden ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          <div className="flex items-center justify-between px-2 pb-6">
            <Link to="/" className="flex items-center gap-2">
              <img
                src="/images/knowmili-logo.jpg"
                alt="Knowmili"
                className="h-9 w-9 rounded-full object-cover"
              />
              <span className="text-base font-black tracking-tight">Knowmili</span>
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg p-1 text-neutral-500 hover:bg-neutral-100"
              aria-label="Close navigation"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <nav className="space-y-1">
            {[...primaryNav, ...secondaryNav].map((item) => {
              const Icon = item.Icon;
              return (
                <NavLink
                  key={item.label}
                  to={item.to}
                  end={'end' in item ? Boolean(item.end) : false}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                      isActive
                        ? 'bg-[#ADFF2F] font-bold text-black'
                        : 'text-neutral-600 hover:bg-[#F6FDE8] hover:text-black'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        <button
          type="button"
          onClick={() => {
            logout();
            void navigate('/login');
          }}
          className="mt-4 flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-bold text-rose-600 hover:bg-rose-50"
        >
          <LogOut className="h-4 w-4" />
          <span>Sign Out</span>
        </button>
      </aside>

      {/* Main Full-Page Shell */}
      <div className="flex h-full w-full overflow-hidden bg-white">
        {/* Left Fixed Collapsible Sidebar (Desktop) */}
        <aside
          className={`hidden h-full shrink-0 flex-col justify-between bg-black py-5 text-white transition-all duration-200 lg:flex ${
            sidebarOpen ? 'w-60 px-4' : 'w-[76px] items-center px-2'
          }`}
        >
          <div className={`flex flex-col gap-4 ${sidebarOpen ? 'w-full' : 'items-center'}`}>
            <div
              className={`flex items-center ${sidebarOpen ? 'justify-between px-1' : 'justify-center'}`}
            >
              <Link to="/" title="Knowmili Home" className="flex items-center gap-2.5">
                <img
                  src="/images/knowmili-logo.jpg"
                  alt="Knowmili"
                  className="h-10 w-10 shrink-0 rounded-xl  -white/20 object-cover"
                />
                {sidebarOpen && (
                  <span className="text-base font-black tracking-tight text-white">Knowmili</span>
                )}
              </Link>
              {sidebarOpen && (
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  title="Collapse sidebar"
                  className="rounded-lg p-1.5 text-neutral-400 hover:bg-white/10 hover:text-white"
                >
                  <PanelLeftClose className="h-4 w-4" />
                </button>
              )}
            </div>

            {!sidebarOpen && (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                title="Expand sidebar"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-neutral-400 hover:bg-white/10 hover:text-white"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
            )}

            <nav className={`mt-1 flex flex-col gap-1 ${sidebarOpen ? 'w-full' : 'items-center'}`}>
              {primaryNav.map((item) => {
                const Icon = item.Icon;
                return (
                  <NavLink
                    key={item.label}
                    to={item.to}
                    end={item.end}
                    title={item.label}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl transition ${
                        sidebarOpen ? 'px-3.5 py-2.5 text-xs font-bold' : 'h-10 w-10 justify-center'
                      } ${
                        isActive
                          ? 'bg-white text-black shadow-md shadow-black/5'
                          : 'text-neutral-400 hover:bg-white/10 hover:text-white'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {sidebarOpen && <span>{item.label}</span>}
                  </NavLink>
                );
              })}
            </nav>
          </div>

          <div
            className={`flex flex-col gap-1 -t -white/10 pt-4 ${
              sidebarOpen ? 'w-full' : 'items-center'
            }`}
          >
            {secondaryNav.map((item) => {
              const Icon = item.Icon;
              return (
                <NavLink
                  key={item.label}
                  to={item.to}
                  title={item.label}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-xl transition ${
                      sidebarOpen ? 'px-3.5 py-2.5 text-xs font-bold' : 'h-10 w-10 justify-center'
                    } ${
                      isActive
                        ? 'bg-white text-black'
                        : 'text-neutral-400 hover:bg-white/10 hover:text-white'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {sidebarOpen && <span>{item.label}</span>}
                </NavLink>
              );
            })}
          </div>
        </aside>

        {/* Right Main Content Column */}
        <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
          {/* Top Header */}
          <header className="flex flex-wrap items-center justify-between gap-3 -b -neutral-100 bg-white px-4 py-3.5 sm:px-7">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="rounded-xl p-2 text-neutral-700 hover:bg-neutral-100 lg:hidden"
                aria-label="Open navigation"
              >
                <Menu className="h-5 w-5" />
              </button>

              <nav className="hidden items-center gap-5 text-xs font-bold sm:flex">
                <NavLink
                  to={`/${uid}/dashboard`}
                  end
                  className={({ isActive }) =>
                    isActive
                      ? '-b-2 -[#ADFF2F] pb-1 text-black'
                      : 'text-neutral-500 hover:text-black'
                  }
                >
                  Dashboard
                </NavLink>
                <NavLink
                  to={`/${uid}/dashboard/courses`}
                  className={({ isActive }) =>
                    isActive
                      ? '-b-2 -[#ADFF2F] pb-1 text-black'
                      : 'text-neutral-500 hover:text-black'
                  }
                >
                  Courses
                </NavLink>
                <NavLink
                  to={`/${uid}/dashboard/guide`}
                  className={({ isActive }) =>
                    isActive
                      ? '-b-2 -[#ADFF2F] pb-1 text-black'
                      : 'text-neutral-500 hover:text-black'
                  }
                >
                  Learning Guide
                </NavLink>
              </nav>
            </div>

            {/* Search */}
            <form
              onSubmit={handleSearchSubmit}
              className="relative hidden max-w-xs flex-1 md:block"
            >
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search courses, mocks, or theory..."
                className="h-9 w-full rounded-full  -neutral-200 bg-[#F6FDE8]/50 pr-4 pl-9 text-xs text-black placeholder:text-neutral-400 focus:-neutral-400 focus:bg-white focus:outline-none"
              />
            </form>

            {/* Right Actions */}
            <div className="flex items-center gap-2.5">
              <div className="hidden items-center gap-1.5 rounded-full bg-[#ADFF2F] px-3 py-1.5 text-xs font-extrabold text-black sm:flex">
                <Flame className="h-3.5 w-3.5" />
                <span>23 Days</span>
              </div>

              <Link
                to={`/${uid}/dashboard/settings`}
                className="relative flex h-9 w-9 items-center justify-center rounded-full  -neutral-200 bg-white text-neutral-700 hover:-neutral-300"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#ADFF2F]" />
              </Link>

              <Link
                to={`/${uid}/dashboard/courses`}
                className="hidden rounded-full bg-black px-4 py-2 text-xs font-bold text-[#ADFF2F] transition hover:bg-neutral-900 sm:inline-flex"
              >
                + Start Practice
              </Link>

              <Link
                to={`/${uid}/dashboard/settings`}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-black text-xs font-extrabold text-[#ADFF2F]"
                title={displayName}
              >
                {initials || 'JD'}
              </Link>
            </div>
          </header>

          {/* Main Content */}
          <main className="flex-1 overflow-y-auto bg-[#FAFAFA] p-4 sm:p-7">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}
