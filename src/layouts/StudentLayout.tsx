import { useEffect, useState, type ReactNode } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  Diamond,
  Gem,
  Globe,
  Heart,
  LayoutDashboard,
  LogOut,
  Settings,
  ShoppingCart,
  Zap,
} from 'lucide-react';
import { useEconomyWallet, type UserEconomyWallet } from '@/features/economy/economyShared';
import { useAuthStore } from '@/stores/auth.store';
import { SiteActivityTracker } from '@/features/activity/SiteActivityTracker';
import { ExploreMegaMenu, ExploreMobileMenu } from '@/features/explore/ExploreMegaMenu';
import { NavbarSearch } from '@/features/explore/NavbarSearch';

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
  const isTeacherHireCheckout = /\/teachers\/[^/]+\/hire\/?$/.test(pathname);
  const isBusiness =
    pathname.startsWith('/knowmili-business') || pathname.includes('/knowmili-business');
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const { wallet } = useEconomyWallet(user?.id);
  const [menuOpen, setMenuOpen] = useState(false);
  const [exploreOpen, setExploreOpen] = useState(false);
  const [mobileExploreOpen, setMobileExploreOpen] = useState(false);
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

  const navLinkClass = (active: boolean) =>
    active
      ? 'whitespace-nowrap rounded-full px-3.5 py-2 text-[14px] font-bold text-[#111111] bg-[#111111]/5 transition'
      : 'whitespace-nowrap rounded-full px-3.5 py-2 text-[14px] font-medium text-[#111111]/80 transition hover:bg-[#111111]/5 hover:text-[#111111]';

  const mobileNavClass = (active: boolean) =>
    active
      ? 'py-2 text-center text-[12px] font-bold text-[#1c1d1f]'
      : 'py-2 text-center text-[12px] font-medium text-[#1c1d1f]';

  return (
    <div
      className={`flex min-h-screen flex-col antialiased ${
        isPricing || isBusiness ? 'bg-[#F6FDE8] text-black' : 'bg-white text-black'
      }`}
    >
      {!isTeacherHireCheckout && (
        <header
          className={`sticky top-0 z-40 bg-white transition-shadow duration-200 ${
            scrolled ? 'border-b border-[#d1d7dc] shadow-[0_2px_8px_rgba(0,0,0,0.06)]' : ''
          }`}
        >
          <div className="mx-auto flex min-h-[72px] max-w-[1440px] items-center gap-2 px-4 sm:gap-3 sm:px-6">
            <Link to="/" title="Knowmili Home" className="flex shrink-0 items-center pr-1">
              <img
                src="/Knowmili golden plush dog logo.png"
                alt="Knowmili"
                className="h-10 w-auto object-contain sm:h-11"
              />
            </Link>

            <nav className="hidden items-center gap-0.5 lg:flex">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setExploreOpen((open) => !open)}
                  className={navLinkClass(
                    exploreOpen || pathname.startsWith('/explore') || pathname.includes('/explore'),
                  )}
                >
                  Explore
                </button>
                <ExploreMegaMenu open={exploreOpen} onClose={() => setExploreOpen(false)} />
              </div>
              <Link to="/pricing" className={navLinkClass(isPricing)}>
                Subscribe
              </Link>
            </nav>

            <NavbarSearch className="hidden lg:block lg:mx-2" />

            <nav className="hidden items-center gap-0.5 xl:flex">
              <Link to="/knowmili-business" className={navLinkClass(isBusiness)}>
                Knowmili Business
              </Link>
              <Link to="/teachers" className={navLinkClass(pathname.startsWith('/teachers'))}>
                Teach on Knowmili
              </Link>
            </nav>

            <div className="ml-auto flex items-center gap-2">
              <Link
                to="/courses"
                title="Browse Courses"
                aria-label="Browse Courses"
                className="hidden h-10 w-10 items-center justify-center rounded-full bg-[#111111] text-white transition hover:bg-neutral-800 lg:inline-flex"
              >
                <ShoppingCart className="h-[17px] w-[17px]" />
              </Link>
              {user ? (
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <SiteActivityTracker compact />
                  <div className="hidden items-center sm:flex">
                    <EconomyPills userId={user.id} wallet={wallet} />
                  </div>
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setMenuOpen((open) => !open)}
                      className="inline-flex items-center gap-2 px-1 py-1 text-sm font-bold text-[#1c1d1f]"
                    >
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1c1d1f] text-[11px] font-extrabold text-white">
                        {initials || 'U'}
                      </span>
                      <span className="hidden max-w-[9rem] truncate xl:inline">
                        Hello, {user.displayName}
                      </span>
                      <ChevronDown className="hidden h-4 w-4 text-[#1c1d1f] sm:block" />
                    </button>

                    {menuOpen && (
                      <div className="absolute right-0 mt-2 w-52 border border-[#d1d7dc] bg-white p-1.5 shadow-lg">
                        <Link
                          to={
                            user.role === 'TEACHER'
                              ? `/teacher/${user.id}`
                              : user.role === 'ADMIN'
                                ? '/admin/dashboard'
                                : `/${user.id}/dashboard`
                          }
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-[#1c1d1f] hover:bg-[#f7f9fa]"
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
                          className="flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-[#1c1d1f] hover:bg-[#f7f9fa]"
                        >
                          <Settings className="h-4 w-4 text-[#6a6f73]" />
                          <span>Settings</span>
                        </Link>

                        <div className="my-1 border-t border-[#d1d7dc]" />

                        <button
                          type="button"
                          onClick={() => {
                            logout();
                            setMenuOpen(false);
                            void navigate('/');
                          }}
                          className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm font-medium text-[#1c1d1f] hover:bg-[#f7f9fa]"
                        >
                          <LogOut className="h-4 w-4" />
                          <span>Logout</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="inline-flex h-10 items-center rounded-full border border-[#111111]/20 bg-white px-4 text-sm font-bold text-[#111111] transition hover:border-[#111111] hover:bg-[#111111]/5"
                  >
                    Log in
                  </Link>
                  <Link
                    to="/register"
                    className="hidden h-10 items-center rounded-full bg-[#111111] px-5 text-sm font-bold text-white transition hover:bg-neutral-800 sm:inline-flex"
                  >
                    Sign up
                  </Link>
                  <Link
                    to="/courses"
                    title="Select Country & Language"
                    aria-label="Select Country & Language"
                    className="hidden h-10 w-10 items-center justify-center rounded-full border border-[#111111]/20 bg-white text-[#111111] transition hover:border-[#111111] hover:bg-[#111111]/5 sm:inline-flex"
                  >
                    <Globe className="h-[17px] w-[17px]" />
                  </Link>
                </>
              )}
            </div>
          </div>

          {user && (
            <div className="flex items-center justify-end gap-1 border-t border-[#d1d7dc] px-4 py-1.5 sm:hidden">
              <EconomyPills userId={user.id} wallet={wallet} />
            </div>
          )}

          <div className="border-t border-[#d1d7dc] px-4 py-2 lg:hidden">
            <NavbarSearch />
          </div>

          <nav className="grid grid-cols-3 border-t border-[#d1d7dc] lg:hidden">
            <button
              type="button"
              onClick={() => setMobileExploreOpen((open) => !open)}
              className={mobileNavClass(mobileExploreOpen || pathname.includes('/explore'))}
            >
              Explore
            </button>
            <Link to="/pricing" className={mobileNavClass(isPricing)}>
              Pricing
            </Link>
            <Link to="/knowmili-business" className={mobileNavClass(isBusiness)}>
              Teach on Knowmili
            </Link>
          </nav>
          <ExploreMobileMenu open={mobileExploreOpen} onClose={() => setMobileExploreOpen(false)} />
        </header>
      )}

      <main className="flex-1">{children ?? <Outlet />}</main>
    </div>
  );
}
