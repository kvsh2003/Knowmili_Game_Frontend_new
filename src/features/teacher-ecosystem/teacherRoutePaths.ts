import { useParams } from 'react-router-dom';
import { useAuthStore } from '@/stores/auth.store';

export const KNOWN_TEACHER_SECTIONS = new Set([
  'dashboard',
  'subject-setup',
  'about-me',
  'teaching-materials',
  'onboarding',
  'students',
  'hire-requests',
  'courses',
  'packages',
  'learning-plans',
  'live-classes',
  'calendar',
  'assignments',
  'materials',
  'question-bank',
  'ai-assistant',
  'exams',
  'exam-results',
  'analytics',
  'reports',
  'messages',
  'announcements',
  'notifications',
  'earnings',
  'transactions',
  'withdrawals',
  'reviews',
  'profile',
  'availability',
  'verification',
  'settings',
  'help',
]);

/**
 * Normalizes any teacher route or sub-route into `/teacher/${teacherId}`
 * or `/teacher/${teacherId}/${subRoute}`.
 */
export function buildTeacherPath(teacherId: string, subPath = ''): string {
  const tid = teacherId.trim();
  if (!tid) return '/teacher';

  const raw = subPath.trim();
  if (!raw || raw === '/' || raw === 'dashboard' || raw === '/dashboard' || raw === '/teacher') {
    return `/teacher/${tid}`;
  }

  const qIndex = raw.indexOf('?');
  const pathPart = (qIndex >= 0 ? raw.slice(0, qIndex) : raw).replace(/^\/+|\/+$/g, '');
  const queryPart = qIndex >= 0 ? raw.slice(qIndex) : '';

  if (!pathPart || pathPart === 'dashboard' || pathPart === 'teacher' || pathPart === 'teacher/dashboard') {
    return `/teacher/${tid}${queryPart}`;
  }

  if (pathPart.startsWith(`teacher/${tid}`)) {
    const afterId = pathPart.slice(`teacher/${tid}`.length).replace(/^\/+/, '');
    if (!afterId || afterId === 'dashboard') {
      return `/teacher/${tid}${queryPart}`;
    }
    return `/teacher/${tid}/${afterId}${queryPart}`;
  }

  if (pathPart.startsWith('teacher/')) {
    const rest = pathPart.slice('teacher/'.length);
    const [firstSeg, ...tail] = rest.split('/');
    if (firstSeg && KNOWN_TEACHER_SECTIONS.has(firstSeg)) {
      if (firstSeg === 'dashboard') {
        return tail.length > 0
          ? `/teacher/${tid}/${tail.join('/')}${queryPart}`
          : `/teacher/${tid}${queryPart}`;
      }
      return `/teacher/${tid}/${rest}${queryPart}`;
    }
    // Replace foreign/stale teacherId segment with current teacherId
    return tail.length > 0
      ? `/teacher/${tid}/${tail.join('/')}${queryPart}`
      : `/teacher/${tid}${queryPart}`;
  }

  return `/teacher/${tid}/${pathPart}${queryPart}`;
}

export function useTeacherPath() {
  const { teacherId: paramId } = useParams();
  const user = useAuthStore((s) => s.user);
  const resolvedId =
    paramId && !KNOWN_TEACHER_SECTIONS.has(paramId) ? paramId : (user?.id ?? '');

  return {
    teacherId: resolvedId,
    teacherBase: resolvedId ? `/teacher/${resolvedId}` : '/teacher',
    toTeacher: (subPath = '') => buildTeacherPath(resolvedId, subPath),
  };
}
