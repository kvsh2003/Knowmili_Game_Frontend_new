import { useEffect, useState, type ReactNode } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  Diamond,
  Gem,
  Globe,
  Heart,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Settings,
  X,
  Zap,
} from 'lucide-react';
import { useEconomyWallet, type UserEconomyWallet } from '@/features/economy/economyShared';
import { useAuthStore } from '@/stores/auth.store';
import { SiteActivityTracker } from '@/features/activity/SiteActivityTracker';
import { ExploreMegaMenu, ExploreMobileMenu } from '@/features/explore/ExploreMegaMenu';
import { NavbarSearch } from '@/features/explore/NavbarSearch';
import knowmiliNavLogo from '@/assets/knowmili-nav-logo.png';

function EconomyPills({ userId, wallet }: { userId: string; wallet: UserEconomyWallet }) {
  const pill = 'inline-flex h-8 items-center gap-1 px-1.5 text-[12px] font-bold text-[#1c1d1f]';
  return (
    <>
      <Link to={`/${userId}/dashboard`} title="Hearts" className={pill}>
        <Heart className="h-4 w-4 fill-rose-500 text-rose-500" />
        <span>{wallet.hasUnlimitedHearts ? '∞' : wallet.hearts}</span>
      </Link>
      <Link to={`/${userId}/dashboard`} title="Diamonds" className={pill}>
        <Diamond className="h-4 w-4 text-violet-600" />
        <span>{wallet.subscription?.diamonds ?? 0}</span>
      </Link>
      <Link to={`/${userId}/dashboard`} title="Gems" className={pill}>
        <Gem className="h-4 w-4 text-sky-600" />
        <span>{wallet.gems}</span>
      </Link>
      <Link
        to={`/${userId}/dashboard/streak`}
        title={`Today's XP: ${wallet.streak.todayXp} / ${wallet.streak.dailyGoalXp}`}
        className={pill}
      >
        <Zap className="h-4 w-4 fill-[#1c1d1f] text-[#1c1d1f]" />
        <span>{wallet.streak.todayXp} XP</span>
      </Link>
    </>
  );
}

export function StudentLayout({ children }: { children?: ReactNode } = {}) {
  const { pathname } = useLocation();
  const isPricing = pathname === '/pricing';
  const isAuthPage = pathname === '/login' || pathname === '/register';
  const isTeacherHireCheckout = /\/teachers\/[^/]+\/hire\/?$/.test(pathname);
  const isSkipExamPage = pathname.includes('/learning-path/skip/');
  const hideNavbar = isTeacherHireCheckout || isSkipExamPage;
  const isBusiness =
    pathname.startsWith('/knowmili-business') || pathname.includes('/knowmili-business');
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const { wallet } = useEconomyWallet(user?.id);
  const [menuOpen, setMenuOpen] = useState(false);
  const [exploreOpen, setExploreOpen] = useState(false);
  const [mobileExploreOpen, setMobileExploreOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [desktopSearchOpen, setDesktopSearchOpen] = useState(false);
  const [lang, setLang] = useState<'EN' | 'JA'>('EN');
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const initials = (user?.displayName ?? 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  const darkNavLinkClass = (active: boolean) =>
    active
      ? 'whitespace-nowrap rounded-full bg-white/15 px-4 py-1.5 text-[13px] font-bold text-white transition'
      : 'whitespace-nowrap rounded-full px-4 py-1.5 text-[13px] font-medium text-white/65 transition hover:bg-white/10 hover:text-white';

  return (
    <div
      className={`flex min-h-screen flex-col antialiased ${
        isPricing || isBusiness ? 'bg-[#FAF9F5] text-[#111111]' : 'bg-white text-[#111111]'
      }`}
    >
      {!hideNavbar && (
        <header
          className={`sticky top-0 z-40 bg-transparent transition-all duration-200 ${
            scrolled ? 'backdrop-blur-md' : ''
          }`}
        >
          <div className="flex min-h-[68px] w-full items-center justify-between gap-3 px-4 sm:px-6 lg:min-h-[76px]">
            {/* Left: Brand Logo */}
            <Link to="/" title="Knowmili Home" className="flex shrink-0 items-center pr-1">
              <img
                src={knowmiliNavLogo}
                alt="Knowmili"
                className="h-9 w-auto object-contain sm:h-11"
              />
            </Link>

            {/* Center: Floating Dark Pill Navigation Dock (Image 2 Style) */}
            <nav className="hidden items-center gap-1 rounded-full bg-[#111111]/95 px-2 py-1.5 shadow-[0_10px_28px_rgba(17,17,17,0.16)] backdrop-blur-md lg:flex">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setExploreOpen((open) => !open)}
                  className={darkNavLinkClass(
                    exploreOpen || pathname.startsWith('/explore') || pathname.includes('/explore'),
                  )}
                >
                  Explore
                </button>
                <ExploreMegaMenu open={exploreOpen} onClose={() => setExploreOpen(false)} />
              </div>
              <Link to="/courses" className={darkNavLinkClass(pathname.startsWith('/courses'))}>
                Courses
              </Link>
              <Link to="/pricing" className={darkNavLinkClass(isPricing)}>
                Subscribe
              </Link>
              <Link to="/knowmili-business" className={darkNavLinkClass(isBusiness)}>
                Teach on Knowmili
              </Link>
              <button
                type="button"
                onClick={() => setDesktopSearchOpen((v) => !v)}
                aria-label="Search courses"
                title="Search courses"
                className={`flex h-8 w-8 items-center justify-center rounded-full transition ${
                  desktopSearchOpen
                    ? 'bg-white text-[#111111]'
                    : 'text-white/75 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Search className="h-3.5 w-3.5" />
              </button>
            </nav>

            {/* Right: Language Pill + Login / Get Started Pill Cluster (Image 2 Style) */}
            <div className="flex items-center gap-2">
              {/* White Language Switcher Pill (EN / 日本語) */}
              <div className="hidden items-center gap-1 rounded-full border border-black/[0.08] bg-white p-1 shadow-xs xl:flex">
                <span className="flex h-7 w-7 items-center justify-center text-[#111111]">
                  <Globe className="h-4 w-4" />
                </span>
                <button
                  type="button"
                  onClick={() => setLang('EN')}
                  className={`rounded-full px-2.5 py-1 text-xs font-extrabold transition ${
                    lang === 'EN'
                      ? 'bg-[#111111] text-white shadow-2xs'
                      : 'text-neutral-600 hover:text-[#111111]'
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => setLang('JA')}
                  className={`rounded-full px-2.5 py-1 text-xs font-bold transition ${
                    lang === 'JA'
                      ? 'bg-[#111111] text-white shadow-2xs'
                      : 'text-neutral-600 hover:text-[#111111]'
                  }`}
                >
                  日本語
                </button>
              </div>

              {user ? (
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <div className="hidden items-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-2.5 py-1 shadow-xs sm:flex">
                    <SiteActivityTracker compact />
                    <EconomyPills userId={user.id} wallet={wallet} />
                  </div>
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setMenuOpen((open) => !open)}
                      className="inline-flex h-10 items-center gap-2 rounded-full bg-[#111111] py-1 pr-3 pl-1.5 text-sm font-bold text-white shadow-sm transition hover:bg-neutral-800"
                    >
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-[11px] font-black text-[#111111]">
                        {initials || 'U'}
                      </span>
                      <span className="hidden max-w-[9rem] truncate xl:inline">
                        Hello, {user.displayName}
                      </span>
                      <ChevronDown className="hidden h-3.5 w-3.5 text-white/75 sm:block" />
                    </button>

                    {menuOpen && (
                      <div className="absolute right-0 mt-2 w-52 rounded-2xl border border-black/10 bg-white p-1.5 shadow-xl">
                        <Link
                          to={
                            user.role === 'TEACHER'
                              ? `/teacher/${user.id}`
                              : user.role === 'ADMIN'
                                ? '/admin/dashboard'
                                : `/${user.id}/dashboard`
                          }
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-bold text-[#111111] hover:bg-[#F4F4F7]"
                        >
                          <LayoutDashboard className="h-4 w-4" />
                          <span>My Dashboard</span>
                        </Link>

                        <Link
                          to={
                            user.role === 'TEACHER'
                              ? `/teacher/${user.id}/settings`
                              : user.role === 'ADMIN'
                                ? '/admin/system-settings'
                                : `/${user.id}/dashboard/settings`
                          }
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-bold text-[#111111] hover:bg-[#F4F4F7]"
                        >
                          <Settings className="h-4 w-4 text-neutral-500" />
                          <span>Settings</span>
                        </Link>

                        <div className="my-1 border-t border-black/[0.06]" />

                        <button
                          type="button"
                          onClick={() => {
                            logout();
                            setMenuOpen(false);
                            void navigate('/');
                          }}
                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-bold text-rose-600 hover:bg-rose-50"
                        >
                          <LogOut className="h-4 w-4" />
                          <span>Logout</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ) : !isAuthPage ? (
                <>
                  <Link
                    to="/login"
                    className="inline-flex h-10 items-center rounded-full bg-[#111111] px-5 text-xs font-bold text-white shadow-sm transition hover:bg-neutral-800 sm:text-sm"
                  >
                    Login
                  </Link>
                  <Link
                    to="/register"
                    className="hidden h-10 items-center gap-2.5 rounded-full bg-[#111111] pr-1.5 pl-5 text-sm font-bold text-white shadow-sm transition hover:bg-neutral-800 sm:inline-flex"
                  >
                    <span>Get Started</span>
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-[#111111]">
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </Link>
                </>
              ) : null}

              {/* Mobile Search & Menu Toggle Buttons */}
              <button
                type="button"
                onClick={() => {
                  setMobileSearchOpen((v) => !v);
                  setMobileDrawerOpen(false);
                }}
                aria-label="Toggle search"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#111111]/15 bg-white text-[#111111] transition hover:bg-[#111111]/5 lg:hidden"
              >
                <Search className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileDrawerOpen((v) => !v);
                  setMobileSearchOpen(false);
                  setMobileExploreOpen(false);
                }}
                aria-label="Toggle navigation menu"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#111111] text-white transition hover:bg-neutral-800 lg:hidden"
              >
                {mobileDrawerOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {user && (
            <div className="flex items-center justify-end gap-1 border-t border-black/8 bg-[#FAFAFA] px-4 py-1.5 sm:hidden">
              <EconomyPills userId={user.id} wallet={wallet} />
            </div>
          )}

          {/* Collapsible Desktop Search Bar */}
          {desktopSearchOpen && (
            <div className="hidden border-t border-black/[0.06] bg-white/95 px-6 py-3 backdrop-blur-md lg:block">
              <div className="mx-auto max-w-xl">
                <NavbarSearch />
              </div>
            </div>
          )}

          {/* Collapsible Mobile Search Bar */}
          {mobileSearchOpen && (
            <div className="border-t border-black/8 bg-white px-4 py-2.5 lg:hidden">
              <NavbarSearch />
            </div>
          )}

          {/* Sleek Mobile Navigation Drawer */}
          {mobileDrawerOpen && (
            <div className="border-t border-black/8 bg-white px-4 py-4 shadow-lg lg:hidden">
              <div className="flex flex-col gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setMobileExploreOpen((open) => !open);
                    setMobileDrawerOpen(false);
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-sm font-bold text-[#111111] hover:bg-[#FAFAFA]"
                >
                  <span>Explore Courses</span>
                  <ChevronDown className="h-4 w-4 text-neutral-500" />
                </button>
                <Link
                  to="/pricing"
                  onClick={() => setMobileDrawerOpen(false)}
                  className={`rounded-xl px-3.5 py-2.5 text-sm font-bold ${
                    isPricing ? 'bg-[#FDE047] text-[#111111]' : 'text-[#111111] hover:bg-[#FAFAFA]'
                  }`}
                >
                  Subscribe &amp; Plans
                </Link>
                <Link
                  to="/knowmili-business"
                  onClick={() => setMobileDrawerOpen(false)}
                  className={`rounded-xl px-3.5 py-2.5 text-sm font-bold ${
                    isBusiness ? 'bg-[#FDE047] text-[#111111]' : 'text-[#111111] hover:bg-[#FAFAFA]'
                  }`}
                >
                  Teach on Knowmili
                </Link>
                <Link
                  to="/courses"
                  onClick={() => setMobileDrawerOpen(false)}
                  className="rounded-xl px-3.5 py-2.5 text-sm font-bold text-[#111111] hover:bg-[#FAFAFA]"
                >
                  Browse All Courses
                </Link>
              </div>
              {!user && (
                <div className="mt-3 grid grid-cols-2 gap-2 border-t border-black/8 pt-3 sm:hidden">
                  <Link
                    to="/login"
                    onClick={() => setMobileDrawerOpen(false)}
                    className="inline-flex h-10 items-center justify-center rounded-full border border-[#111111]/20 text-xs font-extrabold text-[#111111]"
                  >
                    Log in
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileDrawerOpen(false)}
                    className="inline-flex h-10 items-center justify-center rounded-full bg-[#111111] text-xs font-extrabold text-white"
                  >
                    Sign up
                  </Link>
                </div>
              )}
            </div>
          )}
          <ExploreMobileMenu open={mobileExploreOpen} onClose={() => setMobileExploreOpen(false)} />
        </header>
      )}

      <main className="flex-1">{children ?? <Outlet />}</main>
    </div>
  );
}
