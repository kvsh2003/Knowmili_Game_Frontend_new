import { env } from '@/config/env';
import { localDayKey } from '@/features/courses/studyTime';

export interface SiteActivityQuestion {
  questionId: string;
  prompt: string;
  subCategoryId?: string;
  levelNumber?: number;
  timeMs: number;
  answeredAt: string;
  correct?: boolean;
  source?: string;
}

export interface SiteActivityDay {
  day: string;
  activeMs: number;
  visits: number;
  loggedIn: boolean;
  loginCount: number;
  firstLoginAt?: string;
  pages: Array<{
    path: string;
    title: string;
    section: string;
    activeMs: number;
    visits: number;
    lastSeenAt?: string;
  }>;
  sections: Array<{ section: string; activeMs: number; visits: number }>;
  questions: SiteActivityQuestion[];
  pageViews: Array<{ path: string; title: string; section: string; at: string }>;
}

export interface SiteActivityReport {
  firstSeenAt: string;
  lastSeenAt: string;
  totalActiveMs: number;
  todayMs: number;
  running: boolean;
  currentPath: string;
  currentSection: string;
  days: SiteActivityDay[];
}

export function siteSectionFromPath(pathname: string) {
  const path = pathname.replace(/^\/[a-f0-9]{24}/i, '') || pathname;
  if (path.includes('/dashboard/progress')) return 'Progress';
  if (path.includes('/dashboard/guide') || path.includes('/learning-guide')) return 'Learning Guide';
  if (path.includes('/dashboard/courses')) return 'My Courses';
  if (path.includes('/dashboard/find-teacher') || path.includes('/teachers')) return 'Teachers';
  if (path.includes('/dashboard/theory') || path.includes('/theory')) return 'Theory';
  if (path.includes('/dashboard/vocabulary') || path.includes('/vocabulary')) return 'Vocabulary';
  if (path.includes('/dashboard/kanji') || path.includes('/kanji')) return 'Kanji';
  if (path.includes('/dashboard')) return 'Dashboard';
  if (path.includes('/learning-path/skip/')) return 'Skip exam';
  if (path.includes('/exam/')) return 'Course exam';
  if (path.includes('/foundation/alphabet/') && path.includes('/lesson/')) return 'Alphabet lesson';
  if (path.includes('/foundation/alphabet/')) return 'Alphabet practice';
  if (path.includes('/foundation/reading') || path.includes('/reading')) return 'Reading';
  if (path.startsWith('/courses') || path.includes('/courses')) return 'Courses';
  if (path.startsWith('/pricing')) return 'Pricing';
  if (path.includes('/knowmili-business')) return 'Teach on Knowmili';
  if (path === '/' || path === '') return 'Home';
  return 'Website';
}

export function siteTitleFromPath(pathname: string) {
  const section = siteSectionFromPath(pathname);
  if (section === 'Course exam') return 'Course exam';
  if (section === 'Alphabet lesson') return 'Alphabet lesson';
  if (section === 'Skip exam') return 'Skip exam';
  return section;
}

export async function postSiteActivity(payload: {
  userId: string;
  action: 'enter' | 'heartbeat' | 'leave' | 'page' | 'question' | 'login';
  path?: string;
  title?: string;
  section?: string;
  login?: boolean;
  keepalive?: boolean;
  question?: {
    questionId: string;
    prompt?: string;
    subCategoryId?: string;
    levelNumber?: number;
    timeMs: number;
    correct?: boolean;
    source?: string;
  };
}) {
  const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/site-activity`, {
    method: 'POST',
    keepalive: Boolean(payload.keepalive),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      userId: payload.userId,
      action: payload.action,
      dayKey: localDayKey(),
      path: payload.path,
      title: payload.title,
      section: payload.section,
      login: payload.login,
      question: payload.question,
    }),
  });
  if (!res.ok) return null;
  return (await res.json()) as SiteActivityReport;
}

export async function loadSiteActivity(userId: string) {
  const res = await fetch(
    `${env.VITE_API_BASE_URL}/catalog/site-activity?userId=${encodeURIComponent(userId)}&dayKey=${localDayKey()}`,
    { cache: 'no-store' },
  );
  if (!res.ok) return null;
  return (await res.json()) as SiteActivityReport;
}

export function recordQuestionTime(payload: {
  userId: string;
  questionId: string;
  prompt?: string;
  subCategoryId?: string;
  levelNumber?: number;
  timeMs: number;
  correct?: boolean;
  source?: string;
}) {
  if (!payload.userId || !payload.questionId) return;
  void postSiteActivity({
    userId: payload.userId,
    action: 'question',
    question: {
      questionId: payload.questionId,
      prompt: payload.prompt,
      subCategoryId: payload.subCategoryId,
      levelNumber: payload.levelNumber,
      timeMs: payload.timeMs,
      correct: payload.correct,
      source: payload.source,
    },
  });
}
