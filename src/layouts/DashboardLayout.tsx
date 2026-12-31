import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  ChevronRight,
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
  Plus,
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
import '@/styles/studioWorkspaceTheme.css';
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
import { GlobalSpotlightSearch } from '@/features/explore/GlobalSpotlightSearch';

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
  const [spotlightOpen, setSpotlightOpen] = useState(false);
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
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSpotlightOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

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

  const uid = user?.id ?? 'user';

  const navGroups = useMemo(
    () => [
      {
        title: 'WORKSPACE',
        items: [
          { label: 'Dashboard', to: `/${uid}/dashboard`, Icon: LayoutDashboard, end: true },
          { label: 'My Courses', to: `/${uid}/dashboard/courses`, Icon: GraduationCap },
          { label: 'Games Store', to: `/${uid}/dashboard/games-store`, Icon: Gamepad2 },
          { label: 'Learning Guide', to: `/${uid}/dashboard/guide`, Icon: BookOpen },
        ],
      },
      {
        title: 'COACHING',
        items: [
          { label: 'Find a Teacher', to: `/${uid}/dashboard/find-teacher`, Icon: UserCheck },
          { label: 'My Teachers', to: `/${uid}/dashboard/my-teachers`, Icon: Users },
        ],
      },
      {
        title: 'STUDY & PROGRESS',
        items: [
          { label: 'Theory Library', to: `/${uid}/dashboard/theory`, Icon: Layers },
          ...(hasUserCourseVocab
            ? [{ label: 'Vocabulary', to: `/${uid}/dashboard/vocabulary`, Icon: Languages }]
            : []),
          ...(hasUserCourseKanji
            ? [{ label: 'Kanji Bank', to: `/${uid}/dashboard/kanji`, Icon: PenTool }]
            : []),
          { label: 'Streak Calendar', to: `/${uid}/dashboard/streak`, Icon: CalendarDays },
          { label: 'Leaderboards', to: `/${uid}/dashboard/leaderboards`, Icon: Trophy },
          { label: 'Progress', to: `/${uid}/dashboard/progress`, Icon: BarChart3 },
          { label: 'Bookmarks', to: `/${uid}/dashboard/bookmarks`, Icon: Bookmark },
          { label: 'Shop', to: `/${uid}/dashboard/shop`, Icon: ShoppingBag },
        ],
      },
      {
        title: 'ACCOUNT',
        items: [
          { label: 'Settings', to: `/${uid}/dashboard/settings`, Icon: Settings },
          { label: 'Help & Support', to: `/${uid}/dashboard/help`, Icon: HelpCircle },
        ],
      },
    ],
    [uid, hasUserCourseVocab, hasUserCourseKanji],
  );

  const railGroups = useMemo(
    () => [
      { id: 'WORKSPACE', label: 'Workspace', Icon: LayoutDashboard, to: `/${uid}/dashboard` },
      { id: 'COACHING', label: 'Coaching', Icon: Users, to: `/${uid}/dashboard/my-teachers` },
      {
        id: 'STUDY & PROGRESS',
        label: 'Study & Progress',
        Icon: Layers,
        to: `/${uid}/dashboard/theory`,
      },
      {
        id: 'STREAK',
        label: 'Streak Calendar',
        Icon: CalendarDays,
        to: `/${uid}/dashboard/streak`,
      },
      {
        id: 'REWARDS',
        label: 'Shop & Leagues',
        Icon: Trophy,
        to: `/${uid}/dashboard/leaderboards`,
      },
      { id: 'ACCOUNT', label: 'Account', Icon: Settings, to: `/${uid}/dashboard/settings` },
    ],
    [uid],
  );

  const activeRailId = useMemo(() => {
    const p = location.pathname;
    if (p.includes('/find-teacher') || p.includes('/my-teachers')) return 'COACHING';
    if (p.includes('/streak')) return 'STREAK';
    if (p.includes('/leaderboards') || p.includes('/shop')) return 'REWARDS';
    if (p.includes('/settings') || p.includes('/help')) return 'ACCOUNT';
    if (
      p.includes('/theory') ||
      p.includes('/vocabulary') ||
      p.includes('/kanji') ||
      p.includes('/progress') ||
      p.includes('/bookmarks')
    ) {
      return 'STUDY & PROGRESS';
    }
    return 'WORKSPACE';
  }, [location.pathname]);

  if (!accessToken || !user) {
    return <Navigate to={`/login?redirect=${encodeURIComponent(location.pathname)}`} replace />;
  }

  if (params.userId && params.userId !== user.id) {
    return <Navigate to={`/${user.id}/dashboard`} replace />;
  }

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

  const handleShellPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = (e.target as HTMLElement | null)?.closest?.(
      '.sw-tactile-card',
    ) as HTMLElement | null;
    if (!target) return;
    const rect = target.getBoundingClientRect();
    target.style.setProperty('--sw-mx', `${e.clientX - rect.left}px`);
    target.style.setProperty('--sw-my', `${e.clientY - rect.top}px`);
  };

  const isStreakPage = location.pathname.endsWith('/dashboard/streak');

  return (
    <div
      onPointerMove={handleShellPointerMove}
      className="studio-workspace-shell flex h-[100dvh] w-full overflow-hidden bg-[#F1F2F6] text-[#111111] antialiased"
    >
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/45 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Mobile Slide-Over Drawer (Teacher Studio Style) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col justify-between bg-[#F4F4F7] shadow-2xl transition-transform duration-200 lg:hidden ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-black/[0.06] px-4">
          <Link to="/" onClick={() => setMobileOpen(false)} className="flex items-center gap-2.5">
            <img
              src="/images/knowmili-logo.jpg.png"
              alt="Knowmili"
              className="h-9 w-9 rounded-xl object-cover shadow-xs"
            />
            <div>
              <span className="block text-[15px] font-extrabold tracking-tight text-[#111111]">
                Student Studio
              </span>
              <span className="block text-[10px] font-semibold text-neutral-500">
                Knowmili Learning
              </span>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-full p-2 text-neutral-500 hover:bg-black/5"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-4 overflow-y-auto px-3 py-3">
          {navGroups.map((group) => (
            <div key={group.title}>
              <p className="mb-1.5 px-3 text-[10px] font-bold tracking-[0.12em] text-neutral-400 uppercase">
                {group.title}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.Icon;
                  return (
                    <NavLink
                      key={item.label}
                      to={item.to}
                      end={'end' in item ? Boolean(item.end) : false}
                      onClick={() => setMobileOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center gap-2.5 rounded-2xl px-3 py-2 text-[12.5px] transition-all ${
                          isActive
                            ? 'bg-white font-bold text-[#111111] shadow-[0_2px_10px_rgba(17,17,17,0.06)]'
                            : 'font-medium text-neutral-600 hover:bg-white/60 hover:text-[#111111]'
                        }`
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0 opacity-80" />
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}

          {/* Warm Iridescent Learning Card */}
          <div className="pt-1">
            <div className="sw-assistant-card rounded-[22px] p-4 text-[#111111]">
              <p className="text-[14px] font-black leading-snug">
                Daily Streak
                <br />
                {economyWallet.streak.currentStreak} Day Flame
              </p>
              <p className="mt-1 text-[11px] font-medium leading-relaxed text-[#111111]/75">
                Hit {economyWallet.streak.dailyGoalXp} XP today to keep your momentum alive.
              </p>
              <Link
                to={`/${uid}/dashboard/practice`}
                onClick={() => setMobileOpen(false)}
                className="mt-3.5 inline-flex h-9 w-full items-center justify-between rounded-full bg-[#111111] px-4 text-[11px] font-bold text-white shadow-sm hover:bg-neutral-800"
              >
                <span>Start Practice</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </nav>

        <div className="shrink-0 border-t border-black/[0.06] px-3 py-2.5">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              logout();
              void navigate('/login');
            }}
            className="flex w-full items-center justify-between gap-2.5 rounded-2xl px-3 py-2 text-left text-xs font-bold text-rose-600 transition hover:bg-rose-50"
          >
            <span className="flex items-center gap-2.5 truncate">
              <LogOut className="h-4 w-4 shrink-0" />
              <span>Log Out</span>
            </span>
            <span className="truncate text-[10px] font-medium text-neutral-400">{displayName}</span>
          </button>
        </div>
      </aside>

      {/* Main Full-Page Shell */}
      <div className="flex h-full min-w-0 w-full overflow-hidden">
        {/* Desktop Dual-Rail Sidebar (Exact Teacher Studio Architecture) */}
        <aside
          className={`hidden h-full shrink-0 border-r border-black/[0.06] bg-[#F4F4F7] transition-all duration-300 lg:flex ${
            sidebarOpen ? 'w-[298px]' : 'w-[62px]'
          }`}
        >
          {/* Far-Left Sleek Icon Rail */}
          <div className="flex w-[62px] shrink-0 flex-col items-center justify-between border-r border-black/[0.06] bg-[#F8F8FA] py-4">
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
                {railGroups.map((rg) => {
                  const RIcon = rg.Icon;
                  const isActiveGroup = activeRailId === rg.id;
                  return (
                    <button
                      key={rg.id}
                      type="button"
                      title={rg.label}
                      aria-label={rg.label}
                      onClick={() => {
                        if (!sidebarOpen) setSidebarOpen(true);
                        void navigate(rg.to);
                      }}
                      className={`flex h-10 w-10 items-center justify-center rounded-full transition-all ${
                        isActiveGroup
                          ? 'bg-[#111111] text-white shadow-md'
                          : 'text-neutral-500 hover:bg-black/[0.05] hover:text-[#111111]'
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
                title="Notifications"
                aria-label="Notifications"
                onClick={() => setNotificationsOpen((o) => !o)}
                className="relative flex h-9 w-9 items-center justify-center rounded-full text-neutral-500 transition hover:bg-black/[0.05] hover:text-[#111111]"
              >
                <Bell className="h-[17px] w-[17px]" />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#EC4899]" />
                )}
              </button>
              <Link
                to={`/${uid}/dashboard/settings`}
                title="Settings"
                aria-label="Settings"
                className="flex h-9 w-9 items-center justify-center rounded-full text-neutral-500 transition hover:bg-black/[0.05] hover:text-[#111111]"
              >
                <Settings className="h-[17px] w-[17px]" />
              </Link>
              <Link
                to={`/${uid}/dashboard/settings`}
                title={displayName}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#111111] text-[11px] font-black text-white shadow-xs transition hover:scale-105"
              >
                {initials || 'JD'}
              </Link>
            </div>
          </div>

          {/* Inner Soft Off-White Navigation Drawer */}
          {sidebarOpen && (
            <div className="flex min-w-0 flex-1 flex-col bg-[#F4F4F7]">
              <div className="flex h-16 shrink-0 items-center justify-between px-4">
                <div>
                  <span className="block text-[15px] font-extrabold tracking-tight text-[#111111]">
                    Student Studio
                  </span>
                  <span className="block text-[10px] font-semibold text-neutral-500">
                    Knowmili Workspace
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  title="Collapse sidebar"
                  aria-label="Collapse sidebar"
                  className="rounded-full p-1.5 text-neutral-400 hover:bg-black/5 hover:text-[#111111]"
                >
                  <PanelLeftClose className="h-4 w-4" />
                </button>
              </div>

              <nav className="flex-1 space-y-4 overflow-y-auto px-3 pb-3">
                {navGroups.map((group) => (
                  <div key={group.title}>
                    <p className="mb-1.5 px-3 text-[10px] font-bold tracking-[0.12em] text-neutral-400 uppercase">
                      {group.title}
                    </p>
                    <div className="space-y-0.5">
                      {group.items.map((item) => {
                        const Icon = item.Icon;
                        return (
                          <NavLink
                            key={item.label}
                            to={item.to}
                            end={'end' in item ? Boolean(item.end) : false}
                            title={item.label}
                            className={({ isActive }) =>
                              `group flex items-center gap-2.5 rounded-2xl px-3 py-2 text-[12.5px] outline-none transition-all focus-visible:ring-2 focus-visible:ring-black/15 ${
                                isActive
                                  ? 'bg-white font-bold text-[#111111] shadow-[0_2px_10px_rgba(17,17,17,0.06)]'
                                  : 'font-medium text-neutral-600 hover:bg-white/60 hover:text-[#111111]'
                              }`
                            }
                          >
                            <Icon className="h-4 w-4 shrink-0 opacity-80" />
                            <span className="truncate">{item.label}</span>
                          </NavLink>
                        );
                      })}
                    </div>
                  </div>
                ))}

                {/* Signature Warm Iridescent Student Studio Card */}
                <div className="pt-2">
                  <div className="sw-assistant-card rounded-[22px] p-4 text-[#111111]">
                    <p className="text-[14px] font-black leading-snug">
                      Daily Streak
                      <br />
                      {economyWallet.streak.currentStreak}{' '}
                      {economyWallet.streak.currentStreak === 1 ? 'Day' : 'Days'} Active
                    </p>
                    <p className="mt-1 text-[11px] font-medium leading-relaxed text-[#111111]/75">
                      {economyWallet.streak.todayXp} / {economyWallet.streak.dailyGoalXp} XP earned
                      today. Stay sharp!
                    </p>
                    <Link
                      to={`/${uid}/dashboard/practice`}
                      className="mt-3.5 inline-flex h-9 w-full items-center justify-between rounded-full bg-[#111111] px-4 text-[11px] font-bold text-white shadow-sm transition hover:bg-neutral-800"
                    >
                      <span>Start Practice</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </nav>

              <div className="shrink-0 border-t border-black/[0.06] px-3 py-2.5">
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    void navigate('/login');
                  }}
                  aria-label="Log Out"
                  className="flex w-full items-center gap-2.5 rounded-2xl px-3 py-2 text-xs font-bold text-rose-600 transition hover:bg-rose-50"
                >
                  <LogOut className="h-4 w-4 shrink-0" />
                  <span>Log Out</span>
                </button>
              </div>
            </div>
          )}
        </aside>

        {/* Right Main Content Column */}
        <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
          {/* Top Tactile Floating-Pill Header */}
          <header className="sticky top-0 z-30 border-b border-black/[0.05] bg-[#F1F2F6]/85 px-4 py-3 backdrop-blur-md sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              {/* Left: Mobile trigger, expand button, pill view switcher & search */}
              <div className="flex min-w-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMobileOpen(true)}
                  className="shrink-0 rounded-full bg-white p-2 text-[#111111] shadow-xs lg:hidden"
                  aria-label="Open navigation"
                >
                  <Menu className="h-4 w-4" />
                </button>

                {!sidebarOpen && (
                  <button
                    type="button"
                    onClick={() => setSidebarOpen(true)}
                    title="Expand sidebar"
                    aria-label="Expand sidebar"
                    className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#111111] shadow-xs hover:bg-neutral-50 lg:inline-flex"
                  >
                    <PanelLeftOpen className="h-4 w-4" />
                  </button>
                )}

                {/* Segmented Pill Switcher (Exact Teacher Studio Topbar Style) */}
                <nav className="hidden shrink-0 items-center gap-1 rounded-full bg-black/[0.04] p-1 xl:flex">
                  {[
                    {
                      label: 'Dashboard',
                      to: `/${uid}/dashboard`,
                      Icon: LayoutDashboard,
                      end: true,
                    },
                    { label: 'Courses', to: `/${uid}/dashboard/courses`, Icon: GraduationCap },
                    { label: 'Guide', to: `/${uid}/dashboard/guide`, Icon: BookOpen },
                    { label: 'Practice', to: `/${uid}/dashboard/practice`, Icon: Gamepad2 },
                  ].map((tab) => {
                    const TIcon = tab.Icon;
                    return (
                      <NavLink
                        key={tab.label}
                        to={tab.to}
                        end={tab.end}
                        className={({ isActive }) =>
                          `inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs transition ${
                            isActive
                              ? 'bg-white font-bold text-[#111111] shadow-xs'
                              : 'font-medium text-neutral-500 hover:text-[#111111]'
                          }`
                        }
                      >
                        <TIcon className="h-3.5 w-3.5 shrink-0" />
                        <span>{tab.label}</span>
                      </NavLink>
                    );
                  })}
                </nav>

                {/* Pill Global Search (opens Liquid Glass Spotlight) */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setSpotlightOpen(true);
                  }}
                  className="relative hidden w-48 shrink-0 2xl:block"
                >
                  <Search className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
                  <input
                    type="search"
                    readOnly
                    value={searchQuery}
                    onClick={() => setSpotlightOpen(true)}
                    onFocus={() => setSpotlightOpen(true)}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search Knowmili (⌘K)..."
                    className="h-9 w-full cursor-pointer rounded-full border border-black/[0.06] bg-white pr-4 pl-9 text-xs font-medium text-[#111111] shadow-2xs placeholder:text-neutral-400 hover:border-black/20 focus:outline-none"
                  />
                </form>
                <button
                  type="button"
                  onClick={() => setSpotlightOpen(true)}
                  title="Search Knowmili (⌘K)"
                  aria-label="Search Knowmili"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#111111] shadow-2xs transition hover:bg-neutral-50 2xl:hidden"
                >
                  <Search className="h-4 w-4" />
                </button>
              </div>

              {/* Right Pill Actions & Live Economy Badges */}
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <SiteActivityTracker />

                {/* Live Hearts Pill with Auto-Refill Countdown */}
                <button
                  type="button"
                  onClick={() => setEconomyModalOpen(true)}
                  title="Hearts & Auto-Refill Status"
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-rose-200/80 bg-white px-3 text-xs font-extrabold text-rose-600 shadow-2xs transition hover:bg-rose-50"
                >
                  <Heart className="h-3.5 w-3.5 fill-rose-500 text-rose-500" />
                  <span>{economyWallet.hasUnlimitedHearts ? '∞' : economyWallet.hearts}</span>
                  {!economyWallet.hasUnlimitedHearts &&
                    economyWallet.rawHearts < economyWallet.maxHearts &&
                    countdownSeconds > 0 && (
                      <span className="hidden rounded-full bg-rose-50 px-1.5 py-0.5 text-[10px] font-black text-rose-700 sm:inline">
                        {formatCountdownMmSs(countdownSeconds)}
                      </span>
                    )}
                </button>

                {/* Live Gems Balance Pill */}
                <button
                  type="button"
                  onClick={() => setEconomyModalOpen(true)}
                  title="Gems & Heart Refill Shop"
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-sky-200/80 bg-white px-3 text-xs font-extrabold text-sky-700 shadow-2xs transition hover:bg-sky-50"
                >
                  <Gem className="h-3.5 w-3.5 text-sky-500" />
                  <span>{economyWallet.gems}</span>
                </button>

                {/* Diamonds Pill */}
                <Link
                  to={`/${uid}/dashboard`}
                  title="Diamonds"
                  className="hidden h-9 items-center gap-1.5 rounded-full border border-violet-200/80 bg-white px-3 text-xs font-extrabold text-violet-700 shadow-2xs transition hover:bg-violet-50 sm:inline-flex"
                >
                  <Diamond className="h-3.5 w-3.5 text-violet-500" />
                  <span>{economyWallet.subscription?.diamonds ?? 0}</span>
                </Link>

                {/* Today's XP Pill */}
                <Link
                  to={`/${uid}/dashboard/streak`}
                  title={`Today's XP: ${economyWallet.streak.todayXp} / ${economyWallet.streak.dailyGoalXp}`}
                  className="hidden h-9 items-center gap-1.5 rounded-full border border-emerald-200/80 bg-white px-3 text-xs font-extrabold text-emerald-700 shadow-2xs transition hover:bg-emerald-50 sm:inline-flex"
                >
                  <Zap className="h-3.5 w-3.5 fill-emerald-500 text-emerald-600" />
                  <span>{economyWallet.streak.todayXp} XP</span>
                </Link>

                {/* Live Daily Flame Streak + Freeze Pill */}
                <button
                  type="button"
                  onClick={() => setStreakModalOpen(true)}
                  title="Daily Flame Streak, Calendar, Streak Freeze & Daily XP Goal"
                  className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-extrabold shadow-2xs transition ${
                    economyWallet.streak.completedToday
                      ? 'border border-orange-200 bg-orange-50 text-orange-700 hover:bg-orange-100'
                      : 'border border-black/[0.06] bg-white text-[#111111] hover:bg-orange-50'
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
                      className="hidden items-center gap-0.5 rounded-full bg-sky-500 px-1.5 py-0.5 text-[10px] font-black text-white sm:inline-flex"
                      title={`${economyWallet.streak.streakFreezes} Streak Freeze equipped`}
                    >
                      <Snowflake className="h-2.5 w-2.5" />
                      {economyWallet.streak.streakFreezes}
                    </span>
                  )}
                </button>

                {/* Notifications Pill & Popover */}
                <div ref={notificationsRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setNotificationsOpen((prev) => !prev)}
                    className={`relative flex h-9 w-9 items-center justify-center rounded-full shadow-2xs transition ${
                      notificationsOpen
                        ? 'bg-[#111111] text-white'
                        : 'bg-white text-[#111111] hover:bg-neutral-50'
                    }`}
                    aria-label="Notifications"
                    aria-expanded={notificationsOpen}
                    aria-haspopup="dialog"
                  >
                    <Bell className="h-4 w-4" />
                    {unreadNotificationsCount > 0 && (
                      <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#EC4899] px-1 text-[9px] font-black text-white ring-2 ring-[#F1F2F6]">
                        {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
                      </span>
                    )}
                  </button>

                  {notificationsOpen && (
                    <div
                      role="dialog"
                      aria-label="Notifications list"
                      className="absolute top-full right-0 z-50 mt-2.5 w-80 overflow-hidden rounded-[22px] border border-black/[0.08] bg-white shadow-2xl shadow-black/15 sm:w-96"
                    >
                      <div className="flex items-center justify-between border-b border-black/[0.06] bg-[#F8F8FA] px-4 py-3">
                        <div className="flex items-center gap-2">
                          <h3 className="text-xs font-extrabold text-[#111111]">Notifications</h3>
                          {unreadNotificationsCount > 0 && (
                            <span className="rounded-full bg-[#111111] px-2 py-0.5 text-[10px] font-black text-white">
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
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-neutral-600 transition hover:text-[#111111]"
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
                                  visibleNotifications
                                    .filter((n) => n.dismissible)
                                    .map((n) => n.id),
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
                          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[#F1F2F6] text-neutral-500">
                            <Bell className="h-4 w-4" />
                          </div>
                          <p className="mt-2.5 text-xs font-extrabold text-[#111111]">
                            Notifications Paused
                          </p>
                          <p className="mt-1 text-[11px] text-neutral-500">
                            Platform notifications are currently muted by the administrator.
                          </p>
                        </div>
                      ) : visibleNotifications.length === 0 ? (
                        <div className="px-5 py-8 text-center">
                          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[#F1F2F6] text-[#111111]">
                            <Bell className="h-4 w-4" />
                          </div>
                          <p className="mt-2.5 text-xs font-extrabold text-[#111111]">
                            All caught up!
                          </p>
                          <p className="mt-1 text-[11px] text-neutral-500">
                            You have no new notifications right now.
                          </p>
                          {notificationsFeed.dismissedCount > 0 && (
                            <button
                              type="button"
                              onClick={() => void restoreDismissedNotifications()}
                              className="mt-3 rounded-full border border-black/10 px-3 py-1 text-[11px] font-bold text-neutral-700 transition hover:border-[#111111] hover:text-[#111111]"
                            >
                              Show recent activity
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="max-h-96 divide-y divide-black/[0.05] overflow-y-auto">
                          {visibleNotifications.map((item) => {
                            const isUnread = !item.isRead;
                            const badgeStyles = getToneBadgeClasses(item.tone);

                            return (
                              <div
                                key={item.id}
                                className={`group relative px-4 py-3 transition hover:bg-[#F8F8FA] ${
                                  isUnread ? 'bg-[#F4F4F7]/70' : 'bg-white'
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
                                        <span className="h-2 w-2 shrink-0 rounded-full bg-[#7C3AED]" />
                                      )}
                                      {item.pinned && (
                                        <Pin className="h-3 w-3 shrink-0 text-[#111111]" />
                                      )}
                                      <p className="truncate text-xs font-extrabold text-[#111111]">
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
                                    <span className="mt-1.5 inline-block text-[11px] font-extrabold text-[#111111] underline decoration-violet-400 decoration-2 underline-offset-2">
                                      {item.actionLabel} →
                                    </span>
                                  </button>

                                  {item.dismissible && (
                                    <button
                                      type="button"
                                      onClick={() => void dismissServerNotification(item.id)}
                                      title="Dismiss notification"
                                      aria-label={`Dismiss ${item.title}`}
                                      className="rounded-md p-1 text-neutral-400 opacity-70 transition hover:bg-black/5 hover:text-[#111111] group-hover:opacity-100"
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

                      <div className="flex items-center justify-between border-t border-black/[0.06] bg-[#F8F8FA] px-4 py-2.5">
                        <Link
                          to={`/${uid}/dashboard/practice`}
                          onClick={() => setNotificationsOpen(false)}
                          className="text-[11px] font-extrabold text-[#111111] hover:underline"
                        >
                          Open Practice Hub
                        </Link>
                        <Link
                          to={`/${uid}/dashboard/settings`}
                          onClick={() => setNotificationsOpen(false)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-500 hover:text-[#111111]"
                        >
                          <Settings className="h-3 w-3" />
                          <span>Preferences</span>
                        </Link>
                      </div>
                    </div>
                  )}
                </div>

                {/* Matte Black Pill CTA */}
                <Link
                  to={`/${uid}/dashboard/courses`}
                  className="hidden h-9 items-center gap-1.5 rounded-full bg-[#111111] px-4 text-xs font-bold text-white shadow-sm transition hover:bg-neutral-800 sm:inline-flex"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Start Practice</span>
                </Link>

                {/* Profile Avatar Pill */}
                <Link
                  to={`/${uid}/dashboard/settings`}
                  className="flex items-center gap-2 rounded-full border border-black/[0.06] bg-white py-1 pr-2.5 pl-1 shadow-2xs transition hover:border-black/15"
                  title={displayName}
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#111111] text-[11px] font-black text-white">
                    {initials || 'JD'}
                  </span>
                  <span className="hidden max-w-[96px] truncate text-xs font-extrabold text-[#111111] sm:inline">
                    {displayName.split(' ')[0]}
                  </span>
                </Link>
              </div>
            </div>
          </header>

          {/* Admin-Controlled Pinned Top Sticky Banners */}
          {activeTopBanners.length > 0 && (
            <div className="space-y-1.5 border-b border-black/[0.05] bg-[#F1F2F6] px-4 py-2.5 sm:px-6">
              {activeTopBanners.slice(0, 2).map((banner) => (
                <div
                  key={banner.id}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-[20px] border px-4 py-2.5 shadow-2xs ${getToneBannerClasses(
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
                      className="rounded-full bg-[#111111] px-3 py-1 text-[11px] font-extrabold text-white transition hover:bg-neutral-800"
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

          {/* Main Content with Smooth Page Entrance */}
          <main
            className={
              isStreakPage
                ? 'flex min-h-0 min-w-0 w-full flex-1 overflow-y-auto bg-[#F1F2F6] lg:overflow-hidden'
                : 'min-w-0 w-full flex-1 overflow-y-auto bg-[#F1F2F6] p-4 sm:p-6 lg:p-7'
            }
          >
            <div
              key={location.pathname}
              className={
                isStreakPage
                  ? 'flex min-h-full min-w-0 w-full flex-1 lg:h-full lg:min-h-0 lg:overflow-hidden'
                  : 'sw-page-enter min-w-0'
              }
            >
              <Outlet />
              {!isStreakPage && (
                <div className="pt-6">
                  <DirectMarketingBanner pageKey="user_dashboard" />
                </div>
              )}
            </div>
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

      <GlobalSpotlightSearch open={spotlightOpen} onClose={() => setSpotlightOpen(false)} />
      <KnowmiliStudyChatbot />
    </div>
  );
}
