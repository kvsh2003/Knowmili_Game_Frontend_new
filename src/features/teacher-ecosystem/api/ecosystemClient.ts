import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { env } from '@/config/env';
import { useAuthStore, type AuthUser } from '@/stores/auth.store';

let refreshPromise: Promise<string | null> | null = null;

async function attemptTokenRefresh(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;
  const { refreshToken, setSession, logout } = useAuthStore.getState();
  if (!refreshToken) {
    return null;
  }

  refreshPromise = (async () => {
    try {
      const res = await fetch(`${env.VITE_API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
      if (!res.ok) {
        logout();
        return null;
      }
      const data = (await res.json()) as {
        accessToken?: string;
        refreshToken?: string;
        user?: AuthUser;
      };
      if (data.accessToken && data.user) {
        setSession(data.user, data.accessToken, data.refreshToken ?? refreshToken);
        return data.accessToken;
      }
      logout();
      return null;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function ecoFetch<T>(
  path: string,
  init: RequestInit = {},
  retryOn401 = true,
): Promise<T> {
  const token = useAuthStore.getState().accessToken;
  const headers = new Headers(init.headers ?? {});
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const url = path.startsWith('http') ? path : `${env.VITE_API_BASE_URL}${path}`;
  const response = await fetch(url, { ...init, headers });

  if (response.status === 401 && retryOn401) {
    const freshToken = await attemptTokenRefresh();
    if (freshToken) {
      headers.set('Authorization', `Bearer ${freshToken}`);
      const retryRes = await fetch(url, { ...init, headers });
      return parseEcoResponse<T>(retryRes);
    }
  }

  return parseEcoResponse<T>(response);
}

async function parseEcoResponse<T>(response: Response): Promise<T> {
  const contentType = response.headers.get('content-type') ?? '';
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    if (contentType.includes('application/json')) {
      try {
        const errBody = (await response.json()) as { message?: string | string[] };
        if (Array.isArray(errBody.message)) {
          message = errBody.message.join(', ');
        } else if (errBody.message) {
          message = errBody.message;
        }
      } catch {
        // ignore JSON parse failure
      }
    }
    throw new ApiError(message, response.status);
  }
  if (contentType.includes('application/json')) {
    return (await response.json()) as T;
  }
  return (await response.text()) as unknown as T;
}

export async function ecoDownloadFile(path: string, filename: string): Promise<void> {
  const content = await ecoFetch<string>(path);
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(link.href);
}

export function useEcosystemRealtime() {
  const queryClient = useQueryClient();
  const accessToken = useAuthStore((s) => s.accessToken);
  const [typingConversationIds, setTypingConversationIds] = useState<Record<string, boolean>>({});
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!accessToken || typeof EventSource === 'undefined') {
      setConnected(false);
      return;
    }

    const streamUrl = `${env.VITE_API_BASE_URL}/teacher-ecosystem/realtime/stream?token=${encodeURIComponent(accessToken)}`;
    const source = new EventSource(streamUrl);

    source.onopen = () => setConnected(true);
    source.onerror = () => setConnected(false);

    source.addEventListener('message.new', () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-conversations'] });
      void queryClient.invalidateQueries({ queryKey: ['eco-messages'] });
      void queryClient.invalidateQueries({ queryKey: ['eco-teacher-overview'] });
      void queryClient.invalidateQueries({ queryKey: ['eco-student-feed'] });
    });

    source.addEventListener('message.read', () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-messages'] });
      void queryClient.invalidateQueries({ queryKey: ['eco-conversations'] });
    });

    source.addEventListener('conversation.typing', (evt) => {
      try {
        const payload = JSON.parse((evt as MessageEvent).data) as {
          conversationId?: string;
          isTyping?: boolean;
        };
        if (payload.conversationId) {
          const cid = payload.conversationId;
          setTypingConversationIds((prev) => ({ ...prev, [cid]: Boolean(payload.isTyping) }));
          if (payload.isTyping) {
            setTimeout(() => {
              setTypingConversationIds((prev) => ({ ...prev, [cid]: false }));
            }, 4000);
          }
        }
      } catch {
        // ignore
      }
    });

    source.addEventListener('notification.new', () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-notifications'] });
      void queryClient.invalidateQueries({ queryKey: ['eco-teacher-overview'] });
    });

    source.addEventListener('hire_request.updated', () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-hire-requests'] });
      void queryClient.invalidateQueries({ queryKey: ['eco-my-teachers'] });
      void queryClient.invalidateQueries({ queryKey: ['eco-teacher-overview'] });
    });

    source.addEventListener('contract.updated', () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-teacher-students'] });
      void queryClient.invalidateQueries({ queryKey: ['eco-my-teachers'] });
      void queryClient.invalidateQueries({ queryKey: ['eco-workspace'] });
    });

    return () => {
      source.close();
    };
  }, [accessToken, queryClient]);

  return { connected, typingConversationIds };
}
