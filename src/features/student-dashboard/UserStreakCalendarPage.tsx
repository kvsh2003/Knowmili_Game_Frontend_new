import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import {
  Activity,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock3,
  Flame,
  Gem,
  Gift,
  Plus,
  Search,
  SlidersHorizontal,
  Snowflake,
  Target,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { loadSiteActivity, type SiteActivityReport } from '@/features/activity/siteActivity';
import { DailyPracticeRewardsCard } from '@/features/economy/DailyPracticeRewardsCard';
import {
  DAILY_GOAL_TIERS,
  buyEconomyHearts,
  updateEconomyDailyGoal,
  useEconomyWallet,
  type DailyGoalTierKey,
} from '@/features/economy/economyShared';
import { formatStudyTime } from '@/features/courses/studyTime';
import { useAuthStore } from '@/stores/auth.store';
import {
  CALENDAR_META,
  addDays,
  buildCalendarEvents,
  dayKeyFromDate,
  eventsForDay,
  formatClock,
  formatHourLabel,
  layoutTimedEvents,
  minutesFromMidnight,
  startOfDay,
  startOfWeek,
  timezoneLabel,
  type CalendarEvent,
  type CalendarId,
} from '@/features/student-dashboard/streakCalendarEvents';

type CalendarView = 'day' | 'week' | 'month' | 'schedule';

const WEEKDAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] as const;
const WEEKDAYS_SHORT = ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as const;
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;
const HOUR_HEIGHT = 64;
const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
const ALL_CALENDARS = Object.keys(CALENDAR_META) as CalendarId[];

function sameDay(a: Date, b: Date) {
  return dayKeyFromDate(a) === dayKeyFromDate(b);
}

function monthCells(year: number, month: number) {
  const first = new Date(year, month, 1);
  const start = startOfWeek(first);
  return Array.from({ length: 42 }, (_, index) => addDays(start, index));
}

export function UserStreakCalendarPage() {
  const user = useAuthStore((state) => state.user);
  const uid = user?.id ?? '';
  const { wallet, applyWallet } = useEconomyWallet(uid);
  const [report, setReport] = useState<SiteActivityReport | null>(null);
  const [view, setView] = useState<CalendarView>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'day' : 'week',
  );
  const [cursor, setCursor] = useState(() => startOfDay(new Date()));
  const [miniMonth, setMiniMonth] = useState(() => new Date().getMonth());
  const [miniYear, setMiniYear] = useState(() => new Date().getFullYear());
  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  );
  const [rewardsExpanded, setRewardsExpanded] = useState(true);
  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [visible, setVisible] = useState<Record<CalendarId, boolean>>({
    streak: true,
    study: true,
    questions: true,
    logins: true,
    goals: true,
    freeze: true,
  });
  const [selected, setSelected] = useState<CalendarEvent | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [now, setNow] = useState(() => new Date());
  const gridRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    void loadSiteActivity(uid).then((next) => {
      if (!cancelled) setReport(next);
    });
    return () => {
      cancelled = true;
    };
  }, [uid]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (view !== 'week' && view !== 'day') return;
    const node = gridRef.current;
    if (!node) return;
    const hour = Math.max(0, now.getHours() - 2);
    node.scrollTop = hour * HOUR_HEIGHT;
  }, [view, cursor, now]);

  const events = useMemo(() => buildCalendarEvents(wallet, report), [wallet, report]);

  const channelCounts = useMemo(() => {
    const counts: Record<CalendarId, number> = {
      streak: 0,
      study: 0,
      questions: 0,
      logins: 0,
      goals: 0,
      freeze: 0,
    };
    for (const ev of events) {
      counts[ev.calendarId] = (counts[ev.calendarId] ?? 0) + 1;
    }
    return counts;
  }, [events]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return events.filter((event) => {
      if (!visible[event.calendarId]) return false;
      if (!query) return true;
      return `${event.title} ${event.detail} ${event.dayKey}`.toLowerCase().includes(query);
    });
  }, [events, search, visible]);

  const eventDaySet = useMemo(() => new Set(filtered.map((event) => event.dayKey)), [filtered]);

  const weekStart = startOfWeek(cursor);
  const weekDays = Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
  const todayKey = dayKeyFromDate(now);
  const title =
    view === 'day'
      ? cursor.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
      : `${MONTHS[cursor.getMonth()]} ${cursor.getFullYear()}`;

  const goToday = () => {
    const today = startOfDay(new Date());
    setCursor(today);
    setMiniMonth(today.getMonth());
    setMiniYear(today.getFullYear());
  };

  const shift = (direction: -1 | 1) => {
    const next =
      view === 'month' || view === 'schedule'
        ? new Date(cursor.getFullYear(), cursor.getMonth() + direction, 1)
        : addDays(cursor, view === 'week' ? direction * 7 : direction);
    setCursor(startOfDay(next));
    setMiniMonth(next.getMonth());
    setMiniYear(next.getFullYear());
  };

  const openDay = (date: Date) => {
    setCursor(startOfDay(date));
    setView('day');
    setMiniMonth(date.getMonth());
    setMiniYear(date.getFullYear());
  };

  const handleEquipFreeze = async () => {
    if (!uid) return;
    setBusy(true);
    setFeedback('');
    try {
      const updated = await buyEconomyHearts(uid, 'STREAK_FREEZE');
      applyWallet(updated);
      setFeedback(`Streak Freeze equipped (${updated.streak.streakFreezes}/${updated.streak.maxStreakFreezes}).`);
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Unable to equip Streak Freeze.');
    } finally {
      setBusy(false);
    }
  };

  const handleSelectDailyGoal = async (tier: DailyGoalTierKey, xp: number) => {
    if (!uid) return;
    setBusy(true);
    setFeedback('');
    try {
      const updated = await updateEconomyDailyGoal(uid, tier, xp);
      applyWallet(updated);
      setFeedback(`Daily XP goal updated to ${tier} (${xp} XP).`);
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Unable to update the daily goal.');
    } finally {
      setBusy(false);
    }
  };

  const selectedDay = report?.days.find((day) => day.day === (selected?.dayKey ?? dayKeyFromDate(cursor)));
  const goalPct = Math.min(
    100,
    Math.round((wallet.streak.todayXp / Math.max(1, wallet.streak.dailyGoalXp)) * 100),
  );
  const activeChannelsCount = ALL_CALENDARS.filter((id) => visible[id]).length;

  return (
    <div className="flex min-h-full w-full flex-col gap-3 bg-[#F1F2F6] p-2.5 text-[#111111] sm:p-4 lg:h-full lg:min-h-0 lg:p-4">
      {/* Top Studio Streak Telemetry + Collapsible 10-Day Rewards */}
      <div className="shrink-0 space-y-2.5">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="sw-tactile-card flex items-center gap-2.5 rounded-2xl border border-black/[0.06] bg-white px-3.5 py-2.5 shadow-xs">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-[#F4511E]">
              <Flame className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[10px] font-bold tracking-wider text-neutral-400 uppercase">
                Streak
              </p>
              <p className="truncate text-sm font-black text-[#111111]">
                {wallet.streak.currentStreak}d{' '}
                <span className="text-[11px] font-semibold text-neutral-400">
                  · Best {wallet.streak.longestStreak}d
                </span>
              </p>
            </div>
          </div>

          <div className="sw-tactile-card flex items-center gap-2.5 rounded-2xl border border-black/[0.06] bg-white px-3.5 py-2.5 shadow-xs">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Zap className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1">
                <p className="truncate text-[10px] font-bold tracking-wider text-neutral-400 uppercase">
                  Daily XP
                </p>
                <span className="text-[10px] font-black text-emerald-600">{goalPct}%</span>
              </div>
              <p className="truncate text-sm font-black text-[#111111]">
                {wallet.streak.todayXp}/{wallet.streak.dailyGoalXp} XP
              </p>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-neutral-100">
                <div
                  className="h-full rounded-full bg-[#33B679] transition-all duration-300"
                  style={{ width: `${goalPct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="sw-tactile-card flex items-center gap-2.5 rounded-2xl border border-black/[0.06] bg-white px-3.5 py-2.5 shadow-xs">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-[#039BE5]">
              <Snowflake className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[10px] font-bold tracking-wider text-neutral-400 uppercase">
                Freezes
              </p>
              <p className="truncate text-sm font-black text-[#111111]">
                {wallet.streak.streakFreezes}/{wallet.streak.maxStreakFreezes}{' '}
                <span className="text-[11px] font-semibold text-neutral-400">equipped</span>
              </p>
            </div>
          </div>

          <div className="sw-tactile-card flex items-center justify-between gap-2 rounded-2xl border border-black/[0.06] bg-white px-3.5 py-2.5 shadow-xs">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <Activity className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[10px] font-bold tracking-wider text-neutral-400 uppercase">
                  Active Time
                </p>
                <p className="truncate text-sm font-black text-[#111111]">
                  {formatStudyTime(report?.totalActiveMs ?? 0)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setRewardsExpanded((prev) => !prev)}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-black/[0.07] bg-[#F8F8FA] text-neutral-600 transition hover:bg-[#111111] hover:text-white"
              title={rewardsExpanded ? 'Hide 10-Day Rewards' : 'Show 10-Day Rewards'}
              aria-label={rewardsExpanded ? 'Hide 10-Day Rewards' : 'Show 10-Day Rewards'}
            >
              {rewardsExpanded ? <ChevronUp className="h-4 w-4" /> : <Gift className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {rewardsExpanded && (
          <div className="transition-all">
            <DailyPracticeRewardsCard userId={uid} />
          </div>
        )}
      </div>

      {/* Main Tactile Calendar Card */}
      <div className="flex min-h-[600px] flex-1 flex-col overflow-hidden rounded-3xl border border-black/[0.06] bg-white shadow-sm lg:min-h-0">
        {/* Sleek Responsive Toolbar */}
        <header className="flex shrink-0 flex-col gap-2.5 border-b border-black/[0.06] bg-white px-3 py-3 sm:px-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Left controls */}
            <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setSidebarOpen((open) => !open)}
                className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition ${
                  sidebarOpen
                    ? 'border-[#111111] bg-[#111111] text-white'
                    : 'border-black/[0.08] bg-[#F8F8FA] text-[#111111] hover:bg-black/[0.05]'
                }`}
                aria-label="Toggle calendar filters and mini month"
                title="Filters & Mini Calendar"
              >
                <SlidersHorizontal className="h-4 w-4" />
                {activeChannelsCount < ALL_CALENDARS.length && (
                  <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#3B82F6] text-[9px] font-black text-white">
                    {activeChannelsCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={goToday}
                className="rounded-xl border border-black/[0.08] bg-[#F8F8FA] px-3 py-1.5 text-xs font-extrabold text-[#111111] transition hover:bg-[#111111] hover:text-white"
              >
                Today
              </button>

              <div className="flex items-center rounded-xl border border-black/[0.08] bg-[#F8F8FA] p-0.5">
                <button
                  type="button"
                  onClick={() => shift(-1)}
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-neutral-600 transition hover:bg-white hover:text-[#111111]"
                  aria-label="Previous"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => shift(1)}
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-neutral-600 transition hover:bg-white hover:text-[#111111]"
                  aria-label="Next"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <h1 className="min-w-0 truncate pl-1 text-base font-black tracking-tight text-[#111111] sm:text-lg">
                {title}
              </h1>
            </div>

            {/* Right controls */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              {searchOpen ? (
                <label className="flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-[#F4F5F7] px-3 py-1.5">
                  <Search className="h-3.5 w-3.5 text-neutral-500" />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search activities..."
                    className="w-28 bg-transparent text-xs font-medium text-[#111111] outline-none sm:w-44"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setSearchOpen(false);
                    }}
                    className="text-neutral-400 hover:text-[#111111]"
                    aria-label="Close search"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </label>
              ) : (
                <button
                  type="button"
                  onClick={() => setSearchOpen(true)}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-black/[0.08] bg-[#F8F8FA] text-neutral-600 transition hover:bg-black/[0.05] hover:text-[#111111]"
                  aria-label="Search activities"
                >
                  <Search className="h-4 w-4" />
                </button>
              )}

              {/* Segmented View Switcher (Desktop/Tablet) */}
              <div className="hidden items-center rounded-full bg-[#F1F2F6] p-1 sm:flex">
                {(
                  [
                    { id: 'day', label: 'Day' },
                    { id: 'week', label: 'Week' },
                    { id: 'month', label: 'Month' },
                    { id: 'schedule', label: 'Agenda' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setView(item.id)}
                    className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                      view === item.id
                        ? 'bg-[#111111] text-white shadow-xs'
                        : 'text-neutral-600 hover:text-[#111111]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#111111] px-3.5 py-2 text-xs font-extrabold text-white shadow-xs transition hover:bg-neutral-800"
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Study Plan</span>
                <span className="sm:hidden">Plan</span>
              </button>
            </div>
          </div>

          {/* Mobile View Switcher + Quick 7-Day Tappable Date Strip */}
          <div className="flex flex-col gap-2 sm:hidden">
            <div className="grid grid-cols-4 gap-1 rounded-2xl bg-[#F1F2F6] p-1">
              {(
                [
                  { id: 'day', label: 'Day' },
                  { id: 'week', label: 'Week' },
                  { id: 'month', label: 'Month' },
                  { id: 'schedule', label: 'Agenda' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  className={`rounded-xl py-1.5 text-[11px] font-extrabold transition ${
                    view === item.id
                      ? 'bg-[#111111] text-white shadow-xs'
                      : 'text-neutral-600'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {view === 'day' && (
              <div className="grid grid-cols-7 gap-1">
                {weekDays.map((day) => {
                  const key = dayKeyFromDate(day);
                  const isSelected = sameDay(day, cursor);
                  const isToday = key === todayKey;
                  const hasEv = eventDaySet.has(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setCursor(startOfDay(day));
                        setMiniMonth(day.getMonth());
                        setMiniYear(day.getFullYear());
                      }}
                      className={`flex flex-col items-center rounded-2xl py-1.5 transition ${
                        isSelected
                          ? 'bg-[#111111] text-white shadow-xs'
                          : isToday
                            ? 'bg-blue-50 text-[#1A73E8]'
                            : 'bg-[#F8F8FA] text-neutral-700'
                      }`}
                    >
                      <span className="text-[9px] font-bold opacity-75">
                        {WEEKDAYS_SHORT[day.getDay()]}
                      </span>
                      <span className="mt-0.5 text-xs font-black">{day.getDate()}</span>
                      <span
                        className={`mt-0.5 h-1 w-1 rounded-full ${
                          hasEv
                            ? isSelected
                              ? 'bg-[#73ED8F]'
                              : 'bg-[#3B82F6]'
                            : 'bg-transparent'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </header>

        {/* Body: Sidebar Drawer + Calendar Grid + Event Inspector */}
        <div className="relative flex min-h-0 flex-1 overflow-hidden">
          {sidebarOpen && (
            <>
              <div
                className="fixed inset-0 z-30 bg-black/35 backdrop-blur-[1px] lg:hidden"
                onClick={() => setSidebarOpen(false)}
              />
              <aside className="fixed inset-y-0 left-0 z-40 flex w-[280px] shrink-0 flex-col overflow-y-auto border-r border-black/[0.06] bg-[#FAFAFC] p-4 shadow-2xl lg:static lg:z-auto lg:shadow-none">
                <div className="mb-4 flex items-center justify-between lg:hidden">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#111111] text-white">
                      <CalendarDays className="h-4 w-4" />
                    </span>
                    <span className="text-sm font-black text-[#111111]">Calendar Filters</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSidebarOpen(false)}
                    className="rounded-full p-1.5 text-neutral-500 hover:bg-black/5"
                    aria-label="Close sidebar"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setCreateOpen(true);
                    if (window.innerWidth < 1024) setSidebarOpen(false);
                  }}
                  className="mb-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#111111] px-4 py-3 text-xs font-extrabold text-white shadow-sm transition hover:bg-neutral-800"
                >
                  <Plus className="h-4 w-4 text-[#73ED8F]" />
                  Daily Study Plan & Freeze
                </button>

                <div className="rounded-2xl border border-black/[0.06] bg-white p-3 shadow-2xs">
                  <MiniMonth
                    year={miniYear}
                    month={miniMonth}
                    cursor={cursor}
                    todayKey={todayKey}
                    eventDays={eventDaySet}
                    onPrev={() => {
                      const next = new Date(miniYear, miniMonth - 1, 1);
                      setMiniYear(next.getFullYear());
                      setMiniMonth(next.getMonth());
                    }}
                    onNext={() => {
                      const next = new Date(miniYear, miniMonth + 1, 1);
                      setMiniYear(next.getFullYear());
                      setMiniMonth(next.getMonth());
                    }}
                    onSelect={(date) => {
                      setCursor(startOfDay(date));
                      setMiniMonth(date.getMonth());
                      setMiniYear(date.getFullYear());
                      if (window.innerWidth < 1024) setSidebarOpen(false);
                    }}
                  />
                </div>

                <div className="mt-4 rounded-2xl border border-black/[0.06] bg-white p-3 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-black tracking-wider text-neutral-400 uppercase">
                      My Calendars
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        const allOn = activeChannelsCount === ALL_CALENDARS.length;
                        setVisible({
                          streak: !allOn,
                          study: !allOn,
                          questions: !allOn,
                          logins: !allOn,
                          goals: !allOn,
                          freeze: !allOn,
                        });
                      }}
                      className="text-[10px] font-bold text-[#3B82F6] hover:underline"
                    >
                      {activeChannelsCount === ALL_CALENDARS.length ? 'Hide all' : 'Show all'}
                    </button>
                  </div>
                  <div className="mt-2.5 space-y-1">
                    {ALL_CALENDARS.map((id) => (
                      <label
                        key={id}
                        className="flex cursor-pointer items-center justify-between gap-2 rounded-xl px-2 py-1.5 text-xs font-semibold text-neutral-700 transition hover:bg-[#F4F5F7]"
                      >
                        <span className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={visible[id]}
                            onChange={() =>
                              setVisible((current) => ({ ...current, [id]: !current[id] }))
                            }
                            className="sr-only"
                          />
                          <span
                            className="flex h-4 w-4 items-center justify-center rounded-md transition"
                            style={{
                              backgroundColor: visible[id] ? CALENDAR_META[id].color : '#fff',
                              border: `2px solid ${CALENDAR_META[id].color}`,
                            }}
                          >
                            {visible[id] && <Check className="h-3 w-3 text-white" />}
                          </span>
                          <span>{CALENDAR_META[id].label}</span>
                        </span>
                        <span className="rounded-full bg-[#F1F2F6] px-2 py-0.5 text-[10px] font-bold text-neutral-500">
                          {channelCounts[id] ?? 0}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="mt-4 rounded-2xl border border-black/[0.06] bg-white p-3.5 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <p className="flex items-center gap-1.5 text-xs font-black text-[#111111]">
                      <Flame className="h-4 w-4 text-[#F4511E]" />
                      {wallet.streak.currentStreak} day streak
                    </p>
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-extrabold text-amber-700">
                      <Trophy className="h-3 w-3" />
                      Best {wallet.streak.longestStreak}d
                    </span>
                  </div>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#F1F2F6]">
                    <div
                      className="h-full rounded-full bg-[#33B679] transition-all duration-300"
                      style={{ width: `${goalPct}%` }}
                    />
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11px] font-semibold text-neutral-500">
                    <span>
                      Today {wallet.streak.todayXp} / {wallet.streak.dailyGoalXp} XP
                    </span>
                    <span className="font-black text-[#111111]">{goalPct}%</span>
                  </div>
                  <p className="mt-2 border-t border-black/[0.05] pt-2 text-[11px] font-semibold text-neutral-500">
                    Website time: <strong className="text-[#111111]">{formatStudyTime(report?.totalActiveMs ?? 0)}</strong>
                  </p>
                </div>
              </aside>
            </>
          )}

          {/* Main Calendar Content Area */}
          <section className="flex min-h-0 min-w-0 flex-1 flex-col bg-white">
            {view === 'week' || view === 'day' ? (
              <TimeGrid
                days={view === 'day' ? [cursor] : weekDays}
                events={filtered}
                now={now}
                todayKey={todayKey}
                gridRef={gridRef}
                onSelect={setSelected}
                onOpenDay={openDay}
              />
            ) : view === 'month' ? (
              <MonthGrid
                cursor={cursor}
                events={filtered}
                todayKey={todayKey}
                onSelect={setSelected}
                onOpenDay={openDay}
              />
            ) : (
              <ScheduleList events={filtered} onSelect={setSelected} />
            )}
          </section>

          {/* Desktop Event Details Inspector */}
          {selected && (
            <aside className="hidden w-80 shrink-0 flex-col overflow-y-auto border-l border-black/[0.06] bg-[#FAFAFC] p-4 xl:flex">
              <EventDetailsContent
                selected={selected}
                selectedDay={selectedDay}
                dailyXpByDate={wallet.streak.dailyXpByDate}
                onClose={() => setSelected(null)}
              />
            </aside>
          )}
        </div>
      </div>

      {/* Mobile / Tablet Event Details Bottom Sheet */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-4 xl:hidden"
          onClick={() => setSelected(null)}
        >
          <div
            className="max-h-[82vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:max-w-md sm:rounded-3xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-neutral-200 sm:hidden" />
            <EventDetailsContent
              selected={selected}
              selectedDay={selectedDay}
              dailyXpByDate={wallet.streak.dailyXpByDate}
              onClose={() => setSelected(null)}
            />
          </div>
        </div>
      )}

      {/* Daily Study Plan & Streak Freeze Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
          onClick={() => setCreateOpen(false)}
        >
          <div
            className="max-h-[88vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:max-w-lg sm:rounded-3xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-neutral-200 sm:hidden" />
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-black tracking-widest text-neutral-400 uppercase">
                  Knowmili Study Settings
                </p>
                <h2 className="text-lg font-black text-[#111111]">Daily Study Plan</h2>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F1F2F6] text-neutral-600 transition hover:bg-[#111111] hover:text-white"
                aria-label="Close study plan modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {feedback && (
              <p className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-800">
                {feedback}
              </p>
            )}

            <div className="mt-4 rounded-2xl border border-black/[0.07] bg-[#FAFAFC] p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="flex items-center gap-2 text-sm font-black text-[#111111]">
                    <Snowflake className="h-4 w-4 text-[#039BE5]" />
                    Streak Freeze ({wallet.streak.streakFreezes}/{wallet.streak.maxStreakFreezes})
                  </p>
                  <p className="mt-1 text-xs font-medium text-neutral-500">
                    Protects your active streak automatically if you miss a study day.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={busy || wallet.streak.streakFreezes >= wallet.streak.maxStreakFreezes}
                onClick={() => void handleEquipFreeze()}
                className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#111111] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-neutral-800 disabled:opacity-45"
              >
                <Gem className="h-3.5 w-3.5 text-[#73ED8F]" />
                {wallet.streak.streakFreezes >= wallet.streak.maxStreakFreezes
                  ? 'Max Freezes Equipped'
                  : 'Equip Streak Freeze'}
              </button>
            </div>

            <div className="mt-4">
              <p className="flex items-center gap-2 text-sm font-black text-[#111111]">
                <Target className="h-4 w-4 text-[#33B679]" />
                Daily XP Goal
              </p>
              <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                {DAILY_GOAL_TIERS.map((goal) => {
                  const selectedGoal =
                    wallet.streak.dailyGoalTier === goal.tier || wallet.streak.dailyGoalXp === goal.xp;
                  return (
                    <button
                      key={goal.tier}
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSelectDailyGoal(goal.tier, goal.xp)}
                      className={`rounded-2xl border p-3.5 text-left transition ${
                        selectedGoal
                          ? 'border-[#111111] bg-[#111111] text-white shadow-sm'
                          : 'border-black/[0.08] bg-white text-[#111111] hover:bg-[#F8F8FA]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-black">{goal.label}</span>
                        {selectedGoal && (
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#73ED8F] text-[#111111]">
                            <Check className="h-3 w-3" />
                          </span>
                        )}
                      </div>
                      <span
                        className={`mt-1 block text-xs font-semibold ${
                          selectedGoal ? 'text-neutral-300' : 'text-neutral-500'
                        }`}
                      >
                        {goal.xp} XP · {goal.subtitle}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function EventDetailsContent({
  selected,
  selectedDay,
  dailyXpByDate,
  onClose,
}: {
  selected: CalendarEvent;
  selectedDay: SiteActivityReport['days'][number] | undefined;
  dailyXpByDate: Record<string, number>;
  onClose: () => void;
}) {
  const meta = CALENDAR_META[selected.calendarId];
  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div>
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-black tracking-wider uppercase"
            style={{ backgroundColor: `${meta.color}18`, color: meta.color }}
          >
            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: meta.color }} />
            {meta.label}
          </span>
          <h2 className="mt-2 text-lg font-black text-[#111111]">{selected.title}</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F1F2F6] text-neutral-600 transition hover:bg-[#111111] hover:text-white"
          aria-label="Close event details"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <p className="mt-3 flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-bold text-neutral-600 border border-black/[0.05]">
        <Clock3 className="h-4 w-4 text-neutral-400" />
        {selected.allDay
          ? `${selected.dayKey} · All day`
          : `${selected.dayKey} · ${formatClock(selected.start)} – ${formatClock(selected.end)}`}
      </p>

      <p className="mt-3 text-xs leading-relaxed font-medium text-neutral-600">{selected.detail}</p>

      {selectedDay && (
        <div className="mt-4 rounded-2xl border border-black/[0.06] bg-white p-3.5">
          <p className="text-[11px] font-black tracking-wider text-neutral-400 uppercase">
            Day Breakdown ({selectedDay.day})
          </p>
          <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl bg-[#F8F8FA] p-2.5">
              <p className="text-[10px] font-bold text-neutral-400">Website Time</p>
              <p className="mt-0.5 font-black text-[#111111]">{formatStudyTime(selectedDay.activeMs)}</p>
            </div>
            <div className="rounded-xl bg-[#F8F8FA] p-2.5">
              <p className="text-[10px] font-bold text-neutral-400">XP Earned</p>
              <p className="mt-0.5 font-black text-emerald-600">
                {dailyXpByDate[selectedDay.day] ?? 0} XP
              </p>
            </div>
            <div className="rounded-xl bg-[#F8F8FA] p-2.5">
              <p className="text-[10px] font-bold text-neutral-400">Questions</p>
              <p className="mt-0.5 font-black text-[#111111]">{selectedDay.questions.length}</p>
            </div>
            <div className="rounded-xl bg-[#F8F8FA] p-2.5">
              <p className="text-[10px] font-bold text-neutral-400">Visits / Logins</p>
              <p className="mt-0.5 font-black text-[#111111]">
                {selectedDay.visits} / {selectedDay.loginCount}
              </p>
            </div>
          </div>

          {selectedDay.sections.length > 0 && (
            <div className="mt-3 space-y-1.5 border-t border-black/[0.05] pt-2.5">
              <p className="text-[10px] font-black tracking-wider text-neutral-400 uppercase">
                Time by Section
              </p>
              {selectedDay.sections.map((section) => (
                <div
                  key={section.section}
                  className="flex items-center justify-between text-xs font-semibold text-neutral-600"
                >
                  <span className="truncate">{section.section}</span>
                  <span className="font-bold text-[#111111]">{formatStudyTime(section.activeMs)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function MiniMonth({
  year,
  month,
  cursor,
  todayKey,
  eventDays,
  onPrev,
  onNext,
  onSelect,
}: {
  year: number;
  month: number;
  cursor: Date;
  todayKey: string;
  eventDays: Set<string>;
  onPrev: () => void;
  onNext: () => void;
  onSelect: (date: Date) => void;
}) {
  return (
    <div>
      <div className="mb-2.5 flex items-center justify-between px-1">
        <p className="text-xs font-black text-[#111111]">
          {MONTHS[month]} {year}
        </p>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={onPrev}
            className="flex h-6 w-6 items-center justify-center rounded-lg text-neutral-500 transition hover:bg-[#F1F2F6] hover:text-[#111111]"
            aria-label="Previous mini month"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onNext}
            className="flex h-6 w-6 items-center justify-center rounded-lg text-neutral-500 transition hover:bg-[#F1F2F6] hover:text-[#111111]"
            aria-label="Next mini month"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 text-center text-[10px] font-bold text-neutral-400">
        {WEEKDAYS_SHORT.map((label, index) => (
          <span key={`${label}-${index}`}>{label}</span>
        ))}
      </div>
      <div className="mt-1.5 grid grid-cols-7 gap-y-1 text-center text-[11px] font-bold">
        {monthCells(year, month).map((date) => {
          const key = dayKeyFromDate(date);
          const inMonth = date.getMonth() === month;
          const isToday = key === todayKey;
          const isSelected = sameDay(date, cursor);
          return (
            <button
              key={key}
              type="button"
              onClick={() => onSelect(date)}
              className={`relative mx-auto flex h-7 w-7 items-center justify-center rounded-xl transition ${
                isToday
                  ? 'bg-[#111111] text-white shadow-xs'
                  : isSelected
                    ? 'bg-[#E8F0FE] text-[#1A73E8]'
                    : inMonth
                      ? 'text-neutral-700 hover:bg-[#F1F2F6]'
                      : 'text-neutral-300'
              }`}
            >
              {date.getDate()}
              {eventDays.has(key) && !isToday && (
                <span className="absolute bottom-0.5 h-1 w-1 rounded-full bg-[#3B82F6]" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function TimeGrid({
  days,
  events,
  now,
  todayKey,
  gridRef,
  onSelect,
  onOpenDay,
}: {
  days: Date[];
  events: CalendarEvent[];
  now: Date;
  todayKey: string;
  gridRef: RefObject<HTMLDivElement | null>;
  onSelect: (event: CalendarEvent) => void;
  onOpenDay: (date: Date) => void;
}) {
  const [clusterModal, setClusterModal] = useState<{ dayKey: string; events: CalendarEvent[] } | null>(null);
  const nowTop = (minutesFromMidnight(now) / 60) * HOUR_HEIGHT;
  const isSingleDay = days.length === 1;
  const minWidth = isSingleDay ? 0 : 60 + days.length * 144;
  const maxVisibleCols = isSingleDay ? 3 : 2;

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-x-auto">
      <div
        className="flex min-h-0 min-w-full flex-1 flex-col"
        style={minWidth > 0 ? { minWidth } : undefined}
      >
        {/* Day Header Row */}
        <div
          className="grid shrink-0 border-b border-black/[0.06] bg-[#FAFAFC]"
          style={{
            gridTemplateColumns: isSingleDay
              ? '56px minmax(0, 1fr)'
              : `60px repeat(${days.length}, minmax(144px, 1fr))`,
          }}
        >
          <div className="flex items-end justify-center pb-2 text-[10px] font-bold text-neutral-400">
            {timezoneLabel()}
          </div>
          {days.map((day) => {
            const key = dayKeyFromDate(day);
            const isToday = key === todayKey;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onOpenDay(day)}
                className="flex flex-col items-center border-l border-black/[0.05] py-2.5 transition hover:bg-black/[0.02]"
              >
                <span
                  className={`text-[10px] font-extrabold tracking-wider ${
                    isToday ? 'text-[#3B82F6]' : 'text-neutral-400'
                  }`}
                >
                  {WEEKDAYS[day.getDay()]}
                </span>
                <span
                  className={`mt-1 flex h-9 w-9 items-center justify-center rounded-2xl text-base font-black transition sm:h-10 sm:w-10 sm:text-lg ${
                    isToday
                      ? 'bg-[#111111] text-white shadow-sm'
                      : 'text-[#111111]'
                  }`}
                >
                  {day.getDate()}
                </span>
              </button>
            );
          })}
        </div>

        {/* All-Day Events Row */}
        <div
          className="grid shrink-0 border-b border-black/[0.06] bg-white"
          style={{
            gridTemplateColumns: isSingleDay
              ? '56px minmax(0, 1fr)'
              : `60px repeat(${days.length}, minmax(144px, 1fr))`,
          }}
        >
          <div className="flex items-center justify-end pr-2 text-[10px] font-bold text-neutral-400">
            all-day
          </div>
          {days.map((day) => {
            const allDay = eventsForDay(events, dayKeyFromDate(day)).filter((event) => event.allDay);
            return (
              <div
                key={dayKeyFromDate(day)}
                className="min-h-10 space-y-1 border-l border-black/[0.05] p-1.5"
              >
                {allDay.map((event) => (
                  <button
                    key={event.id}
                    type="button"
                    onClick={() => onSelect(event)}
                    className="block w-full truncate rounded-lg px-2 py-1 text-left text-[11px] font-bold shadow-2xs transition hover:brightness-95"
                    style={{ backgroundColor: event.color, color: event.textColor }}
                  >
                    {event.title}
                  </button>
                ))}
              </div>
            );
          })}
        </div>

        {/* Scrollable 24h Timeline */}
        <div ref={gridRef} className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
          <div
            className="relative grid"
            style={{
              gridTemplateColumns: isSingleDay
                ? '56px minmax(0, 1fr)'
                : `60px repeat(${days.length}, minmax(144px, 1fr))`,
              height: HOUR_HEIGHT * 24,
            }}
          >
            <div className="bg-[#FAFAFC]/60">
              {HOURS.map((hour) => (
                <div key={hour} className="relative" style={{ height: HOUR_HEIGHT }}>
                  {hour > 0 && (
                    <span className="absolute -top-2 right-2 text-[10px] font-bold text-neutral-400">
                      {formatHourLabel(hour)}
                    </span>
                  )}
                </div>
              ))}
            </div>
            {days.map((day) => {
              const key = dayKeyFromDate(day);
              const laidOut = layoutTimedEvents(eventsForDay(events, key));
              const isToday = key === todayKey;
              return (
                <div
                  key={key}
                  className={`relative border-l border-black/[0.05] ${
                    isToday ? 'bg-blue-50/15' : ''
                  }`}
                >
                  {HOURS.map((hour) => (
                    <div
                      key={hour}
                      className="border-b border-black/[0.04]"
                      style={{ height: HOUR_HEIGHT }}
                    />
                  ))}
                  {(() => {
                    // Group dense overlapping clusters so events are never crushed into tiny slivers
                    const visibleEvents: typeof laidOut = [];
                    const overflowBuckets = new Map<number, typeof laidOut>();

                    for (const ev of laidOut) {
                      if (ev.columns <= maxVisibleCols) {
                        visibleEvents.push(ev);
                      } else if (ev.column < maxVisibleCols - 1) {
                        visibleEvents.push({ ...ev, columns: maxVisibleCols });
                      } else {
                        const bucketKey = Math.floor(minutesFromMidnight(ev.start) / 30);
                        const list = overflowBuckets.get(bucketKey) ?? [];
                        list.push(ev);
                        overflowBuckets.set(bucketKey, list);
                      }
                    }

                    return (
                      <>
                        {visibleEvents.map((event) => {
                          const top = (minutesFromMidnight(event.start) / 60) * HOUR_HEIGHT;
                          const rawHeight =
                            ((event.end.getTime() - event.start.getTime()) / 3_600_000) *
                            HOUR_HEIGHT;
                          const height = Math.max(34, rawHeight);
                          const showTime = height >= 46;
                          const width = `calc(${100 / event.columns}% - 6px)`;
                          const left = `calc(${(event.column / event.columns) * 100}% + 3px)`;
                          return (
                            <button
                              key={event.id}
                              type="button"
                              onClick={() => onSelect(event)}
                              title={`${event.title} (${formatClock(event.start)} – ${formatClock(event.end)})`}
                              className="absolute flex flex-col justify-center overflow-hidden rounded-xl px-2 py-1 text-left shadow-xs ring-1 ring-white/25 transition hover:z-20 hover:scale-[1.01] hover:shadow-md"
                              style={{
                                top,
                                height,
                                width,
                                left,
                                backgroundColor: event.color,
                                color: event.textColor,
                              }}
                            >
                              <span className="block truncate text-[11px] leading-tight font-extrabold">
                                {event.title}
                              </span>
                              {showTime && (
                                <span className="mt-0.5 block truncate text-[10px] leading-tight font-semibold opacity-90">
                                  {formatClock(event.start)} – {formatClock(event.end)}
                                </span>
                              )}
                            </button>
                          );
                        })}

                        {[...overflowBuckets.entries()].map(([bucketKey, bucketEvents]) => {
                          const first = bucketEvents[0];
                          if (!first) return null;
                          const top = (minutesFromMidnight(first.start) / 60) * HOUR_HEIGHT;
                          const width = `calc(${100 / maxVisibleCols}% - 6px)`;
                          const left = `calc(${((maxVisibleCols - 1) / maxVisibleCols) * 100}% + 3px)`;
                          return (
                            <button
                              key={`overflow-${key}-${bucketKey}`}
                              type="button"
                              onClick={() =>
                                setClusterModal({ dayKey: key, events: bucketEvents })
                              }
                              className="absolute z-10 flex flex-col justify-center overflow-hidden rounded-xl border border-black/10 bg-[#111111] px-2 py-1 text-left text-white shadow-sm transition hover:z-20 hover:bg-neutral-800"
                              style={{ top, height: 34, width, left }}
                            >
                              <span className="block truncate text-[11px] leading-tight font-black">
                                +{bucketEvents.length} more
                              </span>
                              <span className="block truncate text-[9px] leading-tight text-neutral-300">
                                {formatClock(first.start)}
                              </span>
                            </button>
                          );
                        })}
                      </>
                    );
                  })()}
                  {isToday && (
                    <div
                      className="pointer-events-none absolute right-0 left-0 z-10"
                      style={{ top: nowTop }}
                    >
                      <span className="absolute -left-1.5 -top-1.5 h-3 w-3 rounded-full bg-rose-500 ring-4 ring-rose-500/20" />
                      <span className="block h-[2px] bg-rose-500" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {clusterModal && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
          onClick={() => setClusterModal(null)}
        >
          <div
            className="max-h-[75vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:max-w-md sm:rounded-3xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-neutral-200 sm:hidden" />
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[10px] font-black tracking-widest text-neutral-400 uppercase">
                  {clusterModal.dayKey}
                </p>
                <h3 className="text-base font-black text-[#111111]">
                  {clusterModal.events.length} Activities at This Time
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setClusterModal(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F1F2F6] text-neutral-600 hover:bg-[#111111] hover:text-white"
                aria-label="Close activities list"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3.5 space-y-2">
              {clusterModal.events.map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => {
                    setClusterModal(null);
                    onSelect(ev);
                  }}
                  className="flex w-full items-center gap-3 rounded-2xl border border-black/[0.06] bg-[#FAFAFC] px-3.5 py-2.5 text-left transition hover:bg-white hover:shadow-xs"
                >
                  <span
                    className="h-8 w-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: ev.color }}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-black text-[#111111]">{ev.title}</p>
                    <p className="mt-0.5 truncate text-[11px] font-medium text-neutral-500">
                      {formatClock(ev.start)} – {formatClock(ev.end)} · {ev.detail}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function MonthGrid({
  cursor,
  events,
  todayKey,
  onSelect,
  onOpenDay,
}: {
  cursor: Date;
  events: CalendarEvent[];
  todayKey: string;
  onSelect: (event: CalendarEvent) => void;
  onOpenDay: (date: Date) => void;
}) {
  const cells = monthCells(cursor.getFullYear(), cursor.getMonth());
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <div className="grid shrink-0 grid-cols-7 border-b border-black/[0.06] bg-[#FAFAFC] text-center text-[10px] font-extrabold tracking-wider text-neutral-400">
        {WEEKDAYS.map((day, idx) => (
          <div key={day} className="py-2">
            <span className="hidden sm:inline">{day}</span>
            <span className="sm:hidden">{WEEKDAYS_SHORT[idx]}</span>
          </div>
        ))}
      </div>
      <div className="grid min-h-[440px] flex-1 grid-cols-7 grid-rows-6">
        {cells.map((date) => {
          const key = dayKeyFromDate(date);
          const dayEvents = eventsForDay(events, key);
          const inMonth = date.getMonth() === cursor.getMonth();
          const isToday = key === todayKey;
          return (
            <div
              key={key}
              onClick={() => {
                if (window.innerWidth < 640) onOpenDay(date);
              }}
              className={`min-h-[72px] border-r border-b border-black/[0.05] p-1 sm:min-h-[96px] sm:p-1.5 ${
                inMonth ? 'bg-white' : 'bg-[#FAFAFC]/70'
              }`}
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenDay(date);
                }}
                className={`mb-1 flex h-6 w-6 items-center justify-center rounded-lg text-[11px] font-black transition sm:h-7 sm:w-7 sm:text-xs ${
                  isToday
                    ? 'bg-[#111111] text-white'
                    : inMonth
                      ? 'text-[#111111] hover:bg-[#F1F2F6]'
                      : 'text-neutral-300'
                }`}
              >
                {date.getDate()}
              </button>

              {/* Mobile compact dots */}
              <div className="flex flex-wrap gap-1 sm:hidden">
                {dayEvents.slice(0, 4).map((event) => (
                  <span
                    key={event.id}
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: event.color }}
                  />
                ))}
                {dayEvents.length > 4 && (
                  <span className="text-[9px] font-extrabold text-neutral-500">
                    +{dayEvents.length - 4}
                  </span>
                )}
              </div>

              {/* Desktop / Tablet event chips */}
              <div className="hidden space-y-1 sm:block">
                {dayEvents.slice(0, 3).map((event) => (
                  <button
                    key={event.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelect(event);
                    }}
                    className="block w-full truncate rounded-lg px-1.5 py-0.5 text-left text-[10px] font-bold transition hover:brightness-95"
                    style={{ backgroundColor: event.color, color: event.textColor }}
                  >
                    {event.allDay ? event.title : `${formatClock(event.start)} ${event.title}`}
                  </button>
                ))}
                {dayEvents.length > 3 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenDay(date);
                    }}
                    className="px-1 text-[10px] font-extrabold text-[#3B82F6] hover:underline"
                  >
                    +{dayEvents.length - 3} more
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ScheduleList({
  events,
  onSelect,
}: {
  events: CalendarEvent[];
  onSelect: (event: CalendarEvent) => void;
}) {
  const groups = new Map<string, CalendarEvent[]>();
  for (const event of events) {
    const list = groups.get(event.dayKey) ?? [];
    list.push(event);
    groups.set(event.dayKey, list);
  }
  const days = [...groups.keys()].sort().reverse();
  if (days.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center p-10 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F1F2F6] text-neutral-400">
          <CalendarDays className="h-6 w-6" />
        </span>
        <p className="mt-3 text-sm font-black text-[#111111]">No study activities yet</p>
        <p className="mt-1 text-xs font-medium text-neutral-500">
          Complete lessons, questions, or practice sessions to populate your timeline.
        </p>
      </div>
    );
  }
  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-5">
      <div className="mx-auto max-w-3xl space-y-5">
        {days.map((dayKey) => (
          <section key={dayKey}>
            <div className="mb-2 flex items-center gap-2">
              <span className="rounded-full bg-[#111111] px-3 py-1 text-[11px] font-black text-white">
                {dayKey}
              </span>
              <span className="text-[11px] font-bold text-neutral-400">
                {(groups.get(dayKey) ?? []).length} activities
              </span>
            </div>
            <div className="space-y-2">
              {(groups.get(dayKey) ?? []).map((event) => (
                <button
                  key={event.id}
                  type="button"
                  onClick={() => onSelect(event)}
                  className="flex w-full items-center gap-3 rounded-2xl border border-black/[0.06] bg-[#FAFAFC] px-3.5 py-3 text-left transition hover:border-black/15 hover:bg-white hover:shadow-xs"
                >
                  <span
                    className="h-9 w-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: event.color }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-black text-[#111111]">
                        {event.title}
                      </span>
                      <span
                        className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                        style={{
                          backgroundColor: `${event.color}18`,
                          color: event.color,
                        }}
                      >
                        {CALENDAR_META[event.calendarId].label}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs font-medium text-neutral-500">
                      {event.detail}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-xl bg-white px-2.5 py-1 text-[11px] font-bold text-neutral-600 border border-black/[0.05]">
                    {event.allDay
                      ? 'All day'
                      : `${formatClock(event.start)} – ${formatClock(event.end)}`}
                  </span>
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
