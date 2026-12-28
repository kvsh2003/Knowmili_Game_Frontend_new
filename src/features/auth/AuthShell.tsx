import type { ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Globe2, GraduationCap, Trophy } from 'lucide-react';

interface AuthShellProps {
  mode: 'login' | 'register';
  accountType?: 'STUDENT' | 'TEACHER';
  children: ReactNode;
}

const HIGHLIGHTS = [
  { text: 'Interactive JLPT N5, N4 & JFT-Basic lessons', Icon: GraduationCap },
  { text: 'All configured SSW Skill Test industries', Icon: Trophy },
  { text: 'Multilingual translations & instant feedback', Icon: Globe2 },
] as const;

export function AuthShell({ mode, accountType, children }: AuthShellProps) {
  const [searchParams] = useSearchParams();
  const nextParams = new URLSearchParams(searchParams);
  if (accountType === 'TEACHER') {
    nextParams.set('as', 'teacher');
  } else if (accountType === 'STUDENT' && nextParams.get('as') === 'teacher') {
    nextParams.delete('as');
  }
  const querySuffix = nextParams.toString() ? `?${nextParams.toString()}` : '';

  return (
    <div className="relative flex min-h-[calc(100vh-76px)] items-stretch justify-center overflow-hidden bg-[#F6FDE8] px-2 py-2 sm:px-4 sm:py-3">
      <div className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-[#ADFF2F]/25 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 -bottom-24 h-80 w-80 rounded-full bg-[#ADFF2F]/20 blur-3xl" />

      <div className="relative grid w-full max-w-[1520px] overflow-hidden rounded-[28px]  -[#ADFF2F]/40 bg-white shadow-2xl shadow-black/10 lg:grid-cols-12">
        {/* Left Brand & Animated Mascot Panel (hidden on mobile) */}
        <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-[#ADFF2F] via-[#C8FF6B] to-[#E9FFB8] p-8 text-black sm:p-10 lg:col-span-5 lg:flex">
          <div className="pointer-events-none absolute -right-12 -bottom-12 h-56 w-56 rounded-full bg-white/40 blur-2xl" />

          <div className="relative z-10">
            <h2 className="text-3xl font-extrabold leading-snug text-black">
              Your Path to Japanese Fluency &amp; SSW Certification.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-neutral-800">
              Study at your own pace with bite-sized theory, audio comprehension, and exam-grade
              mock tests.
            </p>

            {/* Animated Mascot GIF */}
            <div className="mt-5 flex justify-center">
              <img
                src="/images_hero/Green Dog Waving Animation.gif"
                alt="Knowmili Mascot"
                className="h-44 w-auto object-contain drop-shadow-[0_18px_24px_rgba(0,0,0,0.18)]"
              />
            </div>

            <div className="mt-4 space-y-3">
              {HIGHLIGHTS.map((item) => {
                const Icon = item.Icon;
                return (
                  <div key={item.text} className="flex items-center gap-3 text-sm text-black">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-black text-[#ADFF2F]">
                      <Icon className="h-4 w-4" />
                    </div>
                    <span className="font-semibold">{item.text}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="relative mt-10 grid grid-cols-2 gap-3 -t -black/15 pt-6">
            <div>
              <p className="text-xl font-extrabold text-black">50,000+</p>
              <p className="text-xs font-medium text-neutral-700">Active Learners</p>
            </div>
            <div>
              <p className="text-xl font-extrabold text-black">85%+</p>
              <p className="text-xs font-medium text-neutral-700">Exam Pass Rate</p>
            </div>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="p-7 sm:p-10 lg:col-span-7">
          {/* Tab Switcher */}
          <div className="mb-7 grid grid-cols-2 rounded-xl bg-[#F6FDE8] p-1">
            <Link
              to={`/login${querySuffix}`}
              className={`rounded-lg py-2 text-center text-sm font-bold transition ${
                mode === 'login'
                  ? 'bg-black text-[#ADFF2F] shadow-md shadow-black/5'
                  : 'text-neutral-600 hover:text-black'
              }`}
            >
              Sign In
            </Link>
            <Link
              to={`/register${querySuffix}`}
              className={`rounded-lg py-2 text-center text-sm font-bold transition ${
                mode === 'register'
                  ? 'bg-black text-[#ADFF2F] shadow-md shadow-black/5'
                  : 'text-neutral-600 hover:text-black'
              }`}
            >
              Create Account
            </Link>
          </div>

          {children}

          <div className="mt-6 flex items-center justify-center gap-2 text-xs text-[#5A6282]">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
            <span>Free access to starter lessons • No credit card required</span>
          </div>
        </div>
      </div>
    </div>
  );
}
