import { useState, type ReactNode } from 'react';
import { KnowmiliStudyChatbot } from '@/features/student-dashboard/KnowmiliStudyChatbot';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  Diamond,
  Gem,
  Heart,
  LayoutDashboard,
  LogOut,
  Settings,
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
  const isBusiness = pathname.startsWith('/knowmili-business') || pathname.includes('/knowmili-business');
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const { wallet } = useEconomyWallet(user?.id);
  const [menuOpen, setMenuOpen] = useState(false);
  const [exploreOpen, setExploreOpen] = useState(false);
  const [mobileExploreOpen, setMobileExploreOpen] = useState(false);

  const initials = (user?.displayName ?? 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  const navLinkClass = (active: boolean) =>
    active
      ? 'px-2 py-2 text-sm font-bold text-[#1c1d1f]'
      : 'px-2 py-2 text-sm font-medium text-[#1c1d1f] hover:text-[#a435f0]';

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
        <header className="sticky top-0 z-40 border-b border-[#d1d7dc] bg-white">
        <div className="mx-auto flex min-h-[72px] max-w-[1340px] items-center gap-3 px-4 sm:gap-4 sm:px-6">
          <Link to="/" title="Knowmili Home" className="flex shrink-0 items-center gap-2">
            <img
              src="/images/knowmili-logo.jpg"
              alt="Knowmili"
              className="h-8 w-8 rounded-full object-cover"
            />
            <span className="text-[1.35rem] font-black tracking-tight text-[#1c1d1f]">Knowmili</span>
          </Link>

          <nav className="hidden items-center lg:flex">
            <div className="relative">
              <button
                type="button"
                onClick={() => setExploreOpen((open) => !open)}
                className={navLinkClass(exploreOpen || pathname.startsWith('/explore') || pathname.includes('/explore'))}
              >
                Explore
              </button>
              <ExploreMegaMenu open={exploreOpen} onClose={() => setExploreOpen(false)} />
            </div>
          </nav>

          <NavbarSearch className="hidden lg:block" />

          <nav className="hidden items-center lg:flex">
            <Link to="/pricing" className={navLinkClass(isPricing)}>
              Pricing
            </Link>
            <Link to="/knowmili-business" className={navLinkClass(isBusiness)}>
              Teach on Knowmili
            </Link>
          </nav>

          <div className="ml-auto flex items-center gap-2 sm:gap-3">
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
                  className="inline-flex h-10 items-center border border-[#1c1d1f] bg-white px-4 text-sm font-bold text-[#1c1d1f] hover:bg-[#f7f9fa]"
                >
                  Log In
                </Link>
                <Link
                  to="/register"
                  className="hidden h-10 items-center bg-[#a435f0] px-4 text-sm font-bold text-white hover:bg-[#8710d8] sm:inline-flex"
                >
                  Get Started Free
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
      <KnowmiliStudyChatbot />
    </div>
  );
}
