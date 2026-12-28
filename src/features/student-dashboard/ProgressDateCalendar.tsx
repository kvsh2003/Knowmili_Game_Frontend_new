import { ChevronLeft, ChevronRight } from 'lucide-react';
import { localDayKey } from '@/features/courses/studyTime';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as const;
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

function parseDayKey(dayKey: string) {
  const [year, month, day] = dayKey.split('-').map((part) => Number(part));
  return new Date(year || 1970, (month || 1) - 1, day || 1);
}

function daysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

function clampDay(year: number, month: number, day: number) {
  return Math.min(Math.max(1, day), daysInMonth(year, month));
}

function monthCells(year: number, month: number) {
  const first = new Date(year, month, 1);
  const startPad = first.getDay();
  const lastDay = daysInMonth(year, month);
  const cells: Array<{ dayKey: string; inMonth: boolean; date: Date }> = [];
  for (let index = 0; index < startPad; index += 1) {
    const date = new Date(year, month, index - startPad + 1);
    cells.push({ dayKey: localDayKey(date), inMonth: false, date });
  }
  for (let day = 1; day <= lastDay; day += 1) {
    const date = new Date(year, month, day);
    cells.push({ dayKey: localDayKey(date), inMonth: true, date });
  }
  let nextDay = 1;
  while (cells.length % 7 !== 0) {
    const date = new Date(year, month + 1, nextDay);
    cells.push({ dayKey: localDayKey(date), inMonth: false, date });
    nextDay += 1;
  }
  return cells;
}

export function ProgressDateCalendar({
  selectedDay,
  activityDays,
  onSelectDay,
}: {
  selectedDay: string;
  activityDays: string[];
  onSelectDay: (dayKey: string) => void;
}) {
  const selectedDate = parseDayKey(selectedDay);
  const year = selectedDate.getFullYear();
  const month = selectedDate.getMonth();
  const day = selectedDate.getDate();
  const todayKey = localDayKey();
  const today = parseDayKey(todayKey);
  const active = new Set(activityDays);
  const cells = monthCells(year, month);
  const activityYears = activityDays
    .map((item) => Number(item.slice(0, 4)))
    .filter((value) => Number.isFinite(value) && value > 2000);
  const minYear = Math.min(today.getFullYear() - 2, ...(activityYears.length > 0 ? activityYears : [today.getFullYear()]));
  const maxYear = Math.max(today.getFullYear() + 1, ...(activityYears.length > 0 ? activityYears : [today.getFullYear()]));
  const years = Array.from({ length: maxYear - minYear + 1 }, (_, index) => minYear + index);
  const dateOptions = Array.from({ length: daysInMonth(year, month) }, (_, index) => index + 1);

  const selectParts = (nextYear: number, nextMonth: number, nextDay: number) => {
    onSelectDay(localDayKey(new Date(nextYear, nextMonth, clampDay(nextYear, nextMonth, nextDay))));
  };

  const shiftMonth = (delta: number) => {
    const next = new Date(year, month + delta, 1);
    selectParts(next.getFullYear(), next.getMonth(), day);
  };

  return (
    <section className="overflow-hidden rounded-[24px] bg-white shadow-md shadow-black/5">
      <div className="bg-[#11183C] px-3 py-3 text-white">
        <p className="text-[10px] font-extrabold tracking-wide text-[#ADFF2F]">DATE FILTER</p>
        <div className="mt-2 grid grid-cols-3 gap-1.5">
          <label className="block">
            <span className="sr-only">Year</span>
            <select
              value={year}
              onChange={(event) => selectParts(Number(event.target.value), month, day)}
              className="h-8 w-full rounded-lg border-0 bg-white/10 px-1.5 text-[11px] font-extrabold text-white outline-none"
            >
              {years.map((item) => (
                <option key={item} value={item} className="text-slate-900">
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="sr-only">Month</span>
            <select
              value={month}
              onChange={(event) => selectParts(year, Number(event.target.value), day)}
              className="h-8 w-full rounded-lg border-0 bg-white/10 px-1.5 text-[11px] font-extrabold text-white outline-none"
            >
              {MONTHS.map((item, index) => (
                <option key={item} value={index} className="text-slate-900">
                  {item.slice(0, 3)}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="sr-only">Date</span>
            <select
              value={day}
              onChange={(event) => selectParts(year, month, Number(event.target.value))}
              className="h-8 w-full rounded-lg border-0 bg-white/10 px-1.5 text-[11px] font-extrabold text-white outline-none"
            >
              {dateOptions.map((item) => (
                <option key={item} value={item} className="text-slate-900">
                  {item}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="mt-2 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onSelectDay(todayKey)}
            className="rounded-lg bg-white/10 px-2 py-1 text-[10px] font-extrabold hover:bg-white/20"
          >
            Today
          </button>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 hover:bg-white/20"
              aria-label="Previous month"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 hover:bg-white/20"
              aria-label="Next month"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      <div className="px-2.5 py-2.5">
        <div className="grid grid-cols-7 text-center text-[10px] font-extrabold text-slate-400">
          {WEEKDAYS.map((item, index) => (
            <div key={`${item}-${index}`} className="py-0.5">
              {item}
            </div>
          ))}
        </div>
        <div className="mt-0.5 grid grid-cols-7 gap-0.5">
          {cells.map((cell) => {
            const selected = cell.dayKey === selectedDay;
            const isToday = cell.dayKey === todayKey;
            const hasActivity = active.has(cell.dayKey);
            return (
              <button
                key={`${cell.dayKey}-${cell.inMonth ? 'in' : 'out'}`}
                type="button"
                onClick={() => onSelectDay(cell.dayKey)}
                className={`relative flex h-8 flex-col items-center justify-center rounded-lg text-[11px] font-black transition ${
                  selected
                    ? 'bg-[#11183C] text-white'
                    : cell.inMonth
                      ? 'bg-slate-50 text-slate-800 hover:bg-[#F6FDE8]'
                      : 'bg-transparent text-slate-300 hover:bg-slate-50'
                }`}
              >
                <span className={isToday && !selected ? 'text-[#0B5FFF]' : undefined}>{cell.date.getDate()}</span>
                {hasActivity && (
                  <span className={`absolute bottom-0.5 h-1 w-1 rounded-full ${selected ? 'bg-[#ADFF2F]' : 'bg-[#58CC02]'}`} />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
