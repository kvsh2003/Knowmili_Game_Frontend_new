import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarCheck2,
  CalendarDays,
  CalendarOff,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Download,
  Layers,
  Menu,
  Pencil,
  Plus,
  Search,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { ecoDownloadFile, ecoFetch } from '../api/ecosystemClient';
import {
  AvailabilityScheduleModal,
  SCOPE_LABELS,
  clockToMinutes,
  countBookableSlotsInWindow,
  expandScheduleOccurrencesInRange,
  type SavedAvailabilitySchedule,
  type UpsertAvailabilitySchedulePayload,
} from '../components/AvailabilityScheduleModal';
import { useEcosystemToast } from '../components/EcosystemUiPrimitives';

type CalendarView = 'day' | 'week' | 'month' | 'schedule';
type TeacherCalendarId =
  'private' | 'group' | 'assignments' | 'exams' | 'targets' | 'milestones' | 'availability';

type TeacherCalendarEvent = {
  id: string;
  calendarId: TeacherCalendarId;
  title: string;
  detail: string;
  dayKey: string;
  start: Date;
  end: Date;
  allDay: boolean;
  color: string;
  textColor: string;
  canDragReschedule: boolean;
  sourceId: string;
  startUtc: string;
  endUtc: string;
  meetingLink?: string;
  presentationDriveUrl?: string;
  presentationTitle?: string;
  scheduleId?: string;
  scopeLabel?: string;
  rawStartClock?: string;
  rawEndClock?: string;
  sessionDurationMinutes?: number;
  bufferMinutes?: number;
  slotCount?: number;
  courseIds?: string[];
  notes?: string;
  isDateOverride?: boolean;
};

type RawCalendarEvent = {
  id: string;
  eventType: string;
  title: string;
  courseTitle: string;
  startUtc: string;
  endUtc: string;
  canDragReschedule: boolean;
  status?: string;
  meetingLink?: string;
  presentationDriveUrl?: string;
  presentationTitle?: string;
};

type AvailabilityDoc = {
  timezone?: string;
  sessionDurationMinutes?: number;
  bufferMinutes?: number;
  weekdays?: Array<{
    dayOfWeek: number;
    enabled: boolean;
    windows?: Array<{ startTime: string; endTime: string }>;
  }>;
  unavailableDates?: string[];
};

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

const CALENDAR_META: Record<TeacherCalendarId, { label: string; color: string }> = {
  private: { label: 'Private classes', color: '#4D73FF' },
  group: { label: 'Group classes', color: '#16A34A' },
  assignments: { label: 'Assignment deadlines', color: '#F59E0B' },
  exams: { label: 'Scheduled exams', color: '#7C3AED' },
  targets: { label: 'Target exam dates', color: '#EC4899' },
  milestones: { label: 'Plan milestones', color: '#0EA5E9' },
  availability: { label: 'Availability', color: '#10B981' },
};

const ALL_CALENDARS = Object.keys(CALENDAR_META) as TeacherCalendarId[];

function dayKeyFromDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addDays(date: Date, amount: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + amount);
  return next;
}

function startOfWeek(date: Date) {
  const start = startOfDay(date);
  start.setDate(start.getDate() - start.getDay());
  return start;
}

function sameDay(a: Date, b: Date) {
  return dayKeyFromDate(a) === dayKeyFromDate(b);
}

function monthCells(year: number, month: number) {
  const first = new Date(year, month, 1);
  const start = startOfWeek(first);
  return Array.from({ length: 42 }, (_, index) => addDays(start, index));
}

function minutesFromMidnight(date: Date) {
  return date.getHours() * 60 + date.getMinutes() + date.getSeconds() / 60;
}

function formatClock(date: Date) {
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function formatHourLabel(hour: number) {
  if (hour === 0) return '12 AM';
  if (hour === 12) return '12 PM';
  return hour < 12 ? `${hour} AM` : `${hour - 12} PM`;
}

function addMinutesToClock(clock: string, addMins: number, maxClock: string): string {
  const base = clockToMinutes(clock);
  const cap = clockToMinutes(maxClock);
  if (base < 0) return maxClock;
  const target =
    cap > base ? Math.min(cap, base + addMins) : Math.min(23 * 60 + 59, base + addMins);
  const h = String(Math.floor(target / 60)).padStart(2, '0');
  const m = String(target % 60).padStart(2, '0');
  return `${h}:${m}`;
}

function timezoneLabel() {
  const offset = -new Date().getTimezoneOffset();
  const sign = offset >= 0 ? '+' : '-';
  const abs = Math.abs(offset);
  const hours = Math.floor(abs / 60);
  const minutes = abs % 60;
  return minutes
    ? `GMT${sign}${hours}:${String(minutes).padStart(2, '0')}`
    : `GMT${sign}${String(hours).padStart(2, '0')}`;
}

function calendarIdForType(eventType: string): TeacherCalendarId {
  if (eventType === 'GROUP_CLASS') return 'group';
  if (eventType === 'ASSIGNMENT_DEADLINE') return 'assignments';
  if (eventType === 'EXAM_SCHEDULE') return 'exams';
  if (eventType === 'TARGET_EXAM_DATE') return 'targets';
  if (eventType === 'MILESTONE') return 'milestones';
  return 'private';
}

function parseClock(day: Date, clock: string) {
  const [hour, minute] = clock.split(':').map(Number);
  const next = startOfDay(day);
  next.setHours(hour || 0, minute || 0, 0, 0);
  return next;
}

function mapApiEvents(events: RawCalendarEvent[]): TeacherCalendarEvent[] {
  return events
    .filter((event) => event.startUtc)
    .map((event) => {
      const start = new Date(event.startUtc);
      const end = event.endUtc ? new Date(event.endUtc) : start;
      const calendarId = calendarIdForType(event.eventType);
      const allDay =
        event.eventType === 'ASSIGNMENT_DEADLINE' ||
        event.eventType === 'TARGET_EXAM_DATE' ||
        event.eventType === 'MILESTONE' ||
        end.getTime() <= start.getTime();
      return {
        id: event.id,
        calendarId,
        title: event.title,
        detail: [event.courseTitle, event.eventType.replace(/_/g, ' '), event.status]
          .filter(Boolean)
          .join(' · '),
        dayKey: dayKeyFromDate(start),
        start,
        end: allDay ? start : end,
        allDay,
        color: CALENDAR_META[calendarId].color,
        textColor: '#fff',
        canDragReschedule: event.canDragReschedule,
        sourceId: event.id,
        startUtc: event.startUtc,
        endUtc: event.endUtc || event.startUtc,
        meetingLink: event.meetingLink,
        presentationDriveUrl: event.presentationDriveUrl,
        presentationTitle: event.presentationTitle,
      };
    });
}

function buildScheduleEvents(
  schedules: SavedAvailabilitySchedule[],
  fallbackAvailability: AvailabilityDoc | null,
  from: Date,
  to: Date,
): TeacherCalendarEvent[] {
  if (schedules.length > 0) {
    const events: TeacherCalendarEvent[] = [];
    for (const sched of schedules) {
      const occurrences = expandScheduleOccurrencesInRange(sched, from, to);
      const color = sched.color || CALENDAR_META.availability.color;
      const sessionMins = sched.sessionDurationMinutes || 60;
      const bufferMins = sched.bufferMinutes ?? 10;
      const scopeLabel = SCOPE_LABELS[sched.scopeType] ?? sched.scopeType;

      for (const occ of occurrences) {
        for (const win of occ.windows) {
          const start = parseClock(occ.dayDate, win.startTime);
          const end = parseClock(occ.dayDate, win.endTime);
          if (end <= start) continue;
          const slotCount = countBookableSlotsInWindow(win, sessionMins, bufferMins);
          events.push({
            id: `sched-${sched.id}-${occ.dayKey}-${win.startTime}-${win.endTime}`,
            calendarId: 'availability',
            title: sched.title || 'Available for Live Classes',
            detail: `${win.startTime} – ${win.endTime} · ${scopeLabel}${
              slotCount > 0 ? ` · ${slotCount} × ${sessionMins}m slots` : ''
            }`,
            dayKey: occ.dayKey,
            start,
            end,
            allDay: false,
            color,
            textColor: '#064E3B',
            canDragReschedule: false,
            sourceId: sched.id,
            scheduleId: sched.id,
            scopeLabel,
            rawStartClock: win.startTime,
            rawEndClock: win.endTime,
            sessionDurationMinutes: sessionMins,
            bufferMinutes: bufferMins,
            slotCount,
            courseIds: sched.courseIds ?? [],
            notes: sched.notes ?? '',
            isDateOverride: occ.isDateOverride,
            startUtc: start.toISOString(),
            endUtc: end.toISOString(),
          });
        }
      }
    }
    return events;
  }

  // Fallback to legacy weekly profile availability when no calendar schedules have been saved yet
  const weekdays = fallbackAvailability?.weekdays ?? [];
  const blocked = new Set(fallbackAvailability?.unavailableDates ?? []);
  const sessionMins = fallbackAvailability?.sessionDurationMinutes || 60;
  const bufferMins = fallbackAvailability?.bufferMinutes ?? 10;
  const events: TeacherCalendarEvent[] = [];
  for (let day = startOfDay(from); day <= to; day = addDays(day, 1)) {
    const key = dayKeyFromDate(day);
    if (blocked.has(key)) continue;
    const row = weekdays.find((item) => item.dayOfWeek === day.getDay());
    if (!row?.enabled) continue;
    for (const window of row.windows ?? []) {
      const start = parseClock(day, window.startTime);
      const end = parseClock(day, window.endTime);
      if (end <= start) continue;
      const slotCount = countBookableSlotsInWindow(window, sessionMins, bufferMins);
      events.push({
        id: `avail-${key}-${window.startTime}-${window.endTime}`,
        calendarId: 'availability',
        title: 'Available for teaching',
        detail: `${window.startTime} – ${window.endTime}`,
        dayKey: key,
        start,
        end,
        allDay: false,
        color: CALENDAR_META.availability.color,
        textColor: '#064E3B',
        canDragReschedule: false,
        sourceId: '',
        rawStartClock: window.startTime,
        rawEndClock: window.endTime,
        sessionDurationMinutes: sessionMins,
        bufferMinutes: bufferMins,
        slotCount,
        startUtc: start.toISOString(),
        endUtc: end.toISOString(),
      });
    }
  }
  return events;
}

function eventsForDay(events: TeacherCalendarEvent[], dayKey: string) {
  return events.filter((event) => event.dayKey === dayKey);
}

function layoutTimedEvents(events: TeacherCalendarEvent[]) {
  const timed = events
    .filter((event) => !event.allDay)
    .sort((a, b) => {
      // Render availability first behind/beside classes, then sort by start time
      if (a.calendarId === 'availability' && b.calendarId !== 'availability') return -1;
      if (a.calendarId !== 'availability' && b.calendarId === 'availability') return 1;
      return a.start.getTime() - b.start.getTime();
    });
  return timed.map((event, index) => {
    const sameLayer = timed.filter(
      (other) =>
        (other.calendarId === 'availability') === (event.calendarId === 'availability') &&
        other.start < event.end &&
        other.end > event.start,
    );
    const column = sameLayer.findIndex((other) => other.id === event.id);
    return {
      ...event,
      column: Math.max(0, column),
      columns: Math.max(1, sameLayer.length),
      index,
    };
  });
}

export function TeacherCalendarPage() {
  const queryClient = useQueryClient();
  const { pushToast } = useEcosystemToast();
  const [view, setView] = useState<CalendarView>('week');
  const [cursor, setCursor] = useState(() => startOfDay(new Date()));
  const [miniMonth, setMiniMonth] = useState(() => new Date().getMonth());
  const [miniYear, setMiniYear] = useState(() => new Date().getFullYear());
  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true,
  );
  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [visible, setVisible] = useState<Record<TeacherCalendarId, boolean>>({
    private: true,
    group: true,
    assignments: true,
    exams: true,
    targets: true,
    milestones: true,
    availability: true,
  });
  const [selected, setSelected] = useState<TeacherCalendarEvent | null>(null);

  // Create menu dropdown + modals state
  const [createMenuAnchor, setCreateMenuAnchor] = useState<'sidebar' | 'header' | null>(null);
  const [createClassOpen, setCreateClassOpen] = useState(false);
  const [availabilityModalOpen, setAvailabilityModalOpen] = useState(false);
  const [availabilityModalTab, setAvailabilityModalTab] = useState<'builder' | 'saved'>('builder');
  const [editingSchedule, setEditingSchedule] = useState<SavedAvailabilitySchedule | null>(null);
  const [deletingScheduleId, setDeletingScheduleId] = useState<string | null>(null);

  // Inline single-date hours override inside Event Inspector
  const [overrideOpen, setOverrideOpen] = useState(false);
  const [overrideStart, setOverrideStart] = useState('18:00');
  const [overrideEnd, setOverrideEnd] = useState('21:00');

  const [dragEventId, setDragEventId] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());
  const gridRef = useRef<HTMLDivElement | null>(null);
  const sidebarCreateRef = useRef<HTMLDivElement | null>(null);
  const headerCreateRef = useRef<HTMLDivElement | null>(null);

  // Live class creation form state
  const [title, setTitle] = useState('');
  const [classType, setClassType] = useState('PRIVATE_ONE_TO_ONE');
  const [selectedContractId, setSelectedContractId] = useState('');
  const [courseId, setCourseId] = useState('');
  const [dateStr, setDateStr] = useState(dayKeyFromDate(new Date()));
  const [startClock, setStartClock] = useState('18:00');
  const [endClock, setEndClock] = useState('19:00');
  const [meetingProvider, setMeetingProvider] = useState('ZOOM');
  const [meetingLink, setMeetingLink] = useState('');
  const [maxParticipants, setMaxParticipants] = useState(15);

  useEffect(() => {
    if (!createMenuAnchor) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      const inSidebar = sidebarCreateRef.current?.contains(target);
      const inHeader = headerCreateRef.current?.contains(target);
      if (!inSidebar && !inHeader) {
        setCreateMenuAnchor(null);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setCreateMenuAnchor(null);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [createMenuAnchor]);

  const range = useMemo(() => {
    const from = new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1);
    const to = new Date(cursor.getFullYear(), cursor.getMonth() + 2, 0, 23, 59, 59);
    return { from: from.toISOString(), to: to.toISOString(), fromDate: from, toDate: to };
  }, [cursor]);

  const { data } = useQuery({
    queryKey: ['eco-calendar', range.from, range.to],
    queryFn: () =>
      ecoFetch<{
        availability: AvailabilityDoc | null;
        availabilitySchedules?: SavedAvailabilitySchedule[];
        events: RawCalendarEvent[];
      }>(
        `/teacher-ecosystem/teacher/calendar?from=${encodeURIComponent(range.from)}&to=${encodeURIComponent(range.to)}`,
      ),
  });

  const savedSchedules = useMemo(
    () => data?.availabilitySchedules ?? [],
    [data?.availabilitySchedules],
  );

  const { data: studentsData } = useQuery({
    queryKey: ['eco-teacher-students-dropdown'],
    queryFn: () =>
      ecoFetch<{
        students: Array<{
          contractId: string;
          courseId: string;
          courseTitle: string;
          student: { displayName: string };
        }>;
      }>('/teacher-ecosystem/teacher/students'),
  });

  const { data: courseData } = useQuery({
    queryKey: ['eco-teacher-courses'],
    queryFn: () =>
      ecoFetch<{
        services?: Array<{ courseId: string; courseTitle: string; isActive?: boolean }>;
        enabledCourses?: Array<{ courseId: string; title: string }>;
      }>('/teacher-ecosystem/teacher/courses'),
  });

  const teachingCourses = (courseData?.services ?? [])
    .filter((service) => service.isActive !== false)
    .map((service) => ({ courseId: service.courseId, title: service.courseTitle }));

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (view !== 'week' && view !== 'day') return;
    const node = gridRef.current;
    if (!node) return;
    node.scrollTop = Math.max(0, now.getHours() - 1) * HOUR_HEIGHT;
  }, [view, cursor, now]);

  const events = useMemo(() => {
    const apiEvents = mapApiEvents(data?.events ?? []);
    const openHours = buildScheduleEvents(
      savedSchedules,
      data?.availability ?? null,
      range.fromDate,
      range.toDate,
    );
    return [...openHours, ...apiEvents];
  }, [data?.events, data?.availability, savedSchedules, range.fromDate, range.toDate]);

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
  const titleText =
    view === 'day'
      ? cursor.toLocaleDateString([], { month: 'long', day: 'numeric', year: 'numeric' })
      : `${MONTHS[cursor.getMonth()]} ${cursor.getFullYear()}`;

  const upcomingClasses = events.filter(
    (event) =>
      (event.calendarId === 'private' || event.calendarId === 'group') &&
      event.start >= startOfDay(now),
  ).length;

  const openScheduleLiveClassModal = (prefill?: {
    dateKey?: string;
    start?: string;
    end?: string;
    preferredCourseId?: string;
  }) => {
    setCreateMenuAnchor(null);
    setDateStr(prefill?.dateKey || dayKeyFromDate(cursor));
    if (prefill?.start) setStartClock(prefill.start);
    if (prefill?.end) setEndClock(prefill.end);
    if (prefill?.preferredCourseId) setCourseId(prefill.preferredCourseId);
    setCreateClassOpen(true);
  };

  const openAvailabilityScheduleModal = (
    scheduleToEdit: SavedAvailabilitySchedule | null = null,
    tab: 'builder' | 'saved' = 'builder',
  ) => {
    setCreateMenuAnchor(null);
    setEditingSchedule(scheduleToEdit);
    setAvailabilityModalTab(tab);
    setVisible((curr) => ({ ...curr, availability: true }));
    setAvailabilityModalOpen(true);
  };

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

  const reschedule = useMutation({
    mutationFn: (vars: {
      id: string;
      targetDayIso: string;
      origStart: string;
      origEnd: string;
    }) => {
      const origS = new Date(vars.origStart);
      const origE = new Date(vars.origEnd);
      const durationMs = Math.max(30 * 60 * 1000, origE.getTime() - origS.getTime());
      const [year, month, day] = vars.targetDayIso.split('-').map(Number);
      const nextStart = new Date(origS);
      nextStart.setFullYear(year!, (month ?? 1) - 1, day);
      const nextEnd = new Date(nextStart.getTime() + durationMs);
      return ecoFetch(`/teacher-ecosystem/teacher/live-classes/${vars.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          startTimeUtc: nextStart.toISOString(),
          endTimeUtc: nextEnd.toISOString(),
        }),
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-calendar'] });
      void queryClient.invalidateQueries({ queryKey: ['eco-live-classes'] });
      pushToast({ title: 'Class moved to the new day', tone: 'success' });
    },
    onError: (err: Error) => {
      pushToast({
        title: 'Cannot reschedule to that slot',
        description: err.message,
        tone: 'error',
      });
    },
  });

  const createClass = useMutation({
    mutationFn: () => {
      const startUtc = new Date(`${dateStr}T${startClock}:00`).toISOString();
      const endUtc = new Date(`${dateStr}T${endClock}:00`).toISOString();
      const student = (studentsData?.students ?? []).find(
        (item) => item.contractId === selectedContractId,
      );
      const isMultiSeat =
        classType === 'GROUP_CLASS' ||
        classType === 'SPECIAL_SESSION' ||
        classType === 'REVISION_CLASS' ||
        classType === 'MOCK_EXAM_DISCUSSION';
      return ecoFetch('/teacher-ecosystem/teacher/live-classes', {
        method: 'POST',
        body: JSON.stringify({
          title,
          courseId: student?.courseId || courseId || teachingCourses[0]?.courseId,
          classType,
          contractIds: selectedContractId ? [selectedContractId] : [],
          startTimeUtc: startUtc,
          endTimeUtc: endUtc,
          meetingProvider,
          meetingLink,
          maxParticipants: isMultiSeat ? Math.max(2, Number(maxParticipants) || 15) : 1,
          recurrence: 'NONE',
          recurrenceWeeks: 1,
        }),
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-calendar'] });
      void queryClient.invalidateQueries({ queryKey: ['eco-live-classes'] });
      pushToast({ title: 'Live class added to the calendar', tone: 'success' });
      setCreateClassOpen(false);
      setTitle('');
    },
    onError: (err: Error) => {
      pushToast({
        title: 'Could not schedule the class',
        description: err.message,
        tone: 'error',
      });
    },
  });

  const saveAvailabilitySchedule = useMutation({
    mutationFn: (vars: { payload: UpsertAvailabilitySchedulePayload; scheduleId?: string }) => {
      const url = vars.scheduleId
        ? `/teacher-ecosystem/teacher/availability-schedules/${vars.scheduleId}`
        : '/teacher-ecosystem/teacher/availability-schedules';
      return ecoFetch<{ schedule: SavedAvailabilitySchedule; activeDateCount: number }>(url, {
        method: vars.scheduleId ? 'PUT' : 'POST',
        body: JSON.stringify(vars.payload),
      });
    },
    onSuccess: (res, vars) => {
      void queryClient.invalidateQueries({ queryKey: ['eco-calendar'] });
      void queryClient.invalidateQueries({ queryKey: ['eco-teacher-profile'] });
      setVisible((curr) => ({ ...curr, availability: true }));
      setAvailabilityModalOpen(false);
      setEditingSchedule(null);
      setSelected(null);

      // Jump calendar cursor to the newly saved schedule start if outside current month
      const schedStart = res.schedule?.startDate;
      if (schedStart) {
        const [y, m, d] = schedStart.split('-').map(Number);
        if (y && m && (y !== cursor.getFullYear() || m - 1 !== cursor.getMonth())) {
          const jump = new Date(y, m - 1, d || 1);
          setCursor(startOfDay(jump));
          setMiniYear(jump.getFullYear());
          setMiniMonth(jump.getMonth());
        }
      }

      pushToast({
        title: vars.scheduleId ? 'Availability schedule updated' : 'Availability schedule saved',
        description: `${res.activeDateCount} available day(s) added to your calendar.`,
        tone: 'success',
      });
    },
    onError: (err: Error) => {
      pushToast({
        title: 'Could not save availability schedule',
        description: err.message,
        tone: 'error',
      });
    },
  });

  const deleteAvailabilitySchedule = useMutation({
    mutationFn: (scheduleId: string) => {
      setDeletingScheduleId(scheduleId);
      return ecoFetch(`/teacher-ecosystem/teacher/availability-schedules/${scheduleId}`, {
        method: 'DELETE',
      });
    },
    onSuccess: () => {
      setDeletingScheduleId(null);
      setSelected(null);
      void queryClient.invalidateQueries({ queryKey: ['eco-calendar'] });
      void queryClient.invalidateQueries({ queryKey: ['eco-teacher-profile'] });
      pushToast({ title: 'Availability schedule removed', tone: 'success' });
    },
    onError: (err: Error) => {
      setDeletingScheduleId(null);
      pushToast({
        title: 'Could not remove availability schedule',
        description: err.message,
        tone: 'error',
      });
    },
  });

  const patchScheduleSingleDate = useMutation({
    mutationFn: (vars: {
      scheduleId: string;
      date: string;
      action: 'EXCLUDE_DATE' | 'RESTORE_DATE' | 'OVERRIDE_WINDOWS';
      windows?: Array<{ startTime: string; endTime: string }>;
    }) =>
      ecoFetch(`/teacher-ecosystem/teacher/availability-schedules/${vars.scheduleId}/date`, {
        method: 'PATCH',
        body: JSON.stringify({
          date: vars.date,
          action: vars.action,
          windows: vars.windows,
        }),
      }),
    onSuccess: (_res, vars) => {
      setOverrideOpen(false);
      setSelected(null);
      void queryClient.invalidateQueries({ queryKey: ['eco-calendar'] });
      pushToast({
        title:
          vars.action === 'EXCLUDE_DATE'
            ? `Removed availability on ${vars.date}`
            : `Updated hours for ${vars.date}`,
        tone: 'success',
      });
    },
    onError: (err: Error) => {
      pushToast({
        title: 'Could not update date availability',
        description: err.message,
        tone: 'error',
      });
    },
  });

  const dropOnDay = (dayKey: string) => {
    if (!dragEventId) return;
    const event = events.find((item) => item.id === dragEventId);
    if (event?.canDragReschedule) {
      reschedule.mutate({
        id: event.sourceId,
        targetDayIso: dayKey,
        origStart: event.startUtc,
        origEnd: event.endUtc,
      });
    }
    setDragEventId(null);
  };

  const renderCreateMenuItems = () => (
    <div
      role="menu"
      aria-label="Create calendar item"
      className="absolute left-0 z-40 mt-2 w-64 overflow-hidden rounded-2xl border border-[#DADCE0] bg-white py-1.5 shadow-xl"
    >
      <button
        type="button"
        role="menuitem"
        onClick={() => openAvailabilityScheduleModal(null, 'builder')}
        className="flex w-full items-start gap-3 px-4 py-2.5 text-left transition hover:bg-[#F1F3F4]"
      >
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-[#16A34A]">
          <CalendarCheck2 className="h-4 w-4" />
        </span>
        <span>
          <span className="block text-sm font-semibold text-slate-900">Availability Schedule</span>
          <span className="block text-[11px] text-slate-500">
            Mark free days &amp; class times (week, month, or year)
          </span>
        </span>
      </button>

      <button
        type="button"
        role="menuitem"
        onClick={() => openScheduleLiveClassModal()}
        className="flex w-full items-start gap-3 px-4 py-2.5 text-left transition hover:bg-[#F1F3F4]"
      >
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-[#1A73E8]">
          <Video className="h-4 w-4" />
        </span>
        <span>
          <span className="block text-sm font-semibold text-slate-900">Schedule a live class</span>
          <span className="block text-[11px] text-slate-500">
            Book a live class session with students
          </span>
        </span>
      </button>
    </div>
  );

  const selectedScheduleObj = selected?.scheduleId
    ? (savedSchedules.find((s) => s.id === selected.scheduleId) ?? null)
    : null;

  const overlappingClassesForSelected = useMemo(() => {
    if (!selected || selected.calendarId !== 'availability') return [];
    return events.filter(
      (ev) =>
        (ev.calendarId === 'private' || ev.calendarId === 'group') &&
        ev.dayKey === selected.dayKey &&
        ev.start < selected.end &&
        ev.end > selected.start,
    );
  }, [events, selected]);

  const renderSelectedEventBody = () => {
    if (!selected) return null;
    const isAvailability = selected.calendarId === 'availability';
    return (
      <div>
        <div className="flex items-start justify-between gap-3">
          <div>
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide"
              style={{
                backgroundColor: `${selected.color}20`,
                color: isAvailability ? '#065F46' : selected.color,
              }}
            >
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: selected.color }} />
              {CALENDAR_META[selected.calendarId].label}
            </span>
            <h2 className="mt-2 text-lg font-bold text-slate-900">{selected.title}</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setSelected(null);
              setOverrideOpen(false);
            }}
            className="rounded-full p-1 hover:bg-[#F1F3F4]"
            aria-label="Close event"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 flex items-center gap-2 text-sm font-medium text-slate-800">
          <Clock3 className="h-4 w-4 text-[#5F6368]" />
          {selected.allDay
            ? selected.dayKey
            : `${selected.dayKey} · ${formatClock(selected.start)} – ${formatClock(selected.end)}`}
        </p>

        <p className="mt-2 text-xs text-[#5F6368]">{selected.detail}</p>

        {isAvailability && (
          <div className="mt-4 space-y-3">
            {selected.notes && (
              <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
                <span className="block font-bold text-slate-900">Notes</span>
                <span className="mt-0.5 block">{selected.notes}</span>
              </div>
            )}

            {overlappingClassesForSelected.length > 0 && (
              <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3 text-xs text-blue-900">
                <span className="block font-bold">
                  {overlappingClassesForSelected.length} class
                  {overlappingClassesForSelected.length === 1 ? '' : 'es'} booked in this window:
                </span>
                <ul className="mt-1 space-y-1">
                  {overlappingClassesForSelected.map((cls) => (
                    <li key={cls.id}>
                      • {formatClock(cls.start)}–{formatClock(cls.end)}: {cls.title}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Quick book a live class right inside this free availability window */}
            <button
              type="button"
              onClick={() => {
                const start = selected.rawStartClock || '18:00';
                const end = addMinutesToClock(
                  start,
                  selected.sessionDurationMinutes || 60,
                  selected.rawEndClock || '19:00',
                );
                const prefCourse = selected.courseIds?.[0] ?? '';
                openScheduleLiveClassModal({
                  dateKey: selected.dayKey,
                  start,
                  end,
                  preferredCourseId: prefCourse,
                });
              }}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#1A73E8] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-blue-700"
            >
              <Video className="h-4 w-4" />
              Schedule a live class in this slot
            </button>

            {selected.scheduleId && (
              <div className="space-y-2 border-t border-slate-200 pt-3">
                {!overrideOpen ? (
                  <button
                    type="button"
                    onClick={() => {
                      setOverrideStart(selected.rawStartClock || '18:00');
                      setOverrideEnd(selected.rawEndClock || '21:00');
                      setOverrideOpen(true);
                    }}
                    className="flex w-full items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <Clock3 className="h-3.5 w-3.5" />
                    Change hours for {selected.dayKey} only
                  </button>
                ) : (
                  <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-3">
                    <p className="text-xs font-bold text-slate-800">
                      Custom hours for {selected.dayKey}
                    </p>
                    <div className="flex items-center gap-2">
                      <input
                        type="time"
                        value={overrideStart}
                        onChange={(e) => setOverrideStart(e.target.value)}
                        className="h-8 flex-1 rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold"
                      />
                      <span className="text-xs text-slate-500">to</span>
                      <input
                        type="time"
                        value={overrideEnd}
                        onChange={(e) => setOverrideEnd(e.target.value)}
                        className="h-8 flex-1 rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold"
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setOverrideOpen(false)}
                        className="rounded-full px-3 py-1 text-xs font-bold text-slate-600"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={patchScheduleSingleDate.isPending}
                        onClick={() =>
                          patchScheduleSingleDate.mutate({
                            scheduleId: selected.scheduleId!,
                            date: selected.dayKey,
                            action: 'OVERRIDE_WINDOWS',
                            windows: [{ startTime: overrideStart, endTime: overrideEnd }],
                          })
                        }
                        className="rounded-full bg-[#16A34A] px-3 py-1 text-xs font-bold text-white"
                      >
                        Save Date Hours
                      </button>
                    </div>
                  </div>
                )}

                {selectedScheduleObj && (
                  <button
                    type="button"
                    onClick={() => openAvailabilityScheduleModal(selectedScheduleObj, 'builder')}
                    className="flex w-full items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit full schedule ({selected.scopeLabel})
                  </button>
                )}

                <button
                  type="button"
                  disabled={patchScheduleSingleDate.isPending}
                  onClick={() =>
                    patchScheduleSingleDate.mutate({
                      scheduleId: selected.scheduleId!,
                      date: selected.dayKey,
                      action: 'EXCLUDE_DATE',
                    })
                  }
                  className="flex w-full items-center justify-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                >
                  <CalendarOff className="h-3.5 w-3.5" />
                  Remove availability on {selected.dayKey} only
                </button>

                <button
                  type="button"
                  disabled={deleteAvailabilitySchedule.isPending}
                  onClick={() => deleteAvailabilitySchedule.mutate(selected.scheduleId!)}
                  className="flex w-full items-center justify-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete entire schedule
                </button>
              </div>
            )}
          </div>
        )}

        {selected.meetingLink && (
          <a
            href={selected.meetingLink}
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-flex rounded-full bg-[#1A73E8] px-3 py-1.5 text-sm font-medium text-white"
          >
            Open Google Meet
          </a>
        )}
        {selected.presentationDriveUrl && (
          <a
            href={selected.presentationDriveUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-2 block text-sm font-medium text-[#1A73E8]"
          >
            Open presentation{selected.presentationTitle ? `: ${selected.presentationTitle}` : ''}
          </a>
        )}
        {selected.canDragReschedule && (
          <p className="mt-4 rounded-2xl bg-[#F8F9FA] p-3 text-sm text-[#5F6368]">
            Drag this class to another day to reschedule it.
          </p>
        )}
      </div>
    );
  };

  const bookedEventDays = useMemo(
    () =>
      new Set(
        filtered
          .filter((event) => event.calendarId !== 'availability')
          .map((event) => event.dayKey),
      ),
    [filtered],
  );

  const availableEventDays = useMemo(
    () =>
      new Set(
        filtered
          .filter((event) => event.calendarId === 'availability')
          .map((event) => event.dayKey),
      ),
    [filtered],
  );

  return (
    <div className="flex h-full min-h-0 min-w-0 w-full flex-col overflow-x-hidden bg-[#F1F2F6] text-[#111111]">
      {/* Brand-New Tactile Mobile-First Calendar Header */}
      <header className="shrink-0 border-b border-black/[0.06] bg-white/95 px-3 py-2.5 backdrop-blur-md sm:px-5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSidebarOpen((open) => !open)}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F1F2F6] text-[#111111] transition hover:bg-black/10"
            aria-label="Toggle calendar sidebar"
          >
            <Menu className="h-4 w-4" />
          </button>

          <div className="mr-1 hidden items-center gap-2 sm:flex">
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#111111] text-white shadow-xs">
              <CalendarDays className="h-4 w-4" />
            </span>
            <span className="text-base font-black tracking-tight text-[#111111]">Calendar</span>
          </div>

          {/* Mobile / Collapsed Sidebar Create Dropdown Trigger */}
          <div ref={headerCreateRef} className={`relative ${sidebarOpen ? 'md:hidden' : 'block'}`}>
            <button
              type="button"
              onClick={() => setCreateMenuAnchor((prev) => (prev === 'header' ? null : 'header'))}
              aria-haspopup="menu"
              aria-expanded={createMenuAnchor === 'header'}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#111111] px-3.5 text-xs font-bold text-white shadow-xs transition hover:bg-neutral-800"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create</span>
              <ChevronDown className="h-3.5 w-3.5 opacity-80" />
            </button>
            {createMenuAnchor === 'header' && renderCreateMenuItems()}
          </div>

          <button
            type="button"
            onClick={goToday}
            className="h-9 rounded-full border border-black/10 bg-white px-3.5 text-xs font-bold text-[#111111] transition hover:bg-[#F1F2F6]"
          >
            Today
          </button>

          <div className="flex items-center gap-0.5 rounded-full bg-[#F1F2F6] p-0.5">
            <button
              type="button"
              onClick={() => shift(-1)}
              className="rounded-full p-1.5 text-[#111111] transition hover:bg-white hover:shadow-2xs"
              aria-label="Previous"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => shift(1)}
              className="rounded-full p-1.5 text-[#111111] transition hover:bg-white hover:shadow-2xs"
              aria-label="Next"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <h1 className="min-w-0 truncate text-sm font-black tracking-tight text-[#111111] sm:text-lg">
            {titleText}
          </h1>

          <div className="ml-auto flex items-center gap-1.5">
            {searchOpen ? (
              <label className="flex h-9 items-center gap-2 rounded-full border border-black/10 bg-[#F8F8FA] px-3">
                <Search className="h-3.5 w-3.5 text-neutral-500" />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search classes..."
                  className="w-28 bg-transparent text-xs font-medium outline-none sm:w-44"
                />
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setSearchOpen(false);
                  }}
                  aria-label="Close search"
                >
                  <X className="h-3.5 w-3.5 text-neutral-500" />
                </button>
              </label>
            ) : (
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F1F2F6] text-[#111111] transition hover:bg-black/10"
                aria-label="Search"
              >
                <Search className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                void ecoDownloadFile(
                  '/teacher-ecosystem/teacher/calendar/export.ics',
                  'knowmili-teacher-schedule.ics',
                )
              }
              className="hidden h-9 w-9 items-center justify-center rounded-full bg-[#F1F2F6] text-[#111111] transition hover:bg-black/10 sm:flex"
              aria-label="Export calendar"
              title="Export .ICS"
            >
              <Download className="h-4 w-4" />
            </button>

            {/* Desktop Segmented Pill View Switcher */}
            <div className="hidden items-center gap-0.5 rounded-full bg-[#F1F2F6] p-1 lg:flex">
              {(['day', 'week', 'month', 'schedule'] as CalendarView[]).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setView(v)}
                  className={`rounded-full px-3.5 py-1 text-xs font-bold capitalize transition ${
                    view === v
                      ? 'bg-[#111111] text-white shadow-xs'
                      : 'text-neutral-600 hover:text-[#111111]'
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Mobile & Tablet Touch-Friendly Segmented View Bar */}
        <div className="mt-2.5 grid grid-cols-4 gap-1 rounded-full bg-[#F1F2F6] p-1 lg:hidden">
          {(['day', 'week', 'month', 'schedule'] as CalendarView[]).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              className={`rounded-full py-1.5 text-[11px] font-bold capitalize transition ${
                view === v
                  ? 'bg-[#111111] text-white shadow-xs'
                  : 'text-neutral-600 hover:text-[#111111]'
              }`}
            >
              {v}
            </button>
          ))}
        </div>
      </header>

      <div className="relative flex min-h-0 flex-1 bg-white">
        {/* Mobile Backdrop for Calendar Drawer */}
        {sidebarOpen && (
          <div
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 z-40 bg-black/35 backdrop-blur-xs md:hidden"
          />
        )}

        {sidebarOpen && (
          <aside className="fixed inset-y-0 left-0 z-50 flex w-[280px] shrink-0 flex-col overflow-y-auto border-r border-black/[0.06] bg-[#F8F8FA] p-4 shadow-2xl md:static md:inset-auto md:z-auto md:w-[276px] md:p-3.5 md:shadow-none">
            <div className="mb-3 flex items-center justify-between md:hidden">
              <span className="text-sm font-black text-[#111111]">Calendar Filters</span>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="rounded-full bg-white p-1.5 text-neutral-500 shadow-2xs"
                aria-label="Close sidebar"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Primary Create Dropdown Button */}
            <div ref={sidebarCreateRef} className="relative mb-4">
              <button
                type="button"
                onClick={() =>
                  setCreateMenuAnchor((prev) => (prev === 'sidebar' ? null : 'sidebar'))
                }
                aria-haspopup="menu"
                aria-expanded={createMenuAnchor === 'sidebar'}
                className="inline-flex w-full items-center justify-between rounded-full bg-[#111111] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-neutral-800"
              >
                <span className="inline-flex items-center gap-2">
                  <Plus className="h-4 w-4" />
                  <span>Create Event</span>
                </span>
                <ChevronDown
                  className={`h-4 w-4 opacity-80 transition-transform ${
                    createMenuAnchor === 'sidebar' ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {createMenuAnchor === 'sidebar' && renderCreateMenuItems()}
            </div>

            <MiniMonth
              year={miniYear}
              month={miniMonth}
              cursor={cursor}
              todayKey={todayKey}
              eventDays={bookedEventDays}
              availableDays={availableEventDays}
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
              <div className="flex items-center justify-between px-1">
                <p className="text-sm font-medium">My calendars</p>
                <button
                  type="button"
                  onClick={() => openAvailabilityScheduleModal(null, 'saved')}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#16A34A] hover:underline"
                >
                  <Layers className="h-3 w-3" />
                  Schedules ({savedSchedules.length})
                </button>
              </div>
              <div className="mt-2 space-y-1">
                {ALL_CALENDARS.map((id) => (
                  <label
                    key={id}
                    className="flex cursor-pointer items-center gap-2 rounded-md px-1 py-1 text-sm hover:bg-[#F1F3F4]"
                  >
                    <input
                      type="checkbox"
                      checked={visible[id]}
                      onChange={() => setVisible((current) => ({ ...current, [id]: !current[id] }))}
                      className="sr-only"
                    />
                    <span
                      className="flex h-4 w-4 items-center justify-center rounded-sm"
                      style={{
                        backgroundColor: visible[id] ? CALENDAR_META[id].color : '#fff',
                        border: `2px solid ${CALENDAR_META[id].color}`,
                      }}
                    >
                      {visible[id] && <Check className="h-3 w-3 text-white" />}
                    </span>
                    {CALENDAR_META[id].label}
                  </label>
                ))}
              </div>
            </div>

            <div className="mt-5 rounded-[22px] bg-white p-4 shadow-2xs ring-1 ring-black/[0.05]">
              <p className="flex items-center gap-2 text-xs font-extrabold text-[#111111]">
                <Video className="h-4 w-4 text-[#4D73FF]" />
                {upcomingClasses} upcoming class{upcomingClasses === 1 ? '' : 'es'}
              </p>
              <p className="mt-1.5 flex items-center gap-2 text-xs font-bold text-emerald-700">
                <CalendarCheck2 className="h-3.5 w-3.5" />
                {savedSchedules.length} active availability schedule
                {savedSchedules.length === 1 ? '' : 's'}
              </p>
              <p className="mt-2 text-[11px] font-medium text-neutral-500">
                Timezone:{' '}
                {savedSchedules[0]?.timezone || data?.availability?.timezone || timezoneLabel()}
              </p>
              <p className="mt-2 text-[11px] leading-relaxed text-neutral-500">
                Drag a live class onto another day to reschedule, or click any green slot to edit
                availability.
              </p>
            </div>
          </aside>
        )}

        <section className="flex min-w-0 flex-1 flex-col overflow-x-auto">
          {view === 'week' || view === 'day' ? (
            <TimeGrid
              days={view === 'day' ? [cursor] : weekDays}
              events={filtered}
              now={now}
              todayKey={todayKey}
              gridRef={gridRef}
              onSelect={(ev) => {
                setOverrideOpen(false);
                setSelected(ev);
              }}
              onOpenDay={openDay}
              onDragStart={setDragEventId}
              onDropDay={dropOnDay}
            />
          ) : view === 'month' ? (
            <MonthGrid
              cursor={cursor}
              events={filtered}
              todayKey={todayKey}
              onSelect={(ev) => {
                setOverrideOpen(false);
                setSelected(ev);
              }}
              onOpenDay={openDay}
              onDragStart={setDragEventId}
              onDropDay={dropOnDay}
            />
          ) : (
            <ScheduleList
              events={filtered}
              onSelect={(ev) => {
                setOverrideOpen(false);
                setSelected(ev);
              }}
            />
          )}
        </section>

        {/* Desktop Right Inspector */}
        {selected && (
          <aside className="hidden w-80 shrink-0 overflow-y-auto border-l border-[#DADCE0] p-4 lg:block">
            {renderSelectedEventBody()}
          </aside>
        )}
      </div>

      {/* Mobile / Tablet Selected Event Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 p-3 lg:hidden sm:items-center"
          onClick={() => {
            setSelected(null);
            setOverrideOpen(false);
          }}
        >
          <div
            className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {renderSelectedEventBody()}
          </div>
        </div>
      )}

      {/* Option 1: Availability Schedule Modal */}
      <AvailabilityScheduleModal
        open={availabilityModalOpen}
        cursorDate={cursor}
        defaultTimezone={savedSchedules[0]?.timezone || data?.availability?.timezone || ''}
        teachingCourses={teachingCourses}
        savedSchedules={savedSchedules}
        editingSchedule={editingSchedule}
        initialTab={availabilityModalTab}
        saving={saveAvailabilitySchedule.isPending}
        deletingId={deletingScheduleId}
        onClose={() => {
          setAvailabilityModalOpen(false);
          setEditingSchedule(null);
        }}
        onEditSchedule={(sched) => setEditingSchedule(sched)}
        onSave={(payload, scheduleId) => saveAvailabilitySchedule.mutate({ payload, scheduleId })}
        onDelete={(scheduleId) => deleteAvailabilitySchedule.mutate(scheduleId)}
      />

      {/* Option 2: Schedule a Live Class Modal */}
      {createClassOpen && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/30 p-4"
          onClick={() => setCreateClassOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-3xl bg-white p-5 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-medium">Schedule a live class</h2>
              <button
                type="button"
                onClick={() => setCreateClassOpen(false)}
                className="rounded-full p-1 hover:bg-[#F1F3F4]"
                aria-label="Close create"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              className="mt-4 grid gap-3 sm:grid-cols-2"
              onSubmit={(event) => {
                event.preventDefault();
                if (title.trim().length < 3) {
                  pushToast({ title: 'Enter a class title', tone: 'error' });
                  return;
                }
                createClass.mutate();
              }}
            >
              <label className="block text-sm sm:col-span-2">
                Class title
                <input
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  className="mt-1 h-10 w-full rounded-md border border-[#DADCE0] px-3 text-sm"
                  placeholder="N5 conversation practice"
                />
              </label>
              <label className="block text-sm">
                Student
                <select
                  value={selectedContractId}
                  onChange={(event) => {
                    setSelectedContractId(event.target.value);
                    const student = (studentsData?.students ?? []).find(
                      (item) => item.contractId === event.target.value,
                    );
                    if (student) setCourseId(student.courseId);
                  }}
                  className="mt-1 h-10 w-full rounded-md border border-[#DADCE0] px-3 text-sm"
                >
                  <option value="">No student selected</option>
                  {(studentsData?.students ?? []).map((student) => (
                    <option key={student.contractId} value={student.contractId}>
                      {student.student.displayName} ({student.courseTitle})
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm">
                Course
                <select
                  value={courseId}
                  onChange={(event) => setCourseId(event.target.value)}
                  className="mt-1 h-10 w-full rounded-md border border-[#DADCE0] px-3 text-sm"
                >
                  <option value="">Select course</option>
                  {teachingCourses.map((course) => (
                    <option key={course.courseId} value={course.courseId}>
                      {course.title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm">
                Class type
                <select
                  value={classType}
                  onChange={(event) => setClassType(event.target.value)}
                  className="mt-1 h-10 w-full rounded-md border border-[#DADCE0] px-3 text-sm"
                >
                  <option value="PRIVATE_ONE_TO_ONE">Individual (1-on-1)</option>
                  <option value="GROUP_CLASS">Group class</option>
                  <option value="SPECIAL_SESSION">Special lecture / session</option>
                  <option value="TRIAL_CLASS">Trial class</option>
                  <option value="REVISION_CLASS">Revision class</option>
                  <option value="MOCK_EXAM_DISCUSSION">Mock exam discussion</option>
                  <option value="STUDENT_CONSULTATION">Student consultation</option>
                </select>
              </label>
              {(classType === 'GROUP_CLASS' ||
                classType === 'SPECIAL_SESSION' ||
                classType === 'REVISION_CLASS' ||
                classType === 'MOCK_EXAM_DISCUSSION') && (
                <label className="block text-sm">
                  Max student seats
                  <input
                    type="number"
                    min={2}
                    max={100}
                    value={maxParticipants}
                    onChange={(event) => setMaxParticipants(Number(event.target.value) || 15)}
                    className="mt-1 h-10 w-full rounded-md border border-[#DADCE0] px-3 text-sm"
                  />
                </label>
              )}
              <label className="block text-sm">
                Date
                <input
                  type="date"
                  value={dateStr}
                  onChange={(event) => setDateStr(event.target.value)}
                  className="mt-1 h-10 w-full rounded-md border border-[#DADCE0] px-3 text-sm"
                />
              </label>
              <label className="block text-sm">
                Start
                <input
                  type="time"
                  value={startClock}
                  onChange={(event) => setStartClock(event.target.value)}
                  className="mt-1 h-10 w-full rounded-md border border-[#DADCE0] px-3 text-sm"
                />
              </label>
              <label className="block text-sm">
                End
                <input
                  type="time"
                  value={endClock}
                  onChange={(event) => setEndClock(event.target.value)}
                  className="mt-1 h-10 w-full rounded-md border border-[#DADCE0] px-3 text-sm"
                />
              </label>
              <label className="block text-sm">
                Meeting
                <select
                  value={meetingProvider}
                  onChange={(event) => setMeetingProvider(event.target.value)}
                  className="mt-1 h-10 w-full rounded-md border border-[#DADCE0] px-3 text-sm"
                >
                  <option value="ZOOM">Zoom</option>
                  <option value="GOOGLE_MEET">Google Meet</option>
                  <option value="EXTERNAL_LINK">External link</option>
                  <option value="WEBRTC_READY">Knowmili room</option>
                </select>
              </label>
              <label className="block text-sm sm:col-span-2">
                Meeting link
                <input
                  value={meetingLink}
                  onChange={(event) => setMeetingLink(event.target.value)}
                  className="mt-1 h-10 w-full rounded-md border border-[#DADCE0] px-3 text-sm"
                />
              </label>
              <button
                type="submit"
                disabled={createClass.isPending}
                className="rounded-full bg-[#1A73E8] px-4 py-2 text-sm font-medium text-white disabled:opacity-50 sm:col-span-2"
              >
                {createClass.isPending ? 'Saving...' : 'Save class'}
              </button>
            </form>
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
  availableDays,
  onPrev,
  onNext,
  onSelect,
}: {
  year: number;
  month: number;
  cursor: Date;
  todayKey: string;
  eventDays: Set<string>;
  availableDays: Set<string>;
  onPrev: () => void;
  onNext: () => void;
  onSelect: (date: Date) => void;
}) {
  return (
    <div className="rounded-[20px] bg-white p-3.5 shadow-2xs ring-1 ring-black/[0.05]">
      <div className="mb-2.5 flex items-center justify-between px-1">
        <p className="text-xs font-black tracking-tight text-[#111111]">
          {MONTHS[month]} {year}
        </p>
        <div className="flex gap-0.5">
          <button
            type="button"
            onClick={onPrev}
            className="rounded-full p-1 text-neutral-500 hover:bg-[#F1F2F6] hover:text-[#111111]"
            aria-label="Previous mini month"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onNext}
            className="rounded-full p-1 text-neutral-500 hover:bg-[#F1F2F6] hover:text-[#111111]"
            aria-label="Next mini month"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 text-center text-[10px] font-bold text-neutral-400">
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((label, index) => (
          <span key={`${label}-${index}`}>{label}</span>
        ))}
      </div>
      <div className="mt-1.5 grid grid-cols-7 gap-y-1 text-center text-[11px]">
        {monthCells(year, month).map((date) => {
          const key = dayKeyFromDate(date);
          const inMonth = date.getMonth() === month;
          const isToday = key === todayKey;
          const isSelected = sameDay(date, cursor);
          const hasBooked = eventDays.has(key);
          const hasAvail = availableDays.has(key);
          return (
            <button
              key={key}
              type="button"
              onClick={() => onSelect(date)}
              className={`relative mx-auto flex h-7 w-7 items-center justify-center rounded-full font-semibold transition ${
                isToday
                  ? 'bg-[#111111] font-extrabold text-white shadow-xs'
                  : isSelected
                    ? 'bg-[#EDE9FE] font-extrabold text-[#6D28D2]'
                    : inMonth
                      ? 'text-[#111111] hover:bg-[#F1F2F6]'
                      : 'text-neutral-300'
              }`}
            >
              {date.getDate()}
              {!isToday && (hasBooked || hasAvail) && (
                <span className="absolute bottom-0.5 flex items-center gap-0.5">
                  {hasBooked && <span className="h-1 w-1 rounded-full bg-[#4D73FF]" />}
                  {hasAvail && <span className="h-1 w-1 rounded-full bg-[#10B981]" />}
                </span>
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
  onDragStart,
  onDropDay,
}: {
  days: Date[];
  events: TeacherCalendarEvent[];
  now: Date;
  todayKey: string;
  gridRef: RefObject<HTMLDivElement | null>;
  onSelect: (event: TeacherCalendarEvent) => void;
  onOpenDay: (date: Date) => void;
  onDragStart: (id: string) => void;
  onDropDay: (dayKey: string) => void;
}) {
  const nowTop = (minutesFromMidnight(now) / 60) * HOUR_HEIGHT;
  const minWidth = days.length === 1 ? 0 : 60 + days.length * 124;
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-x-auto bg-white">
      <div
        className="flex min-h-0 min-w-full flex-1 flex-col"
        style={minWidth > 0 ? { minWidth } : undefined}
      >
        <div
          className="grid shrink-0 border-b border-black/[0.06] bg-[#FAFAFC]"
          style={{
            gridTemplateColumns:
              days.length === 1
                ? '58px minmax(0, 1fr)'
                : `58px repeat(${days.length}, minmax(124px, 1fr))`,
          }}
        >
          <div className="flex items-end justify-center pb-2.5 text-[10px] font-bold text-neutral-400">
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
                className={`border-l border-black/[0.05] py-2.5 text-center transition hover:bg-black/[0.02] ${
                  isToday ? 'bg-[#4D73FF]/[0.04]' : ''
                }`}
              >
                <p
                  className={`text-[10.5px] font-extrabold tracking-wider ${
                    isToday ? 'text-[#4D73FF]' : 'text-neutral-400'
                  }`}
                >
                  {WEEKDAYS[day.getDay()]}
                </p>
                <p
                  className={`mx-auto mt-1 flex h-10 w-10 items-center justify-center rounded-full text-xl font-black transition ${
                    isToday
                      ? 'bg-[#111111] text-white shadow-sm'
                      : 'text-[#111111]'
                  }`}
                >
                  {day.getDate()}
                </p>
              </button>
            );
          })}
        </div>

        <div
          className="grid shrink-0 border-b border-black/[0.06] bg-white"
          style={{
            gridTemplateColumns:
              days.length === 1
                ? '58px minmax(0, 1fr)'
                : `58px repeat(${days.length}, minmax(124px, 1fr))`,
          }}
        >
          <div className="px-1.5 py-2 text-right text-[10px] font-bold text-neutral-400">
            all-day
          </div>
          {days.map((day) => {
            const allDay = eventsForDay(events, dayKeyFromDate(day)).filter(
              (event) => event.allDay,
            );
            return (
              <div
                key={dayKeyFromDate(day)}
                className="min-h-10 space-y-1 border-l border-black/[0.05] p-1.5"
                onDragOver={(event) => event.preventDefault()}
                onDrop={() => onDropDay(dayKeyFromDate(day))}
              >
                {allDay.map((event) => (
                  <button
                    key={event.id}
                    type="button"
                    draggable={event.canDragReschedule}
                    onDragStart={() => onDragStart(event.id)}
                    onClick={() => onSelect(event)}
                    className="block w-full truncate rounded-lg px-2 py-1 text-left text-[11px] font-bold shadow-2xs"
                    style={{ backgroundColor: event.color, color: event.textColor }}
                  >
                    {event.title}
                  </button>
                ))}
              </div>
            );
          })}
        </div>

        <div ref={gridRef} className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto">
          <div
            className="relative grid"
            style={{
              gridTemplateColumns:
                days.length === 1
                  ? '58px minmax(0, 1fr)'
                  : `58px repeat(${days.length}, minmax(124px, 1fr))`,
              height: HOUR_HEIGHT * 24,
            }}
          >
            <div>
              {HOURS.map((hour) => (
                <div key={hour} className="relative" style={{ height: HOUR_HEIGHT }}>
                  {hour > 0 && (
                    <span className="absolute -top-2 right-2 text-[10px] font-semibold text-neutral-400">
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
                    isToday ? 'bg-[#4D73FF]/[0.02]' : ''
                  }`}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={() => onDropDay(key)}
                >
                  {HOURS.map((hour) => (
                    <div
                      key={hour}
                      className="border-b border-black/[0.045]"
                      style={{ height: HOUR_HEIGHT }}
                    />
                  ))}
                  {laidOut.map((event) => {
                    const top = (minutesFromMidnight(event.start) / 60) * HOUR_HEIGHT;
                    const height = Math.max(
                      26,
                      ((event.end.getTime() - event.start.getTime()) / 3_600_000) * HOUR_HEIGHT,
                    );
                    const width = `calc(${100 / event.columns}% - 6px)`;
                    const left = `calc(${(event.column / event.columns) * 100}% + 3px)`;
                    const isAvail = event.calendarId === 'availability';

                    return (
                      <button
                        key={event.id}
                        type="button"
                        draggable={event.canDragReschedule}
                        onDragStart={() => onDragStart(event.id)}
                        onClick={() => onSelect(event)}
                        className={`absolute overflow-hidden rounded-xl px-2 py-1 text-left text-[11px] transition hover:scale-[1.01] ${
                          isAvail
                            ? 'z-[1] font-bold hover:brightness-95'
                            : 'z-[2] font-bold shadow-md'
                        }`}
                        style={
                          isAvail
                            ? {
                                top,
                                height,
                                width,
                                left,
                                backgroundColor: `${event.color}1C`,
                                borderLeft: `3.5px solid ${event.color}`,
                                borderTop: `1px dashed ${event.color}55`,
                                borderRight: `1px dashed ${event.color}55`,
                                borderBottom: `1px dashed ${event.color}55`,
                                color: '#111111',
                              }
                            : {
                                top,
                                height,
                                width,
                                left,
                                backgroundColor: event.color,
                                color: event.textColor,
                              }
                        }
                      >
                        <span className="block truncate">{event.title}</span>
                        <span className="block truncate text-[10px] opacity-85">
                          {formatClock(event.start)} – {formatClock(event.end)}
                        </span>
                        {isAvail && (event.slotCount ?? 0) > 0 && height >= 48 && (
                          <span
                            className="mt-0.5 inline-block truncate rounded-full px-1.5 py-0.5 text-[9px] font-extrabold text-white"
                            style={{ backgroundColor: event.color }}
                          >
                            {event.slotCount} × {event.sessionDurationMinutes}m free
                          </span>
                        )}
                      </button>
                    );
                  })}
                  {isToday && (
                    <div
                      className="pointer-events-none absolute right-0 left-0 z-10"
                      style={{ top: nowTop }}
                    >
                      <span className="absolute -top-1.5 -left-1.5 h-3 w-3 rounded-full bg-[#EC4899] ring-2 ring-white" />
                      <span className="block h-[2px] bg-[#EC4899]" />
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
  onDragStart,
  onDropDay,
}: {
  cursor: Date;
  events: TeacherCalendarEvent[];
  todayKey: string;
  onSelect: (event: TeacherCalendarEvent) => void;
  onOpenDay: (date: Date) => void;
  onDragStart: (id: string) => void;
  onDropDay: (dayKey: string) => void;
}) {
  const cells = monthCells(cursor.getFullYear(), cursor.getMonth());
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-x-auto bg-white">
      <div className="flex min-h-0 min-w-[640px] flex-1 flex-col">
        <div className="grid grid-cols-7 border-b border-black/[0.06] bg-[#FAFAFC] text-center text-[10.5px] font-extrabold tracking-wider text-neutral-400">
          {WEEKDAYS.map((day) => (
            <div key={day} className="py-2.5">
              {day}
            </div>
          ))}
        </div>
        <div className="grid min-h-0 flex-1 grid-cols-7 grid-rows-6">
          {cells.map((date) => {
            const key = dayKeyFromDate(date);
            const dayEvents = eventsForDay(events, key).sort((a, b) => {
              const aAvail = a.calendarId === 'availability' ? 1 : 0;
              const bAvail = b.calendarId === 'availability' ? 1 : 0;
              if (aAvail !== bAvail) return aAvail - bAvail;
              return a.start.getTime() - b.start.getTime();
            });
            const inMonth = date.getMonth() === cursor.getMonth();
            const isToday = key === todayKey;
            return (
              <div
                key={key}
                className={`min-h-24 border-r border-b border-black/[0.05] p-1.5 transition hover:bg-[#FAFAFC] ${
                  isToday ? 'bg-[#4D73FF]/[0.03]' : ''
                }`}
                onDragOver={(event) => event.preventDefault()}
                onDrop={() => onDropDay(key)}
              >
                <button
                  type="button"
                  onClick={() => onOpenDay(date)}
                  className={`mb-1 flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                    isToday
                      ? 'bg-[#111111] text-white shadow-xs'
                      : inMonth
                        ? 'text-[#111111] hover:bg-[#F1F2F6]'
                        : 'text-neutral-300'
                  }`}
                >
                  {date.getDate()}
                </button>
                <div className="space-y-1">
                  {dayEvents.slice(0, 3).map((event) => {
                    const isAvail = event.calendarId === 'availability';
                    return (
                      <button
                        key={event.id}
                        type="button"
                        draggable={event.canDragReschedule}
                        onDragStart={() => onDragStart(event.id)}
                        onClick={() => onSelect(event)}
                        className="block w-full truncate rounded-lg px-1.5 py-0.5 text-left text-[10.5px] font-bold"
                        style={
                          isAvail
                            ? {
                                backgroundColor: `${event.color}1C`,
                                borderLeft: `3px solid ${event.color}`,
                                color: '#065F46',
                              }
                            : {
                                backgroundColor: event.color,
                                color: event.textColor,
                              }
                        }
                      >
                        {isAvail
                          ? `Free ${event.rawStartClock ?? formatClock(event.start)}–${
                              event.rawEndClock ?? formatClock(event.end)
                            }`
                          : event.allDay
                            ? event.title
                            : `${formatClock(event.start)} ${event.title}`}
                      </button>
                    );
                  })}
                  {dayEvents.length > 3 && (
                    <button
                      type="button"
                      onClick={() => onOpenDay(date)}
                      className="rounded-full bg-[#F1F2F6] px-2 py-0.5 text-[10px] font-extrabold text-[#111111]"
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
    </div>
  );
}

function ScheduleList({
  events,
  onSelect,
}: {
  events: TeacherCalendarEvent[];
  onSelect: (event: TeacherCalendarEvent) => void;
}) {
  const groups = new Map<string, TeacherCalendarEvent[]>();
  for (const event of events) {
    const list = groups.get(event.dayKey) ?? [];
    list.push(event);
    groups.set(event.dayKey, list);
  }
  const days = [...groups.keys()].sort();
  if (days.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center p-10 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F1F2F6] text-[#111111]">
          <CalendarDays className="h-6 w-6" />
        </div>
        <p className="mt-3 text-sm font-extrabold text-[#111111]">No scheduled items yet</p>
        <p className="mt-1 max-w-xs text-xs text-neutral-500">
          Classes, availability slots, and exam deadlines will appear here in a clean timeline.
        </p>
      </div>
    );
  }
  return (
    <div className="min-h-0 flex-1 overflow-auto bg-[#F8F8FA] p-4 sm:p-6">
      <div className="space-y-6">
        {days.map((dayKey) => (
          <section key={dayKey} className="space-y-2.5">
            <div className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1 text-xs font-black text-[#111111] shadow-2xs ring-1 ring-black/[0.06]">
              <span className="h-2 w-2 rounded-full bg-[#4D73FF]" />
              {dayKey}
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {(groups.get(dayKey) ?? [])
                .sort((a, b) => a.start.getTime() - b.start.getTime())
                .map((event) => {
                  const isAvail = event.calendarId === 'availability';
                  return (
                    <button
                      key={event.id}
                      type="button"
                      onClick={() => onSelect(event)}
                      className="ts-tactile-card flex flex-col justify-between gap-2 rounded-[20px] border border-black/[0.06] bg-white p-4 text-left shadow-2xs transition hover:-translate-y-0.5 hover:shadow-md"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: event.color }}
                        />
                        <span className="flex-1 text-sm font-extrabold text-[#111111]">
                          {event.title}
                        </span>
                        {isAvail && (
                          <span className="shrink-0 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[10px] font-extrabold text-[#15803D]">
                            {event.scopeLabel ?? 'Free Slot'}
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-semibold text-neutral-500">
                        {event.allDay
                          ? 'All day'
                          : `${formatClock(event.start)} – ${formatClock(event.end)}`}
                      </p>
                    </button>
                  );
                })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
