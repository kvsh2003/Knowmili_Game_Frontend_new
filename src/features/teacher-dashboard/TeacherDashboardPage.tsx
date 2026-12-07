import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  ClipboardCheck,
  FileQuestion,
  Gamepad2,
  GraduationCap,
  LogOut,
  Plus,
  Sparkles,
  Users,
} from 'lucide-react';
import { useAuthStore } from '@/stores/auth.store';

export function TeacherDashboardPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const logout = useAuthStore((s) => s.logout);

  if (!accessToken || !user) {
    return <Navigate to="/login?redirect=%2Fteacher%2Fdashboard" replace />;
  }

  const firstName = (user.displayName ?? 'Teacher').split(' ')[0] || 'Teacher';

  const tools = [
    {
      title: 'Manage Courses',
      desc: 'Create and publish JLPT, JFT, and SSW courses & levels.',
      to: '/admin/courses',
      Icon: GraduationCap,
      accent: 'bg-[#ADFF2F] text-black',
    },
    {
      title: 'Question Bank',
      desc: 'Author MCQ, fill-in-the-blank, listening, and kanji questions.',
      to: '/admin/questions',
      Icon: FileQuestion,
      accent: 'bg-black text-[#ADFF2F]',
    },
    {
      title: 'Game Studio',
      desc: 'Assemble interactive game sequences and lesson steps.',
      to: '/admin/game-studio',
      Icon: Gamepad2,
      accent: 'bg-[#ADFF2F] text-black',
    },
    {
      title: 'Theory Notes',
      desc: 'Write grammar, vocabulary, and kanji explanations.',
      to: '/admin/theory',
      Icon: BookOpen,
      accent: 'bg-black text-[#ADFF2F]',
    },
    {
      title: 'Exam Management',
      desc: 'Configure mock exam templates, timers, and pass rules.',
      to: '/admin/exam-management',
      Icon: ClipboardCheck,
      accent: 'bg-[#ADFF2F] text-black',
    },
    {
      title: 'Students & Progress',
      desc: 'View enrolled students, streaks, and completion rates.',
      to: '/admin/students',
      Icon: Users,
      accent: 'bg-black text-[#ADFF2F]',
    },
  ];

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-black antialiased">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-neutral-200/80 bg-white px-4 py-3.5 sm:px-8">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link to="/" className="flex items-center gap-2.5">
              <img
                src="/images/knowmili-logo.jpg"
                alt="Knowmili"
                className="h-9 w-9 rounded-xl object-cover"
              />
              <span className="text-base font-black tracking-tight text-black">Knowmili</span>
            </Link>
            <span className="rounded-full bg-[#ADFF2F] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-black">
              Teacher Studio
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              to="/admin/courses"
              className="hidden items-center gap-1.5 rounded-full bg-black px-4 py-2 text-xs font-bold text-[#ADFF2F] transition hover:bg-neutral-900 sm:inline-flex"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create Content</span>
            </Link>
            <button
              type="button"
              onClick={() => {
                logout();
                void navigate('/login');
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3.5 py-2 text-xs font-bold text-neutral-700 hover:bg-neutral-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-8">
        <div className="rounded-[28px] border border-neutral-200/80 bg-white p-6 shadow-md shadow-black/5 sm:p-8">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#ADFF2F] px-3 py-1 text-[11px] font-extrabold text-black">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Educator Workspace</span>
          </div>
          <h1 className="mt-3 text-3xl font-black tracking-tight text-black sm:text-4xl">
            Welcome, {firstName}!
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-neutral-600">
            Build interactive Japanese lessons, author exam questions, design game sequences, and
            track student progress from your Teacher Dashboard.
          </p>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tools.map((tool) => {
            const Icon = tool.Icon;
            return (
              <Link
                key={tool.title}
                to={tool.to}
                className="group flex flex-col justify-between rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-md shadow-black/5 transition hover:-translate-y-0.5 hover:border-neutral-300"
              >
                <div>
                  <div
                    className={`flex h-11 w-11 items-center justify-center rounded-xl ${tool.accent}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h2 className="mt-4 text-base font-extrabold text-black">{tool.title}</h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-neutral-600">{tool.desc}</p>
                </div>
                <span className="mt-5 inline-flex items-center text-xs font-bold text-black underline decoration-[#ADFF2F] decoration-2 underline-offset-4">
                  Open {tool.title} →
                </span>
              </Link>
            );
          })}
        </div>
      </main>
    </div>
  );
}
