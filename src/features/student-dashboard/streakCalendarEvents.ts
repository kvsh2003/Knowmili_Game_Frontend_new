import { formatStudyTime, localDayKey } from '@/features/courses/studyTime';
import type { SiteActivityDay, SiteActivityReport } from '@/features/activity/siteActivity';
import type { UserEconomyWallet } from '@/features/economy/economyShared';

export type CalendarId = 'streak' | 'study' | 'questions' | 'logins' | 'goals' | 'freeze';

export interface CalendarEvent {
  id: string;
  calendarId: CalendarId;
  title: string;
  detail: string;
  dayKey: string;
  start: Date;
  end: Date;
  allDay: boolean;
  color: string;
  textColor: string;
  path?: string;
}

export const CALENDAR_META: Record<
  CalendarId,
  { label: string; color: string }
> = {
  streak: { label: 'Streak days', color: '#F4511E' },
  study: { label: 'Study sessions', color: '#1A73E8' },
  questions: { label: 'Questions', color: '#D50000' },
  logins: { label: 'Logins', color: '#039BE5' },
  goals: { label: 'Daily goals', color: '#33B679' },
  freeze: { label: 'Streak freeze', color: '#039BE5' },
};

const SECTION_COLORS: Record<string, string> = {
  Dashboard: '#1A73E8',
  Courses: '#7986CB',
  'My Courses': '#3F51B5',
  Theory: '#8E24AA',
  'Course exam': '#D50000',
  'Skip exam': '#E67C73',
  'Alphabet lesson': '#F6BF26',
  'Alphabet practice': '#F09300',
  Reading: '#0B8043',
  Progress: '#33B679',
  'Learning Guide': '#039BE5',
  Vocabulary: '#616161',
  Kanji: '#795548',
  Teachers: '#AD1457',
  Pricing: '#009688',
  Website: '#5F6368',
  Home: '#4285F4',
};

export function dayKeyFromDate(date: Date) {
  return localDayKey(date);
}

export function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addDays(date: Date, amount: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + amount);
  return next;
}

export function startOfWeek(date: Date) {
  const start = startOfDay(date);
  start.setDate(start.getDate() - start.getDay());
  return start;
}

export function minutesFromMidnight(date: Date) {
  return date.getHours() * 60 + date.getMinutes() + date.getSeconds() / 60;
}

export function formatClock(date: Date) {
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export function formatHourLabel(hour: number) {
  if (hour === 0) return '12 AM';
  if (hour === 12) return '12 PM';
  return hour < 12 ? `${hour} AM` : `${hour - 12} PM`;
}

export function timezoneLabel() {
  const offset = -new Date().getTimezoneOffset();
  const sign = offset >= 0 ? '+' : '-';
  const abs = Math.abs(offset);
  const hours = Math.floor(abs / 60);
  const minutes = abs % 60;
  return minutes
    ? `GMT${sign}${hours}:${String(minutes).padStart(2, '0')}`
    : `GMT${sign}${String(hours).padStart(2, '0')}`;
}

function parseDayKey(dayKey: string) {
  const [year, month, day] = dayKey.split('-').map(Number);
  return new Date(year ?? 1970, (month ?? 1) - 1, day ?? 1);
}

function atHour(dayKey: string, hour: number, minute = 0) {
  const date = parseDayKey(dayKey);
  date.setHours(hour, minute, 0, 0);
  return date;
}

function sectionColor(section: string) {
  return SECTION_COLORS[section] ?? '#1A73E8';
}

function clusterPageViews(day: SiteActivityDay): CalendarEvent[] {
  const views = [...(day.pageViews ?? [])].sort(
    (a, b) => new Date(a.at).getTime() - new Date(b.at).getTime(),
  );
  if (views.length === 0) {
    return (day.sections ?? [])
      .filter((section) => section.activeMs > 0)
      .map((section, index) => {
        const start = atHour(day.day, 9 + index, 0);
        const durationMin = Math.max(20, Math.round(section.activeMs / 60_000));
        return {
          id: `section-${day.day}-${section.section}`,
          calendarId: 'study' as const,
          title: section.section,
          detail: `${formatStudyTime(section.activeMs)} · ${section.visits} visit${section.visits === 1 ? '' : 's'}`,
          dayKey: day.day,
          start,
          end: new Date(start.getTime() + durationMin * 60_000),
          allDay: false,
          color: sectionColor(section.section),
          textColor: '#ffffff',
        };
      });
  }

  const bySection = new Map<string, typeof views>();
  for (const view of views) {
    const section = view.section || 'Website';
    const list = bySection.get(section) ?? [];
    list.push(view);
    bySection.set(section, list);
  }

  const events: CalendarEvent[] = [];
  for (const [section, sectionViews] of bySection) {
    const sessions: Array<{
      title: string;
      path: string;
      start: Date;
      end: Date;
      visits: number;
    }> = [];
    for (const view of sectionViews) {
      const at = new Date(view.at);
      if (Number.isNaN(at.getTime())) continue;
      const last = sessions[sessions.length - 1];
      if (last && at.getTime() - last.end.getTime() <= 45 * 60_000) {
        last.end = at;
        last.visits += 1;
        continue;
      }
      sessions.push({
        title: view.title || section,
        path: view.path,
        start: at,
        end: at,
        visits: 1,
      });
    }

    const page = (day.pages ?? []).find((item) => item.section === section);
    const sectionMs = page?.activeMs ?? 0;
    sessions.forEach((session, index) => {
      const spanMs = Math.max(0, session.end.getTime() - session.start.getTime());
      const shareMs =
        sectionMs > 0 ? Math.round(sectionMs / Math.max(1, sessions.length)) : spanMs;
      const durationMs = Math.max(20 * 60_000, spanMs + 8 * 60_000, Math.min(shareMs, 90 * 60_000));
      events.push({
        id: `study-${day.day}-${section}-${index}-${session.start.toISOString()}`,
        calendarId: 'study',
        title: section,
        detail: `${session.title} · ${session.visits} view${session.visits === 1 ? '' : 's'}${
          sectionMs ? ` · ${formatStudyTime(sectionMs)} in this section today` : ''
        }`,
        dayKey: day.day,
        start: session.start,
        end: new Date(session.start.getTime() + durationMs),
        allDay: false,
        color: sectionColor(section),
        textColor: section === 'Alphabet lesson' ? '#11183C' : '#ffffff',
        path: session.path,
      });
    });
  }

  return events.sort((a, b) => a.start.getTime() - b.start.getTime());
}

export function buildCalendarEvents(
  wallet: UserEconomyWallet,
  report: SiteActivityReport | null,
): CalendarEvent[] {
  const events: CalendarEvent[] = [];
  const { streak } = wallet;
  const days = report?.days ?? [];
  const dayMap = new Map(days.map((day) => [day.day, day]));
  const dateKeys = new Set<string>([
    ...streak.activeDates,
    ...streak.frozenDates,
    ...Object.keys(streak.dailyXpByDate ?? {}),
    ...days.map((day) => day.day),
  ]);

  for (const dayKey of dateKeys) {
    const xp = streak.dailyXpByDate?.[dayKey] ?? 0;
    const completions = streak.dailyCompletionsByDate?.[dayKey] ?? 0;
    if (streak.activeDates.includes(dayKey)) {
      events.push({
        id: `streak-${dayKey}`,
        calendarId: 'streak',
        title: `Streak day · ${xp} XP`,
        detail: `${completions} lesson${completions === 1 ? '' : 's'} completed`,
        dayKey,
        start: atHour(dayKey, 0),
        end: atHour(dayKey, 23, 59),
        allDay: true,
        color: '#F4511E',
        textColor: '#ffffff',
      });
    }
    if (streak.frozenDates.includes(dayKey)) {
      events.push({
        id: `freeze-${dayKey}`,
        calendarId: 'freeze',
        title: 'Streak freeze',
        detail: 'This day was protected so the streak stayed alive.',
        dayKey,
        start: atHour(dayKey, 0),
        end: atHour(dayKey, 23, 59),
        allDay: true,
        color: '#039BE5',
        textColor: '#ffffff',
      });
    }
    if (xp >= streak.dailyGoalXp && streak.dailyGoalXp > 0) {
      events.push({
        id: `goal-${dayKey}`,
        calendarId: 'goals',
        title: `Daily goal · ${xp}/${streak.dailyGoalXp} XP`,
        detail: `${streak.dailyGoalTier} goal reached`,
        dayKey,
        start: atHour(dayKey, 0),
        end: atHour(dayKey, 23, 59),
        allDay: true,
        color: '#33B679',
        textColor: '#ffffff',
      });
    }

    const activity = dayMap.get(dayKey);
    if (!activity) continue;

    events.push({
      id: `website-${dayKey}`,
      calendarId: 'study',
      title: `On website · ${formatStudyTime(activity.activeMs)}`,
      detail: `${activity.visits} visit${activity.visits === 1 ? '' : 's'} · ${activity.pageViews.length} page view${activity.pageViews.length === 1 ? '' : 's'}`,
      dayKey,
      start: atHour(dayKey, 0),
      end: atHour(dayKey, 23, 59),
      allDay: true,
      color: '#1A73E8',
      textColor: '#ffffff',
    });

    if (activity.loggedIn || activity.firstLoginAt) {
      const loginAt = activity.firstLoginAt ? new Date(activity.firstLoginAt) : atHour(dayKey, 8);
      events.push({
        id: `login-${dayKey}`,
        calendarId: 'logins',
        title: activity.loginCount
          ? `Logged in · ${activity.loginCount} time${activity.loginCount === 1 ? '' : 's'}`
          : 'Logged in',
        detail: activity.firstLoginAt
          ? `First login at ${formatClock(loginAt)}`
          : 'Login recorded for this day',
        dayKey,
        start: loginAt,
        end: new Date(loginAt.getTime() + 20 * 60_000),
        allDay: false,
        color: '#039BE5',
        textColor: '#ffffff',
      });
    }

    events.push(...clusterPageViews(activity));

    for (const question of activity.questions ?? []) {
      const start = new Date(question.answeredAt);
      if (Number.isNaN(start.getTime())) continue;
      const duration = Math.max(10, Math.round((question.timeMs || 0) / 60_000) || 10);
      events.push({
        id: `question-${dayKey}-${question.questionId}-${question.answeredAt}`,
        calendarId: 'questions',
        title: question.prompt || 'Question',
        detail: `${formatStudyTime(question.timeMs || 0)}${question.correct === true ? ' · Correct' : question.correct === false ? ' · Missed' : ''}${question.levelNumber ? ` · Level ${question.levelNumber}` : ''}`,
        dayKey,
        start,
        end: new Date(start.getTime() + duration * 60_000),
        allDay: false,
        color: question.correct === false ? '#D50000' : '#0B8043',
        textColor: '#ffffff',
      });
    }
  }

  return events.sort((a, b) => a.start.getTime() - b.start.getTime());
}

export function eventsForDay(events: CalendarEvent[], dayKey: string) {
  return events.filter((event) => event.dayKey === dayKey);
}

export function layoutTimedEvents(events: CalendarEvent[]) {
  const timed = events
    .filter((event) => !event.allDay)
    .sort((a, b) => a.start.getTime() - b.start.getTime() || b.end.getTime() - a.end.getTime());
  const placed: Array<CalendarEvent & { column: number; columns: number }> = [];
  const active: Array<CalendarEvent & { column: number; columns: number }> = [];

  const flush = () => {
    const columns = Math.max(1, ...active.map((item) => item.column + 1), 1);
    for (const item of active) item.columns = columns;
  };

  for (const event of timed) {
    for (let i = active.length - 1; i >= 0; i -= 1) {
      if (active[i]!.end.getTime() <= event.start.getTime()) active.splice(i, 1);
    }
    if (active.length === 0) flush();
    const used = new Set(active.map((item) => item.column));
    let column = 0;
    while (used.has(column)) column += 1;
    const next = { ...event, column, columns: 1 };
    active.push(next);
    placed.push(next);
    flush();
  }

  return placed;
}
