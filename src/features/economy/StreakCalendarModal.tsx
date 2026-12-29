import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flame,
  Gem,
  Snowflake,
  Target,
  Trophy,
  X,
} from 'lucide-react';
import { GeminiIcon as Sparkles } from '@/components/ui/GeminiIcon';
import {
  DAILY_GOAL_TIERS,
  buyEconomyHearts,
  updateEconomyDailyGoal,
  type DailyGoalTierKey,
  type UserEconomyWallet,
} from './economyShared';

interface StreakCalendarModalProps {
  open: boolean;
  wallet: UserEconomyWallet;
  uid: string;
  onWalletUpdated: (next: UserEconomyWallet) => void;
  onClose: () => void;
  embedded?: boolean;
}

const WEEKDAY_HEADERS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const MONTH_NAMES = [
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

export function StreakCalendarModal({
  open,
  wallet,
  uid,
  onWalletUpdated,
  onClose,
  embedded = false,
}: StreakCalendarModalProps) {
  const initialDate = useMemo(() => new Date(), []);
  const [viewYear, setViewYear] = useState(() => initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(() => initialDate.getMonth());
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const { streak, config } = wallet;
  const activeSet = useMemo(() => new Set(streak.activeDates), [streak.activeDates]);
  const frozenSet = useMemo(() => new Set(streak.frozenDates), [streak.frozenDates]);

  const calendarCells = useMemo(() => {
    const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<{
      key: string;
      dayNum: number | null;
      dateKey: string;
      isActive: boolean;
      isFrozen: boolean;
      isToday: boolean;
      xp: number;
    }> = [];

    for (let i = 0; i < firstDayOfWeek; i += 1) {
      cells.push({
        key: `pad-${i}`,
        dayNum: null,
        dateKey: '',
        isActive: false,
        isFrozen: false,
        isToday: false,
        xp: 0,
      });
    }

    const mStr = String(viewMonth + 1).padStart(2, '0');
    for (let d = 1; d <= daysInMonth; d += 1) {
      const dStr = String(d).padStart(2, '0');
      const dateKey = `${viewYear}-${mStr}-${dStr}`;
      cells.push({
        key: dateKey,
        dayNum: d,
        dateKey,
        isActive: activeSet.has(dateKey),
        isFrozen: frozenSet.has(dateKey),
        isToday: dateKey === streak.todayKey,
        xp: streak.dailyXpByDate[dateKey] ?? 0,
      });
    }

    return cells;
  }, [activeSet, frozenSet, streak.dailyXpByDate, streak.todayKey, viewMonth, viewYear]);

  if (!embedded && !open) return null;

  const changeMonth = (delta: -1 | 1) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const handleEquipFreeze = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const updated = await buyEconomyHearts(uid, 'STREAK_FREEZE');
      onWalletUpdated(updated);
      setFeedback({
        type: 'success',
        text: `Streak Freeze equipped (${updated.streak.streakFreezes}/${updated.streak.maxStreakFreezes})! Your streak is protected if you miss a day.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to equip Streak Freeze.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSelectDailyGoal = async (tier: DailyGoalTierKey, xp: number) => {
    setBusy(true);
    setFeedback(null);
    try {
      const updated = await updateEconomyDailyGoal(uid, tier, xp);
      onWalletUpdated(updated);
      setFeedback({
        type: 'success',
        text: `Daily XP Goal updated to ${tier} (${xp} XP / day)!`,
      });
    } finally {
      setBusy(false);
    }
  };

  const goalPct = Math.min(
    100,
    Math.round((streak.todayXp / Math.max(1, streak.dailyGoalXp)) * 100),
  );
  const freezesFull = streak.streakFreezes >= streak.maxStreakFreezes;

  const panel = (
      <div
        className={
          embedded
            ? 'overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-md'
            : 'max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-neutral-200 bg-white shadow-2xl'
        }
        onClick={embedded ? undefined : (e) => e.stopPropagation()}
      >
        {/* Top Flame Streak Hero */}
        <div
          className={`relative px-6 py-6 text-white ${
            streak.completedToday
              ? 'bg-gradient-to-br from-[#FF7A00] via-[#F97316] to-[#EA580C]'
              : 'bg-gradient-to-br from-[#11183C] via-[#1E293B] to-[#334155]'
          }`}
        >
          {!embedded && (
            <button
              type="button"
              onClick={onClose}
              className="absolute right-4 top-4 rounded-xl bg-white/15 p-1.5 text-white/85 hover:bg-white/25"
              aria-label="Close streak modal"
            >
              <X className="h-4 w-4" />
            </button>
          )}

          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between pr-8">
            <div className="flex items-center gap-4">
              <div
                className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-3xl shadow-md ${
                  streak.completedToday
                    ? 'bg-[#ADFF2F] text-black'
                    : 'bg-white/15 text-orange-300'
                }`}
              >
                <Flame
                  className={`h-9 w-9 ${
                    streak.completedToday ? 'fill-orange-500 text-orange-600' : ''
                  }`}
                />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-3xl font-black tracking-tight">
                    {streak.currentStreak} Day {streak.currentStreak === 1 ? 'Streak' : 'Streak'}
                  </span>
                  {streak.completedToday ? (
                    <span className="rounded-full bg-[#ADFF2F] px-2.5 py-0.5 text-[11px] font-black text-black">
                      EXTENDED TODAY!
                    </span>
                  ) : (
                    <span className="rounded-full bg-amber-400/25 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-200">
                      STUDY TODAY TO EXTEND
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs font-semibold text-white/85">
                  {streak.completedToday
                    ? 'Awesome consistency! Come back tomorrow to keep your flame burning.'
                    : 'Complete any 1 lesson, practice, alphabet, or reading session today to ignite your flame!'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-center">
              <div className="rounded-2xl bg-black/20 px-3.5 py-2 text-center">
                <p className="text-[10px] font-extrabold uppercase text-white/70">Best</p>
                <p className="flex items-center gap-1 text-sm font-black">
                  <Trophy className="h-3.5 w-3.5 text-[#ADFF2F]" />
                  {streak.longestStreak}d
                </p>
              </div>
              <div className="rounded-2xl bg-black/20 px-3.5 py-2 text-center">
                <p className="text-[10px] font-extrabold uppercase text-white/70">Gems</p>
                <p className="flex items-center gap-1 text-sm font-black">
                  <Gem className="h-3.5 w-3.5 text-sky-300" />
                  {wallet.gems}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-6 p-6">
          {feedback && (
            <div
              className={`rounded-2xl border px-4 py-2.5 text-xs font-bold ${
                feedback.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-rose-200 bg-rose-50 text-rose-700'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {/* SECTION 1: INTERACTIVE STREAK CALENDAR */}
          <section className="rounded-3xl border border-neutral-200 bg-neutral-50/60 p-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black text-neutral-900">
                  {MONTH_NAMES[viewMonth]} {viewYear}
                </h3>
                <p className="text-[11px] font-semibold text-neutral-500">
                  Active days &amp; Streak Freeze rescues
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => changeMonth(-1)}
                  className="rounded-xl border border-neutral-200 bg-white p-1.5 text-neutral-700 hover:bg-neutral-100"
                  aria-label="Previous month"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => changeMonth(1)}
                  className="rounded-xl border border-neutral-200 bg-white p-1.5 text-neutral-700 hover:bg-neutral-100"
                  aria-label="Next month"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Weekday Headers */}
            <div className="mb-2 grid grid-cols-7 gap-1.5 text-center text-[10px] font-extrabold uppercase tracking-wider text-neutral-400">
              {WEEKDAY_HEADERS.map((wd) => (
                <div key={wd}>{wd}</div>
              ))}
            </div>

            {/* Month Days Grid */}
            <div className="grid grid-cols-7 gap-1.5">
              {calendarCells.map((cell) => {
                if (cell.dayNum === null) {
                  return <div key={cell.key} className="h-10" />;
                }

                let cellClass = 'bg-white text-neutral-700 border border-neutral-200/80';
                if (cell.isActive) {
                  cellClass =
                    'bg-gradient-to-br from-[#FF7A00] to-[#F97316] text-white font-black shadow-xs border-transparent';
                } else if (cell.isFrozen) {
                  cellClass =
                    'bg-sky-100 text-sky-800 font-black border-2 border-sky-300';
                } else if (cell.isToday) {
                  cellClass = 'bg-[#F6FDE8] text-black font-black border-2 border-black';
                }

                return (
                  <div
                    key={cell.key}
                    title={
                      cell.isActive
                        ? `${cell.dateKey}: Active Streak (${cell.xp} XP)`
                        : cell.isFrozen
                          ? `${cell.dateKey}: Protected by Streak Freeze!`
                          : cell.isToday
                            ? `Today (${cell.xp} XP)`
                            : cell.dateKey
                    }
                    className={`relative flex h-10 flex-col items-center justify-center rounded-xl text-xs transition ${cellClass}`}
                  >
                    <span>{cell.dayNum}</span>
                    {cell.isActive && (
                      <span className="text-[8px] font-extrabold leading-none text-white/90">
                        {cell.xp > 0 ? `${cell.xp}xp` : '🔥'}
                      </span>
                    )}
                    {cell.isFrozen && (
                      <Snowflake className="h-2.5 w-2.5 text-sky-600" />
                    )}
                  </div>
                );
              })}
            </div>

            {/* Calendar Legend */}
            <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-neutral-200/70 pt-3 text-[11px] font-bold text-neutral-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-full bg-[#FF7A00]" />
                Active Study Day ({streak.activeDates.length})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-full border border-sky-400 bg-sky-100" />
                Streak Freeze Rescue ({streak.frozenDates.length})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-full border-2 border-black bg-[#F6FDE8]" />
                Today
              </span>
            </div>
          </section>

          {/* SECTION 2: STREAK FREEZE SHIELD ARMORY */}
          <section className="flex flex-col justify-between gap-4 rounded-3xl border-2 border-sky-200 bg-sky-50/60 p-5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sky-500 text-white shadow-xs">
                <Snowflake className="h-6 w-6" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-black text-neutral-900">Streak Freeze Shield</h3>
                  <span className="rounded-full bg-sky-200/80 px-2.5 py-0.5 text-[10px] font-black text-sky-900">
                    {streak.streakFreezes} / {streak.maxStreakFreezes} EQUIPPED
                  </span>
                </div>
                <p className="mt-0.5 text-xs font-semibold text-neutral-600">
                  Automatically activates if you miss a full day of study so your streak never
                  breaks!
                </p>
                <div className="mt-2 flex items-center gap-1.5">
                  {Array.from({ length: streak.maxStreakFreezes }).map((_, idx) => {
                    const equipped = idx < streak.streakFreezes;
                    return (
                      <span
                        key={idx}
                        className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-black ${
                          equipped
                            ? 'bg-sky-500 text-white'
                            : 'bg-white text-neutral-400 ring-1 ring-neutral-200'
                        }`}
                      >
                        <Snowflake className="h-3 w-3" />
                        Slot {idx + 1}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={busy || freezesFull}
              onClick={() => void handleEquipFreeze()}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-2xl bg-sky-600 px-4 py-3 text-xs font-black text-white shadow-sm transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {freezesFull ? (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Max Equipped</span>
                </>
              ) : (
                <>
                  <Gem className="h-4 w-4 text-[#ADFF2F]" />
                  <span>Equip ({config.gemCostStreakFreeze} Gems)</span>
                </>
              )}
            </button>
          </section>

          {/* SECTION 3: DAILY XP GOAL PICKER (Casual 10 / Regular 20 / Serious 50 / Intense 100) */}
          <section className="space-y-3.5 rounded-3xl border border-neutral-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="flex items-center gap-1.5 text-sm font-black text-neutral-900">
                  <Target className="h-4 w-4 text-[#58CC02]" />
                  Daily XP Goal ({streak.todayXp} / {streak.dailyGoalXp} XP Today)
                </h3>
                <p className="text-[11px] font-semibold text-neutral-500">
                  Reach your Daily XP Goal to earn{' '}
                  <strong className="text-sky-700">+{config.gemRewardDailyGoalMet} Bonus Gems</strong>{' '}
                  every day!
                </p>
              </div>
              {streak.dailyGoalMetToday && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#ADFF2F] px-3 py-1 text-[11px] font-black text-black">
                  <Sparkles className="h-3 w-3" />
                  Goal Reached Today!
                </span>
              )}
            </div>

            {/* Live Today XP Progress Bar */}
            <div className="h-3 w-full overflow-hidden rounded-full bg-neutral-100">
              <div
                className="h-full rounded-full bg-[#58CC02] transition-all duration-300"
                style={{ width: `${goalPct}%` }}
              />
            </div>

            {/* 4 Goal Tier Cards */}
            <div className="grid gap-2.5 sm:grid-cols-2">
              {DAILY_GOAL_TIERS.map((g) => {
                const isSelected =
                  streak.dailyGoalTier === g.tier || streak.dailyGoalXp === g.xp;
                return (
                  <button
                    key={g.tier}
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSelectDailyGoal(g.tier, g.xp)}
                    className={`flex items-center justify-between rounded-2xl border-2 p-3.5 text-left transition ${
                      isSelected
                        ? 'border-[#58CC02] bg-[#F6FDE8]'
                        : 'border-neutral-200 bg-neutral-50/70 hover:border-neutral-400 hover:bg-white'
                    }`}
                  >
                    <div>
                      <p className="text-xs font-black text-neutral-900">{g.label}</p>
                      <p className="text-[10px] font-semibold text-neutral-500">{g.subtitle}</p>
                    </div>
                    <span
                      className={`rounded-xl px-2.5 py-1 text-xs font-black ${
                        isSelected
                          ? 'bg-[#58CC02] text-white'
                          : 'bg-white text-neutral-800 ring-1 ring-neutral-200'
                      }`}
                    >
                      {g.xp} XP
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </div>
  );

  if (embedded) return panel;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      {panel}
    </div>
  );
}
