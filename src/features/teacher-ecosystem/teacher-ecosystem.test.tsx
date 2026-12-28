import { describe, it, expect, beforeEach, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { useAuthStore } from '@/stores/auth.store';
import {
  TeacherDashboardSubrouteRedirect,
  TeacherLayout,
  TeacherRootGate,
} from '@/layouts/TeacherLayout';
import { TeacherOverviewPage } from './pages/TeacherOverviewPage';
import { TeacherMarketplacePage } from './pages/StudentMarketplaceAndGuidedPages';
import { KnowmiliBusinessPage } from '@/features/business/KnowmiliBusinessPage';
import { AllTeachersPage } from '@/features/business/AllTeachersPage';

describe('Teacher Ecosystem Frontend Layouts & Guards', () => {
  beforeEach(() => {
    useAuthStore.getState().logout();
  });

  it('redirects unauthenticated visitors away from /teacher and /teacher/:teacherId to /login', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const rootRender = render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/teacher']}>
          <Routes>
            <Route path="/login" element={<div>Login Gate</div>} />
            <Route path="/teacher" element={<TeacherRootGate />} />
            <Route path="/teacher/:teacherId" element={<TeacherLayout />}>
              <Route index element={<TeacherOverviewPage />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(screen.getByText('Login Gate')).toBeInTheDocument();
    rootRender.unmount();

    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/teacher/tch-1']}>
          <Routes>
            <Route path="/login" element={<div>Login Gate</div>} />
            <Route path="/teacher" element={<TeacherRootGate />} />
            <Route path="/teacher/:teacherId" element={<TeacherLayout />}>
              <Route index element={<TeacherOverviewPage />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(screen.getByText('Login Gate')).toBeInTheDocument();
  });

  it('prevents STUDENT role from entering /teacher or /teacher/:teacherId and redirects to student dashboard', () => {
    useAuthStore.getState().setSession(
      {
        id: 'stu-1',
        email: 'student@knowmili.local',
        displayName: 'Student Learner',
        role: 'STUDENT',
        targetTrack: 'JLPT_N5',
        locale: 'en',
      },
      'stu-token',
    );
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/teacher']}>
          <Routes>
            <Route path="/:userId/dashboard" element={<div>Student Dashboard Home</div>} />
            <Route path="/teacher" element={<TeacherRootGate />} />
            <Route path="/teacher/:teacherId" element={<TeacherLayout />}>
              <Route index element={<TeacherOverviewPage />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(screen.getByText('Student Dashboard Home')).toBeInTheDocument();
  });

  it('redirects authenticated TEACHER from /teacher or foreign /teacher/:otherId to /teacher/:teacherId', () => {
    useAuthStore.getState().setSession(
      {
        id: 'tch-1',
        email: 'teacher@knowmili.local',
        displayName: 'Kenji Sensei',
        role: 'TEACHER',
        targetTrack: 'JLPT_N5',
        locale: 'en',
      },
      'tch-token',
    );
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/teacher']}>
          <Routes>
            <Route path="/teacher" element={<TeacherRootGate />} />
            <Route path="/teacher/:teacherId" element={<TeacherLayout />}>
              <Route index element={<div>Overview Content Ready</div>} />
              <Route path="dashboard" element={<TeacherDashboardSubrouteRedirect />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(screen.getByText('Teacher Studio')).toBeInTheDocument();
    expect(screen.getByText('WORKSPACE')).toBeInTheDocument();
    expect(screen.getByText('TEACHING')).toBeInTheDocument();
    expect(screen.getByText('ASSESSMENTS')).toBeInTheDocument();
    expect(screen.getByText('COMMUNICATION')).toBeInTheDocument();
    expect(screen.getByText('BUSINESS')).toBeInTheDocument();
    expect(screen.getByText('ACCOUNT')).toBeInTheDocument();
    expect(screen.getByText('Overview Content Ready')).toBeInTheDocument();
  });

  it('sends the old /teacher/dashboard path to the new teacher overview', () => {
    useAuthStore.getState().setSession(
      {
        id: 'tch-1',
        email: 'teacher@knowmili.local',
        displayName: 'Kenji Sensei',
        role: 'TEACHER',
        targetTrack: 'JLPT_N5',
        locale: 'en',
      },
      'tch-token',
    );
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/teacher/dashboard']}>
          <Routes>
            <Route path="/teacher/dashboard" element={<TeacherRootGate />} />
            <Route path="/teacher/:teacherId" element={<TeacherLayout />}>
              <Route index element={<div>New Teacher Overview</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(screen.getByText('New Teacher Overview')).toBeInTheDocument();
    expect(screen.queryByText('Manage Courses')).not.toBeInTheDocument();
  });

  it('shows a retry state when the teacher overview request fails', async () => {
    useAuthStore.getState().setSession(
      {
        id: 'tch-1',
        email: 'teacher@knowmili.local',
        displayName: 'Kenji Sensei',
        role: 'TEACHER',
        targetTrack: 'JLPT_N5',
        locale: 'en',
      },
      'tch-token',
    );
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(JSON.stringify({ message: 'Overview unavailable' }), {
          status: 503,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    );
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/teacher/tch-1']}>
          <Routes>
            <Route path="/teacher/:teacherId" element={<TeacherOverviewPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText('Overview could not load', {}, { timeout: 8000 })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry overview' })).toBeInTheDocument();
    vi.unstubAllGlobals();
  }, 15000);

  it('renders Student-facing Teacher Marketplace search and filters', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/teachers']}>
          <Routes>
            <Route path="/teachers" element={<TeacherMarketplacePage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(
      screen.getByText('Find Your Personal Japanese & SSW Teacher'),
    ).toBeInTheDocument();
  });

  it('renders Our Lecturers Around the World section on /knowmili-business and All Teachers page on /all-teachers', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const biz = render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/knowmili-business']}>
          <Routes>
            <Route path="/knowmili-business" element={<KnowmiliBusinessPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(screen.getByText('Our Lecturers Around the World')).toBeInTheDocument();
    expect(screen.getAllByText(/View All/i).length).toBeGreaterThan(0);
    biz.unmount();

    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/all-teachers']}>
          <Routes>
            <Route path="/all-teachers" element={<AllTeachersPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(screen.getByRole('heading', { name: 'All Teachers' })).toBeInTheDocument();
    expect(screen.getByLabelText('Search teachers')).toBeInTheDocument();
  });
});
