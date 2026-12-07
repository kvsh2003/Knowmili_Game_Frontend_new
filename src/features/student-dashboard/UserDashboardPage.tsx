import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Bell,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Gamepad2,
  Plus,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { env } from '@/config/env';
import { useAuthStore } from '@/stores/auth.store';

interface StartedCourseItem {
  id: string;
  title: string;
  progressPercent?: number;
  category?: string;
}

interface ProfileData {
  displayName?: string;
  targetTrack?: string;
  dailyGoalXp?: number;
}

export function UserDashboardPage() {
  const user = useAuthStore((state) => state.user);
  const uid = user?.id ?? 'user';
  const firstName = (user?.displayName ?? 'John Doe').split(' ')[0] || 'Learner';

  const [notificationsCleared, setNotificationsCleared] = useState(false);
  const [tasks, setTasks] = useState([
    {
      id: 't1',
      title: 'Complete 10 Kanji flashcards',
      duration: '15 min',
      progress: 90,
      done: false,
    },
    {
      id: 't2',
      title: 'Practice N5 Listening Drill',
      duration: '20 min',
      progress: 50,
      done: false,
    },
    {
      id: 't3',
      title: 'Review Grammar Particles (は / が)',
      duration: '10 min',
      progress: 25,
      done: false,
    },
  ]);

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
      const res = await fetch(`${env.VITE_API_BASE_URL}/courses/started?userId=${uid}`);
      if (!res.ok) return [];
      const data = (await res.json()) as { items?: StartedCourseItem[] } | StartedCourseItem[];
      return Array.isArray(data) ? data : (data.items ?? []);
    },
  });

  const dailyGoalXp = profile?.dailyGoalXp ?? 30;
  const targetTrack = (profile?.targetTrack ?? 'JLPT_N5').replace(/_/g, ' ');
  const completedTasks = tasks.filter((t) => t.done).length;
  const dailyPercent = Math.min(100, Math.round(((completedTasks + 1) / (tasks.length + 1)) * 100));

  const toggleTask = (id: string) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === id ? { ...t, done: !t.done, progress: !t.done ? 100 : t.progress } : t,
      ),
    );
  };

  return (
    <div className="space-y-6">
      {/* Top Row: Greeting + Quick Action Cards */}
      <div className="grid items-center gap-5 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#ADFF2F] px-3 py-1 text-[11px] font-extrabold text-black">
            <Sparkles className="h-3.5 w-3.5" />
            <span>{targetTrack} Track</span>
          </div>
          <h1 className="mt-3 text-3xl font-black leading-tight tracking-tight text-black sm:text-4xl">
            Hi, {firstName}!
            <br />
            What are your plans for today?
          </h1>
          <p className="mt-2 max-w-md text-xs leading-relaxed text-neutral-600 sm:text-sm">
            Stay consistent with your {dailyGoalXp} XP daily goal through bite-sized games, theory
            notes, and mock exams.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:col-span-7">
          <Link
            to={`/${uid}/dashboard/courses`}
            className="flex flex-col items-center justify-center rounded-2xl -2 -dashed -neutral-200 bg-[#F6FDE8] p-4 text-center transition hover:-neutral-300 hover:bg-[#ADFF2F]/30"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-black text-[#ADFF2F]">
              <Plus className="h-5 w-5" />
            </span>
            <span className="mt-2.5 text-xs font-extrabold text-black">New Course</span>
          </Link>

          <Link
            to={`/${uid}/dashboard/guide`}
            className="flex flex-col justify-between rounded-2xl  -neutral-200/70 bg-white p-4 shadow-md shadow-black/5 transition hover:-translate-y-0.5 hover:-neutral-300"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#ADFF2F] text-black">
              <BookOpen className="h-5 w-5" />
            </span>
            <div className="mt-3">
              <p className="text-xs font-extrabold text-black">Study Guide</p>
              <p className="mt-0.5 text-[10px] text-neutral-500">Structured roadmap</p>
            </div>
          </Link>

          <Link
            to={`/${uid}/dashboard/practice`}
            className="flex flex-col justify-between rounded-2xl  -neutral-200/70 bg-white p-4 shadow-md shadow-black/5 transition hover:-translate-y-0.5 hover:-neutral-300"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#ADFF2F] text-black">
              <Gamepad2 className="h-5 w-5" />
            </span>
            <div className="mt-3">
              <p className="text-xs font-extrabold text-black">Play &amp; Learn</p>
              <p className="mt-0.5 text-[10px] text-neutral-500">Interactive drills</p>
            </div>
          </Link>

          <Link
            to={`/${uid}/dashboard/mocks`}
            className="flex flex-col justify-between rounded-2xl  -neutral-200/70 bg-white p-4 shadow-md shadow-black/5 transition hover:-translate-y-0.5 hover:-neutral-300"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-black text-[#ADFF2F]">
              <ClipboardCheck className="h-5 w-5" />
            </span>
            <div className="mt-3">
              <p className="text-xs font-extrabold text-black">Mock Exams</p>
              <p className="mt-0.5 text-[10px] text-neutral-500">Timed practice</p>
            </div>
          </Link>
        </div>
      </div>

      {/* Middle Bento Row */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Notifications */}
        <div className="rounded-2xl  -neutral-200/70 bg-white p-5 shadow-md shadow-black/5 lg:col-span-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-black">Notifications</h2>
            <button
              type="button"
              onClick={() => setNotificationsCleared(true)}
              className="text-[11px] font-bold text-neutral-500 hover:text-black"
            >
              Clear
            </button>
          </div>

          {notificationsCleared ? (
            <div className="mt-6 rounded-xl bg-[#F6FDE8] p-4 text-center text-xs font-semibold text-neutral-600">
              All caught up! No new notifications.
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              <div className="rounded-xl  -[#ADFF2F] bg-[#F6FDE8] p-3.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-black">
                    <Bell className="h-3.5 w-3.5" /> Daily Streak Active
                  </span>
                  <span className="rounded-full bg-black px-2 py-0.5 text-[10px] font-bold text-[#ADFF2F]">
                    23 Days
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-neutral-600">
                  Complete 15 mins of {targetTrack} practice today to keep your streak.
                </p>
              </div>

              <div className="rounded-xl  -neutral-100 bg-neutral-50 p-3.5">
                <p className="text-xs font-bold text-black">New {targetTrack} Mock Available</p>
                <p className="mt-1 text-[11px] text-neutral-500">
                  Test your listening &amp; vocabulary speed with instant feedback.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Active Tracks / Assignments */}
        <div className="rounded-2xl  -neutral-200/70 bg-white p-5 shadow-md shadow-black/5 lg:col-span-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-black">Active Courses</h2>
            <Link
              to={`/${uid}/dashboard/courses`}
              className="text-[11px] font-bold text-neutral-500 hover:text-black"
            >
              View all
            </Link>
          </div>

          <div className="mt-4 space-y-3">
            {startedCourses.length > 0 ? (
              startedCourses.slice(0, 2).map((course) => (
                <div
                  key={course.id}
                  className="flex items-center justify-between rounded-xl  -neutral-100 bg-[#F6FDE8]/70 p-3.5"
                >
                  <div>
                    <p className="text-xs font-extrabold text-black">{course.title}</p>
                    <p className="mt-0.5 text-[11px] text-neutral-500">
                      {course.category ?? targetTrack}
                    </p>
                  </div>
                  <span className="rounded-full bg-[#ADFF2F] px-2.5 py-1 text-[10px] font-extrabold text-black">
                    {course.progressPercent ?? 0}%
                  </span>
                </div>
              ))
            ) : (
              <div className="rounded-xl  -neutral-100 bg-[#F6FDE8]/70 p-4">
                <p className="text-xs font-extrabold text-black">{targetTrack} Foundation</p>
                <p className="mt-1 text-[11px] text-neutral-600">
                  Start your first course to track progress here.
                </p>
              </div>
            )}

            <Link
              to={`/${uid}/dashboard/courses`}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-black py-2.5 text-xs font-bold text-[#ADFF2F] transition hover:bg-neutral-900"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Browse Courses</span>
            </Link>
          </div>
        </div>

        {/* Weekly Study Schedule */}
        <div className="rounded-2xl  -neutral-200/70 bg-white p-5 shadow-md shadow-black/5 lg:col-span-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-black">Study Schedule</h2>
            <Calendar className="h-4 w-4 text-neutral-500" />
          </div>

          <div className="mt-4 grid grid-cols-7 gap-1 text-center text-[11px]">
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
              <div
                key={`${d}-${i}`}
                className={`rounded-xl py-2 font-bold ${
                  i === 4 ? 'bg-[#ADFF2F] text-black' : 'bg-neutral-50 text-neutral-600'
                }`}
              >
                <div>{d}</div>
                <div className="mt-0.5 text-[10px] opacity-75">{14 + i}</div>
              </div>
            ))}
          </div>

          <div className="mt-4 space-y-2.5">
            <div className="flex items-center justify-between rounded-xl bg-neutral-50 px-3 py-2.5 text-xs">
              <span className="font-bold text-black">Kanji &amp; Kana Sprint</span>
              <span className="text-[11px] font-semibold text-neutral-500">15 mins</span>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-neutral-50 px-3 py-2.5 text-xs">
              <span className="font-bold text-black">Listening Mock Drill</span>
              <span className="text-[11px] font-semibold text-neutral-500">20 mins</span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Bento Row */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Today's Study Tasks */}
        <div className="rounded-2xl  -neutral-200/70 bg-white p-5 shadow-md shadow-black/5 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-black">Today&apos;s Study Tasks</h2>
            <span className="rounded-full bg-[#F6FDE8] px-2.5 py-0.5 text-[11px] font-bold text-black">
              {completedTasks}/{tasks.length} Done
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {tasks.map((task) => (
              <button
                key={task.id}
                type="button"
                onClick={() => toggleTask(task.id)}
                className="flex w-full items-center justify-between gap-4 rounded-xl  -neutral-100 bg-neutral-50/70 p-3 text-left transition hover:-neutral-200"
              >
                <div className="flex items-center gap-3">
                  <CheckCircle2
                    className={`h-5 w-5 shrink-0 ${
                      task.done ? 'text-black fill-[#ADFF2F]' : 'text-neutral-300'
                    }`}
                  />
                  <div>
                    <p
                      className={`text-xs font-bold ${
                        task.done ? 'text-neutral-400 line-through' : 'text-black'
                      }`}
                    >
                      {task.title}
                    </p>
                    <p className="text-[10px] text-neutral-500">Duration: {task.duration}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className="h-1.5 w-16 overflow-hidden rounded-full bg-neutral-200">
                    <div
                      className="h-full rounded-full bg-[#ADFF2F]"
                      style={{ width: `${task.progress}%` }}
                    />
                  </div>
                  <span className="w-8 text-right text-[11px] font-extrabold text-black">
                    {task.progress}%
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Highlight Challenge Card (Reference-Inspired) */}
        <div className="flex flex-col justify-between rounded-2xl bg-[#ADFF2F] p-5 text-black shadow-md shadow-black/5 lg:col-span-3">
          <div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-black text-[#ADFF2F]">
              <Trophy className="h-5 w-5" />
            </span>
            <h3 className="mt-4 text-lg font-black leading-snug">Ready for Mock Exam?</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-neutral-800">
              Test your {targetTrack} readiness with timed exam simulations and instant scoring.
            </p>
          </div>
          <Link
            to={`/${uid}/dashboard/mocks`}
            className="mt-5 inline-flex items-center justify-center gap-1.5 rounded-full bg-black px-4 py-2.5 text-xs font-bold text-[#ADFF2F] transition hover:bg-neutral-900"
          >
            <span>Start Mock</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Progress Rings */}
        <div className="grid grid-rows-2 gap-3 lg:col-span-3">
          <div className="flex items-center justify-between rounded-2xl  -neutral-200/70 bg-white p-4 shadow-md shadow-black/5">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                Daily Goal
              </p>
              <p className="mt-0.5 text-xl font-black text-black">{dailyPercent}%</p>
              <p className="text-[11px] text-neutral-500">{dailyGoalXp} XP target</p>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-full -4 -[#ADFF2F] bg-[#F6FDE8] text-xs font-black text-black">
              {dailyPercent}%
            </div>
          </div>

          <div className="flex items-center justify-between rounded-2xl  -neutral-200/70 bg-white p-4 shadow-md shadow-black/5">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                Exam Ready
              </p>
              <p className="mt-0.5 text-xl font-black text-black">68%</p>
              <p className="text-[11px] text-neutral-500">{targetTrack}</p>
            </div>
            <Link
              to={`/${uid}/dashboard/progress`}
              className="rounded-full bg-black px-3 py-1.5 text-[11px] font-bold text-[#ADFF2F]"
            >
              Details
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
