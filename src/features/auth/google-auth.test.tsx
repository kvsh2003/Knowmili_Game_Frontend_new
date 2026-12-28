import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/stores/auth.store';
import { LoginPage } from './LoginPage';
import { RegisterPage } from './RegisterPage';

function LocationDisplay() {
  const location = useLocation();
  return <div data-testid="current-path">{location.pathname + location.search}</div>;
}

describe('Google Sign-Up and Sign-In routing for Student and Teacher', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    useAuthStore.getState().logout();
    (window as unknown as Record<string, unknown>).google = {
      accounts: {
        oauth2: {
          initTokenClient: (cfg: { callback: (res: { access_token: string }) => void }) => ({
            requestAccessToken: () => {
              cfg.callback({ access_token: 'mock-google-access-token' });
            },
          }),
        },
      },
    };
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    delete (window as unknown as Record<string, unknown>).google;
    vi.restoreAllMocks();
  });

  it('signs up a new STUDENT with Google and navigates to /:userId/dashboard', async () => {
    const postBodies: Array<Record<string, unknown>> = [];
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/auth/google/config')) {
        return new Response(
          JSON.stringify({ clientId: '123-test.apps.googleusercontent.com', configured: true }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.endsWith('/auth/google')) {
        const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
        postBodies.push(body);
        return new Response(
          JSON.stringify({
            accessToken: 'jwt-stu-access',
            refreshToken: 'jwt-stu-refresh',
            isNewUser: true,
            needsTeacherSetup: false,
            user: {
              id: 'stu-101',
              email: 'student@gmail.com',
              displayName: 'Student One',
              role: 'STUDENT',
              targetTrack: 'JLPT_N5',
              locale: 'en',
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response('{}', { status: 200 });
    }) as typeof fetch;

    render(
      <MemoryRouter initialEntries={['/register']}>
        <Routes>
          <Route path="/register" element={<RegisterPage />} />
          <Route path="*" element={<LocationDisplay />} />
        </Routes>
      </MemoryRouter>,
    );

    const btn = await screen.findByText('Sign up with Google');
    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalled());
    fireEvent.click(btn);

    await waitFor(() => {
      expect(screen.getByTestId('current-path')).toHaveTextContent('/stu-101/dashboard');
    });

    expect(postBodies[0]).toMatchObject({
      accountType: 'STUDENT',
      mode: 'register',
      explicitAccountType: true,
    });
    expect(useAuthStore.getState().refreshToken).toBe('jwt-stu-refresh');
  });

  it('signs up a new TEACHER with Google and navigates to /teacher/:userId/subject-setup', async () => {
    const postBodies: Array<Record<string, unknown>> = [];
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/auth/google/config')) {
        return new Response(
          JSON.stringify({ clientId: '123-test.apps.googleusercontent.com', configured: true }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.endsWith('/auth/google')) {
        postBodies.push(JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>);
        return new Response(
          JSON.stringify({
            accessToken: 'jwt-tch-access',
            refreshToken: 'jwt-tch-refresh',
            isNewUser: true,
            needsTeacherSetup: true,
            user: {
              id: 'tch-202',
              email: 'teacher@gmail.com',
              displayName: 'Kenji Sensei',
              role: 'TEACHER',
              targetTrack: 'JLPT_N5',
              locale: 'en',
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response('{}', { status: 200 });
    }) as typeof fetch;

    render(
      <MemoryRouter initialEntries={['/register']}>
        <Routes>
          <Route path="/register" element={<RegisterPage />} />
          <Route path="*" element={<LocationDisplay />} />
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByText('Teacher (Educator)'));
    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalled());
    fireEvent.click(screen.getByText('Sign up with Google'));

    await waitFor(() => {
      expect(screen.getByTestId('current-path')).toHaveTextContent(
        '/teacher/tch-202/subject-setup',
      );
    });

    expect(postBodies[0]).toMatchObject({
      accountType: 'TEACHER',
      mode: 'register',
      explicitAccountType: true,
    });
    expect(useAuthStore.getState().refreshToken).toBe('jwt-tch-refresh');
  });

  it('signs in an existing TEACHER with Google on /login and navigates to /teacher/:userId', async () => {
    const postBodies: Array<Record<string, unknown>> = [];
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/auth/google/config')) {
        return new Response(
          JSON.stringify({ clientId: '123-test.apps.googleusercontent.com', configured: true }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.endsWith('/auth/google')) {
        postBodies.push(JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>);
        return new Response(
          JSON.stringify({
            accessToken: 'jwt-tch-login',
            refreshToken: 'jwt-tch-login-refresh',
            isNewUser: false,
            needsTeacherSetup: false,
            user: {
              id: 'tch-202',
              email: 'teacher@gmail.com',
              displayName: 'Kenji Sensei',
              role: 'TEACHER',
              targetTrack: 'JLPT_N5',
              locale: 'en',
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response('{}', { status: 200 });
    }) as typeof fetch;

    render(
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="*" element={<LocationDisplay />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalled());
    fireEvent.click(screen.getByText('Sign in with Google'));

    await waitFor(() => {
      expect(screen.getByTestId('current-path')).toHaveTextContent('/teacher/tch-202');
    });

    expect(postBodies[0]).toMatchObject({
      mode: 'login',
      explicitAccountType: false,
    });
  });

  it('auto-selects TEACHER on /login?redirect=/teacher/live-classes and routes to /teacher/:userId/live-classes', async () => {
    const postBodies: Array<Record<string, unknown>> = [];
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/auth/google/config')) {
        return new Response(
          JSON.stringify({ clientId: '123-test.apps.googleusercontent.com', configured: true }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.endsWith('/auth/google')) {
        postBodies.push(JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>);
        return new Response(
          JSON.stringify({
            accessToken: 'jwt-tch-login',
            refreshToken: 'jwt-tch-login-refresh',
            isNewUser: false,
            needsTeacherSetup: false,
            user: {
              id: 'tch-555',
              email: 'teacher@gmail.com',
              displayName: 'Yuki Sensei',
              role: 'TEACHER',
              targetTrack: 'JLPT_N5',
              locale: 'en',
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response('{}', { status: 200 });
    }) as typeof fetch;

    render(
      <MemoryRouter initialEntries={['/login?redirect=%2Fteacher%2Flive-classes']}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="*" element={<LocationDisplay />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalled());
    fireEvent.click(screen.getByText('Sign in with Google'));

    await waitFor(() => {
      expect(screen.getByTestId('current-path')).toHaveTextContent('/teacher/tch-555/live-classes');
    });

    expect(postBodies[0]).toMatchObject({
      accountType: 'TEACHER',
      mode: 'login',
      explicitAccountType: true,
    });
  });

  it('signs in an existing STUDENT with Google on /login?redirect=/courses and routes to /:userId/courses', async () => {
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/auth/google/config')) {
        return new Response(
          JSON.stringify({ clientId: '123-test.apps.googleusercontent.com', configured: true }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.endsWith('/auth/google')) {
        return new Response(
          JSON.stringify({
            accessToken: 'jwt-stu-login',
            refreshToken: 'jwt-stu-login-refresh',
            isNewUser: false,
            needsTeacherSetup: false,
            user: {
              id: 'stu-999',
              email: 'student999@gmail.com',
              displayName: 'Sahan Learner',
              role: 'STUDENT',
              targetTrack: 'JLPT_N5',
              locale: 'en',
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response('{}', { status: 200 });
    }) as typeof fetch;

    render(
      <MemoryRouter initialEntries={['/login?redirect=%2Fcourses']}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="*" element={<LocationDisplay />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalled());
    fireEvent.click(screen.getByText('Sign in with Google'));

    await waitFor(() => {
      expect(screen.getByTestId('current-path')).toHaveTextContent('/stu-999/courses');
    });
  });
});
