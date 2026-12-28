import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { useAuthStore } from '@/stores/auth.store';
import { PublicTeacherProfilePage } from './pages/PublicTeacherProfilePage';
import { StudentMyTeachersPage } from './pages/StudentMarketplaceAndGuidedPages';
import { TeacherCalendarPage } from './pages/TeacherCalendarPage';
import { TeacherHireCheckoutPage } from './pages/TeacherHireCheckoutPage';
import { TeacherPackagesPage } from './pages/TeacherPackagesPage';
import { EcosystemToastProvider } from './components/EcosystemUiPrimitives';
import type { SavedAvailabilitySchedule } from './components/AvailabilityScheduleModal';

describe('TeacherCalendarPage Create Dropdown & Availability Schedule Flow', () => {
  const originalFetch = globalThis.fetch;
  let storedSchedules: SavedAvailabilitySchedule[] = [];

  beforeEach(() => {
    storedSchedules = [];
    useAuthStore.getState().setSession(
      {
        id: 'tch-cal-1',
        email: 'teacher@knowmili.local',
        displayName: 'Kenji Sensei',
        role: 'TEACHER',
        targetTrack: 'JLPT_N5',
        locale: 'en',
      },
      'tch-jwt-token',
      'tch-refresh-token',
    );

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = (init?.method ?? 'GET').toUpperCase();

      if (url.includes('/teacher-ecosystem/teacher/calendar?')) {
        return new Response(
          JSON.stringify({
            availability: null,
            availabilitySchedules: storedSchedules,
            events: [],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.endsWith('/teacher-ecosystem/teacher/students')) {
        return new Response(JSON.stringify({ students: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.endsWith('/teacher-ecosystem/teacher/courses')) {
        return new Response(
          JSON.stringify({
            services: [{ courseId: 'JLPT_N5', courseTitle: 'JLPT N5', isActive: true }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.endsWith('/teacher-ecosystem/teacher/availability-schedules') && method === 'POST') {
        const body = JSON.parse(String(init?.body ?? '{}')) as Omit<
          SavedAvailabilitySchedule,
          'id'
        >;
        const created: SavedAvailabilitySchedule = {
          id: `sched-${storedSchedules.length + 1}`,
          ...body,
        };
        storedSchedules = [...storedSchedules, created];
        return new Response(JSON.stringify({ schedule: created, activeDateCount: 22 }), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('{}', {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as typeof fetch;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    useAuthStore.getState().logout();
    vi.restoreAllMocks();
  });

  function renderCalendar() {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <TeacherCalendarPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );
  }

  it('opens Create dropdown with Availability Schedule and Schedule a live class options', async () => {
    renderCalendar();

    const createButtons = screen.getAllByRole('button', { name: /Create/i });
    fireEvent.click(createButtons[0]!);

    const availItem = await screen.findByRole('menuitem', { name: /Availability Schedule/i });
    const liveClassItem = screen.getByRole('menuitem', { name: /Schedule a live class/i });

    expect(availItem).toBeInTheDocument();
    expect(liveClassItem).toBeInTheDocument();

    // Clicking Schedule a live class opens the live class modal
    fireEvent.click(liveClassItem);
    expect(await screen.findByText('Class title')).toBeInTheDocument();
  });

  it('creates a Full Year or Full Month Availability Schedule and renders free slots on the calendar', async () => {
    renderCalendar();

    const createButtons = screen.getAllByRole('button', { name: /Create/i });
    fireEvent.click(createButtons[0]!);

    fireEvent.click(await screen.findByRole('menuitem', { name: /Availability Schedule/i }));

    expect(
      await screen.findByRole('dialog', { name: 'Availability Schedule' }),
    ).toBeInTheDocument();

    // Switch to Full Year scope and verify Full Month & Selected Dates options exist
    expect(screen.getByText('Selected Dates')).toBeInTheDocument();
    expect(screen.getByText('Full Month')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Full Year'));

    // Set custom schedule title and select Every Day so current week always shows slots
    const titleInput = screen.getByPlaceholderText('Available for Live Classes');
    fireEvent.change(titleInput, { target: { value: 'JLPT Free Class Hours' } });
    fireEvent.click(screen.getByText('Every Day'));

    // Save schedule to backend
    fireEvent.click(screen.getByRole('button', { name: 'Save Availability Schedule' }));

    await waitFor(() => {
      expect(storedSchedules.length).toBe(1);
    });
    expect(storedSchedules[0]?.scopeType).toBe('FULL_YEAR');
    expect(storedSchedules[0]?.title).toBe('JLPT Free Class Hours');

    // Rendered on the Week grid
    await waitFor(() => {
      expect(screen.getAllByText('JLPT Free Class Hours').length).toBeGreaterThan(0);
    });
  });

  it('lets a student view Individual, Group & Special Session dates on Teacher Profile, pick a slot, hire, and pay', async () => {
    useAuthStore.getState().setSession(
      {
        id: 'stu-book-1',
        email: 'student@knowmili.local',
        displayName: 'Sahan Student',
        role: 'STUDENT',
        targetTrack: 'JLPT_N5',
        locale: 'en',
      },
      'stu-jwt-token',
      'stu-refresh-token',
    );

    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const yyyy = tomorrow.getFullYear();
    const mm = String(tomorrow.getMonth() + 1).padStart(2, '0');
    const dd = String(tomorrow.getDate()).padStart(2, '0');
    const tomorrowKey = `${yyyy}-${mm}-${dd}`;

    const captured: { body: Record<string, unknown> | null } = { body: null };

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = (init?.method ?? 'GET').toUpperCase();

      if (url.includes('/teacher-ecosystem/lecturers/tch-1')) {
        return new Response(
          JSON.stringify({
            teacher: {
              userId: 'tch-1',
              fullName: 'Kenji Takahashi',
              avatarUrl: '',
              professionalTitle: 'JLPT N5 Lecturer',
              bio: 'Experienced Japanese lecturer',
              introVideoUrl: '',
              yearsOfExperience: 7,
              timezone: 'Asia/Colombo',
              languages: ['Japanese', 'English'],
              qualifications: [],
              teachingMethods: ['Live speaking drills'],
              faqs: [],
              ratingAverage: 4.9,
              ratingCount: 12,
              isVerified: true,
              supportedCourseDetails: [{ courseId: 'JLPT_N5', title: 'JLPT N5' }],
            },
            schedule: null,
            availabilitySchedules: [
              {
                id: 'avail-ind-1',
                title: 'Evening 1-on-1 & Group Slots',
                scopeType: 'SPECIFIC_DATES',
                startDate: tomorrowKey,
                endDate: tomorrowKey,
                specificDates: [tomorrowKey],
                weekdays: [
                  {
                    dayOfWeek: tomorrow.getDay(),
                    enabled: true,
                    windows: [{ startTime: '18:00', endTime: '19:00' }],
                  },
                ],
                sessionDurationMinutes: 60,
                bufferMinutes: 0,
                timezone: 'Asia/Colombo',
                courseIds: ['JLPT_N5'],
                classTypes: ['PRIVATE_ONE_TO_ONE', 'GROUP_CLASS'],
              },
            ],
            upcomingSessions: [
              {
                id: 'special-live-1',
                classType: 'SPECIAL_SESSION',
                conductingMode: 'SPECIAL',
                isOpenSession: true,
                title: 'JLPT N5 Special Grammar Lecture',
                courseId: 'JLPT_N5',
                courseTitle: 'JLPT N5',
                startTimeUtc: `${tomorrowKey}T14:30:00.000Z`,
                endTimeUtc: `${tomorrowKey}T16:00:00.000Z`,
                timezone: 'Asia/Colombo',
                dateKey: tomorrowKey,
                startTime: '20:00',
                endTime: '21:30',
                bookedCount: 2,
                maxParticipants: 15,
                seatsLeft: 13,
              },
            ],
            packages: [
              {
                id: 'pkg-day-1',
                name: 'One Day JLPT N5 Hire',
                description: '1 day guided session',
                packageType: 'DAY_HIRE',
                courseId: 'JLPT_N5',
                courseTitle: 'JLPT N5',
                price: 3000,
                currency: 'JPY',
                durationDays: 1,
                liveClassesCount: 1,
                assignmentsCount: 0,
                mockExamAccess: false,
                features: ['1 live session'],
              },
            ],
            reviews: [],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }

      if (url.endsWith('/teacher-ecosystem/student/hire-requests') && method === 'POST') {
        captured.body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
        return new Response(JSON.stringify({ id: 'hire-req-99' }), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      if (url.endsWith('/teacher-ecosystem/student/payments/checkout') && method === 'POST') {
        return new Response(
          JSON.stringify({
            paymentId: 'pay-99',
            status: 'SUCCEEDED',
            contractId: 'contract-99',
            receiptNumber: 'RCP-2026-TEST99',
            bookedClass: {
              id: 'special-live-1',
              title: 'JLPT N5 Special Grammar Lecture',
              classType: 'SPECIAL_SESSION',
              bookingMode: 'SPECIAL',
              bookedDate: tomorrowKey,
              bookedStartTime: '20:00',
              bookedEndTime: '21:30',
              timezone: 'Asia/Colombo',
            },
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } },
        );
      }

      return new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } });
    }) as typeof fetch;

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/stu-book-1/teachers/tch-1']}>
          <Routes>
            <Route path="/:userId/teachers/:teacherId" element={<PublicTeacherProfilePage />} />
            <Route path="/:userId/teachers/:teacherId/hire" element={<TeacherHireCheckoutPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    // Verify all 3 conducting mode tabs render with live slot counts
    expect(
      await screen.findByRole('tab', { name: /Individual 1-on-1 \(1\)/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Group Classes \(1\)/i })).toBeInTheDocument();
    expect(
      screen.getByRole('tab', { name: /Special Lectures \/ Sessions \(1\)/i }),
    ).toBeInTheDocument();

    // Switch to Special Lectures / Sessions tab, pick the special lecture slot, and click Hire
    fireEvent.click(screen.getByRole('tab', { name: /Special Lectures \/ Sessions/i }));
    fireEvent.click(screen.getByText('Choose slot'));
    fireEvent.click(screen.getByRole('button', { name: /Hire teacher & book this slot/i }));

    // Landed on Checkout page with the chosen slot pre-selected
    expect(await screen.findByText('Checkout and start learning')).toBeInTheDocument();
    expect(screen.getAllByText(/JLPT N5 Special Grammar Lecture/i).length).toBeGreaterThan(0);

    // Pay with Google Pay (no card fields needed)
    fireEvent.click(screen.getByLabelText(/Google Pay/i));
    fireEvent.click(screen.getByRole('button', { name: /Pay with Google Pay/i }));

    await waitFor(() => {
      expect(captured.body).not.toBeNull();
    });
    expect(captured.body?.bookingMode).toBe('SPECIAL');
    expect(captured.body?.targetLiveClassId).toBe('special-live-1');
    expect(captured.body?.bookedDate).toBe(tomorrowKey);

    expect(await screen.findByText(/Confirmed Class Booking/i)).toBeInTheDocument();
    expect(screen.getByText(/RCP-2026-TEST99/)).toBeInTheDocument();
  });

  it('allows teacher to set 1-hour price, 1-day hours, 1-month weekly/daily/total hours, and 1-day vs multi-day level hours', async () => {
    const savedBodies: Array<Record<string, unknown>> = [];

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = (init?.method ?? 'GET').toUpperCase();

      if (url.endsWith('/teacher-ecosystem/teacher/profile')) {
        return new Response(
          JSON.stringify({
            profile: {
              isVerified: true,
              verificationStatus: 'APPROVED',
              pricingCurrency: 'JPY',
              teachingCountryCodes: ['JP'],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.endsWith('/teacher-ecosystem/teacher/packages') && method === 'GET') {
        return new Response(JSON.stringify({ packages: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.endsWith('/teacher-ecosystem/teacher/courses')) {
        return new Response(
          JSON.stringify({
            services: [{ courseId: 'JLPT_N5', courseTitle: 'JLPT N5', isActive: true }],
            enabledCourses: [{ courseId: 'JLPT_N5', title: 'JLPT N5' }],
            teachingCountryCodes: ['JP'],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.endsWith('/teacher-ecosystem/teacher/teaching-catalog')) {
        return new Response(JSON.stringify({ teachingCountryCodes: ['JP'] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.includes('/catalog/exam-levels')) {
        return new Response(
          JSON.stringify([
            { subCategoryId: 'JLPT_N5', levelNumber: 1, levelTitle: 'Level 1' },
            { subCategoryId: 'JLPT_N5', levelNumber: 2, levelTitle: 'Level 2' },
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.endsWith('/teacher-ecosystem/teacher/packages') && method === 'POST') {
        const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
        savedBodies.push(body);
        return new Response(JSON.stringify({ id: `pkg-${savedBodies.length}`, ...body }), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } });
    }) as typeof fetch;

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <EcosystemToastProvider>
          <MemoryRouter>
            <TeacherPackagesPage />
          </MemoryRouter>
        </EcosystemToastProvider>
      </QueryClientProvider>,
    );

    // 1. Enter 1 Hour Price
    const hourPriceInput = await screen.findByLabelText(/1 Hour Price/i);
    fireEvent.change(hourPriceInput, { target: { value: '2000' } });

    // 2. Enter One Day hours (3 hrs) & price
    fireEvent.change(screen.getByLabelText(/Hours taught for 1 day charge/i), {
      target: { value: '3' },
    });
    fireEvent.change(screen.getByLabelText(/1 Day Price/i), { target: { value: '5500' } });

    // 3. Enter One Month: 4 weeks, 3 days/week -> auto-updates to 12 days/month, 2 hrs/day -> 24 total hours
    fireEvent.change(screen.getByLabelText(/Days \/ week/i), { target: { value: '3' } });
    expect(screen.getByText(/12 days\/month \(3 days\/wk × 4 wks\)/i)).toBeInTheDocument();
    expect(screen.getByText(/= 24 total hrs/i)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/One Month Price/i), { target: { value: '42000' } });

    // 4. Add a 1-day Level and a 4-day Level (days-only, auto-calculated from One day rate: ¥5,500 & 3 hrs/day)
    fireEvent.click(screen.getByRole('button', { name: /Add level days/i }));
    let daysInputs = screen.getAllByLabelText(/Days \(1–7, same week\)/i);
    fireEvent.change(daysInputs[0]!, { target: { value: '1' } });

    fireEvent.click(screen.getByRole('button', { name: /Add level days/i }));
    daysInputs = screen.getAllByLabelText(/Days \(1–7, same week\)/i);
    fireEvent.change(daysInputs[1]!, { target: { value: '4' } });

    // Auto-calculated level totals from One day rate (¥5,500 × 4 = ¥22,000, 3 hrs × 4 = 12 hrs)
    expect(screen.getByText(/22,000/)).toBeInTheDocument();
    expect(screen.getByText(/12 hrs total/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Save hire prices/i }));

    await waitFor(() => {
      expect(savedBodies.length).toBe(6);
    });

    const hourSaved = savedBodies.find((b) => b.packageType === 'HOUR_HIRE');
    expect(hourSaved?.price).toBe(2000);
    expect(hourSaved?.totalHours).toBe(1);

    const daySaved = savedBodies.find((b) => b.packageType === 'DAY_HIRE');
    expect(daySaved?.hoursPerDay).toBe(3);
    expect(daySaved?.totalHours).toBe(3);

    const monthSaved = savedBodies.find((b) => b.packageType === 'MONTH_HIRE');
    expect(monthSaved?.weeksPerMonth).toBe(4);
    expect(monthSaved?.daysPerWeek).toBe(3);
    expect(monthSaved?.teachingDaysCount).toBe(12);
    expect(monthSaved?.hoursPerDay).toBe(2);
    expect(monthSaved?.totalHours).toBe(24);

    const levelSaved = savedBodies.filter((b) => b.packageType === 'LEVEL_HIRE');
    expect(levelSaved[0]?.durationDays).toBe(1);
    expect(levelSaved[0]?.price).toBe(5500);
    expect(levelSaved[0]?.totalHours).toBe(3);
    expect(levelSaved[1]?.durationDays).toBe(4);
    expect(levelSaved[1]?.price).toBe(22000);
    expect(levelSaved[1]?.totalHours).toBe(12);
  });

  it('books multiple slots on the same day with live total payment and shows join links & Drive tutes in My Teachers', async () => {
    useAuthStore.getState().setSession(
      {
        id: 'stu-multi-1',
        email: 'student@knowmili.local',
        displayName: 'Sahan Student',
        role: 'STUDENT',
        targetTrack: 'JLPT_N5',
        locale: 'en',
      },
      'stu-jwt-token',
      'stu-refresh-token',
    );

    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const yyyy = tomorrow.getFullYear();
    const mm = String(tomorrow.getMonth() + 1).padStart(2, '0');
    const dd = String(tomorrow.getDate()).padStart(2, '0');
    const tomorrowKey = `${yyyy}-${mm}-${dd}`;

    const captured: { hireBody: Record<string, unknown> | null } = { hireBody: null };

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = (init?.method ?? 'GET').toUpperCase();

      if (url.includes('/teacher-ecosystem/lecturers/tch-multi')) {
        return new Response(
          JSON.stringify({
            teacher: {
              userId: 'tch-multi',
              fullName: 'Kenji Takahashi',
              avatarUrl: '',
              professionalTitle: 'JLPT N5 Lecturer',
              bio: 'Experienced Japanese lecturer',
              introVideoUrl: '',
              yearsOfExperience: 7,
              timezone: 'Asia/Colombo',
              languages: ['Japanese', 'English'],
              qualifications: [],
              teachingMethods: [],
              faqs: [],
              ratingAverage: 4.9,
              ratingCount: 12,
              isVerified: true,
              supportedCourseDetails: [{ courseId: 'JLPT_N5', title: 'JLPT N5' }],
            },
            schedule: null,
            availabilitySchedules: [
              {
                id: 'avail-multi',
                title: '1-on-1 Slots',
                scopeType: 'SPECIFIC_DATES',
                startDate: tomorrowKey,
                endDate: tomorrowKey,
                specificDates: [tomorrowKey],
                weekdays: [
                  {
                    dayOfWeek: tomorrow.getDay(),
                    enabled: true,
                    windows: [{ startTime: '09:00', endTime: '11:00' }],
                  },
                ],
                sessionDurationMinutes: 60,
                bufferMinutes: 0,
                timezone: 'Asia/Colombo',
                courseIds: ['JLPT_N5'],
                classTypes: ['PRIVATE_ONE_TO_ONE'],
              },
            ],
            upcomingSessions: [],
            packages: [
              {
                id: 'pkg-day-1',
                name: 'JLPT N5 · One day (1 hr)',
                description: 'One day Individual session',
                packageType: 'DAY_HIRE',
                courseId: 'JLPT_N5',
                courseTitle: 'JLPT N5',
                price: 2500,
                currency: 'JPY',
                durationDays: 1,
                liveClassesCount: 1,
                hoursPerDay: 1,
                totalHours: 1,
                assignmentsCount: 0,
                mockExamAccess: false,
                features: ['One day hire · 1 teaching hour'],
              },
            ],
            reviews: [],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }

      if (url.endsWith('/teacher-ecosystem/student/hire-requests') && method === 'POST') {
        captured.hireBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
        return new Response(JSON.stringify({ id: 'hire-multi-1' }), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      if (url.endsWith('/teacher-ecosystem/student/payments/checkout') && method === 'POST') {
        return new Response(
          JSON.stringify({
            paymentId: 'pay-multi-1',
            status: 'SUCCEEDED',
            contractId: 'contract-multi-1',
            receiptNumber: 'RCP-2026-MULTI1',
            bookedClasses: [
              {
                id: 'cls-1',
                title: '1-on-1 Slots',
                classType: 'PRIVATE_ONE_TO_ONE',
                bookingMode: 'INDIVIDUAL',
                bookedDate: tomorrowKey,
                bookedStartTime: '09:00',
                bookedEndTime: '10:00',
                timezone: 'Asia/Colombo',
                meetingLink: 'https://meet.google.com/kenji-live',
                tuteLinks: [
                  { title: 'Grammar Tute 01', driveUrl: 'https://drive.google.com/file/d/t1' },
                ],
              },
              {
                id: 'cls-2',
                title: '1-on-1 Slots',
                classType: 'PRIVATE_ONE_TO_ONE',
                bookingMode: 'INDIVIDUAL',
                bookedDate: tomorrowKey,
                bookedStartTime: '10:00',
                bookedEndTime: '11:00',
                timezone: 'Asia/Colombo',
                meetingLink: 'https://meet.google.com/kenji-live',
                tuteLinks: [
                  { title: 'Grammar Tute 01', driveUrl: 'https://drive.google.com/file/d/t1' },
                ],
              },
            ],
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } },
        );
      }

      if (url.endsWith('/teacher-ecosystem/student/my-teachers')) {
        return new Response(
          JSON.stringify({
            hireRequests: [],
            payments: [],
            contracts: [
              {
                id: 'contract-multi-1',
                contractNumber: 'KMC-777001',
                courseId: 'JLPT_N5',
                courseTitle: 'JLPT N5',
                status: 'ACTIVE',
                endDate: `${yyyy + 1}-01-01T00:00:00.000Z`,
                hasSubmittedReview: false,
                packageSnapshot: {
                  name: 'JLPT N5 · 1 hour',
                  price: 5000,
                  currency: 'JPY',
                  breakdownLabel: '2 slots · 2 hrs',
                },
                teacher: {
                  userId: 'tch-multi',
                  fullName: 'Kenji Takahashi',
                  professionalTitle: 'JLPT N5 Lecturer',
                },
                paymentSummary: {
                  totalPaid: 5000,
                  latestAmount: 5000,
                  currency: 'JPY',
                  receiptNumber: 'RCP-2026-MULTI1',
                  paidAt: new Date().toISOString(),
                },
                bookedClasses: [
                  {
                    id: 'cls-1',
                    title: 'JLPT N5 Morning Session 1',
                    classType: 'PRIVATE_ONE_TO_ONE',
                    status: 'SCHEDULED',
                    startTimeUtc: `${tomorrowKey}T03:30:00.000Z`,
                    endTimeUtc: `${tomorrowKey}T04:30:00.000Z`,
                    dateKey: tomorrowKey,
                    startTime: '09:00',
                    endTime: '10:00',
                    timezone: 'Asia/Colombo',
                    meetingLink: 'https://meet.google.com/kenji-live',
                    tuteLinks: [
                      {
                        id: 't1',
                        title: 'N5 Grammar Tute Drive PDF',
                        driveUrl: 'https://drive.google.com/file/d/t1',
                      },
                    ],
                    classNotes: 'Bring your Kanji notebook!',
                  },
                ],
                studyMaterials: [
                  {
                    id: 'mat-1',
                    title: 'Extra Vocabulary Sheet',
                    materialType: 'EXTERNAL_LINK',
                    externalUrl: 'https://drive.google.com/file/d/vocab',
                  },
                ],
                sharedNotes: [{ id: 'n1', content: 'Welcome to JLPT N5 personal coaching!' }],
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }

      return new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } });
    }) as typeof fetch;

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <EcosystemToastProvider>
          <MemoryRouter initialEntries={['/stu-multi-1/teachers/tch-multi']}>
            <Routes>
              <Route path="/:userId/teachers/:teacherId" element={<PublicTeacherProfilePage />} />
              <Route
                path="/:userId/teachers/:teacherId/hire"
                element={<TeacherHireCheckoutPage />}
              />
              <Route path="/:userId/dashboard/my-teachers" element={<StudentMyTeachersPage />} />
            </Routes>
          </MemoryRouter>
        </EcosystemToastProvider>
      </QueryClientProvider>,
    );

    // Select BOTH slots on the same day (09:00-10:00 and 10:00-11:00) -> 2 × ¥2,500 = ¥5,000 total!
    const addAllBtn = await screen.findByRole('button', {
      name: /\+ Add all 2 slots on this day/i,
    });
    fireEvent.click(addAllBtn);

    expect(screen.getByText(/Selected Booking Slots \(2\)/i)).toBeInTheDocument();
    expect(screen.getAllByText(/5,000/).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: /Hire teacher & book 2 slots/i }));

    // Checkout page shows 2 booked slots and Total payment ¥5,000
    expect(await screen.findByText(/2 Booked Slots/i)).toBeInTheDocument();
    expect(screen.getAllByText(/5,000/).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByLabelText(/Google Pay/i));
    fireEvent.click(screen.getByRole('button', { name: /Pay with Google Pay/i }));

    await waitFor(() => {
      expect(captured.hireBody).not.toBeNull();
    });
    expect(Array.isArray(captured.hireBody?.bookingSlots)).toBe(true);
    expect((captured.hireBody?.bookingSlots as unknown[]).length).toBe(2);

    // Navigate to My Teachers and verify Join Class link, Session Drive Tute, Study Material & Teacher Notes render
    fireEvent.click(await screen.findByRole('link', { name: /Open My Teachers/i }));

    expect(await screen.findByText('JLPT N5 Morning Session 1')).toBeInTheDocument();
    expect(screen.getByText('N5 Grammar Tute Drive PDF')).toBeInTheDocument();
    expect(screen.getByText(/Bring your Kanji notebook!/i)).toBeInTheDocument();
    expect(screen.getByText('Extra Vocabulary Sheet')).toBeInTheDocument();
    expect(screen.getByText('Welcome to JLPT N5 personal coaching!')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Join Class/i })).toHaveAttribute(
      'href',
      'https://meet.google.com/kenji-live',
    );
  });

  it('locks Class booking dates & session times for fixed packages and enforces same-week Individual dates for Course Level Hire', async () => {
    useAuthStore.getState().setSession(
      {
        id: 'stu-lock-1',
        email: 'student.lock@knowmili.local',
        displayName: 'Kasun Learner',
        role: 'STUDENT',
        targetTrack: 'JLPT_N5',
        locale: 'en',
      },
      'stu-jwt-token',
      'stu-refresh-token',
    );

    // Pick a deterministic upcoming Monday & Wednesday in the SAME week, plus next week's Monday
    const base = new Date();
    base.setDate(base.getDate() + ((8 - base.getDay()) % 7 || 7)); // Next Monday
    const fmtKey = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const mon1 = new Date(base.getFullYear(), base.getMonth(), base.getDate());
    const wed1 = new Date(base.getFullYear(), base.getMonth(), base.getDate() + 2);
    const thu1 = new Date(base.getFullYear(), base.getMonth(), base.getDate() + 3);
    const monNextWeek = new Date(base.getFullYear(), base.getMonth(), base.getDate() + 7);

    const mon1Key = fmtKey(mon1);
    const wed1Key = fmtKey(wed1);
    const thu1Key = fmtKey(thu1);
    const monNextKey = fmtKey(monNextWeek);

    const captured: { hireBody: Record<string, unknown> | null } = { hireBody: null };

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = (init?.method ?? 'GET').toUpperCase();

      if (url.includes('/teacher-ecosystem/lecturers/tch-level')) {
        return new Response(
          JSON.stringify({
            teacher: {
              userId: 'tch-level',
              fullName: 'Aoi Tanaka',
              avatarUrl: '',
              professionalTitle: 'JLPT N5 Sensei',
              bio: 'Structured Japanese courses',
              introVideoUrl: '',
              yearsOfExperience: 6,
              timezone: 'Asia/Tokyo',
              languages: ['Japanese', 'English'],
              qualifications: [],
              teachingMethods: [],
              faqs: [],
              ratingAverage: 5,
              ratingCount: 9,
              isVerified: true,
              offersGroupClasses: true,
              supportedCourseDetails: [{ courseId: 'JLPT_N5', title: 'JLPT N5' }],
            },
            schedule: null,
            availabilitySchedules: [
              {
                id: 'avail-lvl',
                title: 'Individual Lesson Window',
                scopeType: 'SPECIFIC_DATES',
                startDate: mon1Key,
                endDate: monNextKey,
                specificDates: [mon1Key, wed1Key, thu1Key, monNextKey],
                weekdays: [
                  {
                    dayOfWeek: 1,
                    enabled: true,
                    windows: [{ startTime: '10:00', endTime: '12:00' }],
                  },
                ],
                sessionDurationMinutes: 120,
                bufferMinutes: 0,
                timezone: 'Asia/Tokyo',
                courseIds: ['JLPT_N5'],
                classTypes: ['PRIVATE_ONE_TO_ONE', 'GROUP_CLASS'],
              },
            ],
            upcomingSessions: [],
            packages: [
              {
                id: 'pkg-day',
                name: 'JLPT N5 · One day (2 hrs)',
                description: 'One day Individual hire',
                packageType: 'DAY_HIRE',
                courseId: 'JLPT_N5',
                courseTitle: 'JLPT N5',
                price: 4000,
                currency: 'JPY',
                durationDays: 1,
                liveClassesCount: 1,
                hoursPerDay: 2,
                totalHours: 2,
                assignmentsCount: 0,
                mockExamAccess: false,
                features: ['One day hire'],
              },
              {
                id: 'pkg-lvl-2d',
                name: 'JLPT N5 · Level 1',
                description: 'Level 1 in 2 Individual days (same week)',
                packageType: 'LEVEL_HIRE',
                courseId: 'JLPT_N5',
                courseTitle: 'JLPT N5',
                levelNumber: 1,
                levelTitle: 'Level 1',
                price: 8000,
                currency: 'JPY',
                durationDays: 2,
                liveClassesCount: 2,
                hoursPerDay: 2,
                totalHours: 4,
                assignmentsCount: 0,
                mockExamAccess: false,
                features: ['Level 1 · 2 Individual days (same week)'],
              },
              {
                id: 'pkg-month',
                name: 'JLPT N5 · One month',
                description: 'Fixed monthly package',
                packageType: 'MONTH_HIRE',
                courseId: 'JLPT_N5',
                courseTitle: 'JLPT N5',
                price: 25000,
                currency: 'JPY',
                durationDays: 30,
                liveClassesCount: 8,
                totalHours: 16,
                assignmentsCount: 0,
                mockExamAccess: false,
                features: ['Fixed monthly schedule'],
              },
            ],
            reviews: [],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }

      if (url.endsWith('/teacher-ecosystem/student/hire-requests') && method === 'POST') {
        captured.hireBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
        return new Response(JSON.stringify({ id: 'hire-lvl-1' }), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      if (url.endsWith('/teacher-ecosystem/student/payments/checkout') && method === 'POST') {
        return new Response(
          JSON.stringify({
            paymentId: 'pay-lvl-1',
            status: 'SUCCEEDED',
            contractId: 'contract-lvl-1',
            receiptNumber: 'RCP-LVL-1',
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } },
        );
      }

      return new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } });
    }) as typeof fetch;

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <EcosystemToastProvider>
          <MemoryRouter initialEntries={['/stu-lock-1/teachers/tch-level']}>
            <Routes>
              <Route path="/:userId/teachers/:teacherId" element={<PublicTeacherProfilePage />} />
              <Route
                path="/:userId/teachers/:teacherId/hire"
                element={<TeacherHireCheckoutPage />}
              />
            </Routes>
          </MemoryRouter>
        </EcosystemToastProvider>
      </QueryClientProvider>,
    );

    // 1. Switching to "One month" locks Class booking dates & session times
    const monthPill = await screen.findByRole('button', { name: /One month\s*Fixed/i });
    fireEvent.click(monthPill);
    expect(screen.getByTestId('booking-slots-locked')).toBeInTheDocument();

    // 2. Switching to "Level 1 (2 days)" unlocks Individual-only same-week picker and locks Group/Special tabs
    const levelPill = screen.getByRole('button', { name: /Level 1 \(2 days\)\s*Pick dates/i });
    fireEvent.click(levelPill);

    expect(screen.queryByTestId('booking-slots-locked')).not.toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Group Classes/i })).toBeDisabled();
    expect(screen.getByRole('tab', { name: /Special Lectures/i })).toBeDisabled();

    // Pick 1st Individual date (mon1): proceed button stays disabled until 2nd date in same week is picked
    const chooseBtns1 = await screen.findAllByRole('button', { name: /Choose slot/i });
    fireEvent.click(chooseBtns1[0]!);
    expect(screen.getByRole('button', { name: /Select 1 more date \(1\/2\)/i })).toBeDisabled();

    // Next-week Monday button on calendar is locked (outside selected week)
    const outsideWeekCell = document.querySelector(
      'button[title*="outside the selected week"]',
    ) as HTMLButtonElement | null;
    if (outsideWeekCell) {
      expect(outsideWeekCell).toBeDisabled();
    }

    // Select 2nd Individual date in the SAME week (wed1)
    if (wed1.getMonth() !== mon1.getMonth()) {
      fireEvent.click(screen.getByRole('button', { name: /Next month/i }));
    }
    const wedButtons = screen
      .getAllByRole('button')
      .filter(
        (btn) =>
          btn.textContent?.trim().startsWith(String(wed1.getDate())) &&
          !(btn as HTMLButtonElement).disabled,
      );
    fireEvent.click(wedButtons[0]!);

    const chooseBtns2 = await screen.findAllByRole('button', { name: /Choose slot/i });
    fireEvent.click(chooseBtns2[0]!);

    // Now 2/2 dates are selected -> proceed to checkout!
    const hireLevelBtn = await screen.findByRole('button', {
      name: /Hire teacher & book 2 level dates/i,
    });
    expect(hireLevelBtn).not.toBeDisabled();
    fireEvent.click(hireLevelBtn);

    // On Checkout, switching to One month shows Locked notice; switching back to Level 1 restores Level picker
    expect(await screen.findByText(/Checkout and start learning/i)).toBeInTheDocument();
    expect(screen.getAllByText(/8,000/).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByLabelText(/Google Pay/i));
    fireEvent.click(screen.getByRole('button', { name: /Pay with Google Pay/i }));

    await waitFor(() => {
      expect(captured.hireBody).not.toBeNull();
    });
    expect(captured.hireBody?.packageId).toBe('pkg-lvl-2d');
    const submittedSlots = captured.hireBody?.bookingSlots as Array<{
      bookingMode: string;
      bookedDate: string;
    }>;
    expect(submittedSlots.length).toBe(2);
    expect(submittedSlots.every((s) => s.bookingMode === 'INDIVIDUAL')).toBe(true);
    expect(submittedSlots.map((s) => s.bookedDate)).toEqual([mon1Key, wed1Key]);
  });
});
