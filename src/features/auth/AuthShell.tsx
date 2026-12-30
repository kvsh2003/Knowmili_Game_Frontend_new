import type { ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Globe2, GraduationCap, Trophy } from 'lucide-react';
import heroBanner1 from '@/assets/landing/hero-banner-1.jpg';
import skillCard1 from '@/assets/landing/skill-card-1.jpg';
import skillCard2 from '@/assets/landing/skill-card-2.jpg';

interface AuthShellProps {
  mode: 'login' | 'register';
  accountType?: 'STUDENT' | 'TEACHER';
  children: ReactNode;
}

const HIGHLIGHTS = [
  { text: 'Interactive JLPT N5, N4 & JFT-Basic lessons', Icon: GraduationCap, tint: '#FEF08A' },
  { text: 'All configured SSW Skill Test industries', Icon: Trophy, tint: '#BAE6FD' },
  { text: 'Multilingual translations & instant feedback', Icon: Globe2, tint: '#BBF7D0' },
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
    <div className="grid min-h-[calc(100vh-64px)] w-full bg-white lg:h-[calc(100vh-72px)] lg:grid-cols-12 lg:overflow-hidden">
      {/* Left Editorial Brand & Collage Panel (Full Height, No Scroll) */}
      <div className="relative hidden flex-col justify-center gap-6 overflow-hidden border-r border-black/8 bg-white px-8 py-6 text-[#111111] lg:col-span-6 lg:flex xl:px-12">
        <div className="mx-auto w-full max-w-[520px]">
          <span className="inline-flex items-center rounded-full bg-[#111111] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#FDE047]">
            2026 Exam Tracks
          </span>
          <h2 className="mt-2.5 text-3xl font-black leading-[1.1] tracking-tight text-[#111111]">
            Make Your Learning Look More Effortless.
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-neutral-700">
            Study at your own pace with bite-sized theory, audio comprehension, and exam-grade
            mock tests.
          </p>

          {/* Compact 3-Tile Editorial Collage */}
          <div className="mt-4 grid grid-cols-3 gap-2.5">
            <div className="aspect-[4/4.4] overflow-hidden rounded-2xl bg-[#FDBA74] shadow-sm">
              <img
                src={heroBanner1}
                alt="Knowmili learner"
                className="h-full w-full object-cover object-right"
              />
            </div>
            <div className="aspect-[4/4.4] -mt-1.5 overflow-hidden rounded-2xl bg-[#FDE047] shadow-md">
              <img
                src={skillCard2}
                alt="Exam mastery trophy"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="aspect-[4/4.4] overflow-hidden rounded-2xl bg-[#67E8F9] shadow-sm">
              <img
                src={skillCard1}
                alt="Interactive language blocks"
                className="h-full w-full object-cover"
              />
            </div>
          </div>

          <div className="mt-4 space-y-2">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.Icon;
              return (
                <div key={item.text} className="flex items-center gap-3 text-xs font-semibold text-[#111111] xl:text-sm">
                  <div
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#111111]"
                    style={{ backgroundColor: item.tint }}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </div>
                  <span>{item.text}</span>
                </div>
              );
            })}
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 border-t border-black/10 pt-4">
            <div>
              <p className="text-xl font-black text-[#111111]">50,000+</p>
              <p className="text-[11px] font-medium text-neutral-600">Active Learners</p>
            </div>
            <div>
              <p className="text-xl font-black text-[#111111]">85%+</p>
              <p className="text-[11px] font-medium text-neutral-600">Exam Pass Rate</p>
            </div>
          </div>
        </div>
      </div>

      {/* Right Full-Page Form Panel */}
      <div className="flex flex-col justify-center px-5 py-5 sm:px-8 lg:col-span-6 lg:overflow-y-auto lg:px-10">
        <div className="mx-auto w-full max-w-[460px]">
          {/* Tab Switcher */}
          <div className="mb-4 grid grid-cols-2 rounded-full border border-black/10 bg-[#FAFAFA] p-1">
            <Link
              to={`/login${querySuffix}`}
              className={`rounded-full py-2 text-center text-sm font-extrabold transition ${
                mode === 'login'
                  ? 'bg-[#111111] text-white shadow-sm'
                  : 'text-neutral-600 hover:text-[#111111]'
              }`}
            >
              Sign In
            </Link>
            <Link
              to={`/register${querySuffix}`}
              className={`rounded-full py-2 text-center text-sm font-extrabold transition ${
                mode === 'register'
                  ? 'bg-[#111111] text-white shadow-sm'
                  : 'text-neutral-600 hover:text-[#111111]'
              }`}
            >
              Create Account
            </Link>
          </div>

          {children}

          <div className="mt-4 flex items-center justify-center gap-2 text-xs text-neutral-500">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#111111]" />
            <span>Free access to starter lessons • No credit card required</span>
          </div>
        </div>
      </div>
    </div>
  );
}
