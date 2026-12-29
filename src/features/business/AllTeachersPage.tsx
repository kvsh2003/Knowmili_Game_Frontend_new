import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Globe2, RotateCcw, Search, Users } from 'lucide-react';
import { GeminiIcon as Sparkles } from '@/components/ui/GeminiIcon';
import { useAuthStore } from '@/stores/auth.store';
import { ecoFetch } from '@/features/teacher-ecosystem/api/ecosystemClient';
import {
  LecturerCard,
  LecturerDetailModal,
  type SystemLecturerItem,
  type SystemLecturersListResponse,
} from './GlobalLecturersComponents';

export function AllTeachersPage() {
  const user = useAuthStore((s) => s.user);
  const [q, setQ] = useState('');
  const [country, setCountry] = useState('');
  const [courseId, setCourseId] = useState('');
  const [language, setLanguage] = useState('');
  const [sort, setSort] = useState('featured');
  const [page, setPage] = useState(1);
  const [selectedLecturer, setSelectedLecturer] = useState<SystemLecturerItem | null>(null);

  const businessPath = user ? `/${user.id}/knowmili-business` : '/knowmili-business';

  const { data, isLoading } = useQuery({
    queryKey: ['eco-all-system-lecturers', q, country, courseId, language, sort, page],
    queryFn: () => {
      const qs = new URLSearchParams();
      if (q.trim()) qs.set('q', q.trim());
      if (country) qs.set('country', country);
      if (courseId) qs.set('courseId', courseId);
      if (language) qs.set('language', language);
      if (sort) qs.set('sort', sort);
      qs.set('page', String(page));
      qs.set('limit', '24');
      return ecoFetch<SystemLecturersListResponse>(
        `/teacher-ecosystem/lecturers?${qs.toString()}`,
      );
    },
  });

  const lecturers = data?.items ?? [];
  const countries = data?.countries ?? [];
  const courses = data?.enabledCourses ?? [];
  const totalLecturers = data?.totalSystemLecturers ?? lecturers.length;

  const hasFilters = Boolean(q || country || courseId || language || sort !== 'featured');

  const resetFilters = () => {
    setQ('');
    setCountry('');
    setCourseId('');
    setLanguage('');
    setSort('featured');
    setPage(1);
  };

  return (
    <div className="pb-16">
      {/* Top Hero */}
      <section className="mx-auto max-w-6xl px-4 pt-8 sm:px-6 sm:pt-12">
        <Link
          to={businessPath}
          className="mb-5 inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-600 hover:text-[#11183C]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Teach on Knowmili
        </Link>

        <div className="overflow-hidden rounded-[36px] bg-[#11183C] px-6 py-10 text-white shadow-2xl sm:px-10 sm:py-12">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full bg-[#ADFF2F] px-3 py-1 text-[11px] font-extrabold tracking-[0.16em] text-black">
                <Sparkles className="h-3.5 w-3.5" />
                OUR LECTURERS AROUND THE WORLD
              </p>
              <h1 className="mt-4 text-3xl font-black leading-tight sm:text-5xl">All Teachers</h1>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/75 sm:text-base">
                Browse all educators and subject specialists teaching on Knowmili across countries
                and time zones. Inspect any lecturer’s qualifications, courses, availability, and
                teaching packages.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <div className="rounded-2xl bg-white/10 px-4 py-3 backdrop-blur-xs">
                <span className="flex items-center gap-1.5 text-[11px] font-bold text-white/70">
                  <Users className="h-3.5 w-3.5 text-[#ADFF2F]" />
                  Active Lecturers
                </span>
                <p className="mt-1 text-2xl font-black text-white">{totalLecturers}</p>
              </div>
              <div className="rounded-2xl bg-white/10 px-4 py-3 backdrop-blur-xs">
                <span className="flex items-center gap-1.5 text-[11px] font-bold text-white/70">
                  <Globe2 className="h-3.5 w-3.5 text-[#ADFF2F]" />
                  Countries
                </span>
                <p className="mt-1 text-2xl font-black text-white">{countries.length}</p>
              </div>
            </div>
          </div>

          {/* Country Quick Filter Pills */}
          {countries.length > 0 && (
            <div className="mt-7 flex gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => {
                  setCountry('');
                  setPage(1);
                }}
                className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-extrabold transition ${
                  country === ''
                    ? 'bg-[#ADFF2F] text-black'
                    : 'bg-white/10 text-white hover:bg-white/20'
                }`}
              >
                All Countries
              </button>
              {countries.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    setCountry(c);
                    setPage(1);
                  }}
                  className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-extrabold transition ${
                    country === c
                      ? 'bg-[#ADFF2F] text-black'
                      : 'bg-white/10 text-white hover:bg-white/20'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Search & Filter Controls */}
      <section className="mx-auto mt-6 max-w-6xl px-4 sm:px-6">
        <div className="grid gap-3 rounded-[28px] border border-slate-200/80 bg-white p-4 shadow-md shadow-black/5 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search teacher name, country, JLPT, SSW..."
              aria-label="Search teachers"
              className="h-10 w-full rounded-2xl border border-slate-200 bg-slate-50 pr-3 pl-10 text-xs font-bold text-[#11183C] placeholder:text-slate-400 focus:border-[#11183C] focus:bg-white focus:outline-none"
            />
          </div>

          <select
            value={courseId}
            onChange={(e) => {
              setCourseId(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by course"
            className="h-10 rounded-2xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-[#11183C]"
          >
            <option value="">All Courses & Subjects</option>
            {courses.map((c) => (
              <option key={c.courseId} value={c.courseId}>
                {c.title}
              </option>
            ))}
          </select>

          <select
            value={language}
            onChange={(e) => {
              setLanguage(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by language"
            className="h-10 rounded-2xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-[#11183C]"
          >
            <option value="">All Teaching Languages</option>
            <option value="Japanese">Japanese</option>
            <option value="English">English</option>
            <option value="Sinhala">Sinhala</option>
            <option value="Korean">Korean</option>
            <option value="German">German</option>
            <option value="Vietnamese">Vietnamese</option>
          </select>

          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(1);
            }}
            aria-label="Sort teachers"
            className="h-10 rounded-2xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-[#11183C]"
          >
            <option value="featured">Sort: Featured Lecturers</option>
            <option value="rating">Sort: Highest Rated</option>
            <option value="experience">Sort: Most Experienced</option>
            <option value="price_asc">Sort: Lowest Package Price</option>
            <option value="name">Sort: Name (A–Z)</option>
          </select>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 px-1 text-xs font-bold text-slate-500">
          <span>
            Showing <strong className="text-[#11183C]">{lecturers.length}</strong> of{' '}
            <strong className="text-[#11183C]">{data?.total ?? lecturers.length}</strong> teachers
          </span>
          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 font-extrabold text-[#11183C] hover:underline"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset filters
            </button>
          )}
        </div>
      </section>

      {/* Teachers Card Grid */}
      <section className="mx-auto mt-5 max-w-6xl px-4 sm:px-6">
        {isLoading ? (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="h-80 animate-pulse rounded-[28px] bg-slate-100" />
            ))}
          </div>
        ) : lecturers.length === 0 ? (
          <div className="rounded-[32px] border border-slate-200 bg-white p-10 text-center shadow-sm">
            <p className="text-lg font-black text-[#11183C]">No teachers matched your search</p>
            <p className="mt-1 text-xs text-slate-500">
              Try clearing one of your filters to browse all registered Knowmili lecturers.
            </p>
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 rounded-full bg-[#ADFF2F] px-5 py-2.5 text-xs font-extrabold text-black"
              >
                Show All Teachers
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {lecturers.map((lecturer) => (
                <LecturerCard
                  key={lecturer.userId}
                  lecturer={lecturer}
                  onViewDetails={setSelectedLecturer}
                />
              ))}
            </div>

            {data && data.totalPages > 1 && (
              <div className="mt-8 flex items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-extrabold text-[#11183C] disabled:opacity-40"
                >
                  Previous
                </button>
                <span className="text-xs font-extrabold text-slate-600">
                  Page {data.page} of {data.totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= data.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-extrabold text-[#11183C] disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* Join as Teacher Banner */}
      <section className="mx-auto mt-14 max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col items-start justify-between gap-4 rounded-[32px] bg-[#F6FDE8] p-6 sm:flex-row sm:items-center sm:p-8">
          <div>
            <p className="text-lg font-black text-[#11183C]">
              Want to lecture students around the world on Knowmili?
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Create a Knowmili teacher account, complete verification, and publish your courses and
              teaching packages.
            </p>
          </div>
          <Link
            to="/register?as=teacher"
            className="shrink-0 rounded-full bg-[#11183C] px-6 py-3 text-xs font-extrabold text-[#ADFF2F] hover:bg-black"
          >
            Join as a teacher
          </Link>
        </div>
      </section>

      {/* Full Teacher Details Modal */}
      <LecturerDetailModal
        lecturer={selectedLecturer}
        onClose={() => setSelectedLecturer(null)}
      />
    </div>
  );
}
