import { env } from '@/config/env';
import { useAuthStore } from '@/stores/auth.store';

export function teacherAuthFetch(path: string, init?: RequestInit) {
  const token = useAuthStore.getState().accessToken;
  const headers = new Headers(init?.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (init?.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  return fetch(`${env.VITE_API_BASE_URL}${path}`, { ...init, headers });
}
