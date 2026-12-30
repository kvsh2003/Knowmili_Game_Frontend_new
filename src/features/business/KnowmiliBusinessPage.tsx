import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  BadgeCheck,
  BookOpenCheck,
  Globe2,
  GraduationCap,
  MapPinned,
  PenLine,
  Users,
  Wallet,
} from 'lucide-react';
import { GeminiIcon as Sparkles } from '@/components/ui/GeminiIcon';
import { useAuthStore } from '@/stores/auth.store';
import { ecoFetch } from '@/features/teacher-ecosystem/api/ecosystemClient';
import {
  LecturerCard,
  LecturerDetailModal,
  type SystemLecturerItem,
  type SystemLecturersListResponse,
} from './GlobalLecturersComponents';

const teacherSteps = [
  {
    step: '01',
    title: 'Join as a teacher',
    body: 'Create a Knowmili teacher account and tell us the subject and country you teach.',
  },
  {
    step: '02',
    title: 'Open your lecture room',
    body: 'Students anywhere can find your subject, follow the lessons, and practice with the games already on Knowmili.',
  },
  {
    step: '03',
    title: 'Teach worldwide',
    body: 'One class can reach learners in many countries. You keep the lesson. Knowmili carries it to the student.',
  },
];

const makerSteps = [
  {
    step: '01',
    title: 'Show you are qualified',
    body: 'Teachers, examiners, and subject specialists from any country can apply to build that country’s exam path.',
  },
  {
    step: '02',
    title: 'Add the syllabus',
    body: 'Place the official exam structure on Knowmili: levels, topics, and the questions students should practice.',
  },
  {
    step: '03',
    title: 'Earn as students learn',
    body: 'When learners study the syllabus you published, that work is yours to earn from.',
  },
];

export function KnowmiliBusinessPage() {
  const user = useAuthStore((s) => s.user);
  const [selectedLecturer, setSelectedLecturer] = useState<SystemLecturerItem | null>(null);
  const allTeachersPath = user ? `/${user.id}/all-teachers` : '/all-teachers';

  const { data: lecturersData, isLoading: lecturersLoading } = useQuery({
    queryKey: ['eco-business-lecturers-preview'],
    queryFn: () =>
      ecoFetch<SystemLecturersListResponse>(
        '/teacher-ecosystem/lecturers?limit=6&sort=featured&realOnly=true',
      ),
  });

  const featuredLecturers = (lecturersData?.items ?? [])
    .filter((lecturer) => lecturer.isDemoSeed !== true && !lecturer.professionalTitle.includes('(DEMO)'))
    .slice(0, 6);
  const totalSystemLecturers = lecturersData?.totalSystemLecturers ?? featuredLecturers.length;

  return (
    <div className="bg-[#FAF9F5] pb-16 text-[#111111]">
      <section className="w-full px-3 pt-5 sm:px-5 sm:pt-6">
        <div className="overflow-hidden rounded-[36px] border border-black/6 bg-[#F4F1E8] px-6 py-10 text-[#111111] shadow-sm sm:px-10 sm:py-14">
          <div className="grid items-center gap-10 lg:grid-cols-2">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-[11px] font-extrabold tracking-[0.16em] text-[#111111] shadow-xs">
                <Sparkles className="h-3.5 w-3.5 text-[#4D73FF]" />
                KNOWMILI BUSINESS
              </p>
              <h1 className="mt-5 max-w-xl text-4xl font-black leading-[1.06] tracking-tight sm:text-6xl">
                Teach the world.{' '}
                <span className="inline-block rounded-2xl bg-[#7CE59B] px-3 py-0.5 text-[#111111]">
                  Shape the exam.
                </span>
              </h1>
              <p className="mt-4 max-w-lg text-sm leading-relaxed text-neutral-600 sm:text-base">
                Join Knowmili as a teacher and lecture students worldwide. Or join as a qualified
                syllabus maker, place your country’s exam on Knowmili, and earn when students study
                it.
              </p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <Link
                  to="/register?as=teacher"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#111111] px-6 text-sm font-extrabold text-white transition hover:bg-neutral-800"
                >
                  <span>Join as a teacher</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="#syllabus"
                  className="inline-flex h-12 items-center justify-center rounded-full border border-black/15 bg-white px-6 text-sm font-extrabold text-[#111111] transition hover:border-[#111111]"
                >
                  Build a syllabus
                </a>
              </div>
            </div>
            <div className="grid gap-3.5">
              <div className="rounded-[28px] bg-[#4D73FF] p-6 text-white shadow-sm">
                <GraduationCap className="h-6 w-6 text-white" />
                <p className="mt-4 text-xl font-black">Worldwide lectures</p>
                <p className="mt-1 text-sm font-medium text-white/85">
                  A teacher in one country can reach a student in another, on the same Knowmili
                  course.
                </p>
              </div>
              <div className="rounded-[28px] bg-[#FDE047] p-6 text-[#111111] shadow-sm">
                <PenLine className="h-6 w-6 text-[#111111]" />
                <p className="mt-4 text-xl font-black">Country exam syllabi</p>
                <p className="mt-1 text-sm font-medium text-[#111111]/80">
                  Qualified makers add the real exam path for their country, then earn from it.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="lecturers" className="mt-10 w-full px-3 sm:px-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-extrabold tracking-[0.16em] text-neutral-500">
              GLOBAL EDUCATOR NETWORK
            </p>
            <h2 className="mt-2 text-3xl font-black text-[#111111] sm:text-4xl">
              Our Lecturers Around the World
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-neutral-600">
              Meet active Knowmili lecturers teaching languages, exam preparation, and career skills
              to learners across borders.
            </p>
          </div>

          <Link
            to={allTeachersPath}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-[#111111] px-6 text-xs font-extrabold text-white shadow-sm transition hover:bg-neutral-800"
          >
            View All
            {totalSystemLecturers > 0 ? ` (${totalSystemLecturers})` : ''}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {lecturersLoading ? (
          <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="h-80 animate-pulse rounded-[28px] bg-slate-100" />
            ))}
          </div>
        ) : featuredLecturers.length === 0 ? (
          <div className="mt-6 rounded-[28px] border border-slate-200 bg-white p-8 text-center">
            <p className="text-base font-black text-[#11183C]">
              Our global lecturer roster is opening up
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Be among the first educators in your country to join Knowmili and lecture worldwide.
            </p>
          </div>
        ) : (
          <>
            <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {featuredLecturers.map((lecturer) => (
                <LecturerCard
                  key={lecturer.userId}
                  lecturer={lecturer}
                  onViewDetails={setSelectedLecturer}
                  realDataOnly
                />
              ))}
            </div>

            <div className="mt-8 flex justify-center">
              <Link
                to={allTeachersPath}
                className="inline-flex h-12 items-center gap-2 rounded-full border border-[#111111] bg-white px-8 text-sm font-extrabold text-[#111111] transition hover:bg-[#111111] hover:text-white"
              >
                View All Teachers
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </>
        )}
      </section>

      <section className="mt-8 grid w-full gap-4 px-3 sm:px-5 md:grid-cols-3">
        {[
          { value: 'Any country', label: 'Teach or publish from where you are', bg: '#FF6B3D', dark: true },
          { value: 'Two ways in', label: 'Lecture, or build the exam syllabus', bg: '#72D88E', dark: false },
          { value: 'Students worldwide', label: 'One Knowmili account reaches every learner', bg: '#FDE047', dark: false },
        ].map((item) => (
          <div
            key={item.value}
            className={`rounded-[28px] px-6 py-6 shadow-sm ${item.dark ? 'text-white' : 'text-[#111111]'}`}
            style={{ backgroundColor: item.bg }}
          >
            <p className="text-2xl font-black">{item.value}</p>
            <p className={`mt-1 text-sm font-medium ${item.dark ? 'text-white/85' : 'text-[#111111]/80'}`}>
              {item.label}
            </p>
          </div>
        ))}
      </section>

      <section id="teach" className="mt-12 w-full px-3 sm:px-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-extrabold tracking-[0.16em] text-neutral-500">FOR TEACHERS</p>
            <h2 className="mt-2 text-3xl font-black text-[#111111] sm:text-4xl">
              Lecture students around the world
            </h2>
          </div>
          <Globe2 className="hidden h-10 w-10 text-[#111111] sm:block" />
        </div>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-neutral-600">
          Knowmili gives you the room. You bring the subject. Students join from any country and
          practice your lessons inside the same game-based courses they already use.
        </p>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {teacherSteps.map((item) => (
            <article key={item.step} className="rounded-[28px] border border-black/8 bg-white p-6 shadow-sm">
              <p className="text-xs font-black tracking-[0.16em] text-[#4D73FF]">{item.step}</p>
              <h3 className="mt-3 text-lg font-black text-[#111111]">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-neutral-600">{item.body}</p>
            </article>
          ))}
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {[
            { Icon: Users, title: 'Your class, their country', body: 'Language, school subjects, skills, and exam prep can all be taught to a global class.', bg: '#111111', accent: '#72D88E' },
            { Icon: BookOpenCheck, title: 'Lessons they can replay', body: 'Students keep practicing after the lecture, with levels, questions, and theory already on the course.', bg: '#4D73FF', accent: '#FDE047' },
          ].map((item) => (
            <div
              key={item.title}
              className="flex gap-3.5 rounded-[28px] p-6 text-white shadow-sm"
              style={{ backgroundColor: item.bg }}
            >
              <item.Icon className="mt-0.5 h-5 w-5 shrink-0" style={{ color: item.accent }} />
              <div>
                <p className="font-black">{item.title}</p>
                <p className="mt-1 text-sm text-white/80">{item.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section id="syllabus" className="mt-12 w-full px-3 sm:px-5">
        <div className="rounded-[36px] border border-black/8 bg-white p-6 shadow-sm sm:p-10">
          <span className="inline-block rounded-full bg-[#FDE047] px-3 py-1 text-[11px] font-extrabold tracking-[0.16em] text-[#111111]">
            FOR SYLLABUS MAKERS
          </span>
          <h2 className="mt-3 max-w-2xl text-3xl font-black text-[#111111] sm:text-4xl">
            Put your country’s exam on Knowmili and earn
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-neutral-600">
            If you are qualified to write or teach an exam syllabus, you can join from your country,
            add that syllabus to Knowmili, and earn when students prepare with it.
          </p>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {makerSteps.map((item) => (
              <article key={item.step} className="rounded-[24px] bg-[#F4F1E8] p-5">
                <p className="text-xs font-black tracking-[0.16em] text-[#FF6B3D]">{item.step}</p>
                <h3 className="mt-3 text-lg font-black text-[#111111]">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-neutral-600">{item.body}</p>
              </article>
            ))}
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {[
              { Icon: BadgeCheck, title: 'Qualified makers', body: 'Examiners, teachers, and subject leads who know the real syllabus.' },
              { Icon: MapPinned, title: 'One country, one path', body: 'JLPT, SSW, school exams, and national tests can each live as their own course.' },
              { Icon: Wallet, title: 'Earn from the work', body: 'The syllabus stays yours to earn from as students around the world study it.' },
            ].map((item) => (
              <div key={item.title} className="rounded-[24px] border border-black/8 bg-[#FAF9F5] p-4">
                <item.Icon className="h-5 w-5 text-[#111111]" />
                <p className="mt-3 text-sm font-black text-[#111111]">{item.title}</p>
                <p className="mt-1 text-sm text-neutral-600">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mt-12 w-full px-3 sm:px-5">
        <div className="overflow-hidden rounded-[36px] bg-[#111111] px-6 py-10 text-white sm:px-10">
          <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
            <div>
              <h2 className="text-3xl font-black sm:text-4xl">Ready to join Knowmili?</h2>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-white/75">
                Start a teacher account. Use it to lecture students worldwide, or to publish the
                exam syllabus of your country and earn from it.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row lg:justify-end">
              <Link
                to="/register?as=teacher"
                className="inline-flex h-12 items-center justify-center rounded-full bg-[#72D88E] px-6 text-sm font-extrabold text-[#111111] transition hover:bg-[#5ECF7D]"
              >
                Create a teacher account
              </Link>
              <Link
                to="/courses"
                className="inline-flex h-12 items-center justify-center rounded-full bg-white px-6 text-sm font-extrabold text-[#111111] transition hover:bg-neutral-100"
              >
                See the courses
              </Link>
            </div>
          </div>
        </div>
      </section>

      <LecturerDetailModal
        lecturer={selectedLecturer}
        onClose={() => setSelectedLecturer(null)}
      />
    </div>
  );
}
