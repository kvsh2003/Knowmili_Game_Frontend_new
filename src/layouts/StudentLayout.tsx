import { useState, type ReactNode } from 'react';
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
import { Button } from '@/components/ui/button';
import { useEconomyWallet, type UserEconomyWallet } from '@/features/economy/economyShared';
import { useAuthStore } from '@/stores/auth.store';

function EconomyPills({ userId, wallet }: { userId: string; wallet: UserEconomyWallet }) {
  const pill = 'inline-flex h-7 items-center gap-1 rounded-full px-2 text-[11px] font-extrabold';
  return (
    <>
      <Link
        to={`/${userId}/dashboard`}
        title="Hearts"
        className={`${pill} border border-rose-200 bg-rose-50 text-rose-600`}
      >
        <Heart className="h-3.5 w-3.5 fill-rose-500 text-rose-500" />
        <span>{wallet.hasUnlimitedHearts ? '∞' : wallet.hearts}</span>
      </Link>
      <Link
        to={`/${userId}/dashboard/plans`}
        title="Diamonds"
        className={`${pill} border border-violet-200 bg-violet-50 text-violet-800`}
      >
        <Diamond className="h-3.5 w-3.5 text-violet-600" />
        <span>{wallet.subscription?.diamonds ?? 0}</span>
      </Link>
      <Link
        to={`/${userId}/dashboard`}
        title="Gems"
        className={`${pill} border border-sky-200 bg-sky-50 text-sky-800`}
      >
        <Gem className="h-3.5 w-3.5 text-sky-600" />
        <span>{wallet.gems}</span>
      </Link>
      <Link
        to={`/${userId}/dashboard/streak`}
        title={`Today's XP: ${wallet.streak.todayXp} / ${wallet.streak.dailyGoalXp}`}
        className={`${pill} border border-lime-300 bg-[#F6FDE8] text-black`}
      >
        <Zap className="h-3.5 w-3.5 fill-[#ADFF2F] text-black" />
        <span>{wallet.streak.todayXp} XP</span>
      </Link>
    </>
  );
}

export function StudentLayout({ children }: { children?: ReactNode } = {}) {
  const { pathname } = useLocation();
  const isHome = pathname === '/';
  const isPricing = pathname === '/pricing';
  const isBusiness = pathname.startsWith('/knowmili-business');
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const { wallet } = useEconomyWallet(user?.id);
  const [menuOpen, setMenuOpen] = useState(false);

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

  const mobileNavClass = (active: boolean) =>
    active
      ? 'rounded-full bg-[#ADFF2F] px-1 py-2 text-center text-[11px] font-extrabold leading-none text-black'
      : 'rounded-full px-1 py-2 text-center text-[11px] font-semibold leading-none text-neutral-600';

  return (
    <div
      className={`flex min-h-screen flex-col antialiased ${
        isHome || isPricing || isBusiness ? 'bg-[#F6FDE8] text-black' : 'bg-white text-black'
      }`}
    >
      <header className="sticky top-0 z-40 px-2 pt-2 sm:px-4 sm:pt-3">
        <div className="mx-auto max-w-[1520px] rounded-[28px]  -white/60 bg-white/90 px-3 py-2.5 shadow-md shadow-black/5 backdrop-blur-md sm:px-6 lg:rounded-full">
          <div className="flex items-center justify-between gap-2">
            <Link to="/" className="flex items-center gap-2">
              <img
                src="/images/knowmili-logo.jpg"
                alt="Knowmili"
                className="h-8 w-8 rounded-full object-cover"
              />
              <span className="text-base font-extrabold tracking-tight text-slate-900">
                Knowmili
              </span>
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
              <Link to="/pricing" className={navLinkClass(isPricing)}>
                {isPricing ? '• Pricing' : 'Pricing'}
              </Link>
              <Link to="/knowmili-business" className={navLinkClass(isBusiness)}>
                {isBusiness ? '• Knowmili Business' : 'Knowmili Business'}
              </Link>
            </nav>

            <div className="flex items-center gap-2.5 sm:gap-3">
              {user ? (
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <div className="hidden items-center gap-1 sm:flex">
                    <EconomyPills userId={user.id} wallet={wallet} />
                  </div>
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setMenuOpen((open) => !open)}
                      className="inline-flex items-center gap-2 rounded-xl  -black/15 bg-[#F6FDE8] py-1.5 pr-3 pl-2 text-sm font-bold text-[#11183C] shadow-md shadow-black/5 transition hover: hover:bg-[#F6FDE8]"
                    >
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-[#000000] to-[#0B5FFF] text-[11px] font-extrabold text-white">
                        {initials || 'U'}
                      </span>
                      <span className="hidden max-w-[9rem] truncate xl:inline">
                        Hello, {user.displayName}
                      </span>
                      <ChevronDown className="hidden h-4 w-4 text-[#000000] sm:block" />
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
            </div>
          </div>

          {user && (
            <div className="mt-2 flex items-center justify-end gap-1 sm:hidden">
              <EconomyPills userId={user.id} wallet={wallet} />
            </div>
          )}

          <nav className="mt-2 grid grid-cols-5 gap-1 rounded-full bg-[#F1F5F9] p-1 lg:hidden">
            <Link to="/" className={mobileNavClass(isHome)}>
              Home
            </Link>
            <Link to="/courses" className={mobileNavClass(pathname.startsWith('/courses'))}>
              Courses
            </Link>
            <Link
              to="/learning-guide"
              className={mobileNavClass(pathname.startsWith('/learning-guide'))}
            >
              Guide
            </Link>
            <Link to="/pricing" className={mobileNavClass(isPricing)}>
              Pricing
            </Link>
            <Link to="/knowmili-business" className={mobileNavClass(isBusiness)}>
              Business
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">{children ?? <Outlet />}</main>
    </div>
  );
}
