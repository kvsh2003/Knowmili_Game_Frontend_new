import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import {
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Flame,
  Gem,
  Menu,
  Plus,
  Search,
  Snowflake,
  Target,
  X,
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
const HOUR_HEIGHT = 48;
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
  const [view, setView] = useState<CalendarView>('week');
  const [cursor, setCursor] = useState(() => startOfDay(new Date()));
  const [miniMonth, setMiniMonth] = useState(() => new Date().getMonth());
  const [miniYear, setMiniYear] = useState(() => new Date().getFullYear());
  const [sidebarOpen, setSidebarOpen] = useState(true);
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
    const hour = Math.max(0, now.getHours() - 1);
    node.scrollTop = hour * HOUR_HEIGHT;
  }, [view, cursor, now]);

  const events = useMemo(() => buildCalendarEvents(wallet, report), [wallet, report]);
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return events.filter((event) => {
      if (!visible[event.calendarId]) return false;
      if (!query) return true;
      return `${event.title} ${event.detail} ${event.dayKey}`.toLowerCase().includes(query);
    });
  }, [events, search, visible]);

  const weekStart = startOfWeek(cursor);
  const weekDays = Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
  const todayKey = dayKeyFromDate(now);
  const title =
    view === 'day'
      ? cursor.toLocaleDateString([], { month: 'long', day: 'numeric', year: 'numeric' })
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

  return (
    <div className="flex h-full min-h-0 w-full flex-col bg-white text-[#3C4043]">
      <div className="border-b border-[#DADCE0] bg-slate-50/70 p-3">
        <DailyPracticeRewardsCard userId={uid} />
      </div>
      <header className="flex h-16 shrink-0 items-center gap-2 border-b border-[#DADCE0] px-3">
        <button
          type="button"
          onClick={() => setSidebarOpen((open) => !open)}
          className="rounded-full p-2 hover:bg-[#F1F3F4]"
          aria-label="Toggle calendar sidebar"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="mr-2 flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1A73E8] text-white">
            <CalendarDays className="h-5 w-5" />
          </span>
          <span className="hidden text-[22px] font-normal text-[#3C4043] sm:inline">Calendar</span>
        </div>
        <button
          type="button"
          onClick={goToday}
          className="rounded-md border border-[#DADCE0] px-4 py-1.5 text-sm font-medium hover:bg-[#F1F3F4]"
        >
          Today
        </button>
        <button type="button" onClick={() => shift(-1)} className="rounded-full p-2 hover:bg-[#F1F3F4]" aria-label="Previous">
          <ChevronLeft className="h-5 w-5" />
        </button>
        <button type="button" onClick={() => shift(1)} className="rounded-full p-2 hover:bg-[#F1F3F4]" aria-label="Next">
          <ChevronRight className="h-5 w-5" />
        </button>
        <h1 className="min-w-0 truncate text-xl font-normal text-[#3C4043]">{title}</h1>
        <div className="ml-auto flex items-center gap-1">
          {searchOpen ? (
            <label className="flex items-center gap-2 rounded-full bg-[#F1F3F4] px-3 py-1.5">
              <Search className="h-4 w-4" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search activities"
                className="w-36 bg-transparent text-sm outline-none sm:w-52"
              />
              <button type="button" onClick={() => { setSearch(''); setSearchOpen(false); }} aria-label="Close search">
                <X className="h-4 w-4" />
              </button>
            </label>
          ) : (
            <button type="button" onClick={() => setSearchOpen(true)} className="rounded-full p-2 hover:bg-[#F1F3F4]" aria-label="Search">
              <Search className="h-5 w-5" />
            </button>
          )}
          <label className="relative">
            <select
              value={view}
              onChange={(event) => setView(event.target.value as CalendarView)}
              className="appearance-none rounded-md border border-[#DADCE0] bg-white py-1.5 pl-3 pr-8 text-sm font-medium hover:bg-[#F1F3F4]"
            >
              <option value="day">Day</option>
              <option value="week">Week</option>
              <option value="month">Month</option>
              <option value="schedule">Schedule</option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-2 top-2 h-4 w-4" />
          </label>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {sidebarOpen && (
          <aside className="hidden w-64 shrink-0 flex-col overflow-y-auto border-r border-[#DADCE0] px-3 py-3 md:flex">
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="mb-4 inline-flex w-fit items-center gap-3 rounded-2xl bg-white px-4 py-3 text-sm font-medium shadow-[0_1px_3px_rgba(60,64,67,0.3)] hover:bg-[#F8F9FA]"
            >
              <Plus className="h-6 w-6 text-[#1A73E8]" />
              Create
            </button>

            <MiniMonth
              year={miniYear}
              month={miniMonth}
              cursor={cursor}
              todayKey={todayKey}
              eventDays={new Set(filtered.map((event) => event.dayKey))}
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
              }}
            />

            <div className="mt-5">
              <p className="px-1 text-sm font-medium">My calendars</p>
              <div className="mt-2 space-y-1">
                {ALL_CALENDARS.map((id) => (
                  <label key={id} className="flex cursor-pointer items-center gap-2 rounded-md px-1 py-1 text-sm hover:bg-[#F1F3F4]">
                    <input
                      type="checkbox"
                      checked={visible[id]}
                      onChange={() => setVisible((current) => ({ ...current, [id]: !current[id] }))}
                      className="sr-only"
                    />
                    <span
                      className="flex h-4 w-4 items-center justify-center rounded-sm"
                      style={{ backgroundColor: visible[id] ? CALENDAR_META[id].color : '#fff', border: `2px solid ${CALENDAR_META[id].color}` }}
                    >
                      {visible[id] && <Check className="h-3 w-3 text-white" />}
                    </span>
                    {CALENDAR_META[id].label}
                  </label>
                ))}
              </div>
            </div>

            <div className="mt-5 rounded-2xl bg-[#F8F9FA] p-3">
              <p className="flex items-center gap-1.5 text-sm font-medium">
                <Flame className="h-4 w-4 text-[#F4511E]" />
                {wallet.streak.currentStreak} day streak
              </p>
              <p className="mt-1 text-xs text-[#5F6368]">Best {wallet.streak.longestStreak} days</p>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#E8EAED]">
                <div className="h-full rounded-full bg-[#33B679]" style={{ width: `${goalPct}%` }} />
              </div>
              <p className="mt-1 text-xs text-[#5F6368]">
                Today {wallet.streak.todayXp} / {wallet.streak.dailyGoalXp} XP
              </p>
              <p className="mt-2 text-xs text-[#5F6368]">
                Website {formatStudyTime(report?.totalActiveMs ?? 0)}
              </p>
            </div>
          </aside>
        )}

        <section className="flex min-w-0 flex-1 flex-col">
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

        {selected && (
          <aside className="hidden w-80 shrink-0 overflow-y-auto border-l border-[#DADCE0] p-4 lg:block">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-[#5F6368]">
                  {CALENDAR_META[selected.calendarId].label}
                </p>
                <h2 className="mt-1 text-xl font-normal">{selected.title}</h2>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="rounded-full p-1 hover:bg-[#F1F3F4]" aria-label="Close event">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-3 flex items-center gap-2 text-sm">
              <Clock3 className="h-4 w-4 text-[#5F6368]" />
              {selected.allDay
                ? selected.dayKey
                : `${selected.dayKey} · ${formatClock(selected.start)} – ${formatClock(selected.end)}`}
            </p>
            <p className="mt-3 text-sm text-[#5F6368]">{selected.detail}</p>
            {selectedDay && (
              <div className="mt-5 space-y-2 rounded-2xl bg-[#F8F9FA] p-3 text-sm">
                <p className="font-medium">This day</p>
                <p>Time on website: {formatStudyTime(selectedDay.activeMs)}</p>
                <p>Visits: {selectedDay.visits}</p>
                <p>Logins: {selectedDay.loginCount}</p>
                <p>Questions: {selectedDay.questions.length}</p>
                <p>XP: {wallet.streak.dailyXpByDate[selectedDay.day] ?? 0}</p>
                {selectedDay.sections.map((section) => (
                  <p key={section.section} className="text-[#5F6368]">
                    {section.section}: {formatStudyTime(section.activeMs)}
                  </p>
                ))}
              </div>
            )}
          </aside>
        )}
      </div>

      {createOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/30 p-4" onClick={() => setCreateOpen(false)}>
          <div className="w-full max-w-lg rounded-3xl bg-white p-5 shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-medium">Daily study plan</h2>
              <button type="button" onClick={() => setCreateOpen(false)} className="rounded-full p-1 hover:bg-[#F1F3F4]" aria-label="Close create">
                <X className="h-4 w-4" />
              </button>
            </div>
            {feedback && <p className="mt-3 rounded-xl bg-[#E8F0FE] px-3 py-2 text-sm text-[#174EA6]">{feedback}</p>}
            <div className="mt-4 rounded-2xl border border-[#DADCE0] p-4">
              <p className="flex items-center gap-2 text-sm font-medium">
                <Snowflake className="h-4 w-4 text-[#039BE5]" />
                Streak Freeze {wallet.streak.streakFreezes}/{wallet.streak.maxStreakFreezes}
              </p>
              <p className="mt-1 text-xs text-[#5F6368]">Protects the streak if a study day is missed.</p>
              <button
                type="button"
                disabled={busy || wallet.streak.streakFreezes >= wallet.streak.maxStreakFreezes}
                onClick={() => void handleEquipFreeze()}
                className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#1A73E8] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
              >
                <Gem className="h-4 w-4" />
                Equip freeze
              </button>
            </div>
            <div className="mt-4">
              <p className="flex items-center gap-2 text-sm font-medium">
                <Target className="h-4 w-4 text-[#33B679]" />
                Daily XP goal
              </p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {DAILY_GOAL_TIERS.map((goal) => {
                  const selectedGoal = wallet.streak.dailyGoalTier === goal.tier || wallet.streak.dailyGoalXp === goal.xp;
                  return (
                    <button
                      key={goal.tier}
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSelectDailyGoal(goal.tier, goal.xp)}
                      className={`rounded-2xl border px-3 py-3 text-left text-sm ${
                        selectedGoal ? 'border-[#1A73E8] bg-[#E8F0FE]' : 'border-[#DADCE0] hover:bg-[#F8F9FA]'
                      }`}
                    >
                      <span className="font-medium">{goal.label}</span>
                      <span className="mt-0.5 block text-xs text-[#5F6368]">{goal.xp} XP · {goal.subtitle}</span>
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
      <div className="mb-2 flex items-center justify-between px-1">
        <p className="text-sm font-medium">
          {MONTHS[month]} {year}
        </p>
        <div className="flex">
          <button type="button" onClick={onPrev} className="rounded-full p-1 hover:bg-[#F1F3F4]" aria-label="Previous mini month">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button type="button" onClick={onNext} className="rounded-full p-1 hover:bg-[#F1F3F4]" aria-label="Next mini month">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 text-center text-[10px] font-medium text-[#70757A]">
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((label, index) => (
          <span key={`${label}-${index}`}>{label}</span>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-y-1 text-center text-xs">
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
              className={`relative mx-auto flex h-7 w-7 items-center justify-center rounded-full ${
                isToday
                  ? 'bg-[#1A73E8] text-white'
                  : isSelected
                    ? 'bg-[#D2E3FC] text-[#174EA6]'
                    : inMonth
                      ? 'text-[#3C4043] hover:bg-[#F1F3F4]'
                      : 'text-[#9AA0A6]'
              }`}
            >
              {date.getDate()}
              {eventDays.has(key) && !isToday && (
                <span className="absolute bottom-0.5 h-1 w-1 rounded-full bg-[#1A73E8]" />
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
  const nowTop = (minutesFromMidnight(now) / 60) * HOUR_HEIGHT;
  const minWidth = 64 + days.length * 132;
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-x-auto">
      <div className="flex min-h-0 min-w-full flex-1 flex-col" style={{ minWidth }}>
      <div className="grid shrink-0 border-b border-[#DADCE0]" style={{ gridTemplateColumns: `64px repeat(${days.length}, minmax(132px, 1fr))` }}>
        <div className="flex items-end justify-center pb-2 text-[10px] text-[#70757A]">{timezoneLabel()}</div>
        {days.map((day) => {
          const key = dayKeyFromDate(day);
          const isToday = key === todayKey;
          return (
            <button key={key} type="button" onClick={() => onOpenDay(day)} className="border-l border-[#DADCE0] py-2 text-center">
              <p className={`text-[11px] font-medium ${isToday ? 'text-[#1A73E8]' : 'text-[#70757A]'}`}>
                {WEEKDAYS[day.getDay()]}
              </p>
              <p
                className={`mx-auto mt-1 flex h-11 w-11 items-center justify-center rounded-full text-[26px] ${
                  isToday ? 'bg-[#1A73E8] text-white' : 'text-[#3C4043]'
                }`}
              >
                {day.getDate()}
              </p>
            </button>
          );
        })}
      </div>

      <div className="grid shrink-0 border-b border-[#DADCE0]" style={{ gridTemplateColumns: `64px repeat(${days.length}, minmax(132px, 1fr))` }}>
        <div className="px-1 py-2 text-right text-[10px] text-[#70757A]">all-day</div>
        {days.map((day) => {
          const allDay = eventsForDay(events, dayKeyFromDate(day)).filter((event) => event.allDay);
          return (
            <div key={dayKeyFromDate(day)} className="min-h-12 space-y-1 border-l border-[#DADCE0] p-1">
              {allDay.map((event) => (
                <button
                  key={event.id}
                  type="button"
                  onClick={() => onSelect(event)}
                  className="block w-full truncate rounded px-1.5 py-0.5 text-left text-[11px] font-medium"
                  style={{ backgroundColor: event.color, color: event.textColor }}
                >
                  {event.title}
                </button>
              ))}
            </div>
          );
        })}
      </div>

      <div ref={gridRef} className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
        <div className="relative grid" style={{ gridTemplateColumns: `64px repeat(${days.length}, minmax(132px, 1fr))`, height: HOUR_HEIGHT * 24 }}>
          <div>
            {HOURS.map((hour) => (
              <div key={hour} className="relative" style={{ height: HOUR_HEIGHT }}>
                {hour > 0 && (
                  <span className="absolute -top-2 right-2 text-[10px] text-[#70757A]">{formatHourLabel(hour)}</span>
                )}
              </div>
            ))}
          </div>
          {days.map((day) => {
            const key = dayKeyFromDate(day);
            const laidOut = layoutTimedEvents(eventsForDay(events, key));
            const isToday = key === todayKey;
            return (
              <div key={key} className="relative border-l border-[#DADCE0]">
                {HOURS.map((hour) => (
                  <div key={hour} className="border-b border-[#DADCE0]" style={{ height: HOUR_HEIGHT }} />
                ))}
                {laidOut.map((event) => {
                  const top = (minutesFromMidnight(event.start) / 60) * HOUR_HEIGHT;
                  const height = Math.max(22, ((event.end.getTime() - event.start.getTime()) / 3_600_000) * HOUR_HEIGHT);
                  const width = `calc(${100 / event.columns}% - 4px)`;
                  const left = `calc(${(event.column / event.columns) * 100}% + 2px)`;
                  return (
                    <button
                      key={event.id}
                      type="button"
                      onClick={() => onSelect(event)}
                      className="absolute overflow-hidden rounded px-1.5 py-0.5 text-left text-[11px] font-medium shadow-sm"
                      style={{ top, height, width, left, backgroundColor: event.color, color: event.textColor }}
                    >
                      <span className="block truncate">{event.title}</span>
                      <span className="block truncate text-[10px] opacity-90">
                        {formatClock(event.start)} – {formatClock(event.end)}
                      </span>
                    </button>
                  );
                })}
                {isToday && (
                  <div className="pointer-events-none absolute right-0 left-0 z-10" style={{ top: nowTop }}>
                    <span className="absolute -left-1.5 -top-1.5 h-3 w-3 rounded-full bg-[#EA4335]" />
                    <span className="block h-[2px] bg-[#EA4335] shadow-[0_0_0_1px_#EA4335]" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      </div>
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
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="grid grid-cols-7 border-b border-[#DADCE0] text-center text-[11px] font-medium text-[#70757A]">
        {WEEKDAYS.map((day) => (
          <div key={day} className="py-2">
            {day}
          </div>
        ))}
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-7 grid-rows-6">
        {cells.map((date) => {
          const key = dayKeyFromDate(date);
          const dayEvents = eventsForDay(events, key);
          const inMonth = date.getMonth() === cursor.getMonth();
          const isToday = key === todayKey;
          return (
            <div key={key} className="min-h-24 border-b border-r border-[#DADCE0] p-1">
              <button
                type="button"
                onClick={() => onOpenDay(date)}
                className={`mb-1 flex h-7 w-7 items-center justify-center rounded-full text-xs ${
                  isToday ? 'bg-[#1A73E8] text-white' : inMonth ? 'text-[#3C4043]' : 'text-[#9AA0A6]'
                }`}
              >
                {date.getDate()}
              </button>
              <div className="space-y-0.5">
                {dayEvents.slice(0, 3).map((event) => (
                  <button
                    key={event.id}
                    type="button"
                    onClick={() => onSelect(event)}
                    className="block w-full truncate rounded px-1 py-0.5 text-left text-[11px] font-medium"
                    style={{ backgroundColor: event.color, color: event.textColor }}
                  >
                    {event.allDay ? event.title : `${formatClock(event.start)} ${event.title}`}
                  </button>
                ))}
                {dayEvents.length > 3 && (
                  <button type="button" onClick={() => onOpenDay(date)} className="px-1 text-[11px] font-medium text-[#1A73E8]">
                    {dayEvents.length - 3} more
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
  const days = [...groups.keys()].sort();
  if (days.length === 0) {
    return <p className="p-8 text-sm text-[#5F6368]">No activities on the calendar yet.</p>;
  }
  return (
    <div className="min-h-0 flex-1 overflow-auto p-4">
      {days.map((dayKey) => (
        <section key={dayKey} className="mb-5">
          <h2 className="mb-2 text-sm font-medium text-[#1A73E8]">{dayKey}</h2>
          <div className="space-y-1">
            {(groups.get(dayKey) ?? []).map((event) => (
              <button
                key={event.id}
                type="button"
                onClick={() => onSelect(event)}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-[#F1F3F4]"
              >
                <span className="h-3 w-3 rounded-sm" style={{ backgroundColor: event.color }} />
                <span className="w-28 shrink-0 text-xs text-[#5F6368]">
                  {event.allDay ? 'All day' : `${formatClock(event.start)} – ${formatClock(event.end)}`}
                </span>
                <span className="truncate text-sm">{event.title}</span>
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
