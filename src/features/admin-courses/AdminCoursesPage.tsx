import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  BookOpen,
  FileQuestion,
  FolderTree,
  Globe2,
  Layers,
  Lock,
  Search,
} from 'lucide-react';
import { GeminiIcon as Sparkles } from '@/components/ui/GeminiIcon';
import { env } from '@/config/env';
import type { CountryRecord } from './AdminCountriesPage';

export type CourseSectionMode = 'all' | 'categories' | 'levels';

interface CourseCategoryRecord {
  id: string;
  title: string;
  badgeLabel: string;
  description: string;
  ctaText: string;
  ctaLink?: string;
  accentColor: string;
  countryCode?: string;
  displayOrder?: number;
  status: string;
}

interface SubCategoryRecord {
  id: string;
  title: string;
  badgeLabel: string;
  description: string;
  ctaText: string;
  ctaLink?: string;
  accentColor: string;
}

interface CategoryPageRecord {
  id: string;
  categoryId?: string;
  targetRoute: string;
  welcomeMessage: string;
  heading: string;
  subheading?: string;
  subCategories: SubCategoryRecord[];
  status: string;
}

interface ExamLevelRecord {
  id: string;
  subCategoryId: string;
  subCategoryTitle: string;
  categoryPageRoute: string;
  examPath?: string;
  levelNumber: number;
  levelTitle: string;
  xpReward: number;
  questions: Array<{ id: string; structure: string }>;
  status: string;
}

const COUNTRIES = [
  { code: 'ALL', name: 'All Countries' },
  { code: 'JP', name: 'Japan (JP)' },
  { code: 'KR', name: 'South Korea (KR)' },
  { code: 'DE', name: 'Germany (DE)' },
  { code: 'AU', name: 'Australia (AU)' },
  { code: 'UK', name: 'United Kingdom (UK)' },
  { code: 'CA', name: 'Canada (CA)' },
] as const;

function normalizeRoute(raw?: string): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '/courses';
  const path =
    trimmed.startsWith('http://') || trimmed.startsWith('https://')
      ? new URL(trimmed).pathname
      : trimmed;
  const withSlash = path.startsWith('/') ? path : `/${path}`;
  return withSlash.length > 1 ? withSlash.replace(/\/+$/, '').toLowerCase() : withSlash;
}

export function AdminCoursesPage() {
  const [search, setSearch] = useState('');
  const [countryFilter, setCountryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const { data: adminCountries = [] } = useQuery<CountryRecord[]>({
    queryKey: ['admin-countries'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/countries`);
      if (!res.ok) throw new Error('Failed to load countries');
      return (await res.json()) as CountryRecord[];
    },
  });

  const countryOptions = useMemo(() => {
    if (adminCountries.length === 0) return COUNTRIES;
    return [
      { code: 'ALL', name: 'All Countries' },
      ...adminCountries.map((c) => ({ code: c.code, name: `${c.name} (${c.code})` })),
    ];
  }, [adminCountries]);

  const { data: categories = [], isLoading: loadingCategories } = useQuery<CourseCategoryRecord[]>({
    queryKey: ['admin-course-categories'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/course-categories`);
      if (!res.ok) throw new Error('Failed to load course categories');
      return (await res.json()) as CourseCategoryRecord[];
    },
  });

  const { data: categoryPages = [], isLoading: loadingPages } = useQuery<CategoryPageRecord[]>({
    queryKey: ['admin-category-pages'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/category-pages`);
      if (!res.ok) throw new Error('Failed to load category pages');
      return (await res.json()) as CategoryPageRecord[];
    },
  });

  const { data: examLevels = [], isLoading: loadingExams } = useQuery<ExamLevelRecord[]>({
    queryKey: ['admin-exam-levels'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/exam-levels`);
      if (!res.ok) throw new Error('Failed to load exam levels');
      return (await res.json()) as ExamLevelRecord[];
    },
  });

  const isLoading = loadingCategories || loadingPages || loadingExams;

  const stats = useMemo(() => {
    const totalSubCategories = categoryPages.reduce(
      (sum, page) => sum + (page.subCategories?.length ?? 0),
      0,
    );
    const totalQuestions = examLevels.reduce((sum, lvl) => sum + (lvl.questions?.length ?? 0), 0);
    return {
      categories: categories.length,
      subCategories: totalSubCategories,
      examLevels: examLevels.length,
      questions: totalQuestions,
    };
  }, [categories, categoryPages, examLevels]);

  const filteredCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    return categories.filter((cat) => {
      const country = (cat.countryCode ?? 'JP').toUpperCase();
      const matchCountry = countryFilter === 'ALL' || country === countryFilter;
      const matchStatus = statusFilter === 'ALL' || cat.status === statusFilter;
      if (!matchCountry || !matchStatus) return false;
      if (!q) return true;

      const route = normalizeRoute(cat.ctaLink);
      const page = categoryPages.find(
        (p) => normalizeRoute(p.targetRoute) === route || p.categoryId === cat.id,
      );
      const subMatch = (page?.subCategories ?? []).some(
        (sub) => sub.title.toLowerCase().includes(q) || sub.description.toLowerCase().includes(q),
      );

      return (
        cat.title.toLowerCase().includes(q) ||
        cat.badgeLabel.toLowerCase().includes(q) ||
        cat.description.toLowerCase().includes(q) ||
        route.includes(q) ||
        subMatch
      );
    });
  }, [categories, categoryPages, countryFilter, search, statusFilter]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">All Courses Overview</h1>
          <p className="text-sm text-slate-500">
            Read-only summary of all Course Categories, Sub-Categories, and Exam Levels created in
            the system.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full  -slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-600">
          <Lock className="h-3.5 w-3.5 text-[#000000]" />
          Read-Only View
        </span>
      </div>

      {/* KPI Summary */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl  -slate-200 bg-white p-4 shadow-md shadow-black/5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">Course Categories</span>
            <BookOpen className="h-4 w-4 text-[#000000]" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">{stats.categories}</p>
        </div>

        <div className="rounded-2xl  -slate-200 bg-white p-4 shadow-md shadow-black/5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">Sub-Categories</span>
            <FolderTree className="h-4 w-4 text-[#0B5FFF]" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">{stats.subCategories}</p>
        </div>

        <div className="rounded-2xl  -slate-200 bg-white p-4 shadow-md shadow-black/5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">Exam Levels</span>
            <Layers className="h-4 w-4 text-[#63BF47]" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">{stats.examLevels}</p>
        </div>

        <div className="rounded-2xl  -slate-200 bg-white p-4 shadow-md shadow-black/5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">Total Questions</span>
            <FileQuestion className="h-4 w-4 text-[#F59E0B]" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">{stats.questions}</p>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl  -slate-200 bg-white p-4 shadow-md shadow-black/5">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search categories, routes, or sub-categories..."
            className="h-9 w-full rounded-xl  -slate-200 pr-3 pl-9 text-xs"
          />
        </div>

        <select
          value={countryFilter}
          onChange={(e) => setCountryFilter(e.target.value)}
          className="h-9 rounded-xl  -slate-200 px-3 text-xs font-semibold text-slate-700"
        >
          {countryOptions.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 rounded-xl  -slate-200 px-3 text-xs font-semibold text-slate-700"
        >
          <option value="ALL">All Statuses</option>
          <option value="PUBLISHED">PUBLISHED</option>
          <option value="DRAFT">DRAFT</option>
        </select>
      </div>

      {/* Course Details List */}
      {isLoading ? (
        <div className="rounded-2xl  -slate-200 bg-white p-10 text-center text-xs text-slate-500">
          Loading course details...
        </div>
      ) : filteredCategories.length === 0 ? (
        <div className="rounded-2xl  -dashed -slate-300 bg-white p-10 text-center text-xs text-slate-500">
          No courses found matching your filters.
        </div>
      ) : (
        <div className="space-y-5">
          {filteredCategories.map((cat) => {
            const route = normalizeRoute(cat.ctaLink);
            const page = categoryPages.find(
              (p) => normalizeRoute(p.targetRoute) === route || p.categoryId === cat.id,
            );
            const subs = page?.subCategories ?? [];

            return (
              <div
                key={cat.id}
                className="rounded-2xl  -slate-200 bg-white p-5 shadow-md shadow-black/5 space-y-4"
                style={{ borderTopWidth: '4px', borderTopColor: cat.accentColor || '#000000' }}
              >
                {/* Category Header */}
                <div className="flex flex-wrap items-start justify-between gap-3 -b -slate-100 pb-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-extrabold text-[#11183C]">{cat.title}</h2>
                      <span
                        className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                        style={{
                          backgroundColor: `${cat.accentColor || '#000000'}1A`,
                          color: cat.accentColor || '#000000',
                        }}
                      >
                        {cat.badgeLabel}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
                        <Globe2 className="h-3 w-3" />
                        {(cat.countryCode ?? 'JP').toUpperCase()}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          cat.status === 'PUBLISHED'
                            ? 'bg-emerald-50 text-[#2E7D1B]'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {cat.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">{cat.description}</p>
                    <p className="text-[11px] font-mono text-[#000000]">
                      Target Route: <span className="font-bold">{route}</span>
                    </p>
                  </div>

                  <div className="text-right text-[11px] text-slate-500 space-y-0.5">
                    <div>
                      Sub-Categories:{' '}
                      <span className="font-extrabold text-slate-800">{subs.length}</span>
                    </div>
                    <div>
                      Order:{' '}
                      <span className="font-extrabold text-slate-800">{cat.displayOrder ?? 0}</span>
                    </div>
                  </div>
                </div>

                {/* Page Heading Info */}
                {page && (
                  <div className="rounded-xl bg-[#F6FDE8]  -black/10 px-4 py-3 space-y-1">
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#000000]">
                      <Sparkles className="h-3 w-3" />
                      <span>{page.welcomeMessage || 'Welcome Message'}</span>
                    </div>
                    <p className="text-sm font-extrabold text-[#11183C]">{page.heading}</p>
                    {page.subheading && <p className="text-xs text-slate-500">{page.subheading}</p>}
                  </div>
                )}

                {/* Sub-Categories & Exam Levels */}
                {subs.length === 0 ? (
                  <p className="text-xs italic text-slate-400">
                    No sub-categories configured for this course yet.
                  </p>
                ) : (
                  <div className="grid gap-3 md:grid-cols-2">
                    {subs.map((sub) => {
                      const subLevels = examLevels
                        .filter((lvl) => lvl.subCategoryId === sub.id)
                        .sort((a, b) => a.levelNumber - b.levelNumber);
                      const subExamPath =
                        sub.ctaLink && sub.ctaLink !== '/play/lesson-1'
                          ? sub.ctaLink
                          : `/exam/${sub.id}`;

                      return (
                        <div
                          key={sub.id}
                          className="rounded-xl  -slate-200 bg-slate-50/60 p-4 space-y-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-2">
                                <h3 className="text-sm font-extrabold text-[#11183C]">
                                  {sub.title}
                                </h3>
                                <span
                                  className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                                  style={{
                                    backgroundColor: `${sub.accentColor || '#000000'}1A`,
                                    color: sub.accentColor || '#000000',
                                  }}
                                >
                                  {sub.badgeLabel}
                                </span>
                              </div>
                              <p className="mt-1 text-xs text-slate-500">{sub.description}</p>
                              <p className="mt-1 text-[11px] font-mono text-[#000000]">
                                Exam Path: {subExamPath}
                              </p>
                            </div>
                          </div>

                          {/* Exam Levels inside Sub-Category */}
                          {subLevels.length === 0 ? (
                            <p className="text-[11px] italic text-slate-400">
                              No exam levels created yet.
                            </p>
                          ) : (
                            <div className="space-y-1.5">
                              {subLevels.map((lvl) => (
                                <div
                                  key={lvl.id}
                                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg  -slate-200 bg-white px-3 py-2 text-xs"
                                >
                                  <div>
                                    <span className="font-extrabold text-[#11183C]">
                                      Level {lvl.levelNumber}:
                                    </span>{' '}
                                    <span className="font-semibold text-slate-700">
                                      {lvl.levelTitle}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-2 text-[11px] font-bold">
                                    <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-700">
                                      {lvl.questions?.length ?? 0} Qs
                                    </span>
                                    <span className="rounded bg-[#ADFF2F] px-2 py-0.5 text-[#000000]">
                                      +{lvl.xpReward ?? 15} XP
                                    </span>
                                    <span
                                      className={`rounded px-2 py-0.5 ${
                                        lvl.status === 'PUBLISHED'
                                          ? 'bg-emerald-50 text-[#2E7D1B]'
                                          : 'bg-amber-50 text-amber-700'
                                      }`}
                                    >
                                      {lvl.status}
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
