import type { AuthUser } from '@/stores/auth.store';

export function postLoginPath(user: AuthUser, redirect: string | null): string {
  if (user.role === 'ADMIN') {
    if (redirect && redirect.startsWith('/admin') && !redirect.startsWith('/admin/login')) {
      return redirect;
    }
    return '/admin/dashboard';
  }
  if (user.role === 'TEACHER') {
    if (redirect && redirect.startsWith('/') && !redirect.startsWith('/admin')) {
      return redirect.startsWith(`/${user.id}/`) ? redirect : `/${user.id}${redirect}`;
    }
    return '/teacher/dashboard';
  }
  if (redirect && redirect.startsWith('/') && !redirect.startsWith('/admin')) {
    return redirect.startsWith(`/${user.id}/`) ? redirect : `/${user.id}${redirect}`;
  }
  return `/${user.id}/dashboard`;
}
