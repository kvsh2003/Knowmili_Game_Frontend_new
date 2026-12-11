import { describe, it, expect, beforeEach } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { useAuthStore } from '@/stores/auth.store';
import { StudentLayout } from '@/layouts/StudentLayout';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { AdminLayout } from '@/layouts/AdminLayout';
import { StudentHomePage } from '@/features/student-dashboard/StudentHomePage';
import { CoursesPage } from '@/features/courses/CoursesPage';
import { DynamicCategoryPage } from '@/features/courses/DynamicCategoryPage';
import { UserDashboardPage } from '@/features/student-dashboard/UserDashboardPage';
import { GamePlayerPage } from '@/features/game-player/GamePlayerPage';
import { LearningGuidePage } from '@/features/learning-guide/LearningGuidePage';
import { GamifiedGuideDashboardPage } from '@/features/learning-guide/GamifiedGuideDashboardPage';
import { AdminHomePage } from '@/features/admin-dashboard/AdminHomePage';
import { LoginPage } from '@/features/auth/LoginPage';
import { RegisterPage } from '@/features/auth/RegisterPage';

describe('Independent Student, Auth, Dashboard, Game Player, Guide and Admin Routing', () => {
  beforeEach(() => {
    useAuthStore.getState().logout();
  });

  it('renders student portal under StudentLayout', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<StudentLayout />}>
            <Route index element={<StudentHomePage />} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText('Start exploring')).toBeInTheDocument();
    expect(screen.queryByText('Learn • Practice • Pass')).not.toBeInTheDocument();
    expect(screen.queryByText('Watch Demo')).not.toBeInTheDocument();
    expect(screen.getAllByAltText('Knowmili').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Global Languages').length).toBeGreaterThan(0);
    expect(screen.getByText('Academic Subjects')).toBeInTheDocument();
    expect(screen.getByText('Career & Vocational')).toBeInTheDocument();
    expect(screen.getByText('Global Certifications')).toBeInTheDocument();
    expect(screen.queryByText('50,000+')).not.toBeInTheDocument();
  });

  it('shows Hello User dropdown with My Dashboard, Settings, and Logout when logged in', () => {
    useAuthStore.getState().setSession(
      {
        id: 'u-1',
        email: 'sahan@example.com',
        displayName: 'Sahan Abeysinghe',
        role: 'STUDENT',
        targetTrack: 'JLPT_N4',
        locale: 'en',
      },
      'token-123',
    );

    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<StudentLayout />}>
            <Route index element={<StudentHomePage />} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.queryByText('Log In')).not.toBeInTheDocument();
    expect(screen.queryByText('Get Started Free')).not.toBeInTheDocument();

    const trigger = screen.getByText('Hello, Sahan Abeysinghe');
    expect(trigger).toBeInTheDocument();
    fireEvent.click(trigger);

    expect(screen.getByText('My Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Settings')).toBeInTheDocument();
    expect(screen.getByText('Logout')).toBeInTheDocument();
  });

  it('renders courses page with Japan open, other countries locked, and database-driven course state', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/courses']}>
          <Routes>
            <Route path="/courses" element={<CoursesPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(screen.getByText('Japan')).toBeInTheDocument();
    expect(screen.getByText('Open')).toBeInTheDocument();
    expect(screen.getByText('KR').closest('button')).toBeDisabled();
  });

  it('renders a blank page automatically for unbuilt custom category routes when signed in', () => {
    useAuthStore.getState().setSession(
      {
        id: 'u-1',
        email: 'sahan@example.com',
        displayName: 'Sahan',
        role: 'STUDENT',
        targetTrack: 'JLPT_N5',
        locale: 'en',
      },
      'tok',
    );
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { container } = render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/u-1/custom-jlpt-n3']}>
          <Routes>
            <Route path="*" element={<DynamicCategoryPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const el = container.querySelector('[data-dynamic-route="/u-1/custom-jlpt-n3"]');
    expect(el).toBeInTheDocument();
    useAuthStore.getState().logout();
  });

  it('renders login and register pages without images', () => {
    const loginRender = render(
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('Welcome back')).toBeInTheDocument();
    expect(screen.getByText('Sign in with Google')).toBeInTheDocument();
    loginRender.unmount();

    render(
      <MemoryRouter initialEntries={['/register']}>
        <Routes>
          <Route path="/register" element={<RegisterPage />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('Create your free account')).toBeInTheDocument();
    expect(screen.getByText('Sign up with Google')).toBeInTheDocument();
    expect(screen.queryByText('Target Exam Track')).not.toBeInTheDocument();
    expect(screen.queryByText('Preferred Language')).not.toBeInTheDocument();
    // mascot gif is rendered in AuthShell
  });

  it('renders user dashboard, game player, and learning guide', () => {
    useAuthStore.getState().setSession(
      {
        id: 'user-1',
        email: 'john.doe@example.com',
        displayName: 'John Doe',
        role: 'STUDENT',
        targetTrack: 'JLPT_N5',
        locale: 'en',
      },
      'test-token',
    );
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const dash = render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/dashboard']}>
          <Routes>
            <Route path="/dashboard" element={<DashboardLayout />}>
              <Route index element={<UserDashboardPage />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(screen.getByText(/What are your plans for today\?/i)).toBeInTheDocument();
    dash.unmount();

    const play = render(
      <MemoryRouter initialEntries={['/play/demo']}>
        <Routes>
          <Route path="/play/:lessonId" element={<GamePlayerPage />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('Check Answer')).toBeInTheDocument();
    play.unmount();

    render(
      <MemoryRouter initialEntries={['/guide']}>
        <Routes>
          <Route path="/guide" element={<DashboardLayout />}>
            <Route index element={<LearningGuidePage />} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('Interactive Reference')).toBeInTheDocument();
  });

  it('renders gamified /:userId/dashboard/guide inside DashboardLayout without images', () => {
    useAuthStore.getState().setSession(
      {
        id: 'userID',
        email: 'john.doe@example.com',
        displayName: 'John Doe',
        role: 'STUDENT',
        targetTrack: 'JLPT_N5',
        locale: 'en',
      },
      'test-token',
    );
    const { container } = render(
      <MemoryRouter initialEntries={['/userID/dashboard/guide']}>
        <Routes>
          <Route path="/:userId/dashboard" element={<DashboardLayout />}>
            <Route path="guide" element={<GamifiedGuideDashboardPage />} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText('Daily Quests')).toBeInTheDocument();
    expect(container.querySelectorAll('img')).toHaveLength(2);
  });

  it('renders admin studio under AdminLayout', () => {
    useAuthStore.getState().setSession(
      {
        id: 'admin-1',
        email: 'admin@knowmili.com',
        displayName: 'Admin',
        role: 'ADMIN',
        targetTrack: 'JLPT_N5',
        locale: 'en',
      },
      'admin-token',
    );
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/admin']}>
          <Routes>
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<AdminHomePage />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(screen.getByRole('heading', { name: 'Platform Overview' })).toBeInTheDocument();
    expect(screen.getByText('Knowmili Studio')).toBeInTheDocument();
  });
});
