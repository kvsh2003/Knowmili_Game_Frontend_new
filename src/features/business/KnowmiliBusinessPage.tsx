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
    <div className="pb-16">
      <section className="mx-auto max-w-6xl px-4 pt-10 sm:px-6 sm:pt-16">
        <div className="overflow-hidden rounded-[36px] bg-[#11183C] px-6 py-10 text-white shadow-2xl sm:px-10 sm:py-14">
          <div className="grid items-center gap-10 lg:grid-cols-2">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full bg-[#ADFF2F] px-3 py-1 text-[11px] font-extrabold tracking-[0.16em] text-black">
                <Sparkles className="h-3.5 w-3.5" />
                KNOWMILI BUSINESS
              </p>
              <h1 className="mt-5 max-w-xl text-4xl font-black leading-[1.05] sm:text-6xl">
                Teach the world. Shape the exam.
              </h1>
              <p className="mt-4 max-w-lg text-sm leading-relaxed text-white/75 sm:text-base">
                Join Knowmili as a teacher and lecture students worldwide. Or join as a qualified
                syllabus maker, place your country’s exam on Knowmili, and earn when students study it.
              </p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <Link
                  to="/register?as=teacher"
                  className="inline-flex h-12 items-center justify-center rounded-full bg-[#ADFF2F] px-6 text-sm font-extrabold text-black"
                >
                  Join as a teacher
                </Link>
                <a
                  href="#syllabus"
                  className="inline-flex h-12 items-center justify-center rounded-full bg-white/10 px-6 text-sm font-extrabold text-white"
                >
                  Build a syllabus
                </a>
              </div>
            </div>
            <div className="grid gap-3">
              <div className="rounded-[28px] bg-[#ADFF2F] p-5 text-black">
                <GraduationCap className="h-6 w-6" />
                <p className="mt-4 text-lg font-black">Worldwide lectures</p>
                <p className="mt-1 text-sm font-medium text-black/70">
                  A teacher in one country can reach a student in another, on the same Knowmili course.
                </p>
              </div>
              <div className="rounded-[28px] bg-white p-5 text-[#11183C]">
                <PenLine className="h-6 w-6" />
                <p className="mt-4 text-lg font-black">Country exam syllabi</p>
                <p className="mt-1 text-sm font-medium text-slate-500">
                  Qualified makers add the real exam path for their country, then earn from it.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="lecturers" className="mx-auto mt-10 max-w-6xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-extrabold tracking-[0.16em] text-slate-500">
              GLOBAL EDUCATOR NETWORK
            </p>
            <h2 className="mt-2 text-3xl font-black text-[#11183C] sm:text-4xl">
              Our Lecturers Around the World
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
              Meet active Knowmili lecturers teaching languages, exam preparation, and career skills
              to learners across borders.
            </p>
          </div>

          <Link
            to={allTeachersPath}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-[#11183C] px-6 text-xs font-extrabold text-[#ADFF2F] shadow-sm transition hover:bg-black"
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
                className="inline-flex h-12 items-center gap-2 rounded-full border-2 border-[#11183C] bg-white px-8 text-sm font-extrabold text-[#11183C] transition hover:bg-[#11183C] hover:text-[#ADFF2F]"
              >
                View All Teachers
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </>
        )}
      </section>

      <section className="mx-auto mt-8 grid max-w-6xl gap-4 px-4 sm:px-6 md:grid-cols-3">
        {[
          { value: 'Any country', label: 'Teach or publish from where you are' },
          { value: 'Two ways in', label: 'Lecture, or build the exam syllabus' },
          { value: 'Students worldwide', label: 'One Knowmili account reaches every learner' },
        ].map((item) => (
          <div key={item.value} className="rounded-[28px] bg-white px-5 py-5 shadow-md shadow-black/5">
            <p className="text-lg font-black text-[#11183C]">{item.value}</p>
            <p className="mt-1 text-sm text-slate-500">{item.label}</p>
          </div>
        ))}
      </section>

      <section id="teach" className="mx-auto mt-14 max-w-6xl px-4 sm:px-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-extrabold tracking-[0.16em] text-slate-500">FOR TEACHERS</p>
            <h2 className="mt-2 text-3xl font-black text-[#11183C] sm:text-4xl">
              Lecture students around the world
            </h2>
          </div>
          <Globe2 className="hidden h-10 w-10 text-[#11183C] sm:block" />
        </div>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600">
          Knowmili gives you the room. You bring the subject. Students join from any country and
          practice your lessons inside the same game-based courses they already use.
        </p>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {teacherSteps.map((item) => (
            <article key={item.step} className="rounded-[28px] bg-white p-5 shadow-md shadow-black/5">
              <p className="text-xs font-black tracking-[0.16em] text-[#7CB518]">{item.step}</p>
              <h3 className="mt-3 text-lg font-black text-[#11183C]">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-500">{item.body}</p>
            </article>
          ))}
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {[
            { Icon: Users, title: 'Your class, their country', body: 'Language, school subjects, skills, and exam prep can all be taught to a global class.' },
            { Icon: BookOpenCheck, title: 'Lessons they can replay', body: 'Students keep practicing after the lecture, with levels, questions, and theory already on the course.' },
          ].map((item) => (
            <div key={item.title} className="flex gap-3 rounded-[28px] bg-[#11183C] p-5 text-white">
              <item.Icon className="mt-0.5 h-5 w-5 shrink-0 text-[#ADFF2F]" />
              <div>
                <p className="font-black">{item.title}</p>
                <p className="mt-1 text-sm text-white/70">{item.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section id="syllabus" className="mx-auto mt-16 max-w-6xl px-4 sm:px-6">
        <div className="rounded-[36px] bg-white p-6 shadow-md shadow-black/5 sm:p-10">
          <p className="text-xs font-extrabold tracking-[0.16em] text-slate-500">FOR SYLLABUS MAKERS</p>
          <h2 className="mt-2 max-w-2xl text-3xl font-black text-[#11183C] sm:text-4xl">
            Put your country’s exam on Knowmili and earn
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600">
            If you are qualified to write or teach an exam syllabus, you can join from your country,
            add that syllabus to Knowmili, and earn when students prepare with it.
          </p>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {makerSteps.map((item) => (
              <article key={item.step} className="rounded-[24px] bg-[#F6FDE8] p-5">
                <p className="text-xs font-black tracking-[0.16em] text-[#11183C]">{item.step}</p>
                <h3 className="mt-3 text-lg font-black">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.body}</p>
              </article>
            ))}
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {[
              { Icon: BadgeCheck, title: 'Qualified makers', body: 'Examiners, teachers, and subject leads who know the real syllabus.' },
              { Icon: MapPinned, title: 'One country, one path', body: 'JLPT, SSW, school exams, and national tests can each live as their own course.' },
              { Icon: Wallet, title: 'Earn from the work', body: 'The syllabus stays yours to earn from as students around the world study it.' },
            ].map((item) => (
              <div key={item.title} className="rounded-[24px] border border-slate-100 p-4">
                <item.Icon className="h-5 w-5 text-[#11183C]" />
                <p className="mt-3 text-sm font-black">{item.title}</p>
                <p className="mt-1 text-sm text-slate-500">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto mt-16 max-w-6xl px-4 sm:px-6">
        <div className="overflow-hidden rounded-[36px] bg-black px-6 py-10 text-white sm:px-10">
          <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
            <div>
              <h2 className="text-3xl font-black sm:text-4xl">Ready to join Knowmili?</h2>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-white/70">
                Start a teacher account. Use it to lecture students worldwide, or to publish the
                exam syllabus of your country and earn from it.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row lg:justify-end">
              <Link
                to="/register?as=teacher"
                className="inline-flex h-12 items-center justify-center rounded-full bg-[#ADFF2F] px-6 text-sm font-extrabold text-black"
              >
                Create a teacher account
              </Link>
              <Link
                to="/courses"
                className="inline-flex h-12 items-center justify-center rounded-full bg-white px-6 text-sm font-extrabold text-black"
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
