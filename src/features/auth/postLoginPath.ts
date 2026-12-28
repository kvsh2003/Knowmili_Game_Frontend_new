import type { AuthUser } from '@/stores/auth.store';
import { buildTeacherPath } from '@/features/teacher-ecosystem/teacherRoutePaths';

export function teacherPostRegisterPath(userId: string): string {
  return `/teacher/${userId}/subject-setup`;
}

export function postLoginPath(user: AuthUser, redirect: string | null): string {
  if (user.role === 'ADMIN') {
    if (redirect && redirect.startsWith('/admin') && !redirect.startsWith('/admin/login')) {
      return redirect;
    }
    return '/admin/dashboard';
  }
  if (user.role === 'TEACHER') {
    if (redirect && (redirect === '/teacher' || redirect.startsWith('/teacher/'))) {
      return buildTeacherPath(user.id, redirect);
    }
    return `/teacher/${user.id}`;
  }
  if (
    redirect &&
    redirect.startsWith('/') &&
    !redirect.startsWith('/admin') &&
    redirect !== '/teacher' &&
    !redirect.startsWith('/teacher/')
  ) {
    return redirect.startsWith(`/${user.id}/`) ? redirect : `/${user.id}${redirect}`;
  }
  return `/${user.id}/dashboard`;
}
