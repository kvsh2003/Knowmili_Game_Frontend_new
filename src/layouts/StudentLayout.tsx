import { useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, Globe, LayoutDashboard, LogOut, Menu, Settings, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuthStore } from '@/stores/auth.store';

export function StudentLayout() {
  const { pathname } = useLocation();
  const isHome = pathname === '/';
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const initials = (user?.displayName ?? 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  const navLinkClass = (active: boolean) =>
    active
      ? 'rounded-full bg-[#ADFF2F] px-4 py-1.5 font-bold text-black shadow-md shadow-black/5 transition-all'
      : 'rounded-full px-4 py-1.5 text-neutral-600 transition-colors hover:text-black';

  return (
    <div
      className={`flex min-h-screen flex-col antialiased ${
        isHome ? 'bg-[#F6FDE8] text-black' : 'bg-white text-black'
      }`}
    >
      <header className="sticky top-0 z-40 px-2 pt-2 sm:px-4 sm:pt-3">
        <div className="mx-auto flex max-w-[1520px] items-center justify-between rounded-full  -white/60 bg-white/90 px-4 py-2.5 shadow-md shadow-black/5 backdrop-blur-md sm:px-6">
          <Link to="/" className="flex items-center gap-2">
            <img
              src="/images/knowmili-logo.jpg"
              alt="Knowmili"
              className="h-8 w-8 rounded-full object-cover"
            />
            <span className="text-base font-extrabold tracking-tight text-slate-900">Knowmili</span>
          </Link>

          <nav className="hidden items-center gap-1 rounded-full bg-[#F1F5F9] p-1 text-xs font-semibold lg:flex">
            <Link to="/" className={navLinkClass(isHome)}>
              {isHome ? '• Home' : 'Home'}
            </Link>
            <Link to="/courses" className={navLinkClass(pathname.startsWith('/courses'))}>
              Courses
            </Link>
            <Link
              to="/learning-guide"
              className={navLinkClass(pathname.startsWith('/learning-guide'))}
            >
              Learning Guide
            </Link>
            <Link to="/#tracks" className={navLinkClass(false)}>
              Pricing
            </Link>
          </nav>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              className="hidden items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 sm:inline-flex"
            >
              <Globe className="h-3.5 w-3.5 text-slate-500" />
              <span>EN</span>
              <ChevronDown className="h-3 w-3 text-slate-400" />
            </button>

            {user ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setMenuOpen((open) => !open)}
                  className="inline-flex items-center gap-2 rounded-xl  -black/15 bg-[#F6FDE8] py-1.5 pr-3 pl-2 text-sm font-bold text-[#11183C] shadow-md shadow-black/5 transition hover: hover:bg-[#F6FDE8]"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-[#000000] to-[#0B5FFF] text-[11px] font-extrabold text-white">
                    {initials || 'U'}
                  </span>
                  <span>Hello, {user.displayName}</span>
                  <ChevronDown className="h-4 w-4 text-[#000000]" />
                </button>

                {menuOpen && (
                  <div className="absolute right-0 mt-2 w-52 rounded-2xl  -black/10 bg-white p-1.5 shadow-xl shadow-black/10">
                    <Link
                      to={`/${user.id}/dashboard`}
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-[#11183C] hover:bg-[#F6FDE8] hover:text-[#000000]"
                    >
                      <LayoutDashboard className="h-4 w-4 text-[#000000]" />
                      <span>My Dashboard</span>
                    </Link>

                    <Link
                      to={`/${user.id}/dashboard/settings`}
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-[#11183C] hover:bg-[#F6FDE8] hover:text-[#000000]"
                    >
                      <Settings className="h-4 w-4 text-[#5A6282]" />
                      <span>Settings</span>
                    </Link>

                    <div className="my-1 -t -slate-100" />

                    <button
                      type="button"
                      onClick={() => {
                        logout();
                        setMenuOpen(false);
                        void navigate('/');
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-bold text-[#EA596F] hover:bg-rose-50"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>Logout</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  asChild
                  className="rounded-xl -slate-200 bg-white px-4 font-semibold text-[#11183C] hover:bg-slate-50"
                >
                  <Link to="/login">Log In</Link>
                </Button>

                <Button
                  size="sm"
                  asChild
                  className="hidden rounded-full bg-black px-5 font-semibold text-[#ADFF2F] shadow-md shadow-black/5 transition hover:bg-neutral-900 sm:inline-flex"
                >
                  <Link to="/register">Get Started Free</Link>
                </Button>
              </>
            )}

            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F1F5F9] text-slate-700 transition hover:bg-slate-200 lg:hidden"
            >
              {mobileNavOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileNavOpen && (
          <div className="mx-auto mt-2 max-w-[1520px] rounded-3xl  -white/60 bg-white/95 p-3 shadow-lg backdrop-blur-md lg:hidden">
            <nav className="flex flex-col gap-1 text-xs font-semibold">
              <Link to="/" onClick={() => setMobileNavOpen(false)} className={navLinkClass(isHome)}>
                Home
              </Link>
              <Link
                to="/courses"
                onClick={() => setMobileNavOpen(false)}
                className={navLinkClass(pathname.startsWith('/courses'))}
              >
                Courses
              </Link>
              <Link
                to="/learning-guide"
                onClick={() => setMobileNavOpen(false)}
                className={navLinkClass(pathname.startsWith('/learning-guide'))}
              >
                Learning Guide
              </Link>
              <Link
                to="/#tracks"
                onClick={() => setMobileNavOpen(false)}
                className={navLinkClass(false)}
              >
                Pricing
              </Link>
            </nav>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>
    </div>
  );
}
