import { useCallback, useEffect, useRef, useState } from 'react';
import { KnowmiliStudyChatbot } from '@/features/student-dashboard/KnowmiliStudyChatbot';
import { DirectMarketingBanner } from '@/features/admin-marketing/DirectMarketingBanner';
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
  BarChart3,
  Bell,
  BookOpen,
  Bookmark,
  CheckCheck,
  CalendarDays,
  Diamond,
  Flame,
  Gamepad2,
  Gem,
  GraduationCap,
  Heart,
  HelpCircle,
  Languages,
  LayoutDashboard,
  Layers,
  LogOut,
  Megaphone,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  PenTool,
  Pin,
  Search,
  Settings,
  ShoppingBag,
  Snowflake,
  Trophy,
  UserCheck,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { env } from '@/config/env';
import {
  filterKanjiBanksForActiveUser,
  subscribeKanjiUpdates,
  type KanjiBankRecord,
} from '@/features/admin-kanji/kanjiBankShared';
import {
  filterVocabularyBanksForActiveUser,
  subscribeVocabularyUpdates,
  type VocabularyBankRecord,
} from '@/features/admin-vocabulary/vocabularyBankShared';
import { HeartsGemShopModal } from '@/features/economy/HeartsGemShopModal';
import { StreakCalendarModal } from '@/features/economy/StreakCalendarModal';
import { formatCountdownMmSs, useEconomyWallet } from '@/features/economy/economyShared';
import {
  getToneBadgeClasses,
  getToneBannerClasses,
  resolveNotificationDestination,
  useStudentNotifications,
  type StudentNotificationItem,
} from '@/features/notifications/notificationsShared';
import { useAuthStore } from '@/stores/auth.store';
import { SiteActivityTracker } from '@/features/activity/SiteActivityTracker';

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
  const [hasUserCourseVocab, setHasUserCourseVocab] = useState(false);
  const [hasUserCourseKanji, setHasUserCourseKanji] = useState(false);
  const [economyModalOpen, setEconomyModalOpen] = useState(false);
  const [streakModalOpen, setStreakModalOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const notificationsRef = useRef<HTMLDivElement | null>(null);
  const { wallet: economyWallet, countdownSeconds, applyWallet } = useEconomyWallet(user?.id);
  const {
    feed: notificationsFeed,
    refreshNotifications,
    recordClick: recordNotificationClick,
    markAllRead: markAllServerNotificationsRead,
    dismissOne: dismissServerNotification,
    clearAll: clearAllServerNotifications,
    restoreDismissed: restoreDismissedNotifications,
  } = useStudentNotifications(user?.id);

  useEffect(() => {
    setNotificationsOpen(false);
    void refreshNotifications();
  }, [location.pathname, refreshNotifications]);

  useEffect(() => {
    if (location.pathname.endsWith('/dashboard/streak')) {
      setSidebarOpen(false);
    }
  }, [location.pathname]);

  useEffect(() => {
    if (!notificationsOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (notificationsRef.current && !notificationsRef.current.contains(event.target as Node)) {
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

  const checkUserCourseVocabulary = useCallback(async () => {
    const activeUid = user?.id;
    if (!activeUid || typeof fetch !== 'function') {
      setHasUserCourseVocab(false);
      setHasUserCourseKanji(false);
      return;
    }

    const base = env.VITE_API_BASE_URL;
    const [
      banksRes,
      kanjiBanksRes,
      startedRes,
      subsRes,
      catsRes,
      alphaProgRes,
      alphaListRes,
      readProgRes,
    ] = await Promise.allSettled([
      fetch(`${base}/catalog/vocabulary-banks`, { cache: 'no-store' }),
      fetch(`${base}/catalog/kanji-banks`, { cache: 'no-store' }),
      fetch(`${base}/catalog/user-courses?userId=${encodeURIComponent(activeUid)}`, {
        cache: 'no-store',
      }),
      fetch(`${base}/catalog/sub-categories`, { cache: 'no-store' }),
      fetch(`${base}/catalog/course-categories`, { cache: 'no-store' }),
      fetch(
        `${base}/catalog/foundation/alphabet-progress?userId=${encodeURIComponent(activeUid)}`,
        { cache: 'no-store' },
      ),
      fetch(`${base}/catalog/foundation/alphabet-practice`, { cache: 'no-store' }),
      fetch(`${base}/catalog/foundation/reading-progress?userId=${encodeURIComponent(activeUid)}`, {
        cache: 'no-store',
      }),
    ]);

    const parseJson = async <T,>(res: PromiseSettledResult<Response>, fallback: T): Promise<T> => {
      if (res.status === 'fulfilled' && res.value.ok) {
        try {
          return (await res.value.json()) as T;
        } catch {
          return fallback;
        }
      }
      return fallback;
    };

    const [
      publishedBanks,
      publishedKanjiBanks,
      startedCourses,
      subCategories,
      categories,
      alphabetProgress,
      publishedAlphabets,
      readingProgress,
    ] = await Promise.all([
      parseJson<VocabularyBankRecord[]>(banksRes, []),
      parseJson<KanjiBankRecord[]>(kanjiBanksRes, []),
      parseJson<
        Array<{
          subCategoryId?: string;
          categoryPageRoute?: string;
          title?: string;
          progressPercent?: number;
        }>
      >(startedRes, []),
      parseJson<Array<{ id: string; categoryId: string; targetRoute?: string }>>(subsRes, []),
      parseJson<Array<{ id: string; ctaLink?: string }>>(catsRes, []),
      parseJson<Array<{ practiceId: string; completedCharacterIds?: string[] }>>(alphaProgRes, []),
      parseJson<Array<{ id: string; categoryId?: string; courseId?: string }>>(alphaListRes, []),
      parseJson<Array<{ subCategoryId?: string }>>(readProgRes, []),
    ]);

    const matched = filterVocabularyBanksForActiveUser({
      uid: activeUid,
      publishedBanks,
      startedCourses,
      subCategories,
      categories,
      alphabetProgress,
      publishedAlphabets,
      readingProgress,
    });
    const matchedKanji = filterKanjiBanksForActiveUser({
      uid: activeUid,
      publishedBanks: publishedKanjiBanks,
      startedCourses,
      subCategories,
      categories,
      alphabetProgress,
      publishedAlphabets,
      readingProgress,
    });
    setHasUserCourseVocab(matched.length > 0);
    setHasUserCourseKanji(matchedKanji.length > 0);
  }, [user?.id]);

  useEffect(() => {
    void checkUserCourseVocabulary();
  }, [checkUserCourseVocabulary, location.pathname]);

  useEffect(() => {
    const unsubVocab = subscribeVocabularyUpdates(() => {
      void checkUserCourseVocabulary();
    });
    const unsubKanji = subscribeKanjiUpdates(() => {
      void checkUserCourseVocabulary();
    });
    return () => {
      unsubVocab();
      unsubKanji();
    };
  }, [checkUserCourseVocabulary]);

  if (!accessToken || !user) {
    return <Navigate to={`/login?redirect=${encodeURIComponent(location.pathname)}`} replace />;
  }

  if (params.userId && params.userId !== user.id) {
    return <Navigate to={`/${user.id}/dashboard`} replace />;
  }

  const uid = user.id;
  const displayName = user.displayName ?? 'John Doe';

  const visibleNotifications =
    notificationsFeed.enabled && notificationsFeed.channels.navbarDropdown
      ? notificationsFeed.dropdownItems
      : [];
  const unreadNotificationsCount =
    notificationsFeed.enabled && notificationsFeed.channels.navbarDropdown
      ? notificationsFeed.unreadCount
      : 0;
  const activeTopBanners =
    notificationsFeed.enabled && notificationsFeed.channels.topBanner
      ? notificationsFeed.bannerItems
      : [];

  const handleSelectNotificationItem = (item: StudentNotificationItem) => {
    void recordNotificationClick(item.id);
    setNotificationsOpen(false);
    const dest = resolveNotificationDestination(item.actionTarget, uid);
    if (dest.kind === 'modal') {
      if (dest.modal === 'STREAK_MODAL') {
        setStreakModalOpen(true);
      } else {
        setEconomyModalOpen(true);
      }
    } else {
      void navigate(dest.to);
    }
  };
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const primaryNav = [
    { label: 'Dashboard', to: `/${uid}/dashboard`, Icon: LayoutDashboard, end: true },
    { label: 'My Courses', to: `/${uid}/dashboard/courses`, Icon: GraduationCap },
    { label: 'Find a Teacher', to: `/${uid}/dashboard/find-teacher`, Icon: UserCheck },
    { label: 'My Teachers', to: `/${uid}/dashboard/my-teachers`, Icon: Users },
    { label: 'Games Store', to: `/${uid}/dashboard/games-store`, Icon: Gamepad2 },
    { label: 'Learning Guide', to: `/${uid}/dashboard/guide`, Icon: BookOpen },
    { label: 'Theory Library', to: `/${uid}/dashboard/theory`, Icon: Layers },
    { label: 'Vocabulary', to: `/${uid}/dashboard/vocabulary`, Icon: Languages },
    { label: 'Kanji Bank', to: `/${uid}/dashboard/kanji`, Icon: PenTool },
    { label: 'Streak Calendar', to: `/${uid}/dashboard/streak`, Icon: CalendarDays },
    { label: 'Leaderboards', to: `/${uid}/dashboard/leaderboards`, Icon: Trophy },
    { label: 'Progress', to: `/${uid}/dashboard/progress`, Icon: BarChart3 },
    { label: 'Bookmarks', to: `/${uid}/dashboard/bookmarks`, Icon: Bookmark },
    { label: 'Shop', to: `/${uid}/dashboard/shop`, Icon: ShoppingBag },
  ];

  const secondaryNav = [
    { label: 'Settings', to: `/${uid}/dashboard/settings`, Icon: Settings },
    { label: 'Help & Support', to: `/${uid}/dashboard/help`, Icon: HelpCircle },
  ];

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim().toLowerCase();
    if (!q) return;
    if (q.includes('teacher') || q.includes('tutor') || q.includes('mentor')) {
      void navigate(`/${uid}/dashboard/find-teacher`);
    } else if (hasUserCourseVocab && (q.includes('vocab') || q.includes('word'))) {
      void navigate(`/${uid}/dashboard/vocabulary`);
    } else if (hasUserCourseKanji && q.includes('kanji')) {
      void navigate(`/${uid}/dashboard/kanji`);
    } else if (q.includes('leader') || q.includes('league') || q.includes('rank')) {
      void navigate(`/${uid}/dashboard/leaderboards`);
    } else if (q.includes('streak') || q.includes('calendar')) {
      void navigate(`/${uid}/dashboard/streak`);
    } else if (q.includes('theory') || q.includes('grammar') || q.includes('kanji')) {
      void navigate(`/${uid}/dashboard/theory`);
    } else if (q.includes('guide')) {
      void navigate(`/${uid}/dashboard/guide`);
    } else if (q.includes('shop')) {
      void navigate(`/${uid}/dashboard/shop`);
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

        <div className="mt-5 border-t border-neutral-100 pt-4">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              logout();
              void navigate('/login');
            }}
            className="group flex w-full items-center justify-between gap-3 rounded-2xl border border-rose-200/80 bg-gradient-to-r from-rose-50 via-white to-rose-50/60 p-2.5 text-left shadow-2xs transition-all duration-200 hover:border-rose-300 hover:from-rose-500 hover:to-rose-600 hover:text-white hover:shadow-md hover:shadow-rose-500/20"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-black text-[11px] font-black text-[#ADFF2F] transition-colors group-hover:bg-white/20 group-hover:text-white">
                {initials || 'JD'}
              </span>
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-rose-600 transition-colors group-hover:text-white">
                  Log Out
                </p>
                <p className="truncate text-[10px] font-medium text-neutral-500 transition-colors group-hover:text-rose-100">
                  {user.email || displayName}
                </p>
              </div>
            </div>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-rose-100 text-rose-600 transition-all duration-200 group-hover:translate-x-0.5 group-hover:bg-white group-hover:text-rose-600">
              <LogOut className="h-3.5 w-3.5" />
            </span>
          </button>
        </div>
      </aside>

      {/* Main Full-Page Shell */}
      <div className="flex h-full w-full overflow-hidden bg-white">
        {/* Left Fixed Collapsible Sidebar (Desktop) */}
        <aside
          className={`hidden h-full shrink-0 flex-col justify-between bg-black py-5 text-white transition-all duration-200 lg:flex ${
            sidebarOpen ? 'w-60 px-4' : 'w-[76px] items-center px-2'
          }`}
        >
          <div
            className={`flex min-h-0 flex-1 flex-col gap-4 ${
              sidebarOpen ? 'w-full' : 'items-center'
            }`}
          >
            <div
              className={`flex shrink-0 items-center ${
                sidebarOpen ? 'justify-between px-1' : 'justify-center'
              }`}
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
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-neutral-400 hover:bg-white/10 hover:text-white"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
            )}

            <nav
              className={`mt-1 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto ${
                sidebarOpen ? 'w-full pr-0.5' : 'items-center'
              }`}
            >
              {primaryNav.map((item) => {
                const Icon = item.Icon;
                return (
                  <NavLink
                    key={item.label}
                    to={item.to}
                    end={item.end}
                    title={item.label}
                    className={({ isActive }) =>
                      `flex shrink-0 items-center gap-3 rounded-xl transition ${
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
            className={`mt-3 flex shrink-0 flex-col gap-1 border-t border-white/10 pt-3.5 ${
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
                      sidebarOpen ? 'px-3.5 py-2 text-xs font-bold' : 'h-10 w-10 justify-center'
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

            {sidebarOpen ? (
              <button
                type="button"
                onClick={() => {
                  logout();
                  void navigate('/login');
                }}
                aria-label="Log Out"
                className="group mt-2 flex w-full items-center justify-between gap-2.5 rounded-2xl border border-white/10 bg-gradient-to-r from-white/[0.07] via-white/[0.04] to-transparent p-2.5 text-left transition-all duration-200 hover:border-rose-500/50 hover:from-rose-500/20 hover:via-rose-500/10 hover:to-transparent hover:shadow-lg hover:shadow-rose-500/10"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#ADFF2F] text-[11px] font-black text-black shadow-sm transition-all duration-200 group-hover:bg-rose-500 group-hover:text-white">
                    {initials || 'JD'}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-white transition-colors group-hover:text-rose-200">
                      Log Out
                    </p>
                    <p className="truncate text-[10px] font-medium text-neutral-400 transition-colors group-hover:text-rose-300/80">
                      {user.email || displayName}
                    </p>
                  </div>
                </div>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-rose-500/15 text-rose-400 transition-all duration-200 group-hover:translate-x-0.5 group-hover:bg-rose-500 group-hover:text-white">
                  <LogOut className="h-3.5 w-3.5" />
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  logout();
                  void navigate('/login');
                }}
                title="Log Out"
                aria-label="Log Out"
                className="group mt-1.5 flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-rose-500/10 text-rose-400 transition-all duration-200 hover:border-rose-500/60 hover:bg-rose-500 hover:text-white hover:shadow-lg hover:shadow-rose-500/25"
              >
                <LogOut className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
              </button>
            )}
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
                placeholder="Search courses, streaks, or theory..."
                className="h-9 w-full rounded-full  -neutral-200 bg-[#F6FDE8]/50 pr-4 pl-9 text-xs text-black placeholder:text-neutral-400 focus:-neutral-400 focus:bg-white focus:outline-none"
              />
            </form>

            {/* Right Actions */}
            <div className="flex items-center gap-2">
              <SiteActivityTracker />
              {/* Live Hearts Pill with Auto-Refill Countdown */}
              <button
                type="button"
                onClick={() => setEconomyModalOpen(true)}
                title="Hearts & Auto-Refill Status"
                className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-extrabold text-rose-600 transition hover:bg-rose-100"
              >
                <Heart className="h-3.5 w-3.5 fill-rose-500 text-rose-500" />
                <span>{economyWallet.hasUnlimitedHearts ? '∞' : economyWallet.hearts}</span>
                {!economyWallet.hasUnlimitedHearts &&
                  economyWallet.rawHearts < economyWallet.maxHearts &&
                  countdownSeconds > 0 && (
                    <span className="hidden rounded-md bg-white px-1.5 py-0.5 text-[10px] font-black text-rose-700 sm:inline">
                      {formatCountdownMmSs(countdownSeconds)}
                    </span>
                  )}
              </button>

              {/* Live Gems Balance Pill */}
              <button
                type="button"
                onClick={() => setEconomyModalOpen(true)}
                title="Gems & Heart Refill Shop"
                className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-extrabold text-sky-800 transition hover:bg-sky-100"
              >
                <Gem className="h-3.5 w-3.5 text-sky-600" />
                <span>{economyWallet.gems}</span>
              </button>

              <Link
                to={`/${uid}/dashboard`}
                title="Diamonds"
                className="inline-flex items-center gap-1.5 rounded-full border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-extrabold text-violet-800 transition hover:bg-violet-100"
              >
                <Diamond className="h-3.5 w-3.5 text-violet-600" />
                <span>{economyWallet.subscription?.diamonds ?? 0}</span>
              </Link>

              <Link
                to={`/${uid}/dashboard/streak`}
                title={`Today's XP: ${economyWallet.streak.todayXp} / ${economyWallet.streak.dailyGoalXp}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-lime-300 bg-[#F6FDE8] px-3 py-1.5 text-xs font-extrabold text-black transition hover:bg-[#ADFF2F]"
              >
                <Zap className="h-3.5 w-3.5 fill-[#ADFF2F] text-black" />
                <span>{economyWallet.streak.todayXp} XP</span>
              </Link>

              {/* Live Daily Flame Streak + Freeze & Daily Goal Pill */}
              <button
                type="button"
                onClick={() => setStreakModalOpen(true)}
                title="Daily Flame Streak, Calendar, Streak Freeze & Daily XP Goal"
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-extrabold transition ${
                  economyWallet.streak.completedToday
                    ? 'bg-[#ADFF2F] text-black shadow-2xs hover:bg-[#9ef01a]'
                    : 'border border-orange-200 bg-orange-50 text-orange-700 hover:bg-orange-100'
                }`}
              >
                <Flame
                  className={`h-3.5 w-3.5 ${
                    economyWallet.streak.completedToday
                      ? 'fill-[#FF7A00] text-[#FF7A00]'
                      : 'text-orange-500'
                  }`}
                />
                <span>
                  {economyWallet.streak.currentStreak}{' '}
                  {economyWallet.streak.currentStreak === 1 ? 'Day' : 'Days'}
                </span>
                {economyWallet.streak.streakFreezes > 0 && (
                  <span
                    className="hidden items-center gap-0.5 rounded-md bg-sky-500 px-1.5 py-0.5 text-[10px] font-black text-white sm:inline-flex"
                    title={`${economyWallet.streak.streakFreezes} Streak Freeze equipped`}
                  >
                    <Snowflake className="h-2.5 w-2.5" />
                    {economyWallet.streak.streakFreezes}
                  </span>
                )}
              </button>

              <div ref={notificationsRef} className="relative">
                <button
                  type="button"
                  onClick={() => setNotificationsOpen((prev) => !prev)}
                  className={`relative flex h-9 w-9 items-center justify-center rounded-full border transition ${
                    notificationsOpen
                      ? 'border-black bg-black text-[#ADFF2F]'
                      : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300 hover:bg-neutral-50'
                  }`}
                  aria-label="Notifications"
                  aria-expanded={notificationsOpen}
                  aria-haspopup="dialog"
                >
                  <Bell className="h-4 w-4" />
                  {unreadNotificationsCount > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#ADFF2F] px-1 text-[10px] font-black text-black ring-2 ring-white">
                      {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
                    </span>
                  )}
                </button>

                {notificationsOpen && (
                  <div
                    role="dialog"
                    aria-label="Notifications list"
                    className="absolute top-full right-0 z-50 mt-2.5 w-80 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-2xl shadow-black/15 sm:w-96"
                  >
                    <div className="flex items-center justify-between border-b border-neutral-100 bg-neutral-50/80 px-4 py-3">
                      <div className="flex items-center gap-2">
                        <h3 className="text-xs font-extrabold text-black">Notifications</h3>
                        {unreadNotificationsCount > 0 && (
                          <span className="rounded-full bg-[#ADFF2F] px-2 py-0.5 text-[10px] font-black text-black">
                            {unreadNotificationsCount} new
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {unreadNotificationsCount > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              void markAllServerNotificationsRead(
                                visibleNotifications.filter((n) => !n.isRead).map((n) => n.id),
                              )
                            }
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-neutral-600 transition hover:text-black"
                          >
                            <CheckCheck className="h-3.5 w-3.5" />
                            <span>Mark read</span>
                          </button>
                        )}
                        {visibleNotifications.some((n) => n.dismissible) && (
                          <button
                            type="button"
                            onClick={() =>
                              void clearAllServerNotifications(
                                visibleNotifications.filter((n) => n.dismissible).map((n) => n.id),
                              )
                            }
                            className="text-[11px] font-bold text-neutral-500 transition hover:text-rose-600"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    </div>

                    {!notificationsFeed.enabled || !notificationsFeed.channels.navbarDropdown ? (
                      <div className="px-5 py-8 text-center">
                        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-neutral-100 text-neutral-500">
                          <Bell className="h-4 w-4" />
                        </div>
                        <p className="mt-2.5 text-xs font-extrabold text-black">
                          Notifications Paused
                        </p>
                        <p className="mt-1 text-[11px] text-neutral-500">
                          Platform notifications are currently muted by the administrator.
                        </p>
                      </div>
                    ) : visibleNotifications.length === 0 ? (
                      <div className="px-5 py-8 text-center">
                        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[#F6FDE8] text-black">
                          <Bell className="h-4 w-4" />
                        </div>
                        <p className="mt-2.5 text-xs font-extrabold text-black">All caught up!</p>
                        <p className="mt-1 text-[11px] text-neutral-500">
                          You have no new notifications right now.
                        </p>
                        {notificationsFeed.dismissedCount > 0 && (
                          <button
                            type="button"
                            onClick={() => void restoreDismissedNotifications()}
                            className="mt-3 rounded-full border border-neutral-200 px-3 py-1 text-[11px] font-bold text-neutral-700 transition hover:border-black hover:text-black"
                          >
                            Show recent activity
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="max-h-96 divide-y divide-neutral-100 overflow-y-auto">
                        {visibleNotifications.map((item) => {
                          const isUnread = !item.isRead;
                          const badgeStyles = getToneBadgeClasses(item.tone);

                          return (
                            <div
                              key={item.id}
                              className={`group relative px-4 py-3 transition hover:bg-neutral-50 ${
                                isUnread ? 'bg-[#F6FDE8]/55' : 'bg-white'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleSelectNotificationItem(item)}
                                  className="min-w-0 flex-1 text-left"
                                >
                                  <div className="flex items-center gap-1.5">
                                    {isUnread && (
                                      <span className="h-2 w-2 shrink-0 rounded-full bg-black" />
                                    )}
                                    {item.pinned && <Pin className="h-3 w-3 shrink-0 text-black" />}
                                    <p className="truncate text-xs font-extrabold text-black">
                                      {item.title}
                                    </p>
                                    <span
                                      className={`ml-auto shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${badgeStyles}`}
                                    >
                                      {item.badge}
                                    </span>
                                  </div>
                                  <p className="mt-1 text-[11px] leading-relaxed text-neutral-600">
                                    {item.description}
                                  </p>
                                  <span className="mt-1.5 inline-block text-[11px] font-extrabold text-black underline decoration-[#ADFF2F] decoration-2 underline-offset-2">
                                    {item.actionLabel} →
                                  </span>
                                </button>

                                {item.dismissible && (
                                  <button
                                    type="button"
                                    onClick={() => void dismissServerNotification(item.id)}
                                    title="Dismiss notification"
                                    aria-label={`Dismiss ${item.title}`}
                                    className="rounded-md p-1 text-neutral-400 opacity-70 transition hover:bg-neutral-200/60 hover:text-black group-hover:opacity-100"
                                  >
                                    <X className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <div className="flex items-center justify-between border-t border-neutral-100 bg-neutral-50/70 px-4 py-2.5">
                      <Link
                        to={`/${uid}/dashboard/practice`}
                        onClick={() => setNotificationsOpen(false)}
                        className="text-[11px] font-extrabold text-black hover:underline"
                      >
                        Open Practice Hub
                      </Link>
                      <Link
                        to={`/${uid}/dashboard/settings`}
                        onClick={() => setNotificationsOpen(false)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-500 hover:text-black"
                      >
                        <Settings className="h-3 w-3" />
                        <span>Preferences</span>
                      </Link>
                    </div>
                  </div>
                )}
              </div>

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

          {/* Admin-Controlled Pinned Top Sticky Banners */}
          {activeTopBanners.length > 0 && (
            <div className="space-y-1.5 border-b border-neutral-100 bg-white px-4 py-2.5 sm:px-7">
              {activeTopBanners.slice(0, 2).map((banner) => (
                <div
                  key={banner.id}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-2.5 ${getToneBannerClasses(
                    banner.tone,
                  )}`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <Megaphone className="h-4 w-4 shrink-0" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-black">
                        {banner.title}{' '}
                        <span className="ml-1 font-medium opacity-85">— {banner.description}</span>
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleSelectNotificationItem(banner)}
                      className="rounded-full bg-black px-3 py-1 text-[11px] font-extrabold text-[#ADFF2F] transition hover:bg-neutral-800"
                    >
                      {banner.actionLabel}
                    </button>
                    {banner.dismissible && (
                      <button
                        type="button"
                        onClick={() => void dismissServerNotification(banner.id)}
                        aria-label={`Dismiss ${banner.title}`}
                        className="rounded-lg p-1 opacity-70 hover:bg-black/10 hover:opacity-100"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Main Content */}
          <main
            className={
              location.pathname.endsWith('/dashboard/streak')
                ? 'flex min-h-0 flex-1 overflow-hidden bg-white'
                : 'flex-1 overflow-y-auto bg-[#FAFAFA] p-4 sm:p-7'
            }
          >
            <Outlet />
          </main>
        </div>
      </div>

      <HeartsGemShopModal
        open={economyModalOpen}
        mode="shop"
        wallet={economyWallet}
        countdownSeconds={countdownSeconds}
        uid={uid}
        returnToPath={location.pathname}
        onWalletUpdated={applyWallet}
        onClose={() => setEconomyModalOpen(false)}
      />

      <StreakCalendarModal
        open={streakModalOpen}
        wallet={economyWallet}
        uid={uid}
        onWalletUpdated={applyWallet}
        onClose={() => setStreakModalOpen(false)}
      />

      <KnowmiliStudyChatbot />
      <div className="px-4 pb-6 sm:px-6">
        <DirectMarketingBanner pageKey="user_dashboard" />
      </div>
    </div>
  );
}
