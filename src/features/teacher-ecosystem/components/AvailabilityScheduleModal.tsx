import { useEffect, useMemo, useState } from 'react';
import {
  CalendarCheck2,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Copy,
  Layers,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { GeminiIcon as Sparkles } from '@/components/ui/GeminiIcon';

export type AvailabilityScopeType =
  'SPECIFIC_DATES' | 'THIS_WEEK' | 'FULL_MONTH' | 'FULL_YEAR' | 'CUSTOM_RANGE';

export interface AvailabilityTimeWindow {
  startTime: string;
  endTime: string;
}

export interface AvailabilityWeekdayRule {
  dayOfWeek: number;
  enabled: boolean;
  windows: AvailabilityTimeWindow[];
}

export interface SavedAvailabilitySchedule {
  id: string;
  teacherId?: string;
  title: string;
  scopeType: AvailabilityScopeType;
  startDate: string;
  endDate: string;
  specificDates?: string[];
  weekdays: AvailabilityWeekdayRule[];
  excludedDates?: string[];
  dateOverrides?: Record<string, AvailabilityTimeWindow[]>;
  sessionDurationMinutes: number;
  bufferMinutes: number;
  timezone: string;
  courseIds?: string[];
  classTypes?: string[];
  color?: string;
  notes?: string;
  activeDateCount?: number;
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface UpsertAvailabilitySchedulePayload {
  title: string;
  scopeType: AvailabilityScopeType;
  startDate: string;
  endDate: string;
  specificDates: string[];
  weekdays: AvailabilityWeekdayRule[];
  excludedDates: string[];
  dateOverrides?: Record<string, AvailabilityTimeWindow[]>;
  sessionDurationMinutes: number;
  bufferMinutes: number;
  timezone: string;
  courseIds: string[];
  classTypes: string[];
  color: string;
  notes: string;
  replaceOverlapping: boolean;
}

export const SCHEDULE_COLORS = [
  { value: '#16A34A', label: 'Emerald' },
  { value: '#0D9488', label: 'Teal' },
  { value: '#0284C7', label: 'Ocean Blue' },
  { value: '#7C3AED', label: 'Violet' },
  { value: '#D97706', label: 'Amber' },
] as const;

export const SCOPE_LABELS: Record<AvailabilityScopeType, string> = {
  SPECIFIC_DATES: 'Selected Dates',
  THIS_WEEK: 'Weekly (1 Week)',
  FULL_MONTH: 'Full Month',
  FULL_YEAR: 'Full Year',
  CUSTOM_RANGE: 'Custom Date Range',
};

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const WEEKDAY_FULL = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;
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

const COMMON_TIMEZONES = [
  'Asia/Colombo',
  'Asia/Tokyo',
  'UTC',
  'Asia/Seoul',
  'Asia/Ho_Chi_Minh',
  'Asia/Kolkata',
  'Europe/London',
  'Europe/Berlin',
  'America/New_York',
  'America/Los_Angeles',
  'Australia/Sydney',
];

const TIME_PRESETS: Array<{ label: string; windows: AvailabilityTimeWindow[] }> = [
  { label: 'Morning (09:00–12:00)', windows: [{ startTime: '09:00', endTime: '12:00' }] },
  { label: 'Afternoon (13:00–17:00)', windows: [{ startTime: '13:00', endTime: '17:00' }] },
  { label: 'Evening (18:00–21:00)', windows: [{ startTime: '18:00', endTime: '21:00' }] },
  {
    label: 'Split Day (09:00–12:00 & 18:00–21:00)',
    windows: [
      { startTime: '09:00', endTime: '12:00' },
      { startTime: '18:00', endTime: '21:00' },
    ],
  },
  { label: 'Full Day (09:00–17:00)', windows: [{ startTime: '09:00', endTime: '17:00' }] },
];

const CLASS_TYPE_OPTIONS = [
  { id: 'PRIVATE_ONE_TO_ONE', label: 'Individual (1-on-1)' },
  { id: 'GROUP_CLASS', label: 'Group Class' },
  { id: 'SPECIAL_SESSION', label: 'Special Lecture / Session' },
  { id: 'TRIAL_CLASS', label: 'Trial Class' },
] as const;

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKeyLocal(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1);
}

function addDaysLocal(date: Date, delta: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + delta);
  return next;
}

function startOfWeekLocal(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() - d.getDay());
  return d;
}

function monthBounds(year: number, monthIndex: number): { startDate: string; endDate: string } {
  const first = new Date(year, monthIndex, 1);
  const last = new Date(year, monthIndex + 1, 0);
  return { startDate: toDateKey(first), endDate: toDateKey(last) };
}

function buildPickerCells(year: number, monthIndex: number): Date[] {
  const first = new Date(year, monthIndex, 1);
  const start = startOfWeekLocal(first);
  return Array.from({ length: 42 }, (_, idx) => addDaysLocal(start, idx));
}

export function clockToMinutes(clock: string): number {
  const [h, m] = clock.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return -1;
  return (h ?? 0) * 60 + (m ?? 0);
}

export function countBookableSlotsInWindow(
  window: AvailabilityTimeWindow,
  sessionMinutes: number,
  bufferMinutes: number,
): number {
  const s = clockToMinutes(window.startTime);
  const e = clockToMinutes(window.endTime);
  if (s < 0 || e <= s || sessionMinutes <= 0) return 0;
  const total = e - s;
  if (total < sessionMinutes) return 0;
  const step = Math.max(15, sessionMinutes + Math.max(0, bufferMinutes));
  return 1 + Math.floor((total - sessionMinutes) / step);
}

export function expandScheduleOccurrencesInRange(
  schedule: SavedAvailabilitySchedule,
  fromDate: Date,
  toDate: Date,
): Array<{
  dayKey: string;
  dayDate: Date;
  windows: AvailabilityTimeWindow[];
  isDateOverride: boolean;
}> {
  if (schedule.isActive === false) return [];
  const rangeStartKey = toDateKey(fromDate);
  const rangeEndKey = toDateKey(toDate);
  if (schedule.endDate < rangeStartKey || schedule.startDate > rangeEndKey) {
    return [];
  }

  const excluded = new Set(schedule.excludedDates ?? []);
  const overrides = schedule.dateOverrides ?? {};
  const out: Array<{
    dayKey: string;
    dayDate: Date;
    windows: AvailabilityTimeWindow[];
    isDateOverride: boolean;
  }> = [];

  if (schedule.scopeType === 'SPECIFIC_DATES') {
    const sharedWins = schedule.weekdays?.find((w) => w.windows?.length > 0)?.windows ?? [];
    const sortedDates = [...(schedule.specificDates ?? [])].sort();
    for (const dk of sortedDates) {
      if (dk < rangeStartKey || dk > rangeEndKey || excluded.has(dk)) continue;
      const custom = overrides[dk];
      const wins = custom && custom.length > 0 ? custom : sharedWins;
      if (wins.length === 0) continue;
      out.push({
        dayKey: dk,
        dayDate: parseDateKeyLocal(dk),
        windows: wins,
        isDateOverride: Boolean(custom && custom.length > 0),
      });
    }
    return out;
  }

  const effStartKey = schedule.startDate > rangeStartKey ? schedule.startDate : rangeStartKey;
  const effEndKey = schedule.endDate < rangeEndKey ? schedule.endDate : rangeEndKey;
  const endDt = parseDateKeyLocal(effEndKey);
  const weekdayMap = new Map<number, AvailabilityTimeWindow[]>();
  for (const w of schedule.weekdays ?? []) {
    if (w.enabled && (w.windows?.length ?? 0) > 0) {
      weekdayMap.set(w.dayOfWeek, w.windows);
    }
  }

  for (let cur = parseDateKeyLocal(effStartKey); cur <= endDt; cur = addDaysLocal(cur, 1)) {
    const dk = toDateKey(cur);
    if (excluded.has(dk)) continue;
    const custom = overrides[dk];
    if (custom && custom.length > 0) {
      out.push({ dayKey: dk, dayDate: cur, windows: custom, isDateOverride: true });
      continue;
    }
    const wins = weekdayMap.get(cur.getDay());
    if (wins && wins.length > 0) {
      out.push({ dayKey: dk, dayDate: cur, windows: wins, isDateOverride: false });
    }
  }
  return out;
}

interface AvailabilityScheduleModalProps {
  open: boolean;
  cursorDate: Date;
  defaultTimezone: string;
  teachingCourses: Array<{ courseId: string; title: string }>;
  savedSchedules: SavedAvailabilitySchedule[];
  editingSchedule: SavedAvailabilitySchedule | null;
  initialTab?: 'builder' | 'saved';
  saving: boolean;
  deletingId: string | null;
  onClose: () => void;
  onEditSchedule: (schedule: SavedAvailabilitySchedule | null) => void;
  onSave: (payload: UpsertAvailabilitySchedulePayload, scheduleId?: string) => void;
  onDelete: (scheduleId: string) => void;
}

export function AvailabilityScheduleModal({
  open,
  cursorDate,
  defaultTimezone,
  teachingCourses,
  savedSchedules,
  editingSchedule,
  initialTab = 'builder',
  saving,
  deletingId,
  onClose,
  onEditSchedule,
  onSave,
  onDelete,
}: AvailabilityScheduleModalProps) {
  const detectedTz = useMemo(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Tokyo';
    } catch {
      return 'Asia/Tokyo';
    }
  }, []);

  const [activeTab, setActiveTab] = useState<'builder' | 'saved'>(initialTab);
  const [title, setTitle] = useState('Available for Live Classes');
  const [color, setColor] = useState<string>('#16A34A');
  const [scopeType, setScopeType] = useState<AvailabilityScopeType>('FULL_MONTH');

  // Scope controls
  const [pickerYear, setPickerYear] = useState(() => cursorDate.getFullYear());
  const [pickerMonth, setPickerMonth] = useState(() => cursorDate.getMonth());
  const [specificDates, setSpecificDates] = useState<string[]>(() => [toDateKey(cursorDate)]);
  const [weekAnchorDate, setWeekAnchorDate] = useState(() =>
    toDateKey(startOfWeekLocal(cursorDate)),
  );
  const [targetMonth, setTargetMonth] = useState(() => cursorDate.getMonth());
  const [targetMonthYear, setTargetMonthYear] = useState(() => cursorDate.getFullYear());
  const [yearMode, setYearMode] = useState<'CALENDAR_YEAR' | 'ROLLING_12M'>('CALENDAR_YEAR');
  const [targetYear, setTargetYear] = useState(() => cursorDate.getFullYear());
  const [customStartDate, setCustomStartDate] = useState(() => toDateKey(cursorDate));
  const [customEndDate, setCustomEndDate] = useState(() => toDateKey(addDaysLocal(cursorDate, 30)));

  // Day & time controls
  const [selectedDays, setSelectedDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [customHoursPerDay, setCustomHoursPerDay] = useState(false);
  const [sharedWindows, setSharedWindows] = useState<AvailabilityTimeWindow[]>([
    { startTime: '18:00', endTime: '21:00' },
  ]);
  const [perDayWindows, setPerDayWindows] = useState<Record<number, AvailabilityTimeWindow[]>>(
    () => ({
      0: [{ startTime: '09:00', endTime: '12:00' }],
      1: [{ startTime: '18:00', endTime: '21:00' }],
      2: [{ startTime: '18:00', endTime: '21:00' }],
      3: [{ startTime: '18:00', endTime: '21:00' }],
      4: [{ startTime: '18:00', endTime: '21:00' }],
      5: [{ startTime: '18:00', endTime: '21:00' }],
      6: [{ startTime: '09:00', endTime: '12:00' }],
    }),
  );

  // Slot & rule metadata
  const [sessionDurationMinutes, setSessionDurationMinutes] = useState(60);
  const [bufferMinutes, setBufferMinutes] = useState(10);
  const [timezone, setTimezone] = useState(defaultTimezone || detectedTz);
  const [selectedCourseIds, setSelectedCourseIds] = useState<string[]>([]);
  const [selectedClassTypes, setSelectedClassTypes] = useState<string[]>([
    'PRIVATE_ONE_TO_ONE',
    'GROUP_CLASS',
    'TRIAL_CLASS',
  ]);
  const [excludedDates, setExcludedDates] = useState<string[]>([]);
  const [excludeInput, setExcludeInput] = useState('');
  const [notes, setNotes] = useState('');
  const [replaceOverlapping, setReplaceOverlapping] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setActiveTab(initialTab);
    setValidationError(null);

    if (editingSchedule) {
      setTitle(editingSchedule.title || 'Available for Live Classes');
      setColor(editingSchedule.color || '#16A34A');
      setScopeType(editingSchedule.scopeType);
      setSessionDurationMinutes(editingSchedule.sessionDurationMinutes || 60);
      setBufferMinutes(editingSchedule.bufferMinutes ?? 10);
      setTimezone(editingSchedule.timezone || defaultTimezone || detectedTz);
      setSelectedCourseIds(editingSchedule.courseIds ?? []);
      setSelectedClassTypes(
        (editingSchedule.classTypes?.length ?? 0) > 0
          ? (editingSchedule.classTypes ?? [])
          : ['PRIVATE_ONE_TO_ONE', 'GROUP_CLASS', 'TRIAL_CLASS'],
      );
      setExcludedDates(editingSchedule.excludedDates ?? []);
      setNotes(editingSchedule.notes ?? '');
      setReplaceOverlapping(false);

      const startDt = parseDateKeyLocal(editingSchedule.startDate);
      setPickerYear(startDt.getFullYear());
      setPickerMonth(startDt.getMonth());
      setTargetMonth(startDt.getMonth());
      setTargetMonthYear(startDt.getFullYear());
      setTargetYear(startDt.getFullYear());
      setWeekAnchorDate(toDateKey(startOfWeekLocal(startDt)));
      setCustomStartDate(editingSchedule.startDate);
      setCustomEndDate(editingSchedule.endDate);

      if (editingSchedule.scopeType === 'FULL_YEAR') {
        const isJanToDec =
          editingSchedule.startDate.endsWith('-01-01') &&
          editingSchedule.endDate.endsWith('-12-31');
        setYearMode(isJanToDec ? 'CALENDAR_YEAR' : 'ROLLING_12M');
      }

      if (editingSchedule.scopeType === 'SPECIFIC_DATES') {
        setSpecificDates(editingSchedule.specificDates ?? []);
        const wins = editingSchedule.weekdays?.find((w) => w.windows?.length > 0)?.windows ?? [
          { startTime: '18:00', endTime: '21:00' },
        ];
        setSharedWindows(wins.map((w) => ({ ...w })));
        setCustomHoursPerDay(false);
      } else {
        const enabledRules = (editingSchedule.weekdays ?? []).filter(
          (w) => w.enabled && w.windows.length > 0,
        );
        setSelectedDays(enabledRules.map((w) => w.dayOfWeek));
        const firstSig = JSON.stringify(enabledRules[0]?.windows ?? []);
        const allSame = enabledRules.every((r) => JSON.stringify(r.windows) === firstSig);
        setCustomHoursPerDay(!allSame && enabledRules.length > 1);
        if (enabledRules[0]) {
          setSharedWindows(enabledRules[0].windows.map((w) => ({ ...w })));
        }
        const map: Record<number, AvailabilityTimeWindow[]> = {};
        for (let d = 0; d <= 6; d += 1) {
          const found = editingSchedule.weekdays?.find((w) => w.dayOfWeek === d);
          map[d] =
            found && found.windows.length > 0
              ? found.windows.map((w) => ({ ...w }))
              : [{ startTime: '18:00', endTime: '21:00' }];
        }
        setPerDayWindows(map);
      }
      return;
    }

    // Fresh schedule defaults aligned with current calendar cursor
    setTitle('Available for Live Classes');
    setColor('#16A34A');
    setScopeType('FULL_MONTH');
    setPickerYear(cursorDate.getFullYear());
    setPickerMonth(cursorDate.getMonth());
    setSpecificDates([toDateKey(cursorDate)]);
    setWeekAnchorDate(toDateKey(startOfWeekLocal(cursorDate)));
    setTargetMonth(cursorDate.getMonth());
    setTargetMonthYear(cursorDate.getFullYear());
    setYearMode('CALENDAR_YEAR');
    setTargetYear(cursorDate.getFullYear());
    setCustomStartDate(toDateKey(cursorDate));
    setCustomEndDate(toDateKey(addDaysLocal(cursorDate, 30)));
    setSelectedDays([1, 2, 3, 4, 5]);
    setCustomHoursPerDay(false);
    setSharedWindows([{ startTime: '18:00', endTime: '21:00' }]);
    setTimezone(defaultTimezone || detectedTz);
    setExcludedDates([]);
    setNotes('');
    setReplaceOverlapping(false);
  }, [open, editingSchedule, cursorDate, defaultTimezone, detectedTz, initialTab]);

  const effectiveRange = useMemo((): { startDate: string; endDate: string } => {
    if (scopeType === 'SPECIFIC_DATES') {
      const sorted = [...specificDates].sort();
      return {
        startDate: sorted[0] ?? toDateKey(cursorDate),
        endDate: sorted[sorted.length - 1] ?? toDateKey(cursorDate),
      };
    }
    if (scopeType === 'THIS_WEEK') {
      const ws = startOfWeekLocal(parseDateKeyLocal(weekAnchorDate));
      return {
        startDate: toDateKey(ws),
        endDate: toDateKey(addDaysLocal(ws, 6)),
      };
    }
    if (scopeType === 'FULL_MONTH') {
      return monthBounds(targetMonthYear, targetMonth);
    }
    if (scopeType === 'FULL_YEAR') {
      if (yearMode === 'CALENDAR_YEAR') {
        return {
          startDate: `${targetYear}-01-01`,
          endDate: `${targetYear}-12-31`,
        };
      }
      const start = new Date();
      const end = new Date(start.getFullYear() + 1, start.getMonth(), start.getDate() - 1);
      return {
        startDate: toDateKey(start),
        endDate: toDateKey(end),
      };
    }
    return {
      startDate: customStartDate,
      endDate: customEndDate,
    };
  }, [
    scopeType,
    specificDates,
    cursorDate,
    weekAnchorDate,
    targetMonthYear,
    targetMonth,
    yearMode,
    targetYear,
    customStartDate,
    customEndDate,
  ]);

  const builtWeekdays = useMemo((): AvailabilityWeekdayRule[] => {
    if (scopeType === 'SPECIFIC_DATES') {
      return [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
        dayOfWeek,
        enabled: true,
        windows: sharedWindows,
      }));
    }
    const set = new Set(selectedDays);
    return [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => {
      const enabled = set.has(dayOfWeek);
      const wins = customHoursPerDay ? (perDayWindows[dayOfWeek] ?? []) : sharedWindows;
      return {
        dayOfWeek,
        enabled,
        windows: enabled ? wins : [],
      };
    });
  }, [scopeType, selectedDays, customHoursPerDay, perDayWindows, sharedWindows]);

  const livePreview = useMemo(() => {
    const draftSchedule: SavedAvailabilitySchedule = {
      id: 'preview',
      title,
      scopeType,
      startDate: effectiveRange.startDate,
      endDate: effectiveRange.endDate,
      specificDates,
      weekdays: builtWeekdays,
      excludedDates,
      sessionDurationMinutes,
      bufferMinutes,
      timezone,
    };
    if (!effectiveRange.startDate || !effectiveRange.endDate) {
      return { daysCount: 0, totalHours: 0, totalSlots: 0 };
    }
    if (effectiveRange.endDate < effectiveRange.startDate) {
      return { daysCount: 0, totalHours: 0, totalSlots: 0 };
    }
    const occurrences = expandScheduleOccurrencesInRange(
      draftSchedule,
      parseDateKeyLocal(effectiveRange.startDate),
      parseDateKeyLocal(effectiveRange.endDate),
    );
    let totalMinutes = 0;
    let totalSlots = 0;
    for (const occ of occurrences) {
      for (const win of occ.windows) {
        const s = clockToMinutes(win.startTime);
        const e = clockToMinutes(win.endTime);
        if (s >= 0 && e > s) {
          totalMinutes += e - s;
          totalSlots += countBookableSlotsInWindow(win, sessionDurationMinutes, bufferMinutes);
        }
      }
    }
    return {
      daysCount: occurrences.length,
      totalHours: Math.round((totalMinutes / 60) * 10) / 10,
      totalSlots,
    };
  }, [
    title,
    scopeType,
    effectiveRange,
    specificDates,
    builtWeekdays,
    excludedDates,
    sessionDurationMinutes,
    bufferMinutes,
    timezone,
  ]);

  if (!open) return null;

  const toggleWeekday = (dow: number) => {
    setSelectedDays((prev) =>
      prev.includes(dow) ? prev.filter((d) => d !== dow) : [...prev, dow].sort(),
    );
  };

  const toggleSpecificDate = (dk: string) => {
    setSpecificDates((prev) =>
      prev.includes(dk) ? prev.filter((d) => d !== dk) : [...prev, dk].sort(),
    );
  };

  const selectDatesInPickerMonth = (predicate: (d: Date) => boolean) => {
    const last = new Date(pickerYear, pickerMonth + 1, 0).getDate();
    const picked: string[] = [];
    for (let day = 1; day <= last; day += 1) {
      const dt = new Date(pickerYear, pickerMonth, day);
      if (predicate(dt)) picked.push(toDateKey(dt));
    }
    setSpecificDates((prev) => Array.from(new Set([...prev, ...picked])).sort());
  };

  const updateSharedWindow = (idx: number, field: 'startTime' | 'endTime', value: string) => {
    setSharedWindows((prev) => prev.map((w, i) => (i === idx ? { ...w, [field]: value } : w)));
  };

  const updatePerDayWindow = (
    dow: number,
    idx: number,
    field: 'startTime' | 'endTime',
    value: string,
  ) => {
    setPerDayWindows((prev) => ({
      ...prev,
      [dow]: (prev[dow] ?? []).map((w, i) => (i === idx ? { ...w, [field]: value } : w)),
    }));
  };

  const copyDayToAllEnabled = (sourceDow: number) => {
    const sourceWins = (perDayWindows[sourceDow] ?? []).map((w) => ({ ...w }));
    setPerDayWindows((prev) => {
      const next = { ...prev };
      for (const dow of selectedDays) {
        next[dow] = sourceWins.map((w) => ({ ...w }));
      }
      return next;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    if (scopeType === 'SPECIFIC_DATES' && specificDates.length === 0) {
      setValidationError('Click at least one date on the calendar to mark as available.');
      return;
    }
    if (scopeType !== 'SPECIFIC_DATES' && selectedDays.length === 0) {
      setValidationError('Select at least one day of the week.');
      return;
    }

    const activeWins =
      scopeType === 'SPECIFIC_DATES' || !customHoursPerDay
        ? sharedWindows
        : selectedDays.flatMap((d) => perDayWindows[d] ?? []);

    for (const w of activeWins) {
      const s = clockToMinutes(w.startTime);
      const end = clockToMinutes(w.endTime);
      if (s < 0 || end < 0 || end <= s) {
        setValidationError(
          `Invalid time slot (${w.startTime} – ${w.endTime}). End time must be after start time.`,
        );
        return;
      }
    }

    if (livePreview.daysCount === 0) {
      setValidationError(
        'No available dates match your selected days and date range. Check your selected weekdays or dates.',
      );
      return;
    }

    onSave(
      {
        title: title.trim() || 'Available for Live Classes',
        scopeType,
        startDate: effectiveRange.startDate,
        endDate: effectiveRange.endDate,
        specificDates: scopeType === 'SPECIFIC_DATES' ? specificDates : [],
        weekdays: builtWeekdays,
        excludedDates: scopeType === 'SPECIFIC_DATES' ? [] : excludedDates,
        dateOverrides: editingSchedule?.dateOverrides,
        sessionDurationMinutes,
        bufferMinutes,
        timezone,
        courseIds: selectedCourseIds,
        classTypes: selectedClassTypes,
        color,
        notes: notes.trim(),
        replaceOverlapping,
      },
      editingSchedule?.id,
    );
  };

  const timezoneOptions = Array.from(
    new Set([timezone, defaultTimezone, detectedTz, ...COMMON_TIMEZONES].filter(Boolean)),
  );
  const yearChoices = [
    cursorDate.getFullYear() - 1,
    cursorDate.getFullYear(),
    cursorDate.getFullYear() + 1,
    cursorDate.getFullYear() + 2,
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Availability Schedule"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3 backdrop-blur-xs sm:p-5"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-[#DADCE0] bg-white text-[#3C4043] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-[#DADCE0] bg-[#F8FAFC] px-5 py-4">
          <div className="flex items-center gap-3">
            <span
              className="flex h-10 w-10 items-center justify-center rounded-2xl text-white shadow-xs"
              style={{ backgroundColor: color }}
            >
              <CalendarCheck2 className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                {editingSchedule ? 'Edit Availability Schedule' : 'Availability Schedule'}
              </h2>
              <p className="text-xs text-slate-500">
                Set free days and class hours for selected dates, a week, a full month, or the full
                year
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close availability schedule"
            className="rounded-full p-2 text-slate-500 hover:bg-slate-200/70 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Sub-Tabs: Builder vs Saved Schedules */}
        <div className="flex shrink-0 items-center justify-between border-b border-[#DADCE0] bg-white px-5 py-2">
          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setActiveTab('builder')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                activeTab === 'builder'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {editingSchedule ? 'Edit Schedule' : 'New Availability'}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('saved')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                activeTab === 'saved'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Saved Schedules ({savedSchedules.length})</span>
            </button>
          </div>

          {editingSchedule && activeTab === 'builder' && (
            <button
              type="button"
              onClick={() => onEditSchedule(null)}
              className="text-xs font-bold text-[#1A73E8] hover:underline"
            >
              + Create new schedule instead
            </button>
          )}
        </div>

        {activeTab === 'saved' ? (
          <div className="flex-1 space-y-3 overflow-y-auto p-5">
            {savedSchedules.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
                <CalendarDays className="mx-auto h-8 w-8 text-slate-400" />
                <p className="mt-3 text-sm font-bold text-slate-800">
                  No availability schedules saved yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Create a schedule for selected dates, a week, a full month, or the full year so
                  students and your calendar know when you are free for live classes.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('builder')}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#16A34A] px-4 py-2 text-xs font-bold text-white"
                >
                  <Plus className="h-4 w-4" />
                  Create Availability Schedule
                </button>
              </div>
            ) : (
              savedSchedules.map((sched) => {
                const enabledDays =
                  sched.scopeType === 'SPECIFIC_DATES'
                    ? `${sched.specificDates?.length ?? 0} selected date(s)`
                    : (sched.weekdays ?? [])
                        .filter((w) => w.enabled)
                        .map((w) => WEEKDAY_SHORT[w.dayOfWeek])
                        .join(', ');
                const sampleWins =
                  (sched.weekdays ?? [])
                    .find((w) => w.enabled && w.windows.length > 0)
                    ?.windows.map((w) => `${w.startTime}–${w.endTime}`)
                    .join(', ') ?? '';

                return (
                  <div
                    key={sched.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="h-3 w-3 shrink-0 rounded-full"
                          style={{ backgroundColor: sched.color || '#16A34A' }}
                        />
                        <h3 className="truncate text-sm font-bold text-slate-900">{sched.title}</h3>
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                          {SCOPE_LABELS[sched.scopeType] ?? sched.scopeType}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">
                        <strong>{sched.startDate}</strong> to <strong>{sched.endDate}</strong> ·{' '}
                        {enabledDays}
                        {sampleWins ? ` · ${sampleWins}` : ''}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {sched.sessionDurationMinutes}m class slots · {sched.bufferMinutes}m buffer
                        · {sched.timezone}
                        {(sched.excludedDates?.length ?? 0) > 0
                          ? ` · ${sched.excludedDates?.length} excluded date(s)`
                          : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onEditSchedule(sched);
                          setActiveTab('builder');
                        }}
                        className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === sched.id}
                        onClick={() => onDelete(sched.id)}
                        className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        {deletingId === sched.id ? 'Removing...' : 'Delete'}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              {/* 1. Schedule Title & Color */}
              <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
                <label className="block text-xs font-bold text-slate-700">
                  Schedule Title
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Available for Live Classes"
                    className="mt-1 h-10 w-full rounded-xl border border-[#DADCE0] bg-white px-3 text-sm font-medium text-slate-900 focus:border-[#16A34A] focus:outline-none"
                  />
                </label>

                <div>
                  <span className="block text-xs font-bold text-slate-700">Calendar Color</span>
                  <div className="mt-1.5 flex h-10 items-center gap-2">
                    {SCHEDULE_COLORS.map((swatch) => (
                      <button
                        key={swatch.value}
                        type="button"
                        title={swatch.label}
                        aria-label={`Color ${swatch.label}`}
                        onClick={() => setColor(swatch.value)}
                        className={`h-7 w-7 rounded-full transition ${
                          color === swatch.value
                            ? 'scale-110 ring-2 ring-slate-900 ring-offset-2'
                            : ''
                        }`}
                        style={{ backgroundColor: swatch.value }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* 2. Apply Schedule Scope (Specific Dates / This Week / Full Month / Full Year / Custom) */}
              <div>
                <span className="block text-xs font-bold text-slate-700">
                  1. Choose Schedule Duration / Scope
                </span>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {(
                    [
                      { id: 'SPECIFIC_DATES', title: 'Selected Dates', sub: 'Pick exact days' },
                      { id: 'THIS_WEEK', title: 'One Week', sub: 'Selected week' },
                      { id: 'FULL_MONTH', title: 'Full Month', sub: 'Entire month' },
                      { id: 'FULL_YEAR', title: 'Full Year', sub: 'Entire 12 months' },
                      { id: 'CUSTOM_RANGE', title: 'Custom Range', sub: 'From – To dates' },
                    ] as const
                  ).map((opt) => {
                    const active = scopeType === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setScopeType(opt.id)}
                        className={`rounded-2xl border p-2.5 text-left transition ${
                          active
                            ? 'border-[#16A34A] bg-emerald-50/80 text-slate-900 shadow-2xs'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <span className="block text-xs font-extrabold">{opt.title}</span>
                        <span className="mt-0.5 block text-[11px] text-slate-500">{opt.sub}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Dynamic Scope Configuration Box */}
                <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
                  {scopeType === 'SPECIFIC_DATES' && (
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const prev = new Date(pickerYear, pickerMonth - 1, 1);
                              setPickerYear(prev.getFullYear());
                              setPickerMonth(prev.getMonth());
                            }}
                            className="rounded-full border border-slate-200 bg-white p-1.5 hover:bg-slate-100"
                            aria-label="Previous month"
                          >
                            <ChevronLeft className="h-4 w-4" />
                          </button>
                          <span className="min-w-36 text-center text-sm font-bold text-slate-900">
                            {MONTH_NAMES[pickerMonth]} {pickerYear}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const next = new Date(pickerYear, pickerMonth + 1, 1);
                              setPickerYear(next.getFullYear());
                              setPickerMonth(next.getMonth());
                            }}
                            className="rounded-full border border-slate-200 bg-white p-1.5 hover:bg-slate-100"
                            aria-label="Next month"
                          >
                            <ChevronRight className="h-4 w-4" />
                          </button>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              selectDatesInPickerMonth((d) => d.getDay() >= 1 && d.getDay() <= 5)
                            }
                            className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold hover:bg-slate-100"
                          >
                            + Month Weekdays
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              selectDatesInPickerMonth((d) => d.getDay() === 0 || d.getDay() === 6)
                            }
                            className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold hover:bg-slate-100"
                          >
                            + Month Weekends
                          </button>
                          <button
                            type="button"
                            onClick={() => selectDatesInPickerMonth(() => true)}
                            className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold hover:bg-slate-100"
                          >
                            + Whole Month
                          </button>
                          <button
                            type="button"
                            onClick={() => setSpecificDates([])}
                            className="rounded-full border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-50"
                          >
                            Clear ({specificDates.length})
                          </button>
                        </div>
                      </div>

                      <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-slate-500">
                        {WEEKDAY_SHORT.map((d) => (
                          <span key={d}>{d}</span>
                        ))}
                      </div>
                      <div className="mt-1 grid grid-cols-7 gap-1">
                        {buildPickerCells(pickerYear, pickerMonth).map((cell) => {
                          const dk = toDateKey(cell);
                          const inMonth = cell.getMonth() === pickerMonth;
                          const picked = specificDates.includes(dk);
                          return (
                            <button
                              key={dk}
                              type="button"
                              onClick={() => toggleSpecificDate(dk)}
                              className={`flex h-9 items-center justify-center rounded-xl text-xs font-bold transition ${
                                picked
                                  ? 'bg-[#16A34A] text-white shadow-xs'
                                  : inMonth
                                    ? 'bg-white text-slate-800 hover:bg-emerald-50'
                                    : 'bg-transparent text-slate-400 hover:bg-slate-200/50'
                              }`}
                            >
                              {cell.getDate()}
                            </button>
                          );
                        })}
                      </div>
                      <p className="mt-2 text-[11px] font-medium text-slate-500">
                        Click any date(s) above to toggle availability. Selected:{' '}
                        <strong className="text-slate-900">{specificDates.length} day(s)</strong>
                      </p>
                    </div>
                  )}

                  {scopeType === 'THIS_WEEK' && (
                    <div className="grid gap-3 sm:grid-cols-2 sm:items-center">
                      <label className="block text-xs font-bold text-slate-700">
                        Select Any Day in Target Week
                        <input
                          type="date"
                          value={weekAnchorDate}
                          onChange={(e) => setWeekAnchorDate(e.target.value)}
                          className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                        />
                      </label>
                      <div className="rounded-xl bg-white p-3 text-xs text-slate-600">
                        <span className="block font-bold text-slate-900">Active Week Window</span>
                        <span>
                          {effectiveRange.startDate} (Sun) → {effectiveRange.endDate} (Sat)
                        </span>
                      </div>
                    </div>
                  )}

                  {scopeType === 'FULL_MONTH' && (
                    <div className="grid gap-3 sm:grid-cols-3 sm:items-end">
                      <label className="block text-xs font-bold text-slate-700">
                        Month
                        <select
                          value={targetMonth}
                          onChange={(e) => setTargetMonth(Number(e.target.value))}
                          className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium"
                        >
                          {MONTH_NAMES.map((mName, idx) => (
                            <option key={mName} value={idx}>
                              {mName}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block text-xs font-bold text-slate-700">
                        Year
                        <select
                          value={targetMonthYear}
                          onChange={(e) => setTargetMonthYear(Number(e.target.value))}
                          className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium"
                        >
                          {yearChoices.map((yr) => (
                            <option key={yr} value={yr}>
                              {yr}
                            </option>
                          ))}
                        </select>
                      </label>
                      <div className="rounded-xl bg-white p-2.5 text-xs text-slate-600">
                        <span className="block font-bold text-slate-900">Full Month Range</span>
                        <span>
                          {effectiveRange.startDate} → {effectiveRange.endDate}
                        </span>
                      </div>
                    </div>
                  )}

                  {scopeType === 'FULL_YEAR' && (
                    <div className="grid gap-3 sm:grid-cols-3 sm:items-end">
                      <label className="block text-xs font-bold text-slate-700">
                        Year Coverage Type
                        <select
                          value={yearMode}
                          onChange={(e) =>
                            setYearMode(e.target.value as 'CALENDAR_YEAR' | 'ROLLING_12M')
                          }
                          className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium"
                        >
                          <option value="CALENDAR_YEAR">Full Calendar Year (Jan – Dec)</option>
                          <option value="ROLLING_12M">Next 12 Months from Today</option>
                        </select>
                      </label>
                      {yearMode === 'CALENDAR_YEAR' ? (
                        <label className="block text-xs font-bold text-slate-700">
                          Year
                          <select
                            value={targetYear}
                            onChange={(e) => setTargetYear(Number(e.target.value))}
                            className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium"
                          >
                            {yearChoices.map((yr) => (
                              <option key={yr} value={yr}>
                                {yr}
                              </option>
                            ))}
                          </select>
                        </label>
                      ) : (
                        <div className="rounded-xl bg-white p-2.5 text-xs text-slate-600">
                          <span className="block font-bold text-slate-900">Rolling 365 Days</span>
                          <span>Starts today for 12 full months</span>
                        </div>
                      )}
                      <div className="rounded-xl bg-white p-2.5 text-xs text-slate-600">
                        <span className="block font-bold text-slate-900">Full Year Range</span>
                        <span>
                          {effectiveRange.startDate} → {effectiveRange.endDate}
                        </span>
                      </div>
                    </div>
                  )}

                  {scopeType === 'CUSTOM_RANGE' && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block text-xs font-bold text-slate-700">
                        Start Date
                        <input
                          type="date"
                          value={customStartDate}
                          onChange={(e) => setCustomStartDate(e.target.value)}
                          className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                        />
                      </label>
                      <label className="block text-xs font-bold text-slate-700">
                        End Date
                        <input
                          type="date"
                          value={customEndDate}
                          onChange={(e) => setCustomEndDate(e.target.value)}
                          className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                        />
                      </label>
                    </div>
                  )}
                </div>
              </div>

              {/* 3. Days of the Week Selector (for Week / Month / Year / Custom Range) */}
              {scopeType !== 'SPECIFIC_DATES' && (
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-700">
                      2. Select Available Days of the Week (1 or Multiple Days)
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSelectedDays([1, 2, 3, 4, 5])}
                        className="rounded-full border border-slate-200 px-2.5 py-1 text-[11px] font-bold hover:bg-slate-100"
                      >
                        Weekdays (Mon–Fri)
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedDays([0, 6])}
                        className="rounded-full border border-slate-200 px-2.5 py-1 text-[11px] font-bold hover:bg-slate-100"
                      >
                        Weekends (Sat–Sun)
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedDays([0, 1, 2, 3, 4, 5, 6])}
                        className="rounded-full border border-slate-200 px-2.5 py-1 text-[11px] font-bold hover:bg-slate-100"
                      >
                        Every Day
                      </button>
                    </div>
                  </div>

                  <div className="mt-2 grid grid-cols-7 gap-1.5">
                    {WEEKDAY_SHORT.map((label, dow) => {
                      const active = selectedDays.includes(dow);
                      return (
                        <button
                          key={label}
                          type="button"
                          onClick={() => toggleWeekday(dow)}
                          className={`flex h-11 flex-col items-center justify-center rounded-xl border text-xs font-extrabold transition ${
                            active
                              ? 'border-[#16A34A] bg-[#16A34A] text-white shadow-xs'
                              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          <span>{label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 4. Free Class Time Windows */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-700">
                    {scopeType === 'SPECIFIC_DATES'
                      ? '2. Free Time Slots for Selected Date(s)'
                      : '3. Free Time Slots for Live Classes'}
                  </span>

                  {scopeType !== 'SPECIFIC_DATES' && (
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700">
                      <input
                        type="checkbox"
                        checked={customHoursPerDay}
                        onChange={(e) => setCustomHoursPerDay(e.target.checked)}
                        className="rounded accent-[#16A34A]"
                      />
                      <span>Different hours for each weekday</span>
                    </label>
                  )}
                </div>

                {/* Quick Time Presets */}
                {(!customHoursPerDay || scopeType === 'SPECIFIC_DATES') && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {TIME_PRESETS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setSharedWindows(preset.windows.map((w) => ({ ...w })))}
                        className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:border-[#16A34A] hover:bg-emerald-50"
                      >
                        <Sparkles className="h-3 w-3 text-[#16A34A]" />
                        {preset.label}
                      </button>
                    ))}
                  </div>
                )}

                {/* Shared Time Windows */}
                {!customHoursPerDay || scopeType === 'SPECIFIC_DATES' ? (
                  <div className="mt-2.5 space-y-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
                    {sharedWindows.map((win, idx) => (
                      <div key={idx} className="flex flex-wrap items-center gap-2">
                        <Clock3 className="h-4 w-4 text-slate-400" />
                        <input
                          type="time"
                          aria-label={`Start time ${idx + 1}`}
                          value={win.startTime}
                          onChange={(e) => updateSharedWindow(idx, 'startTime', e.target.value)}
                          className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold"
                        />
                        <span className="text-xs font-bold text-slate-500">to</span>
                        <input
                          type="time"
                          aria-label={`End time ${idx + 1}`}
                          value={win.endTime}
                          onChange={(e) => updateSharedWindow(idx, 'endTime', e.target.value)}
                          className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold"
                        />
                        <span className="text-[11px] font-semibold text-emerald-700">
                          ({countBookableSlotsInWindow(win, sessionDurationMinutes, bufferMinutes)}{' '}
                          × {sessionDurationMinutes}m class slots)
                        </span>
                        {sharedWindows.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setSharedWindows((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="ml-auto rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                            aria-label="Remove time slot"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        setSharedWindows((prev) => [
                          ...prev,
                          { startTime: '14:00', endTime: '16:00' },
                        ])
                      }
                      className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-[#16A34A] shadow-2xs hover:bg-emerald-50"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add another time slot on same day
                    </button>
                  </div>
                ) : (
                  /* Per-Weekday Custom Time Windows */
                  <div className="mt-2.5 space-y-2.5">
                    {selectedDays.map((dow) => {
                      const wins = perDayWindows[dow] ?? [{ startTime: '18:00', endTime: '21:00' }];
                      return (
                        <div
                          key={dow}
                          className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3"
                        >
                          <div className="mb-2 flex items-center justify-between">
                            <span className="text-xs font-extrabold text-slate-900">
                              {WEEKDAY_FULL[dow]}
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => copyDayToAllEnabled(dow)}
                                className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-slate-900"
                              >
                                <Copy className="h-3 w-3" />
                                Copy to all selected days
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setPerDayWindows((prev) => ({
                                    ...prev,
                                    [dow]: [
                                      ...(prev[dow] ?? []),
                                      { startTime: '14:00', endTime: '16:00' },
                                    ],
                                  }))
                                }
                                className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-[#16A34A]"
                              >
                                <Plus className="h-3 w-3" />
                                Add slot
                              </button>
                            </div>
                          </div>
                          <div className="space-y-1.5">
                            {wins.map((win, idx) => (
                              <div key={idx} className="flex flex-wrap items-center gap-2">
                                <input
                                  type="time"
                                  value={win.startTime}
                                  onChange={(e) =>
                                    updatePerDayWindow(dow, idx, 'startTime', e.target.value)
                                  }
                                  className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold"
                                />
                                <span className="text-xs text-slate-500">to</span>
                                <input
                                  type="time"
                                  value={win.endTime}
                                  onChange={(e) =>
                                    updatePerDayWindow(dow, idx, 'endTime', e.target.value)
                                  }
                                  className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold"
                                />
                                {wins.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPerDayWindows((prev) => ({
                                        ...prev,
                                        [dow]: (prev[dow] ?? []).filter((_, i) => i !== idx),
                                      }))
                                    }
                                    className="rounded p-1 text-rose-600 hover:bg-rose-50"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 5. Class Slot Duration, Buffer, Timezone */}
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="block text-xs font-bold text-slate-700">
                  Class Slot Duration
                  <select
                    value={sessionDurationMinutes}
                    onChange={(e) => setSessionDurationMinutes(Number(e.target.value))}
                    className="mt-1 h-10 w-full rounded-xl border border-[#DADCE0] bg-white px-3 text-sm font-medium"
                  >
                    <option value={30}>30 minutes</option>
                    <option value={45}>45 minutes</option>
                    <option value={60}>60 minutes (1 hour)</option>
                    <option value={90}>90 minutes (1.5 hours)</option>
                    <option value={120}>120 minutes (2 hours)</option>
                  </select>
                </label>

                <label className="block text-xs font-bold text-slate-700">
                  Break Between Classes
                  <select
                    value={bufferMinutes}
                    onChange={(e) => setBufferMinutes(Number(e.target.value))}
                    className="mt-1 h-10 w-full rounded-xl border border-[#DADCE0] bg-white px-3 text-sm font-medium"
                  >
                    <option value={0}>No break (0 min)</option>
                    <option value={10}>10 minutes</option>
                    <option value={15}>15 minutes</option>
                    <option value={30}>30 minutes</option>
                  </select>
                </label>

                <label className="block text-xs font-bold text-slate-700">
                  Timezone
                  <select
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-[#DADCE0] bg-white px-3 text-sm font-medium"
                  >
                    {timezoneOptions.map((tz) => (
                      <option key={tz} value={tz}>
                        {tz}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* 6. Class Types, Courses & Excluded Holiday Dates */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <span className="block text-xs font-bold text-slate-700">
                    Open For Class Types
                  </span>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {CLASS_TYPE_OPTIONS.map((ct) => {
                      const active = selectedClassTypes.includes(ct.id);
                      return (
                        <button
                          key={ct.id}
                          type="button"
                          onClick={() =>
                            setSelectedClassTypes((prev) =>
                              prev.includes(ct.id)
                                ? prev.length > 1
                                  ? prev.filter((x) => x !== ct.id)
                                  : prev
                                : [...prev, ct.id],
                            )
                          }
                          className={`rounded-full border px-3 py-1 text-xs font-bold transition ${
                            active
                              ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                              : 'border-slate-200 bg-white text-slate-500'
                          }`}
                        >
                          {ct.label}
                        </button>
                      );
                    })}
                  </div>

                  {teachingCourses.length > 0 && (
                    <div className="mt-3">
                      <span className="block text-xs font-bold text-slate-700">
                        Courses (leave empty for all your courses)
                      </span>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {teachingCourses.map((c) => {
                          const active = selectedCourseIds.includes(c.courseId);
                          return (
                            <button
                              key={c.courseId}
                              type="button"
                              onClick={() =>
                                setSelectedCourseIds((prev) =>
                                  prev.includes(c.courseId)
                                    ? prev.filter((id) => id !== c.courseId)
                                    : [...prev, c.courseId],
                                )
                              }
                              className={`rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
                                active
                                  ? 'border-slate-900 bg-slate-900 text-white'
                                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                              }`}
                            >
                              {c.title}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-3">
                  {scopeType !== 'SPECIFIC_DATES' && (
                    <div>
                      <span className="block text-xs font-bold text-slate-700">
                        Exclude Holidays / Personal Off-Dates (Optional)
                      </span>
                      <div className="mt-1.5 flex gap-2">
                        <input
                          type="date"
                          value={excludeInput}
                          onChange={(e) => setExcludeInput(e.target.value)}
                          className="h-9 flex-1 rounded-xl border border-slate-200 px-2.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (excludeInput && !excludedDates.includes(excludeInput)) {
                              setExcludedDates((prev) => [...prev, excludeInput].sort());
                              setExcludeInput('');
                            }
                          }}
                          className="rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold hover:bg-slate-100"
                        >
                          Exclude
                        </button>
                      </div>
                      {excludedDates.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {excludedDates.map((dk) => (
                            <span
                              key={dk}
                              className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700"
                            >
                              {dk}
                              <button
                                type="button"
                                onClick={() =>
                                  setExcludedDates((prev) => prev.filter((d) => d !== dk))
                                }
                                aria-label={`Remove excluded date ${dk}`}
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  <label className="block text-xs font-bold text-slate-700">
                    Notes (Optional)
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="e.g. Free for JLPT speaking & mock exam review"
                      className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 text-xs font-normal"
                    />
                  </label>
                </div>
              </div>

              {!editingSchedule && savedSchedules.length > 0 && (
                <label className="flex cursor-pointer items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50/60 px-3.5 py-2.5 text-xs font-semibold text-amber-900">
                  <input
                    type="checkbox"
                    checked={replaceOverlapping}
                    onChange={(e) => setReplaceOverlapping(e.target.checked)}
                    className="rounded accent-amber-600"
                  />
                  <span>
                    Replace existing availability schedules that overlap with{' '}
                    <strong>
                      {effectiveRange.startDate} → {effectiveRange.endDate}
                    </strong>
                  </span>
                </label>
              )}

              {validationError && (
                <p className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-700">
                  {validationError}
                </p>
              )}
            </div>

            {/* Live Impact Summary & Save Footer */}
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[#DADCE0] bg-[#F8FAFC] px-5 py-3.5">
              <div className="text-xs">
                <p className="font-extrabold text-slate-900">
                  {livePreview.daysCount} available day{livePreview.daysCount === 1 ? '' : 's'} ·{' '}
                  {livePreview.totalHours} free hrs · {livePreview.totalSlots} bookable class slot
                  {livePreview.totalSlots === 1 ? '' : 's'}
                </p>
                <p className="text-[11px] text-slate-500">
                  {SCOPE_LABELS[scopeType]} ({effectiveRange.startDate} → {effectiveRange.endDate})
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-full bg-[#16A34A] px-5 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
                >
                  {saving
                    ? 'Saving Schedule...'
                    : editingSchedule
                      ? 'Update Availability Schedule'
                      : 'Save Availability Schedule'}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
