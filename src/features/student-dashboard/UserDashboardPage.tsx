import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  Bell,
  BookOpen,
  Calendar,
  CheckCircle2,
  CalendarDays,
  Flame,
  Gamepad2,
  MessageSquare,
  Pin,
  Plus,
  ShieldCheck,
  Snowflake,
  Target,
  Trophy,
  UserCheck,
  Video,
  X,
} from 'lucide-react';
import { GeminiIcon as Sparkles } from '@/components/ui/GeminiIcon';
import { ecoFetch } from '@/features/teacher-ecosystem/api/ecosystemClient';
import { DailyPracticeRewardsCard } from '@/features/economy/DailyPracticeRewardsCard';
import { PlacementAd } from '@/features/marketing/marketingShared';
import { env } from '@/config/env';
import { HeartsGemShopModal } from '@/features/economy/HeartsGemShopModal';
import { StreakCalendarModal } from '@/features/economy/StreakCalendarModal';
import { buildDailyQuests, useEconomyWallet } from '@/features/economy/economyShared';
import {
  getToneBadgeClasses,
  resolveNotificationDestination,
  useStudentNotifications,
  type StudentNotificationItem,
} from '@/features/notifications/notificationsShared';
import { useAuthStore } from '@/stores/auth.store';

interface StartedCourseItem {
  id: string;
  subCategoryId: string;
  subCategoryTitle: string;
  lastLevelNumber: number;
  totalLevels: number;
  completedLevelNumbers?: number[];
  levelProgress?: Array<{
    levelNumber: number;
    questionCount: number;
    questionsDone: number;
  }>;
}

interface ProfileData {
  displayName?: string;
  targetTrack?: string;
  dailyGoalXp?: number;
}

export function UserDashboardPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const accessToken = useAuthStore((state) => state.accessToken);
  const uid = user?.id ?? 'user';
  const firstName = (user?.displayName ?? 'John Doe').split(' ')[0] || 'Learner';

  const { data: guidedFeed } = useQuery({
    queryKey: ['eco-student-feed', uid],
    enabled: Boolean(user?.id && accessToken),
    queryFn: async () => {
      try {
        return await ecoFetch<{
          hasActiveTeacher: boolean;
          unreadMessagesCount: number;
          activeContracts: Array<{
            id: string;
            courseTitle: string;
            teacher: { fullName: string } | null;
          }>;
          todaysTasks: Array<{
            id: string;
            title: string;
            courseTitle: string;
            taskType: string;
            status: string;
          }>;
          upcomingClasses: Array<{
            id: string;
            title: string;
            courseTitle: string;
            startTimeUtc: string;
            meetingLink: string;
          }>;
          pendingHomeworkCount: number;
        }>('/teacher-ecosystem/student/dashboard-feed');
      } catch {
        return null;
      }
    },
  });

  const completeAssignedTaskMutation = useMutation({
    mutationFn: (vars: { id: string; done: boolean }) =>
      ecoFetch(`/teacher-ecosystem/student/tasks/${vars.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: vars.done ? 'COMPLETED' : 'PENDING' }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-student-feed', uid] });
    },
  });

  const [streakModalOpen, setStreakModalOpen] = useState(false);
  const [economyModalOpen, setEconomyModalOpen] = useState(false);
  const { wallet: economyWallet, countdownSeconds, applyWallet } = useEconomyWallet(user?.id);
  const {
    feed: notificationsFeed,
    recordClick: recordNotificationClick,
    dismissOne: dismissNotificationItem,
    clearAll: clearAllDashboardNotifications,
    restoreDismissed: restoreDismissedNotifications,
  } = useStudentNotifications(user?.id);
  const { data: profile } = useQuery<ProfileData>({
    queryKey: ['user-profile', uid],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/auth/profile/${uid}`);
      if (!res.ok) return {};
      return (await res.json()) as ProfileData;
    },
  });

  const { data: startedCourses = [] } = useQuery<StartedCourseItem[]>({
    queryKey: ['started-courses', uid],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const res = await fetch(
        `${env.VITE_API_BASE_URL}/catalog/user-courses?userId=${encodeURIComponent(uid)}`,
      );
      if (!res.ok) return [];
      return (await res.json()) as StartedCourseItem[];
    },
  });

  const { streak } = economyWallet;
  const dailyQuests = useMemo(() => buildDailyQuests(streak), [streak]);
  const dailyGoalXp = streak.dailyGoalXp || profile?.dailyGoalXp || 20;
  const targetTrack = (profile?.targetTrack ?? 'JLPT_N5').replace(/_/g, ' ');
  const completedTasks = dailyQuests.filter((t) => t.done).length;
  const dailyPercent = Math.min(100, Math.round((streak.todayXp / Math.max(1, dailyGoalXp)) * 100));

  // Build real 7-day rolling week strip ending today (Mon-Sun of current week)
  const currentWeekDays = useMemo(() => {
    const activeSet = new Set(streak.activeDates);
    const frozenSet = new Set(streak.frozenDates);
    const now = new Date();
    const dayOfWeek = now.getDay();
    const diffToMon = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMon);
    const labels = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

    return labels.map((lbl, idx) => {
      const dt = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + idx);
      const y = dt.getFullYear();
      const m = String(dt.getMonth() + 1).padStart(2, '0');
      const d = String(dt.getDate()).padStart(2, '0');
      const key = `${y}-${m}-${d}`;
      return {
        label: lbl,
        dayNum: dt.getDate(),
        dateKey: key,
        isToday: key === streak.todayKey,
        isActive: activeSet.has(key),
        isFrozen: frozenSet.has(key),
        xp: streak.dailyXpByDate[key] ?? 0,
      };
    });
  }, [streak.activeDates, streak.dailyXpByDate, streak.frozenDates, streak.todayKey]);

  return (
    <div className="space-y-6">
      <PlacementAd placement="dashboard" />
      <DailyPracticeRewardsCard userId={uid} />

      {/* Top Row: Editorial Greeting + 4 Tactile Quick Action Cards */}
      <div className="grid items-center gap-5 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-violet-100/90 px-3 py-1 text-[11px] font-extrabold text-violet-800">
            <Sparkles className="h-3.5 w-3.5 text-violet-600" />
            <span>{targetTrack} Track</span>
          </div>
          <h1 className="mt-3 text-3xl font-black leading-tight tracking-tight text-[#111111] sm:text-4xl">
            Hi, {firstName}!
            <br />
            What are your plans for today?
          </h1>
          <p className="mt-2 max-w-md text-xs leading-relaxed text-neutral-500 sm:text-sm">
            Stay consistent with your {dailyGoalXp} XP daily goal through bite-sized games, theory
            notes, and your streak calendar.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4 lg:col-span-7">
          <Link
            to={`/${uid}/dashboard/courses`}
            className="sw-tactile-card group flex flex-col items-center justify-center rounded-[24px] border border-dashed border-black/15 bg-white p-4 text-center"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#111111] text-white shadow-sm transition group-hover:scale-105">
              <Plus className="h-5 w-5" />
            </span>
            <span className="mt-3 text-xs font-extrabold text-[#111111]">New Course</span>
            <span className="mt-0.5 text-[10px] font-medium text-neutral-400">Browse catalog</span>
          </Link>

          <Link
            to={`/${uid}/dashboard/guide`}
            className="sw-tactile-card group flex flex-col justify-between rounded-[24px] border border-black/[0.06] bg-white p-4"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-50 text-sky-600 transition group-hover:scale-105">
              <BookOpen className="h-5 w-5" />
            </span>
            <div className="mt-3">
              <p className="text-xs font-extrabold text-[#111111]">Study Guide</p>
              <p className="mt-0.5 text-[10px] font-medium text-neutral-500">Structured roadmap</p>
            </div>
          </Link>

          <Link
            to={`/${uid}/dashboard/practice`}
            className="sw-tactile-card group flex flex-col justify-between rounded-[24px] border border-black/[0.06] bg-white p-4"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 transition group-hover:scale-105">
              <Gamepad2 className="h-5 w-5" />
            </span>
            <div className="mt-3">
              <p className="text-xs font-extrabold text-[#111111]">Play &amp; Learn</p>
              <p className="mt-0.5 text-[10px] font-medium text-neutral-500">Interactive drills</p>
            </div>
          </Link>

          <Link
            to={`/${uid}/dashboard/streak`}
            className="sw-tactile-card group flex flex-col justify-between rounded-[24px] border border-black/[0.06] bg-white p-4"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 transition group-hover:scale-105">
              <CalendarDays className="h-5 w-5" />
            </span>
            <div className="mt-3">
              <p className="text-xs font-extrabold text-[#111111]">Streak Calendar</p>
              <p className="mt-0.5 text-[10px] font-medium text-neutral-500">
                {streak.currentStreak} day streak
              </p>
            </div>
          </Link>
        </div>
      </div>

      {/* Personal Teacher & Guided Learning Strip */}
      {guidedFeed?.hasActiveTeacher ? (
        <div className="sw-tactile-card rounded-[26px] border border-black/[0.06] bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-700">
                <ShieldCheck className="h-3 w-3" />
                PERSONAL TEACHER WORKSPACE
              </span>
              <h2 className="mt-1.5 text-base font-black tracking-tight text-[#111111]">
                Today&apos;s Teacher-Assigned Guidance &amp; Live Classes
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {guidedFeed.unreadMessagesCount > 0 && (
                <Link
                  to={`/${uid}/dashboard/my-teachers/${guidedFeed.activeContracts[0]?.id ?? ''}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-violet-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-violet-700"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  {guidedFeed.unreadMessagesCount} Unread Teacher Message(s)
                </Link>
              )}
              <Link
                to={`/${uid}/dashboard/my-teachers`}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#111111] px-4 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-neutral-800"
              >
                My Teachers ({guidedFeed.activeContracts.length}){' '}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div className="rounded-[20px] border border-black/[0.05] bg-[#F8F8FA] p-4">
              <p className="text-xs font-extrabold text-[#111111]">Teacher-Assigned Study Tasks</p>
              {guidedFeed.todaysTasks.length === 0 ? (
                <p className="mt-2 text-xs text-neutral-500">
                  All assigned teacher tasks are complete!
                </p>
              ) : (
                <div className="mt-2.5 space-y-2">
                  {guidedFeed.todaysTasks.slice(0, 4).map((t) => {
                    const isDone = t.status === 'COMPLETED';
                    return (
                      <div key={t.id} className="flex items-center justify-between text-xs">
                        <button
                          type="button"
                          onClick={() =>
                            completeAssignedTaskMutation.mutate({ id: t.id, done: !isDone })
                          }
                          className="flex items-center gap-2 text-left font-bold text-[#111111]"
                        >
                          <CheckCircle2
                            className={`h-4 w-4 shrink-0 ${
                              isDone ? 'text-emerald-500' : 'text-neutral-300'
                            }`}
                          />
                          <span className={isDone ? 'line-through opacity-55' : ''}>
                            {t.title} ({t.courseTitle})
                          </span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="rounded-[20px] border border-black/[0.05] bg-[#F8F8FA] p-4">
              <p className="text-xs font-extrabold text-[#111111]">
                Upcoming Live Classes &amp; Homework
              </p>
              {guidedFeed.upcomingClasses.length === 0 ? (
                <p className="mt-2 text-xs text-neutral-500">
                  No upcoming live sessions scheduled right now.{' '}
                  {guidedFeed.pendingHomeworkCount > 0 &&
                    `${guidedFeed.pendingHomeworkCount} homework item(s) pending.`}
                </p>
              ) : (
                <div className="mt-2.5 space-y-2">
                  {guidedFeed.upcomingClasses.slice(0, 3).map((cls) => (
                    <div key={cls.id} className="flex items-center justify-between text-xs">
                      <div>
                        <p className="flex items-center gap-1.5 font-bold text-[#111111]">
                          <Video className="h-3.5 w-3.5 text-emerald-600" />
                          {cls.title}
                        </p>
                        <p className="text-[10px] text-neutral-500">
                          {new Date(cls.startTimeUtc).toLocaleString()}
                        </p>
                      </div>
                      {cls.meetingLink && (
                        <a
                          href={cls.meetingLink}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-full bg-[#111111] px-3 py-1 text-[10px] font-bold text-white hover:bg-neutral-800"
                        >
                          Join
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="sw-tactile-card flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-black/[0.06] bg-white px-5 py-4">
          <div className="flex items-center gap-3.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-violet-50 text-violet-700">
              <UserCheck className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-extrabold text-[#111111]">
                Want 1-on-1 Exam Coaching Alongside Self-Study?
              </p>
              <p className="text-[11px] text-neutral-500">
                Hire a verified personal teacher for JLPT, JFT-Basic, or SSW courses with daily
                plans and live classes.
              </p>
            </div>
          </div>
          <Link
            to={`/${uid}/dashboard/find-teacher`}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#111111] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-neutral-800"
          >
            <span>Browse Verified Teachers</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* Middle Bento Row */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Notifications Card */}
        <div className="sw-tactile-card rounded-[24px] border border-black/[0.06] bg-white p-5 lg:col-span-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-extrabold text-[#111111]">Notifications</h2>
              {notificationsFeed.enabled &&
                notificationsFeed.channels.dashboardCard &&
                notificationsFeed.dashboardItems.filter((n) => !n.isRead).length > 0 && (
                  <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-black text-violet-800">
                    {notificationsFeed.dashboardItems.filter((n) => !n.isRead).length} new
                  </span>
                )}
            </div>

            {notificationsFeed.enabled &&
              notificationsFeed.channels.dashboardCard &&
              notificationsFeed.dashboardItems.some((n) => n.dismissible) && (
                <button
                  type="button"
                  onClick={() =>
                    void clearAllDashboardNotifications(
                      notificationsFeed.dashboardItems
                        .filter((n) => n.dismissible)
                        .map((n) => n.id),
                    )
                  }
                  className="text-[11px] font-bold text-neutral-500 hover:text-[#111111]"
                >
                  Clear
                </button>
              )}
          </div>

          {!notificationsFeed.enabled || !notificationsFeed.channels.dashboardCard ? (
            <div className="mt-5 rounded-2xl bg-[#F4F4F7] p-4 text-center text-xs font-semibold text-neutral-500">
              Dashboard notifications are currently muted by administrator settings.
            </div>
          ) : notificationsFeed.dashboardItems.length === 0 ? (
            <div className="mt-5 rounded-2xl bg-[#F4F4F7] p-5 text-center text-xs font-semibold text-neutral-600">
              <p>All caught up! No new notifications.</p>
              {notificationsFeed.dismissedCount > 0 && (
                <button
                  type="button"
                  onClick={() => void restoreDismissedNotifications()}
                  className="mt-2.5 rounded-full border border-black/10 bg-white px-3.5 py-1 text-[11px] font-bold text-[#111111] shadow-2xs hover:border-black"
                >
                  Show recent alerts
                </button>
              )}
            </div>
          ) : (
            <div className="mt-4 max-h-64 space-y-2.5 overflow-y-auto pr-0.5">
              {notificationsFeed.dashboardItems.slice(0, 5).map((item: StudentNotificationItem) => {
                const handleAction = () => {
                  void recordNotificationClick(item.id);
                  const dest = resolveNotificationDestination(item.actionTarget, uid);
                  if (dest.kind === 'modal') {
                    if (dest.modal === 'STREAK_MODAL') {
                      setStreakModalOpen(true);
                    } else {
                      setEconomyModalOpen(true);
                    }
                  } else {
                    void navigate(dest.to);
                  }
                };

                return (
                  <div
                    key={item.id}
                    className={`rounded-2xl border p-3.5 transition ${
                      !item.isRead
                        ? 'border-violet-200/80 bg-violet-50/40'
                        : 'border-black/[0.05] bg-[#F8F8FA]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={handleAction}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 truncate text-xs font-extrabold text-[#111111]">
                            {item.pinned ? (
                              <Pin className="h-3.5 w-3.5 shrink-0 text-violet-600" />
                            ) : (
                              <Bell className="h-3.5 w-3.5 shrink-0 text-neutral-500" />
                            )}
                            <span className="truncate">{item.title}</span>
                          </span>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${getToneBadgeClasses(
                              item.tone,
                            )}`}
                          >
                            {item.badge}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-neutral-600">{item.description}</p>
                        <span className="mt-1.5 inline-block text-[11px] font-extrabold text-[#111111] underline decoration-violet-400 decoration-2 underline-offset-2">
                          {item.actionLabel} →
                        </span>
                      </button>

                      {item.dismissible && (
                        <button
                          type="button"
                          onClick={() => void dismissNotificationItem(item.id)}
                          aria-label={`Dismiss ${item.title}`}
                          className="rounded-md p-1 text-neutral-400 hover:bg-black/5 hover:text-[#111111]"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Active Courses Card */}
        <div className="sw-tactile-card rounded-[24px] border border-black/[0.06] bg-white p-5 lg:col-span-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-[#111111]">Active Courses</h2>
            <Link
              to={`/${uid}/dashboard/courses`}
              className="text-[11px] font-bold text-neutral-500 hover:text-[#111111]"
            >
              View all
            </Link>
          </div>

          <div className="mt-4 space-y-3">
            {startedCourses.length > 0 ? (
              startedCourses.slice(0, 2).map((course) => {
                const currentLevel =
                  course.levelProgress?.find(
                    (item) => item.levelNumber === course.lastLevelNumber,
                  ) ?? course.levelProgress?.[0];
                const questionsDone = currentLevel?.questionsDone ?? 0;
                const questionCount = currentLevel?.questionCount ?? 0;
                const completedCount = course.completedLevelNumbers?.length ?? 0;
                const totalLevels = Math.max(1, course.totalLevels ?? 1);
                const progressPercent = Math.min(
                  100,
                  Math.round((completedCount / totalLevels) * 100),
                );
                return (
                  <div
                    key={course.subCategoryId || course.id}
                    className="rounded-2xl border border-black/[0.05] bg-[#F8F8FA] p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-extrabold text-[#111111]">
                          {course.subCategoryTitle || 'Course'}
                        </p>
                        <p className="mt-0.5 text-[11px] text-neutral-500">
                          {questionCount > 0
                            ? `Level ${currentLevel?.levelNumber ?? course.lastLevelNumber}: ${questionsDone} of ${questionCount} questions`
                            : `${completedCount} of ${totalLevels} levels`}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-extrabold text-emerald-800">
                        {progressPercent}%
                      </span>
                    </div>
                    <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-black/[0.07]">
                      <div
                        className="h-full rounded-full bg-[#111111] transition-all duration-300"
                        style={{ width: `${Math.max(4, progressPercent)}%` }}
                      />
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="rounded-2xl border border-black/[0.05] bg-[#F8F8FA] p-4">
                <p className="text-xs font-extrabold text-[#111111]">{targetTrack} Foundation</p>
                <p className="mt-1 text-[11px] text-neutral-500">
                  Start your first course to track progress here.
                </p>
              </div>
            )}

            <Link
              to={`/${uid}/dashboard/courses`}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#111111] py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-neutral-800"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Browse Courses</span>
            </Link>
          </div>
        </div>

        {/* Live Weekly Streak Calendar & Streak Freeze Card */}
        <div className="sw-tactile-card rounded-[24px] border border-black/[0.06] bg-white p-5 lg:col-span-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-extrabold text-[#111111]">
              <Flame className="h-4 w-4 fill-[#FF7A00] text-[#FF7A00]" />
              <span>Streak Calendar ({streak.currentStreak}d)</span>
            </h2>
            <button
              type="button"
              onClick={() => setStreakModalOpen(true)}
              className="inline-flex items-center gap-1 rounded-full bg-[#F4F4F7] px-2.5 py-1 text-[11px] font-bold text-[#111111] hover:bg-black/10"
            >
              <Calendar className="h-3 w-3" />
              <span>Full Month</span>
            </button>
          </div>

          <div className="mt-4 grid grid-cols-7 gap-1.5 text-center text-[11px]">
            {currentWeekDays.map((d) => {
              let cls = 'bg-[#F4F4F7] text-neutral-600';
              if (d.isActive) {
                cls = 'bg-[#FF7A00] text-white font-black shadow-xs';
              } else if (d.isFrozen) {
                cls = 'bg-sky-100 text-sky-800 font-black ring-1 ring-sky-300';
              } else if (d.isToday) {
                cls = 'bg-[#111111] text-white font-black shadow-xs';
              }
              return (
                <button
                  key={d.dateKey}
                  type="button"
                  onClick={() => setStreakModalOpen(true)}
                  title={
                    d.isActive
                      ? `${d.dateKey}: Active (${d.xp} XP)`
                      : d.isFrozen
                        ? `${d.dateKey}: Protected by Streak Freeze`
                        : d.dateKey
                  }
                  className={`rounded-2xl py-2 font-bold transition hover:scale-105 ${cls}`}
                >
                  <div>{d.label}</div>
                  <div className="mt-0.5 text-[10px] opacity-85">{d.dayNum}</div>
                </button>
              );
            })}
          </div>

          <div className="mt-4 space-y-2">
            <button
              type="button"
              onClick={() => setStreakModalOpen(true)}
              className="flex w-full items-center justify-between rounded-2xl bg-sky-50/90 px-3.5 py-2.5 text-xs transition hover:bg-sky-100"
            >
              <span className="inline-flex items-center gap-1.5 font-extrabold text-sky-900">
                <Snowflake className="h-3.5 w-3.5 text-sky-600" />
                Streak Freeze Shield
              </span>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-black text-sky-800 shadow-2xs">
                {streak.streakFreezes}/{streak.maxStreakFreezes} Equipped
              </span>
            </button>
            <button
              type="button"
              onClick={() => setStreakModalOpen(true)}
              className="flex w-full items-center justify-between rounded-2xl bg-[#F8F8FA] px-3.5 py-2.5 text-xs transition hover:bg-[#F1F2F6]"
            >
              <span className="inline-flex items-center gap-1.5 font-bold text-[#111111]">
                <Target className="h-3.5 w-3.5 text-emerald-600" />
                Daily Goal ({streak.dailyGoalTier})
              </span>
              <span className="text-[11px] font-extrabold text-neutral-700">
                {streak.todayXp} / {dailyGoalXp} XP
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Bento Row */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Today's Study Tasks */}
        <div className="sw-tactile-card rounded-[24px] border border-black/[0.06] bg-white p-5 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-[#111111]">Today&apos;s Study Tasks</h2>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-800">
              {completedTasks}/{dailyQuests.length} Done
            </span>
          </div>

          <div className="mt-4 space-y-2.5">
            {dailyQuests.map((task) => (
              <Link
                key={task.id}
                to={`/${uid}/dashboard/practice`}
                className="flex w-full items-center justify-between gap-4 rounded-2xl border border-black/[0.05] bg-[#F8F8FA] p-3.5 text-left transition hover:border-black/15 hover:bg-white"
              >
                <div className="flex items-center gap-3">
                  <CheckCircle2
                    className={`h-5 w-5 shrink-0 ${
                      task.done ? 'fill-emerald-500 text-white' : 'text-neutral-300'
                    }`}
                  />
                  <div>
                    <p
                      className={`text-xs font-bold ${
                        task.done ? 'text-neutral-400 line-through' : 'text-[#111111]'
                      }`}
                    >
                      {task.title}
                    </p>
                    <p className="text-[10px] font-medium text-neutral-500">
                      {task.current} / {task.target}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <div className="h-1.5 w-16 overflow-hidden rounded-full bg-black/[0.08]">
                    <div
                      className="h-full rounded-full bg-[#111111]"
                      style={{ width: `${task.progress}%` }}
                    />
                  </div>
                  <span className="w-8 text-right text-[11px] font-extrabold text-[#111111]">
                    {task.progress}%
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* Highlight Challenge Card — Warm Iridescent Teacher Studio Signature Card */}
        <div className="sw-assistant-card flex flex-col justify-between rounded-[24px] p-5 text-[#111111] lg:col-span-3">
          <div>
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#111111] text-white shadow-sm">
              <Trophy className="h-5 w-5" />
            </span>
            <h3 className="mt-4 text-lg font-black leading-snug">Keep your streak alive</h3>
            <p className="mt-1.5 text-xs font-medium leading-relaxed text-[#111111]/75">
              You are on a {streak.currentStreak}-day streak. Open the calendar to protect it with a
              freeze and set today&apos;s XP goal.
            </p>
          </div>
          <Link
            to={`/${uid}/dashboard/streak`}
            className="mt-5 inline-flex items-center justify-between rounded-full bg-[#111111] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-neutral-800"
          >
            <span>Open Calendar</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Progress Rings */}
        <div className="grid grid-rows-2 gap-3.5 lg:col-span-3">
          <button
            type="button"
            onClick={() => setStreakModalOpen(true)}
            className="sw-tactile-card flex items-center justify-between rounded-[24px] border border-black/[0.06] bg-white p-4 text-left"
          >
            <div>
              <p className="text-[10px] font-extrabold tracking-wider text-neutral-400 uppercase">
                Daily Goal ({streak.dailyGoalTier})
              </p>
              <p className="mt-0.5 text-xl font-black text-[#111111]">
                {streak.todayXp} / {dailyGoalXp} XP
              </p>
              <p className="text-[11px] font-bold text-violet-600">Tap to change goal</p>
            </div>
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-[3px] border-[#111111] bg-[#F4F4F7] text-xs font-black text-[#111111]">
              {dailyPercent}%
            </div>
          </button>

          <div className="sw-tactile-card flex items-center justify-between rounded-[24px] border border-black/[0.06] bg-white p-4">
            <div>
              <p className="text-[10px] font-extrabold tracking-wider text-neutral-400 uppercase">
                Exam Ready
              </p>
              <p className="mt-0.5 text-xl font-black text-[#111111]">68%</p>
              <p className="text-[11px] font-medium text-neutral-500">{targetTrack}</p>
            </div>
            <Link
              to={`/${uid}/dashboard/progress`}
              className="rounded-full bg-[#111111] px-3.5 py-1.5 text-[11px] font-bold text-white shadow-xs hover:bg-neutral-800"
            >
              Details
            </Link>
          </div>
        </div>
      </div>

      {user?.id && (
        <>
          <StreakCalendarModal
            open={streakModalOpen}
            wallet={economyWallet}
            uid={uid}
            onWalletUpdated={applyWallet}
            onClose={() => setStreakModalOpen(false)}
          />
          <HeartsGemShopModal
            open={economyModalOpen}
            mode="shop"
            wallet={economyWallet}
            countdownSeconds={countdownSeconds}
            uid={uid}
            returnToPath={`/${uid}/dashboard`}
            onWalletUpdated={applyWallet}
            onClose={() => setEconomyModalOpen(false)}
          />
        </>
      )}
    </div>
  );
}
