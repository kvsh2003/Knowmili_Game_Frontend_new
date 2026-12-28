import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { env } from '@/config/env';
import { formatStudyTime } from '@/features/courses/studyTime';
import { SiteActivityDailyReport } from '@/features/activity/SiteActivityDailyReport';
import type { SiteActivityReport } from '@/features/activity/siteActivity';

interface StudentDetail {
  profile: {
    id: string;
    name: string;
    email: string;
    role: string;
    track: string;
    active: boolean;
    createdAt: string;
  };
  wallet: {
    planId: string;
    hearts: number;
    gems: number;
    diamonds: number;
    streak: number;
    todayXp: number;
    freeQuestions: number;
  };
  courses: Array<{
    subCategoryId: string;
    title: string;
    completedLevels: number;
    totalLevels: number;
    xpEarned: number;
    progressPercent: number;
    courseStartedAt: string;
    courseFinishedAt: string | null;
    courseSpanMs: number;
    activeMs: number;
    todayMs: number;
    days: Array<{ day: string; activeMs: number; visits: number }>;
    levels: Array<{
      levelNumber: number;
      questionCount: number;
      questionsDone: number;
      repracticeCount: number;
    }>;
  }>;
  payments: Array<{ id: string; label: string; amountUsd: number; status: string; createdAt: string }>;
  practice: {
    alphabetSessions: number;
    alphabetXp: number;
    readingSessions: number;
    readingXp: number;
  };
  siteActivity?: SiteActivityReport | null;
}

export function AdminStudentDetailPage() {
  const { userId = '' } = useParams();
  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-student', userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/students/${userId}`, { cache: 'no-store' });
      if (!res.ok) throw new Error('Could not load this user.');
      return (await res.json()) as StudentDetail;
    },
  });

  if (isLoading) return <p className="text-sm font-bold text-slate-500">Loading this user…</p>;
  if (isError || !data) return <p className="text-sm font-bold text-[#EA596F]">This user could not be loaded.</p>;

  const { profile, wallet, courses, payments, practice, siteActivity } = data;

  return (
    <section className="space-y-6">
      <div>
        <Link to="/admin/student-analytics" className="text-xs font-extrabold text-slate-500 hover:text-black">
          ← Student Analytics
        </Link>
        <h1 className="mt-2 text-2xl font-black text-slate-900">{profile.name}</h1>
        <p className="text-sm text-slate-500">
          {profile.email} · {profile.role} · {profile.active ? 'Active' : 'Inactive'}
          {profile.track ? ` · ${profile.track}` : ''}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ['Plan', wallet.planId],
          ['Hearts', String(wallet.hearts)],
          ['Diamonds', String(wallet.diamonds)],
          ['Gems', String(wallet.gems)],
          ['Streak', `${wallet.streak} days`],
          ['Today XP', String(wallet.todayXp)],
          ['Free questions', String(wallet.freeQuestions)],
          ['Joined', profile.createdAt ? new Date(profile.createdAt).toLocaleDateString() : '—'],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl bg-white p-4 shadow-md shadow-black/5">
            <p className="text-[11px] font-extrabold tracking-wide text-slate-400">{label}</p>
            <p className="mt-1 text-lg font-black">{value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl bg-[#11183C] p-4 text-white">
          <p className="text-[11px] font-extrabold text-[#ADFF2F]">ALPHABET PRACTICE</p>
          <p className="mt-1 text-lg font-black">{practice.alphabetSessions} sessions · {practice.alphabetXp} XP</p>
        </div>
        <div className="rounded-2xl bg-[#11183C] p-4 text-white">
          <p className="text-[11px] font-extrabold text-[#ADFF2F]">READING PRACTICE</p>
          <p className="mt-1 text-lg font-black">{practice.readingSessions} sessions · {practice.readingXp} XP</p>
        </div>
      </div>

      <div className="space-y-3">
        <h2 className="text-lg font-black">Daily website report</h2>
        <SiteActivityDailyReport
          report={siteActivity}
          emptyLabel="This user has no website timer activity yet."
        />
      </div>

      <div className="space-y-3">
        <h2 className="text-lg font-black">Courses</h2>
        {courses.length === 0 ? (
          <p className="rounded-2xl bg-white p-5 text-sm text-slate-500">This user has not started a course.</p>
        ) : (
          courses.map((course) => (
            <article key={course.subCategoryId} className="rounded-[28px] bg-white p-5 shadow-md shadow-black/5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg font-black">{course.title}</h3>
                  <p className="text-xs text-slate-500">
                    {course.completedLevels} / {course.totalLevels} levels · {course.progressPercent}% · {course.xpEarned} XP
                  </p>
                </div>
                <span className="rounded-full bg-[#F6FDE8] px-3 py-1 text-xs font-extrabold">
                  {course.courseFinishedAt ? 'Finished' : 'In progress'}
                </span>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-[#58CC02]" style={{ width: `${course.progressPercent}%` }} />
              </div>
              <div className="mt-4 grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
                <p><span className="block text-[11px] font-extrabold text-slate-400">Course time</span><span className="font-mono font-black">{formatStudyTime(course.courseSpanMs)}</span></p>
                <p><span className="block text-[11px] font-extrabold text-slate-400">Time on questions</span><span className="font-mono font-black">{formatStudyTime(course.activeMs)}</span></p>
                <p><span className="block text-[11px] font-extrabold text-slate-400">Today</span><span className="font-mono font-black">{formatStudyTime(course.todayMs)}</span></p>
                <p><span className="block text-[11px] font-extrabold text-slate-400">Started</span><span className="font-bold">{course.courseStartedAt ? new Date(course.courseStartedAt).toLocaleString() : '—'}</span></p>
              </div>
              {(course.levels?.length ?? 0) > 0 && (
                <div className="mt-4 space-y-2">
                  {course.levels.map((level) => (
                    <div key={level.levelNumber} className="rounded-2xl bg-slate-50 px-3 py-2 text-xs">
                      <div className="flex items-center justify-between gap-2 font-extrabold">
                        <span>Level {level.levelNumber}</span>
                        <span>{level.questionsDone}/{level.questionCount || level.questionsDone} questions</span>
                      </div>
                      <p className="mt-1 text-slate-500">
                        {level.repracticeCount > 0
                          ? `Repractice ${level.repracticeCount} time${level.repracticeCount === 1 ? '' : 's'}`
                          : 'No repractice yet'}
                      </p>
                    </div>
                  ))}
                </div>
              )}
              {course.days.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {course.days.map((day) => (
                    <span key={day.day} className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold text-slate-600">
                      {day.day} · {formatStudyTime(day.activeMs)} · {day.visits} visit{day.visits === 1 ? '' : 's'}
                    </span>
                  ))}
                </div>
              )}
            </article>
          ))
        )}
      </div>

      <div className="rounded-[28px] bg-white p-5 shadow-md shadow-black/5">
        <h2 className="text-lg font-black">Payments</h2>
        {payments.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">No payments yet.</p>
        ) : (
          <div className="mt-3 divide-y divide-slate-100">
            {payments.map((payment) => (
              <div key={payment.id} className="flex items-center justify-between py-2 text-sm">
                <div>
                  <p className="font-bold">{payment.label}</p>
                  <p className="text-xs text-slate-400">{payment.status} · {payment.createdAt ? new Date(payment.createdAt).toLocaleString() : ''}</p>
                </div>
                <p className="font-black">${payment.amountUsd.toFixed(2)}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
