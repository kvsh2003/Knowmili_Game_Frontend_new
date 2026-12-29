import { useEffect, useMemo, useState } from 'react';
import {
  CalendarCheck2,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Lock,
  Plus,
  User,
  Users,
  X,
} from 'lucide-react';
import { GeminiIcon as Sparkles } from '@/components/ui/GeminiIcon';
import { getSlotDurationHours, getWeekBoundsForDateKey } from '../teachingPackagePrice';

export type BookingConductingMode = 'INDIVIDUAL' | 'GROUP' | 'SPECIAL';

export type CalendarBookingRule =
  { kind: 'DAY_HIRE' } | { kind: 'LEVEL_HIRE'; requiredDays: number; levelTitle?: string };

export interface PublicAvailabilitySchedule {
  id: string;
  title: string;
  scopeType: string;
  startDate: string;
  endDate: string;
  specificDates?: string[];
  weekdays?: Array<{
    dayOfWeek: number;
    enabled: boolean;
    windows?: Array<{ startTime: string; endTime: string }>;
  }>;
  excludedDates?: string[];
  dateOverrides?: Record<string, Array<{ startTime: string; endTime: string }>>;
  sessionDurationMinutes?: number;
  bufferMinutes?: number;
  timezone?: string;
  courseIds?: string[];
  classTypes?: string[];
  color?: string;
  notes?: string;
}

export interface PublicUpcomingSession {
  id: string;
  classType: string;
  conductingMode: BookingConductingMode;
  isOpenSession: boolean;
  title: string;
  description?: string;
  courseId?: string;
  courseTitle?: string;
  startTimeUtc: string;
  endTimeUtc: string;
  timezone: string;
  dateKey: string;
  startTime: string;
  endTime: string;
  bookedCount: number;
  maxParticipants: number;
  seatsLeft: number;
}

export interface LegacyWeeklySchedule {
  timezone?: string;
  sessionDurationMinutes?: number;
  bufferMinutes?: number;
  weekdays?: Array<{
    dayOfWeek: number;
    enabled: boolean;
    windows?: Array<{ startTime: string; endTime: string }>;
  }>;
}

export interface BookableTeacherSlot {
  slotKey: string;
  mode: BookingConductingMode;
  dateKey: string;
  startTime: string;
  endTime: string;
  timezone: string;
  startTimeUtc: string;
  endTimeUtc: string;
  title: string;
  notes?: string;
  courseIds: string[];
  courseLabel?: string;
  availabilityScheduleId?: string;
  targetLiveClassId?: string;
  isArrangedSession: boolean;
  seatsLeft?: number;
  maxParticipants?: number;
  isAvailable: boolean;
  unavailableReason?: string;
}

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

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export const CONDUCTING_MODE_META: Record<
  BookingConductingMode,
  {
    label: string;
    shortLabel: string;
    badgeClass: string;
    dotClass: string;
    activeTabClass: string;
    description: string;
  }
> = {
  INDIVIDUAL: {
    label: 'Individual (1-on-1)',
    shortLabel: '1-on-1 Individual',
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    dotClass: 'bg-emerald-500',
    activeTabClass: 'border-emerald-600 bg-emerald-600 text-white',
    description: 'Private 1-on-1 lessons tailored to your personal learning pace.',
  },
  GROUP: {
    label: 'Group Class',
    shortLabel: 'Group Class',
    badgeClass: 'border-sky-200 bg-sky-50 text-sky-800',
    dotClass: 'bg-sky-500',
    activeTabClass: 'border-sky-600 bg-sky-600 text-white',
    description: 'Interactive small-group classes on scheduled dates with open seats.',
  },
  SPECIAL: {
    label: 'Special Lecture / Session',
    shortLabel: 'Special Session',
    badgeClass: 'border-violet-200 bg-violet-50 text-violet-800',
    dotClass: 'bg-violet-600',
    activeTabClass: 'border-violet-600 bg-violet-600 text-white',
    description:
      'Special exam lectures, workshops, and revision sessions arranged by the lecturer.',
  },
};

function toDateKeyLocal(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseDateKeyLocal(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1);
}

function clockToMinutes(clock: string): number {
  const [h, m] = clock.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function minutesToClock(total: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, total));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function zonedDateClockToUtcIso(dateKey: string, clock: string, timeZone: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const [hh, mm] = clock.split(':').map(Number);
  const guessUtc = Date.UTC(y || 2026, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0);
  try {
    const fmt = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    const parts = Object.fromEntries(
      fmt.formatToParts(new Date(guessUtc)).map((p) => [p.type, p.value]),
    );
    const tzHour = Number(parts.hour ?? 0) % 24;
    const asIfUtc = Date.UTC(
      Number(parts.year ?? y),
      Number(parts.month ?? m) - 1,
      Number(parts.day ?? d),
      tzHour,
      Number(parts.minute ?? mm),
      Number(parts.second ?? 0),
    );
    return new Date(guessUtc - (asIfUtc - guessUtc)).toISOString();
  } catch {
    return new Date(`${dateKey}T${clock}:00Z`).toISOString();
  }
}

export function formatReadableDateKey(dateKey: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return dateKey;
  const dt = parseDateKeyLocal(dateKey);
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function getScheduleModes(
  classTypes: string[] | undefined,
  offersGroupFallback?: boolean,
): BookingConductingMode[] {
  const clean = (classTypes ?? []).map((t) => t.trim()).filter(Boolean);
  if (clean.length === 0) {
    return offersGroupFallback ? ['INDIVIDUAL', 'GROUP'] : ['INDIVIDUAL'];
  }
  const modes = new Set<BookingConductingMode>();
  for (const ct of clean) {
    if (ct === 'PRIVATE_ONE_TO_ONE' || ct === 'TRIAL_CLASS' || ct === 'STUDENT_CONSULTATION') {
      modes.add('INDIVIDUAL');
    } else if (ct === 'GROUP_CLASS') {
      modes.add('GROUP');
    } else if (
      ct === 'SPECIAL_SESSION' ||
      ct === 'REVISION_CLASS' ||
      ct === 'MOCK_EXAM_DISCUSSION'
    ) {
      modes.add('SPECIAL');
    }
  }
  return modes.size > 0 ? Array.from(modes) : ['INDIVIDUAL'];
}

function getScheduleWindowsForDate(
  sch: PublicAvailabilitySchedule,
  dateKey: string,
): Array<{ startTime: string; endTime: string }> {
  if (dateKey < sch.startDate || dateKey > sch.endDate) return [];
  if ((sch.excludedDates ?? []).includes(dateKey)) return [];
  const override = sch.dateOverrides?.[dateKey];
  if (Array.isArray(override) && override.length > 0) {
    return override;
  }
  if (sch.scopeType === 'SPECIFIC_DATES') {
    if (!(sch.specificDates ?? []).includes(dateKey)) return [];
    const firstWithWins = (sch.weekdays ?? []).find(
      (w) => w.enabled && Array.isArray(w.windows) && w.windows.length > 0,
    );
    return firstWithWins?.windows ?? [];
  }
  const dow = parseDateKeyLocal(dateKey).getDay();
  const rule = (sch.weekdays ?? []).find((w) => Number(w.dayOfWeek) === dow);
  if (!rule || !rule.enabled || !Array.isArray(rule.windows)) return [];
  return rule.windows;
}

function sliceWindowIntoSlots(
  startTime: string,
  endTime: string,
  durationMinutes: number,
  bufferMinutes: number,
): Array<{ startTime: string; endTime: string }> {
  const startMin = clockToMinutes(startTime);
  const endMin = clockToMinutes(endTime);
  if (endMin <= startMin) return [];
  const dur = Math.max(15, durationMinutes || 60);
  const step = dur + Math.max(0, bufferMinutes || 0);
  if (endMin - startMin < dur) {
    return [{ startTime, endTime }];
  }
  const results: Array<{ startTime: string; endTime: string }> = [];
  for (let cursor = startMin; cursor + dur <= endMin; cursor += step) {
    results.push({
      startTime: minutesToClock(cursor),
      endTime: minutesToClock(cursor + dur),
    });
  }
  return results;
}

export function buildBookableSlotsForDateRange(input: {
  fromDateKey: string;
  toDateKey: string;
  availabilitySchedules?: PublicAvailabilitySchedule[];
  upcomingSessions?: PublicUpcomingSession[];
  legacySchedule?: LegacyWeeklySchedule | null;
  defaultTimezone?: string;
  offersGroupClasses?: boolean;
  courseTitleMap?: Map<string, string>;
  nowMs?: number;
}): BookableTeacherSlot[] {
  const schedules = input.availabilitySchedules ?? [];
  const upcoming = input.upcomingSessions ?? [];
  const defaultTz = input.defaultTimezone || input.legacySchedule?.timezone || 'Asia/Tokyo';
  const nowMs = input.nowMs ?? Date.now();
  const todayKey = toDateKeyLocal(new Date(nowMs));
  const effFrom = input.fromDateKey < todayKey ? todayKey : input.fromDateKey;
  if (effFrom > input.toDateKey) return [];

  const slots: BookableTeacherSlot[] = [];
  const seenKeys = new Set<string>();

  const upcomingRanges = upcoming.map((sess) => ({
    sess,
    startMs: new Date(sess.startTimeUtc).getTime(),
    endMs: new Date(sess.endTimeUtc).getTime(),
  }));

  // 1. Add arranged open Group Classes & Special Lectures / Sessions directly from LIVE_CLASSES
  for (const item of upcomingRanges) {
    const { sess, endMs } = item;
    if (!sess.isOpenSession) continue;
    if (sess.dateKey < effFrom || sess.dateKey > input.toDateKey) continue;
    if (endMs <= nowMs) continue;

    const slotKey = `live:${sess.id}`;
    seenKeys.add(slotKey);
    slots.push({
      slotKey,
      mode: sess.conductingMode,
      dateKey: sess.dateKey,
      startTime: sess.startTime,
      endTime: sess.endTime,
      timezone: sess.timezone || defaultTz,
      startTimeUtc: sess.startTimeUtc,
      endTimeUtc: sess.endTimeUtc,
      title:
        sess.title ||
        (sess.conductingMode === 'SPECIAL' ? 'Special Lecture Session' : 'Group Live Class'),
      notes: sess.description,
      courseIds: sess.courseId ? [sess.courseId] : [],
      courseLabel:
        sess.courseTitle ||
        (sess.courseId ? (input.courseTitleMap?.get(sess.courseId) ?? sess.courseId) : undefined),
      targetLiveClassId: sess.id,
      isArrangedSession: true,
      seatsLeft: sess.seatsLeft,
      maxParticipants: sess.maxParticipants,
      isAvailable: sess.seatsLeft > 0,
      unavailableReason: sess.seatsLeft <= 0 ? 'Session full' : undefined,
    });
  }

  // 2. Expand Teacher Availability Schedules
  const startDt = parseDateKeyLocal(effFrom);
  const endDt = parseDateKeyLocal(input.toDateKey);

  if (schedules.length > 0) {
    for (
      let cur = new Date(startDt);
      cur <= endDt;
      cur = new Date(cur.getFullYear(), cur.getMonth(), cur.getDate() + 1)
    ) {
      const dateKey = toDateKeyLocal(cur);
      for (const sch of schedules) {
        const wins = getScheduleWindowsForDate(sch, dateKey);
        if (wins.length === 0) continue;
        const tz = sch.timezone || defaultTz;
        const modes = getScheduleModes(sch.classTypes, false);
        const duration = sch.sessionDurationMinutes ?? 60;
        const buffer = sch.bufferMinutes ?? 10;
        const courseIds = sch.courseIds ?? [];
        const courseLabel =
          courseIds.length > 0
            ? courseIds
                .map((cid) => input.courseTitleMap?.get(cid) ?? cid)
                .slice(0, 2)
                .join(', ')
            : undefined;

        for (const win of wins) {
          const sliced = sliceWindowIntoSlots(win.startTime, win.endTime, duration, buffer);
          for (const piece of sliced) {
            const startTimeUtc = zonedDateClockToUtcIso(dateKey, piece.startTime, tz);
            const endTimeUtc = zonedDateClockToUtcIso(dateKey, piece.endTime, tz);
            const sMs = new Date(startTimeUtc).getTime();
            const eMs = new Date(endTimeUtc).getTime();
            if (eMs <= nowMs) continue;

            for (const mode of modes) {
              const exactOpenMatch = upcomingRanges.some(
                (u) =>
                  u.sess.isOpenSession &&
                  u.sess.conductingMode === mode &&
                  u.startMs === sMs &&
                  u.endMs === eMs,
              );
              if (exactOpenMatch) continue;

              const dedupeKey = `sch:${mode}:${dateKey}:${piece.startTime}:${piece.endTime}`;
              if (seenKeys.has(dedupeKey)) continue;
              seenKeys.add(dedupeKey);

              const hasConflict = upcomingRanges.some((u) => {
                if (u.startMs >= eMs || u.endMs <= sMs) return false;
                if (mode === 'INDIVIDUAL') return true;
                return !u.sess.isOpenSession || u.sess.conductingMode !== mode;
              });

              slots.push({
                slotKey: dedupeKey,
                mode,
                dateKey,
                startTime: piece.startTime,
                endTime: piece.endTime,
                timezone: tz,
                startTimeUtc,
                endTimeUtc,
                title:
                  sch.title ||
                  (mode === 'SPECIAL'
                    ? 'Special Lecture / Session'
                    : mode === 'GROUP'
                      ? 'Group Class Slot'
                      : '1-on-1 Individual Lesson'),
                notes: sch.notes,
                courseIds,
                courseLabel,
                availabilityScheduleId: sch.id,
                isArrangedSession: false,
                isAvailable: !hasConflict,
                unavailableReason: hasConflict ? 'Already booked' : undefined,
              });
            }
          }
        }
      }
    }
  } else if (input.legacySchedule?.weekdays?.some((w) => w.enabled)) {
    const tz = input.legacySchedule.timezone || defaultTz;
    const duration = input.legacySchedule.sessionDurationMinutes ?? 60;
    const buffer = input.legacySchedule.bufferMinutes ?? 10;
    const modes: BookingConductingMode[] = input.offersGroupClasses
      ? ['INDIVIDUAL', 'GROUP']
      : ['INDIVIDUAL'];

    for (
      let cur = new Date(startDt);
      cur <= endDt;
      cur = new Date(cur.getFullYear(), cur.getMonth(), cur.getDate() + 1)
    ) {
      const dateKey = toDateKeyLocal(cur);
      const dow = cur.getDay();
      const rule = (input.legacySchedule.weekdays ?? []).find((w) => Number(w.dayOfWeek) === dow);
      if (!rule || !rule.enabled || !Array.isArray(rule.windows)) continue;

      for (const win of rule.windows) {
        const sliced = sliceWindowIntoSlots(win.startTime, win.endTime, duration, buffer);
        for (const piece of sliced) {
          const startTimeUtc = zonedDateClockToUtcIso(dateKey, piece.startTime, tz);
          const endTimeUtc = zonedDateClockToUtcIso(dateKey, piece.endTime, tz);
          const sMs = new Date(startTimeUtc).getTime();
          const eMs = new Date(endTimeUtc).getTime();
          if (eMs <= nowMs) continue;

          for (const mode of modes) {
            const dedupeKey = `leg:${mode}:${dateKey}:${piece.startTime}:${piece.endTime}`;
            if (seenKeys.has(dedupeKey)) continue;
            seenKeys.add(dedupeKey);

            const hasConflict = upcomingRanges.some((u) => u.startMs < eMs && u.endMs > sMs);
            slots.push({
              slotKey: dedupeKey,
              mode,
              dateKey,
              startTime: piece.startTime,
              endTime: piece.endTime,
              timezone: tz,
              startTimeUtc,
              endTimeUtc,
              title: mode === 'GROUP' ? 'Group Class Slot' : '1-on-1 Individual Lesson',
              courseIds: [],
              isArrangedSession: false,
              isAvailable: !hasConflict,
              unavailableReason: hasConflict ? 'Already booked' : undefined,
            });
          }
        }
      }
    }
  }

  slots.sort((a, b) => {
    if (a.dateKey !== b.dateKey) return a.dateKey.localeCompare(b.dateKey);
    if (a.startTime !== b.startTime) return a.startTime.localeCompare(b.startTime);
    return a.mode.localeCompare(b.mode);
  });

  return slots;
}

export function sortAndDedupeSlots(slots: BookableTeacherSlot[]): BookableTeacherSlot[] {
  const seen = new Set<string>();
  const unique: BookableTeacherSlot[] = [];
  for (const s of slots) {
    if (seen.has(s.slotKey)) continue;
    seen.add(s.slotKey);
    unique.push(s);
  }
  unique.sort((a, b) => {
    if (a.dateKey !== b.dateKey) return a.dateKey.localeCompare(b.dateKey);
    return a.startTime.localeCompare(b.startTime);
  });
  return unique;
}

export function toggleSlotInSelection(
  current: BookableTeacherSlot[],
  candidate: BookableTeacherSlot,
): BookableTeacherSlot[] {
  const exists = current.some((s) => s.slotKey === candidate.slotKey);
  if (exists) {
    return current.filter((s) => s.slotKey !== candidate.slotKey);
  }
  // Remove any other slot in the cart that overlaps the exact same UTC window so student never double-picks overlapping modes
  const candStart = new Date(candidate.startTimeUtc).getTime();
  const candEnd = new Date(candidate.endTimeUtc).getTime();
  const withoutOverlap = current.filter((s) => {
    const ps = new Date(s.startTimeUtc).getTime();
    const pe = new Date(s.endTimeUtc).getTime();
    return !(ps < candEnd && pe > candStart);
  });
  return sortAndDedupeSlots([...withoutOverlap, candidate]);
}

export function sanitizeSlotsForLevelHire(
  slots: BookableTeacherSlot[],
  requiredDays: number,
): BookableTeacherSlot[] {
  const maxDays = Math.max(1, requiredDays);
  const sorted = sortAndDedupeSlots(slots.filter((s) => s.mode === 'INDIVIDUAL'));
  const firstSlot = sorted[0];
  if (!firstSlot) return [];
  const week = getWeekBoundsForDateKey(firstSlot.dateKey);
  const seenDates = new Set<string>();
  const kept: BookableTeacherSlot[] = [];
  for (const s of sorted) {
    if (s.dateKey < week.weekStartKey || s.dateKey > week.weekEndKey) continue;
    if (seenDates.has(s.dateKey)) continue;
    seenDates.add(s.dateKey);
    kept.push(s);
    if (kept.length >= maxDays) break;
  }
  return kept;
}

export function toggleLevelSlotInSelection(
  current: BookableTeacherSlot[],
  candidate: BookableTeacherSlot,
  requiredDays: number,
): { next: BookableTeacherSlot[]; blockedReason?: string } {
  const maxDays = Math.max(1, requiredDays);
  if (candidate.mode !== 'INDIVIDUAL') {
    return {
      next: current,
      blockedReason: 'Course level hire only allows Individual (1-on-1) class slots.',
    };
  }
  const exists = current.some((s) => s.slotKey === candidate.slotKey);
  if (exists) {
    return { next: current.filter((s) => s.slotKey !== candidate.slotKey) };
  }
  // One Individual slot per date: if clicking another time on an already-selected date, replace that date's slot
  const others = sanitizeSlotsForLevelHire(
    current.filter((s) => s.dateKey !== candidate.dateKey),
    maxDays,
  );
  const anchorSlot = others[0];
  if (anchorSlot) {
    const week = getWeekBoundsForDateKey(anchorSlot.dateKey);
    if (candidate.dateKey < week.weekStartKey || candidate.dateKey > week.weekEndKey) {
      return {
        next: current,
        blockedReason: `All ${maxDays} class dates for a Course Level hire must be within the same week (${formatReadableDateKey(week.weekStartKey)} – ${formatReadableDateKey(week.weekEndKey)}).`,
      };
    }
    if (others.length >= maxDays) {
      return {
        next: current,
        blockedReason: `This level includes ${maxDays} Individual class date${maxDays === 1 ? '' : 's'}. Remove a selected date first to change dates.`,
      };
    }
  }
  return { next: sortAndDedupeSlots([...others, candidate]) };
}

export function buildHireBookingSearchParams(
  slotsOrSingle: BookableTeacherSlot[] | BookableTeacherSlot | null,
  packageId?: string,
): string {
  const list = Array.isArray(slotsOrSingle)
    ? sortAndDedupeSlots(slotsOrSingle)
    : slotsOrSingle
      ? [slotsOrSingle]
      : [];
  const params = new URLSearchParams();
  if (packageId) params.set('packageId', packageId);
  const first = list[0];
  if (first) {
    params.set('mode', first.mode);
    params.set('date', first.dateKey);
    params.set('start', first.startTime);
    params.set('end', first.endTime);
    params.set('tz', first.timezone);
    params.set('startUtc', first.startTimeUtc);
    params.set('endUtc', first.endTimeUtc);
    if (first.title) params.set('sessionTitle', first.title);
    if (first.availabilityScheduleId) params.set('scheduleId', first.availabilityScheduleId);
    if (first.targetLiveClassId) params.set('liveClassId', first.targetLiveClassId);
    if (first.courseIds[0]) params.set('courseId', first.courseIds[0]);
  }
  if (list.length > 0) {
    const compact = list.map((s) => ({
      m: s.mode,
      d: s.dateKey,
      s: s.startTime,
      e: s.endTime,
      tz: s.timezone,
      su: s.startTimeUtc,
      eu: s.endTimeUtc,
      t: s.title,
      sid: s.availabilityScheduleId,
      lid: s.targetLiveClassId,
      cid: s.courseIds[0],
    }));
    params.set('slots', JSON.stringify(compact));
  }
  const str = params.toString();
  return str ? `?${str}` : '';
}

export function parseSlotsFromSearchParams(params: URLSearchParams): BookableTeacherSlot[] {
  const rawJson = params.get('slots');
  if (rawJson) {
    try {
      const arr = JSON.parse(rawJson) as Array<Record<string, unknown>>;
      if (Array.isArray(arr) && arr.length > 0) {
        const parsed: BookableTeacherSlot[] = [];
        for (const item of arr) {
          const dateKey = String(item.d ?? '');
          const startTime = String(item.s ?? '');
          const endTime = String(item.e ?? '');
          if (!dateKey || !startTime || !endTime) continue;
          const rawMode = String(item.m ?? 'INDIVIDUAL');
          const mode: BookingConductingMode =
            rawMode === 'GROUP' ? 'GROUP' : rawMode === 'SPECIAL' ? 'SPECIAL' : 'INDIVIDUAL';
          const timezone = String(item.tz ?? 'Asia/Tokyo');
          const startTimeUtc =
            String(item.su ?? '') || zonedDateClockToUtcIso(dateKey, startTime, timezone);
          const endTimeUtc =
            String(item.eu ?? '') || zonedDateClockToUtcIso(dateKey, endTime, timezone);
          const liveClassId = item.lid ? String(item.lid) : undefined;
          const scheduleId = item.sid ? String(item.sid) : undefined;
          const courseId = item.cid ? String(item.cid) : '';
          const title =
            String(item.t ?? '') ||
            (mode === 'SPECIAL'
              ? 'Special Lecture / Session'
              : mode === 'GROUP'
                ? 'Group Class'
                : '1-on-1 Individual Lesson');
          parsed.push({
            slotKey: liveClassId
              ? `live:${liveClassId}`
              : `sch:${mode}:${dateKey}:${startTime}:${endTime}`,
            mode,
            dateKey,
            startTime,
            endTime,
            timezone,
            startTimeUtc,
            endTimeUtc,
            title,
            courseIds: courseId ? [courseId] : [],
            availabilityScheduleId: scheduleId,
            targetLiveClassId: liveClassId,
            isArrangedSession: Boolean(liveClassId),
            isAvailable: true,
          });
        }
        if (parsed.length > 0) return sortAndDedupeSlots(parsed);
      }
    } catch {
      // Fall back to single slot query params below
    }
  }

  const single = parseSlotFromSearchParams(params);
  return single ? [single] : [];
}

export function parseSlotFromSearchParams(params: URLSearchParams): BookableTeacherSlot | null {
  const dateKey = params.get('date') ?? '';
  const startTime = params.get('start') ?? '';
  const endTime = params.get('end') ?? '';
  if (!dateKey || !startTime || !endTime) return null;

  const rawMode = params.get('mode');
  const mode: BookingConductingMode =
    rawMode === 'GROUP' ? 'GROUP' : rawMode === 'SPECIAL' ? 'SPECIAL' : 'INDIVIDUAL';
  const timezone = params.get('tz') || 'Asia/Tokyo';
  const startTimeUtc =
    params.get('startUtc') || zonedDateClockToUtcIso(dateKey, startTime, timezone);
  const endTimeUtc = params.get('endUtc') || zonedDateClockToUtcIso(dateKey, endTime, timezone);
  const liveClassId = params.get('liveClassId') || undefined;
  const scheduleId = params.get('scheduleId') || undefined;
  const courseId = params.get('courseId') || '';
  const title =
    params.get('sessionTitle') ||
    (mode === 'SPECIAL'
      ? 'Special Lecture / Session'
      : mode === 'GROUP'
        ? 'Group Class'
        : '1-on-1 Individual Lesson');

  return {
    slotKey: liveClassId ? `live:${liveClassId}` : `sch:${mode}:${dateKey}:${startTime}:${endTime}`,
    mode,
    dateKey,
    startTime,
    endTime,
    timezone,
    startTimeUtc,
    endTimeUtc,
    title,
    courseIds: courseId ? [courseId] : [],
    availabilityScheduleId: scheduleId,
    targetLiveClassId: liveClassId,
    isArrangedSession: Boolean(liveClassId),
    isAvailable: true,
  };
}

function buildMonthGrid(year: number, month: number): Date[] {
  const first = new Date(year, month, 1);
  const startOffset = first.getDay();
  const gridStart = new Date(year, month, 1 - startOffset);
  return Array.from({ length: 42 }, (_, idx) => {
    return new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + idx);
  });
}

export function TeacherPublicBookingCalendar({
  availabilitySchedules,
  upcomingSessions,
  legacySchedule,
  defaultTimezone,
  offersGroupClasses,
  supportedCourses,
  selectedSlots,
  onChangeSlots,
  estimatedTotalLabel,
  onProceedToHire,
  compact = false,
  locked = false,
  lockedPackageLabel,
  lockedReason,
  onUnlockSwitch,
  unlockSwitchLabel,
  bookingRule,
}: {
  availabilitySchedules?: PublicAvailabilitySchedule[];
  upcomingSessions?: PublicUpcomingSession[];
  legacySchedule?: LegacyWeeklySchedule | null;
  defaultTimezone?: string;
  offersGroupClasses?: boolean;
  supportedCourses?: Array<{ courseId: string; title: string }>;
  selectedSlots: BookableTeacherSlot[];
  onChangeSlots: (slots: BookableTeacherSlot[]) => void;
  estimatedTotalLabel?: string;
  onProceedToHire?: (slots: BookableTeacherSlot[]) => void;
  compact?: boolean;
  locked?: boolean;
  lockedPackageLabel?: string;
  lockedReason?: string;
  onUnlockSwitch?: () => void;
  unlockSwitchLabel?: string;
  bookingRule?: CalendarBookingRule;
}) {
  const today = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => toDateKeyLocal(today), [today]);
  const firstSelected = selectedSlots[0] ?? null;
  const isLevelRule = bookingRule?.kind === 'LEVEL_HIRE';
  const levelRequiredDays = isLevelRule ? Math.max(1, bookingRule.requiredDays) : 0;

  const [modeFilter, setModeFilter] = useState<'ALL' | BookingConductingMode>('ALL');
  const [ruleNotice, setRuleNotice] = useState<string>('');
  const effectiveModeFilter: 'ALL' | BookingConductingMode = isLevelRule
    ? 'INDIVIDUAL'
    : modeFilter;
  const [viewYear, setViewYear] = useState(() =>
    firstSelected ? parseDateKeyLocal(firstSelected.dateKey).getFullYear() : today.getFullYear(),
  );
  const [viewMonth, setViewMonth] = useState(() =>
    firstSelected ? parseDateKeyLocal(firstSelected.dateKey).getMonth() : today.getMonth(),
  );
  const [activeDateKey, setActiveDateKey] = useState<string>(firstSelected?.dateKey ?? todayKey);

  useEffect(() => {
    setRuleNotice('');
  }, [isLevelRule, levelRequiredDays, locked]);

  const lockedWeek = useMemo(
    () => (isLevelRule && firstSelected ? getWeekBoundsForDateKey(firstSelected.dateKey) : null),
    [isLevelRule, firstSelected],
  );

  const selectedKeySet = useMemo(
    () => new Set(selectedSlots.map((s) => s.slotKey)),
    [selectedSlots],
  );
  const selectedCountByDate = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of selectedSlots) {
      map.set(s.dateKey, (map.get(s.dateKey) ?? 0) + 1);
    }
    return map;
  }, [selectedSlots]);

  const totalSelectedHours = useMemo(() => {
    const sum = selectedSlots.reduce((acc, s) => acc + getSlotDurationHours(s), 0);
    return Math.round(sum * 100) / 100;
  }, [selectedSlots]);

  const courseTitleMap = useMemo(
    () => new Map((supportedCourses ?? []).map((c) => [c.courseId, c.title])),
    [supportedCourses],
  );

  const horizonRange = useMemo(() => {
    const horizonEnd = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 120);
    return { from: todayKey, to: toDateKeyLocal(horizonEnd) };
  }, [today, todayKey]);

  const horizonSlots = useMemo(
    () =>
      buildBookableSlotsForDateRange({
        fromDateKey: horizonRange.from,
        toDateKey: horizonRange.to,
        availabilitySchedules,
        upcomingSessions,
        legacySchedule,
        defaultTimezone,
        offersGroupClasses,
        courseTitleMap,
      }),
    [
      horizonRange,
      availabilitySchedules,
      upcomingSessions,
      legacySchedule,
      defaultTimezone,
      offersGroupClasses,
      courseTitleMap,
    ],
  );

  const monthSlots = useMemo(() => {
    const mStart = toDateKeyLocal(new Date(viewYear, viewMonth, 1));
    const mEnd = toDateKeyLocal(new Date(viewYear, viewMonth + 1, 0));
    return buildBookableSlotsForDateRange({
      fromDateKey: mStart,
      toDateKey: mEnd,
      availabilitySchedules,
      upcomingSessions,
      legacySchedule,
      defaultTimezone,
      offersGroupClasses,
      courseTitleMap,
    });
  }, [
    viewYear,
    viewMonth,
    availabilitySchedules,
    upcomingSessions,
    legacySchedule,
    defaultTimezone,
    offersGroupClasses,
    courseTitleMap,
  ]);

  const modeCounts = useMemo(() => {
    const counts = { ALL: 0, INDIVIDUAL: 0, GROUP: 0, SPECIAL: 0 };
    for (const s of horizonSlots) {
      if (!s.isAvailable) continue;
      counts.ALL += 1;
      counts[s.mode] += 1;
    }
    return counts;
  }, [horizonSlots]);

  const filteredMonthSlots = useMemo(
    () => monthSlots.filter((s) => effectiveModeFilter === 'ALL' || s.mode === effectiveModeFilter),
    [monthSlots, effectiveModeFilter],
  );

  const slotsByDate = useMemo(() => {
    const map = new Map<string, BookableTeacherSlot[]>();
    for (const s of filteredMonthSlots) {
      const list = map.get(s.dateKey) ?? [];
      list.push(s);
      map.set(s.dateKey, list);
    }
    return map;
  }, [filteredMonthSlots]);

  useEffect(() => {
    const currentHasAvailable = (slotsByDate.get(activeDateKey) ?? []).some((s) => s.isAvailable);
    if (currentHasAvailable) return;

    const nextInHorizon = horizonSlots.find(
      (s) => s.isAvailable && (effectiveModeFilter === 'ALL' || s.mode === effectiveModeFilter),
    );
    if (nextInHorizon) {
      const dt = parseDateKeyLocal(nextInHorizon.dateKey);
      setViewYear(dt.getFullYear());
      setViewMonth(dt.getMonth());
      setActiveDateKey(nextInHorizon.dateKey);
    }
  }, [effectiveModeFilter, horizonSlots, slotsByDate, activeDateKey]);

  const activeDateSlots = slotsByDate.get(activeDateKey) ?? [];
  const availableOnActiveDate = activeDateSlots.filter((s) => s.isAvailable);
  const allActiveDateSelected =
    availableOnActiveDate.length > 1 &&
    availableOnActiveDate.every((s) => selectedKeySet.has(s.slotKey));

  const handleToggleDayAll = () => {
    if (allActiveDateSelected) {
      const dayKeys = new Set(availableOnActiveDate.map((s) => s.slotKey));
      onChangeSlots(selectedSlots.filter((s) => !dayKeys.has(s.slotKey)));
    } else {
      let next = [...selectedSlots];
      for (const s of availableOnActiveDate) {
        if (!next.some((existing) => existing.slotKey === s.slotKey)) {
          next = toggleSlotInSelection(next, s);
        }
      }
      onChangeSlots(next);
    }
  };

  const upcomingSpecialAndGroup = useMemo(
    () =>
      horizonSlots
        .filter((s) => s.isAvailable && (s.mode === 'SPECIAL' || s.mode === 'GROUP'))
        .slice(0, 4),
    [horizonSlots],
  );

  const shiftMonth = (delta: -1 | 1) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const handleSlotToggle = (slot: BookableTeacherSlot) => {
    if (isLevelRule) {
      const res = toggleLevelSlotInSelection(selectedSlots, slot, levelRequiredDays);
      if (res.blockedReason) {
        setRuleNotice(res.blockedReason);
        return;
      }
      setRuleNotice('');
      onChangeSlots(res.next);
      return;
    }
    setRuleNotice('');
    onChangeSlots(toggleSlotInSelection(selectedSlots, slot));
  };

  if (locked) {
    return (
      <div
        data-testid="booking-slots-locked"
        className="rounded-sm border-2 border-slate-300 bg-slate-100/90 p-5 text-sm text-slate-700"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-900 text-white">
              <Lock className="h-4 w-4" />
            </span>
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2.5 py-0.5 text-[10px] font-black tracking-wide text-slate-800 uppercase">
                <Lock className="h-2.5 w-2.5" />
                Fixed Price & Fixed Schedule — Locked
              </span>
              <p className="mt-1.5 text-sm font-black text-slate-900">
                {lockedPackageLabel ? `${lockedPackageLabel}: ` : ''}Class booking dates & session
                times are locked
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                {lockedReason ??
                  'Custom date and session time selection is only enabled for One day and Course level hires. This package uses a fixed published price and teacher-arranged fixed dates.'}
              </p>
            </div>
          </div>
          {onUnlockSwitch && (
            <button
              type="button"
              onClick={onUnlockSwitch}
              className="shrink-0 rounded-sm border border-[#5624d0] bg-white px-3.5 py-2 text-xs font-black text-[#5624d0] hover:bg-[#faf5ff]"
            >
              {unlockSwitchLabel ?? 'Switch to One day / Level hire'}
            </button>
          )}
        </div>
      </div>
    );
  }

  if (horizonSlots.length === 0 && monthSlots.length === 0) {
    return (
      <div className="rounded-sm border border-slate-200 bg-slate-50 p-5 text-sm text-slate-600">
        <p className="font-bold text-slate-800">No public calendar dates posted yet</p>
        <p className="mt-1 text-xs text-slate-500">
          Available class dates and times will appear here once the teacher publishes an
          Availability Schedule or arranges a Group / Special Lecture session.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Conducting Mode Filter Tabs */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Class conducting modes">
        <button
          type="button"
          role="tab"
          disabled={isLevelRule}
          aria-selected={effectiveModeFilter === 'ALL'}
          onClick={() => setModeFilter('ALL')}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-black transition ${
            isLevelRule
              ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
              : effectiveModeFilter === 'ALL'
                ? 'border-[#1c1d1f] bg-[#1c1d1f] text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          {isLevelRule ? <Lock className="h-3 w-3" /> : <CalendarDays className="h-3.5 w-3.5" />}
          All Available ({modeCounts.ALL})
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={effectiveModeFilter === 'INDIVIDUAL'}
          onClick={() => setModeFilter('INDIVIDUAL')}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-black transition ${
            effectiveModeFilter === 'INDIVIDUAL'
              ? CONDUCTING_MODE_META.INDIVIDUAL.activeTabClass
              : 'border-slate-300 bg-white text-slate-700 hover:bg-emerald-50/50'
          }`}
        >
          <User className="h-3.5 w-3.5" />
          Individual 1-on-1 ({modeCounts.INDIVIDUAL})
        </button>

        <button
          type="button"
          role="tab"
          disabled={isLevelRule}
          aria-selected={effectiveModeFilter === 'GROUP'}
          onClick={() => setModeFilter('GROUP')}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-black transition ${
            isLevelRule
              ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
              : effectiveModeFilter === 'GROUP'
                ? CONDUCTING_MODE_META.GROUP.activeTabClass
                : 'border-slate-300 bg-white text-slate-700 hover:bg-sky-50/50'
          }`}
        >
          {isLevelRule ? <Lock className="h-3 w-3" /> : <Users className="h-3.5 w-3.5" />}
          Group Classes ({modeCounts.GROUP})
        </button>

        <button
          type="button"
          role="tab"
          disabled={isLevelRule}
          aria-selected={effectiveModeFilter === 'SPECIAL'}
          onClick={() => setModeFilter('SPECIAL')}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-black transition ${
            isLevelRule
              ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
              : effectiveModeFilter === 'SPECIAL'
                ? CONDUCTING_MODE_META.SPECIAL.activeTabClass
                : 'border-slate-300 bg-white text-slate-700 hover:bg-violet-50/50'
          }`}
        >
          {isLevelRule ? <Lock className="h-3 w-3" /> : <Sparkles className="h-3.5 w-3.5" />}
          Special Lectures / Sessions ({modeCounts.SPECIAL})
        </button>
      </div>

      {isLevelRule ? (
        <div className="rounded-sm border border-emerald-300 bg-emerald-50/80 p-3 text-xs text-emerald-950">
          <p className="font-black">
            {bookingRule.levelTitle || 'Course Level Hire'}: Select exactly {levelRequiredDays}{' '}
            Individual (1-on-1) class date{levelRequiredDays === 1 ? '' : 's'} within the same week
            ({selectedCountByDate.size} / {levelRequiredDays} selected).
          </p>
          {lockedWeek ? (
            <p className="mt-0.5 font-semibold text-emerald-800">
              Same-week window locked to {formatReadableDateKey(lockedWeek.weekStartKey)} –{' '}
              {formatReadableDateKey(lockedWeek.weekEndKey)}. Dates outside this week are locked
              unless you clear your selection.
            </p>
          ) : (
            <p className="mt-0.5 text-emerald-800">
              Pick your first Individual class date to lock the booking week (1 slot per day).
            </p>
          )}
        </div>
      ) : (
        <p className="text-xs font-medium text-slate-600">
          {effectiveModeFilter !== 'ALL'
            ? `${CONDUCTING_MODE_META[effectiveModeFilter].description} You can select multiple slots on the same day or across multiple days.`
            : 'Select one or multiple time slots on the same day or across several days in a single booking.'}
        </p>
      )}

      {ruleNotice && (
        <p
          role="alert"
          className="rounded-sm border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900"
        >
          {ruleNotice}
        </p>
      )}

      {/* Quick Spotlight Banner for Arranged Group / Special Sessions */}
      {!compact &&
        !isLevelRule &&
        upcomingSpecialAndGroup.length > 0 &&
        effectiveModeFilter !== 'INDIVIDUAL' && (
          <div className="rounded-sm border border-violet-200 bg-violet-50/50 p-3.5">
            <p className="flex items-center gap-1.5 text-xs font-black text-violet-950">
              <Sparkles className="h-3.5 w-3.5 text-violet-700" />
              Upcoming Group Classes & Special Lecture Sessions
            </p>
            <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
              {upcomingSpecialAndGroup.map((sess) => {
                const isPicked = selectedKeySet.has(sess.slotKey);
                const meta = CONDUCTING_MODE_META[sess.mode];
                return (
                  <button
                    key={`spot-${sess.slotKey}`}
                    type="button"
                    onClick={() => {
                      const dt = parseDateKeyLocal(sess.dateKey);
                      setViewYear(dt.getFullYear());
                      setViewMonth(dt.getMonth());
                      setActiveDateKey(sess.dateKey);
                      onChangeSlots(toggleSlotInSelection(selectedSlots, sess));
                    }}
                    className={`flex items-start justify-between gap-2 rounded-sm border p-2.5 text-left transition ${
                      isPicked
                        ? 'border-[#5624d0] bg-white ring-2 ring-[#5624d0]/20'
                        : 'border-violet-200/80 bg-white hover:border-violet-400'
                    }`}
                  >
                    <div className="min-w-0">
                      <span
                        className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${meta.badgeClass}`}
                      >
                        {meta.shortLabel}
                      </span>
                      <p className="mt-1 truncate text-xs font-black text-slate-900">
                        {sess.title}
                      </p>
                      <p className="mt-0.5 text-[11px] font-semibold text-slate-600">
                        {formatReadableDateKey(sess.dateKey)} · {sess.startTime}–{sess.endTime}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      {isPicked && (
                        <span className="rounded-sm bg-[#a435f0] px-1.5 py-0.5 text-[10px] font-black text-white">
                          Added
                        </span>
                      )}
                      {typeof sess.seatsLeft === 'number' && (
                        <span className="rounded-sm bg-slate-100 px-1.5 py-0.5 text-[10px] font-extrabold text-slate-700">
                          {sess.seatsLeft} seats
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

      {/* Calendar Month Picker + Time Slots Grid */}
      <div className="grid gap-4 rounded-sm border border-slate-300 bg-white p-4 md:grid-cols-[280px_minmax(0,1fr)]">
        {/* Left: Month Calendar */}
        <div>
          <div className="flex items-center justify-between">
            <p className="text-sm font-black text-slate-900">
              {MONTH_NAMES[viewMonth]} {viewYear}
            </p>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Previous month"
                className="rounded-full p-1.5 text-slate-600 hover:bg-slate-100"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Next month"
                className="rounded-full p-1.5 text-slate-600 hover:bg-slate-100"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-7 text-center text-[11px] font-extrabold text-slate-500">
            {WEEKDAY_SHORT.map((day) => (
              <span key={day}>{day}</span>
            ))}
          </div>

          <div className="mt-1.5 grid grid-cols-7 gap-1 text-center">
            {buildMonthGrid(viewYear, viewMonth).map((cellDate) => {
              const key = toDateKeyLocal(cellDate);
              const inMonth = cellDate.getMonth() === viewMonth;
              const isPast = key < todayKey;
              const daySlots = slotsByDate.get(key) ?? [];
              const availSlots = daySlots.filter((s) => s.isAvailable);
              const hasIndividual = availSlots.some((s) => s.mode === 'INDIVIDUAL');
              const hasGroup = availSlots.some((s) => s.mode === 'GROUP');
              const hasSpecial = availSlots.some((s) => s.mode === 'SPECIAL');
              const isSelectedDate = key === activeDateKey;
              const pickedOnDateCount = selectedCountByDate.get(key) ?? 0;
              const isOutsideLockedWeek = Boolean(
                isLevelRule &&
                lockedWeek &&
                (key < lockedWeek.weekStartKey || key > lockedWeek.weekEndKey),
              );
              const isMaxLevelDatesReached = Boolean(
                isLevelRule &&
                selectedCountByDate.size >= levelRequiredDays &&
                pickedOnDateCount === 0,
              );
              const isDateLocked = isPast || isOutsideLockedWeek || isMaxLevelDatesReached;

              return (
                <button
                  key={key}
                  type="button"
                  disabled={isDateLocked}
                  title={
                    isOutsideLockedWeek
                      ? 'Locked: outside the selected week for this Course Level hire'
                      : isMaxLevelDatesReached
                        ? `Locked: ${levelRequiredDays} level date(s) already selected`
                        : undefined
                  }
                  onClick={() => {
                    if (!inMonth) {
                      setViewYear(cellDate.getFullYear());
                      setViewMonth(cellDate.getMonth());
                    }
                    setActiveDateKey(key);
                  }}
                  className={`relative flex h-9 flex-col items-center justify-center rounded-md text-xs font-bold transition ${
                    isDateLocked
                      ? 'cursor-not-allowed bg-slate-50/70 text-slate-300'
                      : isSelectedDate
                        ? 'bg-[#1c1d1f] text-white shadow-xs'
                        : pickedOnDateCount > 0
                          ? 'border-2 border-[#a435f0] bg-purple-50 text-[#5624d0]'
                          : availSlots.length > 0
                            ? inMonth
                              ? 'bg-emerald-50/80 text-emerald-950 hover:bg-emerald-100'
                              : 'bg-emerald-50/40 text-slate-500'
                            : inMonth
                              ? 'text-slate-600 hover:bg-slate-100'
                              : 'text-slate-300'
                  }`}
                >
                  <span>{cellDate.getDate()}</span>
                  {pickedOnDateCount > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#a435f0] px-1 text-[9px] font-black text-white">
                      {pickedOnDateCount}
                    </span>
                  )}
                  {availSlots.length > 0 && (
                    <span className="mt-0.5 flex items-center gap-0.5">
                      {hasIndividual && (
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            isSelectedDate ? 'bg-emerald-300' : 'bg-emerald-500'
                          }`}
                        />
                      )}
                      {hasGroup && (
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            isSelectedDate ? 'bg-sky-300' : 'bg-sky-500'
                          }`}
                        />
                      )}
                      {hasSpecial && (
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            isSelectedDate ? 'bg-violet-300' : 'bg-violet-600'
                          }`}
                        />
                      )}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-2.5 text-[11px] font-semibold text-slate-600">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              1-on-1
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-sky-500" />
              Group
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-violet-600" />
              Special
            </span>
          </div>
        </div>

        {/* Right: Available Time Slots for Selected Date */}
        <div className="border-t border-slate-200 pt-4 md:border-t-0 md:border-l md:pt-0 md:pl-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-extrabold tracking-wide text-slate-500 uppercase">
                Available times on
              </p>
              <h3 className="text-base font-black text-slate-900">
                {formatReadableDateKey(activeDateKey)}
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {!isLevelRule && availableOnActiveDate.length > 1 && (
                <button
                  type="button"
                  onClick={handleToggleDayAll}
                  className="rounded-full border border-[#5624d0]/30 bg-[#faf5ff] px-2.5 py-1 text-[11px] font-extrabold text-[#5624d0] hover:bg-purple-100"
                >
                  {allActiveDateSelected
                    ? 'Remove all on this day'
                    : `+ Add all ${availableOnActiveDate.length} slots on this day`}
                </button>
              )}
              {activeDateSlots[0]?.timezone && (
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600">
                  {activeDateSlots[0].timezone}
                </span>
              )}
            </div>
          </div>

          {activeDateSlots.length === 0 ? (
            <div className="mt-4 rounded-sm border border-dashed border-slate-300 bg-slate-50 p-5 text-center text-xs text-slate-500">
              No{' '}
              {effectiveModeFilter === 'ALL'
                ? ''
                : CONDUCTING_MODE_META[effectiveModeFilter].shortLabel + ' '}
              slots available on this date. Select a highlighted date on the calendar.
            </div>
          ) : (
            <div className="mt-3 max-h-72 space-y-2 overflow-y-auto pr-1">
              {activeDateSlots.map((slot) => {
                const isSelected = selectedKeySet.has(slot.slotKey);
                const meta = CONDUCTING_MODE_META[slot.mode];
                const slotOutsideWeek = Boolean(
                  isLevelRule &&
                  lockedWeek &&
                  (slot.dateKey < lockedWeek.weekStartKey || slot.dateKey > lockedWeek.weekEndKey),
                );
                const slotMaxDatesLocked = Boolean(
                  isLevelRule &&
                  selectedCountByDate.size >= levelRequiredDays &&
                  !selectedCountByDate.has(slot.dateKey),
                );
                const slotDisabled = !slot.isAvailable || slotOutsideWeek || slotMaxDatesLocked;
                return (
                  <button
                    key={slot.slotKey}
                    type="button"
                    disabled={slotDisabled}
                    onClick={() => handleSlotToggle(slot)}
                    className={`flex w-full items-center justify-between gap-3 rounded-sm border p-3 text-left transition ${
                      slotDisabled
                        ? 'cursor-not-allowed border-slate-200 bg-slate-50 opacity-55'
                        : isSelected
                          ? 'border-[#a435f0] bg-purple-50/70 ring-2 ring-[#a435f0]/25'
                          : 'border-slate-200 bg-white hover:border-slate-400'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 text-sm font-black text-slate-900">
                          <Clock3 className="h-3.5 w-3.5 text-slate-500" />
                          {slot.startTime} – {slot.endTime}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${meta.badgeClass}`}
                        >
                          {meta.shortLabel}
                        </span>
                        {slot.courseLabel && (
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                            {slot.courseLabel}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 truncate text-xs font-semibold text-slate-700">
                        {slot.title}
                      </p>
                      {slot.notes && (
                        <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500">
                          {slot.notes}
                        </p>
                      )}
                    </div>

                    <div className="shrink-0 text-right">
                      {!slot.isAvailable ? (
                        <span className="rounded-sm bg-slate-200 px-2 py-1 text-[11px] font-extrabold text-slate-600">
                          {slot.unavailableReason ?? 'Booked'}
                        </span>
                      ) : isSelected ? (
                        <span className="inline-flex items-center gap-1 rounded-sm bg-[#a435f0] px-2.5 py-1 text-xs font-black text-white">
                          <Check className="h-3.5 w-3.5" />
                          Added
                        </span>
                      ) : (
                        <div className="flex flex-col items-end gap-1">
                          <span className="inline-flex items-center gap-1 rounded-sm border border-[#1c1d1f] px-2.5 py-1 text-xs font-black text-[#1c1d1f]">
                            <Plus className="h-3 w-3" />
                            Choose slot
                          </span>
                          {typeof slot.seatsLeft === 'number' && (
                            <span className="text-[10px] font-bold text-slate-500">
                              {slot.seatsLeft} / {slot.maxParticipants} seats left
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Selected Multi-Slot Booking Cart */}
      {selectedSlots.length > 0 && (
        <div className="rounded-sm border-2 border-[#a435f0] bg-[#faf5ff] p-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <CalendarCheck2 className="mt-0.5 h-5 w-5 shrink-0 text-[#a435f0]" />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-black text-[#5624d0] uppercase">
                    Selected Booking Slots ({selectedSlots.length})
                  </span>
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-extrabold text-slate-800">
                    {selectedCountByDate.size} day{selectedCountByDate.size === 1 ? '' : 's'} ·{' '}
                    {totalSelectedHours} hr{totalSelectedHours === 1 ? '' : 's'} total
                  </span>
                  {estimatedTotalLabel && (
                    <span className="rounded-full bg-[#5624d0] px-2.5 py-0.5 text-[11px] font-black text-white">
                      Est. Total: {estimatedTotalLabel}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-slate-600">
                  Click any other time on this date or another date on the calendar to add more
                  slots to your booking.
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => onChangeSlots([])}
                className="rounded-sm border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Clear all
              </button>
              {onProceedToHire && (
                <button
                  type="button"
                  disabled={isLevelRule && selectedCountByDate.size < levelRequiredDays}
                  onClick={() => onProceedToHire(selectedSlots)}
                  className="rounded-sm bg-[#a435f0] px-4 py-2.5 text-xs font-black text-white hover:bg-[#8710d8] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isLevelRule
                    ? selectedCountByDate.size < levelRequiredDays
                      ? `Select ${levelRequiredDays - selectedCountByDate.size} more date${levelRequiredDays - selectedCountByDate.size === 1 ? '' : 's'} (${selectedCountByDate.size}/${levelRequiredDays})`
                      : `Hire teacher & book ${levelRequiredDays} level date${levelRequiredDays === 1 ? '' : 's'}`
                    : selectedSlots.length === 1
                      ? 'Hire teacher & book this slot'
                      : `Hire teacher & book ${selectedSlots.length} slots`}
                </button>
              )}
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-2 border-t border-[#a435f0]/20 pt-3">
            {selectedSlots.map((slot) => (
              <span
                key={`chip-${slot.slotKey}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#a435f0]/40 bg-white px-3 py-1 text-xs font-bold text-slate-900"
              >
                <span
                  className={`h-2 w-2 rounded-full ${CONDUCTING_MODE_META[slot.mode].dotClass}`}
                />
                <span>
                  {formatReadableDateKey(slot.dateKey)} · {slot.startTime}–{slot.endTime}
                </span>
                <button
                  type="button"
                  aria-label={`Remove slot ${slot.dateKey} ${slot.startTime}`}
                  onClick={() =>
                    onChangeSlots(selectedSlots.filter((s) => s.slotKey !== slot.slotKey))
                  }
                  className="ml-0.5 rounded-full p-0.5 text-slate-500 hover:bg-slate-100 hover:text-rose-600"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
