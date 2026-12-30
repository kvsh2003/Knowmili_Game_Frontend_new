import { useMemo, useState } from 'react';
import { CountryGlobeSelector } from './CountryGlobeSelector';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, BookOpen, Compass, Gamepad2 } from 'lucide-react';
import { GeminiIcon as Sparkles } from '@/components/ui/GeminiIcon';
import { env } from '@/config/env';
import '@/styles/studioWorkspaceTheme.css';
import { CourseBookmarkButton } from '@/features/courses/CourseBookmarkButton';
import { PlacementAd } from '@/features/marketing/marketingShared';
import { useAuthStore } from '@/stores/auth.store';

interface PublicCourse {
  id: string;
  countryCode: string;
  code: string;
  slug: string;
  englishName: string;
  japaneseName?: string;
  shortDescription?: string;
  category: string;
  level: string;
  displayOrder: number;
  status: string;
}

interface PublicCategoryCard {
  id: string;
  title: string;
  badgeLabel: string;
  description: string;
  ctaText: string;
  ctaLink: string;
  accentColor: string;
  countryCode: string;
  displayOrder: number;
  status: string;
}

interface PublicCountry {
  id: string;
  code: string;
  name: string;
  nativeName: string;
  tagline: string;
  flagEmoji?: string;
  accentColor?: string;
  isLocked: boolean;
  status: string;
  displayOrder: number;
}

const DEFAULT_COUNTRIES: PublicCountry[] = [
  {
    id: 'default-jp',
    code: 'JP',
    name: 'Japan',
    nativeName: '日本',
    tagline: 'JLPT, JFT-Basic & SSW Skill Tests',
    isLocked: false,
    status: 'PUBLISHED',
    displayOrder: 1,
  },
  {
    id: 'default-kr',
    code: 'KR',
    name: 'South Korea',
    nativeName: '대한민국',
    tagline: 'EPS-TOPIK & Korean Language',
    isLocked: true,
    status: 'PUBLISHED',
    displayOrder: 2,
  },
  {
    id: 'default-de',
    code: 'DE',
    name: 'Germany',
    nativeName: 'Deutschland',
    tagline: 'Goethe A1–B2 & Ausbildung Prep',
    isLocked: true,
    status: 'PUBLISHED',
    displayOrder: 3,
  },
  {
    id: 'default-au',
    code: 'AU',
    name: 'Australia',
    nativeName: 'Australia',
    tagline: 'IELTS, PTE & Skilled Migration',
    isLocked: true,
    status: 'PUBLISHED',
    displayOrder: 4,
  },
  {
    id: 'default-uk',
    code: 'UK',
    name: 'United Kingdom',
    nativeName: 'United Kingdom',
    tagline: 'UKVI English & Care Visa Prep',
    isLocked: true,
    status: 'PUBLISHED',
    displayOrder: 5,
  },
  {
    id: 'default-ca',
    code: 'CA',
    name: 'Canada',
    nativeName: 'Canada',
    tagline: 'CELPIP, IELTS & French TEF',
    isLocked: true,
    status: 'PUBLISHED',
    displayOrder: 6,
  },
];

export function CoursesPage() {
  const user = useAuthStore((s) => s.user);
  const [selectedCountry, setSelectedCountry] = useState<string | null>(null);

  const { data: countries = DEFAULT_COUNTRIES } = useQuery<PublicCountry[]>({
    queryKey: ['public-catalog-countries'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/countries`);
      if (!res.ok) throw new Error('Failed to load countries');
      return (await res.json()) as PublicCountry[];
    },
    placeholderData: DEFAULT_COUNTRIES,
  });

  const { data: courses = [], isLoading: loadingCourses } = useQuery<PublicCourse[]>({
    queryKey: ['public-catalog-courses'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/courses`);
      if (!res.ok) throw new Error('Failed to load published courses');
      return (await res.json()) as PublicCourse[];
    },
  });

  const { data: categoryCards = [], isLoading: loadingCategories } = useQuery<PublicCategoryCard[]>(
    {
      queryKey: ['public-catalog-course-categories'],
      queryFn: async () => {
        const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/course-categories`);
        if (!res.ok) throw new Error('Failed to load published course categories');
        return (await res.json()) as PublicCategoryCard[];
      },
    },
  );

  const isLoading = loadingCourses || loadingCategories;
  const activeCountryCode = useMemo(() => {
    const orderedCountries = [...countries].sort(
      (a, b) => (a.displayOrder ?? 999) - (b.displayOrder ?? 999),
    );
    if (selectedCountry) {
      const match = orderedCountries.find((c) => c.code === selectedCountry && !c.isLocked);
      if (match) return match.code;
    }
    const countFor = (code: string) =>
      courses.filter((c) => (c.countryCode || 'JP').toUpperCase() === code.toUpperCase()).length +
      categoryCards.filter((c) => (c.countryCode || 'JP').toUpperCase() === code.toUpperCase())
        .length;
    const firstOpenWithContent = orderedCountries.find(
      (c) => !c.isLocked && countFor(c.code) > 0,
    );
    if (firstOpenWithContent) return firstOpenWithContent.code;
    const firstOpen = orderedCountries.find((c) => !c.isLocked);
    return firstOpen?.code ?? selectedCountry ?? 'JP';
  }, [countries, selectedCountry, courses, categoryCards]);

  const countryCategories = categoryCards.filter(
    (c) => (c.countryCode || 'JP').toUpperCase() === activeCountryCode,
  );
  const countryCourses = courses.filter(
    (c) => (c.countryCode || 'JP').toUpperCase() === activeCountryCode,
  );
  const hasItems = countryCategories.length > 0 || countryCourses.length > 0;

  const handleShellPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = (e.target as HTMLElement | null)?.closest?.(
      '.sw-tactile-card',
    ) as HTMLElement | null;
    if (!target) return;
    const rect = target.getBoundingClientRect();
    target.style.setProperty('--sw-mx', `${e.clientX - rect.left}px`);
    target.style.setProperty('--sw-my', `${e.clientY - rect.top}px`);
  };

  return (
    <div
      onPointerMove={handleShellPointerMove}
      className="studio-workspace-shell min-h-screen bg-[#F1F2F6] pb-20 text-[#111111]"
    >
      {/* Hero Stage: Global Passport & 3D Orbital Flight-Globe */}
      <section className="w-full px-3 pt-4 pb-4 sm:px-6">
        <div className="relative overflow-hidden rounded-[34px] border border-black/[0.06] bg-gradient-to-br from-[#FFFFFF] via-[#F8F9FE] to-[#F2F0FF] px-6 py-8 shadow-[0_18px_48px_rgba(17,17,17,0.06)] sm:px-10 sm:py-11">
          {/* Subtle decorative studio glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-violet-200/35 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 left-1/4 h-72 w-72 rounded-full bg-emerald-200/25 blur-3xl"
          />

          <div className="relative z-10">
            <CountryGlobeSelector
              countries={countries.map((country) => ({
                code: country.code,
                name: country.name,
                nativeName: country.nativeName,
                tagline: country.tagline,
                flagEmoji: country.flagEmoji,
                isLocked: country.isLocked,
                publishedCount:
                  courses.filter((c) => (c.countryCode || 'JP').toUpperCase() === country.code)
                    .length +
                  categoryCards.filter(
                    (c) => (c.countryCode || 'JP').toUpperCase() === country.code,
                  ).length,
              }))}
              activeCountryCode={activeCountryCode}
              onSelectCountry={(code) => setSelectedCountry(code)}
            />
          </div>
        </div>
      </section>

      <div className="w-full px-3 pt-2 sm:px-6">
        <PlacementAd placement="courses" />
      </div>

      <div className="w-full space-y-12 px-3 pt-5 sm:px-6">
        {/* Section 1: Learners Top Favourites */}
        <section>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-100/90 px-3.5 py-1 text-[11px] font-extrabold tracking-wider text-violet-800 uppercase">
                <Compass className="h-3.5 w-3.5 text-violet-600" />
                {activeCountryCode} • Practice Tracks
              </span>
              <h2 className="mt-2.5 text-2xl font-black tracking-tight text-[#111111] sm:text-3xl">
                Learners Top Favourites
              </h2>
            </div>
            <span className="rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-neutral-500 shadow-2xs">
              {countryCategories.length + countryCourses.length} available track
              {countryCategories.length + countryCourses.length === 1 ? '' : 's'}
            </span>
          </div>

          {isLoading ? (
            <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="h-52 animate-pulse rounded-[26px] border border-black/[0.05] bg-white p-6"
                />
              ))}
            </div>
          ) : !hasItems ? (
            <div className="sw-tactile-card mt-5 rounded-[28px] border border-dashed border-black/15 bg-white p-10 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-50 text-violet-600">
                <BookOpen className="h-6 w-6" />
              </div>
              <h3 className="mt-3 text-lg font-black text-[#111111]">
                No Published Courses for {activeCountryCode} Yet
              </h3>
              <p className="mt-1 text-xs font-medium text-neutral-500">
                Cards added and published in Admin Course Categories or Course Management will
                appear here automatically.
              </p>
            </div>
          ) : (
            <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {/* Real Category Cards from Admin Course Categories */}
              {countryCategories.map((card) => (
                <div
                  key={card.id}
                  className="sw-tactile-card flex flex-col justify-between overflow-hidden rounded-[26px] border border-black/[0.06] bg-white p-6"
                >
                  <div>
                    <div
                      className="mb-4 h-1.5 w-14 rounded-full"
                      style={{ backgroundColor: card.accentColor || '#111111' }}
                    />
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-lg font-black tracking-tight text-[#111111]">
                        {card.title}
                      </h3>
                      <div className="flex shrink-0 flex-col items-end gap-2">
                        <span
                          className="rounded-full px-3 py-1 text-[11px] font-extrabold"
                          style={{
                            backgroundColor: `${card.accentColor || '#7C3AED'}1A`,
                            color: card.accentColor || '#7C3AED',
                          }}
                        >
                          {card.badgeLabel}
                        </span>
                        <CourseBookmarkButton
                          courseId={card.id}
                          kind="category"
                          title={card.title}
                          description={card.description}
                          path={(() => {
                            const rawRoute = card.ctaLink || '/courses';
                            const normalized = rawRoute.startsWith('/') ? rawRoute : `/${rawRoute}`;
                            return user ? `/${user.id}${normalized}` : normalized;
                          })()}
                        />
                      </div>
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-neutral-500">
                      {card.description}
                    </p>
                  </div>

                  <div className="mt-6 pt-2">
                    <Link
                      to={(() => {
                        const rawRoute = card.ctaLink || '/courses';
                        const normalized = rawRoute.startsWith('/') ? rawRoute : `/${rawRoute}`;
                        if (!user) {
                          return `/login?redirect=${encodeURIComponent(normalized)}`;
                        }
                        return normalized.startsWith(`/${user.id}/`)
                          ? normalized
                          : `/${user.id}${normalized}`;
                      })()}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#111111] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-neutral-800"
                    >
                      <span>{card.ctaText}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              ))}

              {/* Real Courses from Admin All Courses */}
              {countryCourses.map((course) => (
                <div
                  key={course.id}
                  className="sw-tactile-card flex flex-col justify-between rounded-[26px] border border-black/[0.06] bg-white p-6"
                >
                  <div>
                    <div className="mb-4 h-1.5 w-14 rounded-full bg-[#111111]" />
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-lg font-black tracking-tight text-[#111111]">
                        {course.englishName}
                      </h3>
                      <div className="flex shrink-0 flex-col items-end gap-2">
                        <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-extrabold text-emerald-700">
                          {course.level}
                        </span>
                        <CourseBookmarkButton
                          courseId={course.id}
                          kind="course"
                          title={course.englishName}
                          description={course.shortDescription}
                          path={`/play/${course.slug}`}
                        />
                      </div>
                    </div>
                    {course.japaneseName && (
                      <p className="mt-1 text-xs font-bold text-neutral-400">
                        {course.japaneseName}
                      </p>
                    )}
                    {course.shortDescription && (
                      <p className="mt-2.5 text-sm leading-relaxed text-neutral-500">
                        {course.shortDescription}
                      </p>
                    )}
                  </div>
                  <div className="mt-6 pt-2">
                    <Link
                      to={`/play/${course.slug}`}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#111111] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-neutral-800"
                    >
                      <span>Start {course.level}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Section 2: Learn with Knowmili */}
        <section>
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-100 px-3.5 py-1 text-[11px] font-extrabold tracking-wider text-sky-800 uppercase">
              <Sparkles className="h-3.5 w-3.5 text-sky-600" />
              Interactive Guided Study
            </span>
            <h2 className="mt-2.5 text-2xl font-black tracking-tight text-[#111111] sm:text-3xl">
              Learn with Knowmili
            </h2>
            <p className="mt-1 text-sm font-medium text-neutral-500">
              Combine bite-sized theory, native-language explanations, and game-based practice in
              every course.
            </p>
          </div>

          <div className="mt-5 grid gap-5 md:grid-cols-3">
            <Link
              to="/theory"
              className="sw-tactile-card group flex flex-col justify-between rounded-[26px] border border-black/[0.06] bg-white p-6"
            >
              <div>
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                  <BookOpen className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-black text-[#111111]">Theory Library</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-neutral-500">
                  Explore grammar, vocabulary, kana, and kanji notes with Sinhala &amp; English
                  explanations.
                </p>
              </div>
              <span className="mt-5 inline-flex items-center text-xs font-extrabold text-[#111111] group-hover:translate-x-0.5 transition">
                Open Theory <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
              </span>
            </Link>

            <Link
              to="/dashboard"
              className="sw-tactile-card group flex flex-col justify-between rounded-[26px] border border-black/[0.06] bg-white p-6"
            >
              <div>
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-50 text-violet-600">
                  <Gamepad2 className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-black text-[#111111]">
                  Gamified Daily Progress
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-neutral-500">
                  Build daily study streaks, earn XP, and review mistakes with smart answer
                  feedback.
                </p>
              </div>
              <span className="mt-5 inline-flex items-center text-xs font-extrabold text-[#111111] group-hover:translate-x-0.5 transition">
                Go to Dashboard <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
              </span>
            </Link>

            <Link
              to="/register"
              className="sw-assistant-card group flex flex-col justify-between rounded-[26px] p-6 text-[#111111]"
            >
              <div>
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#111111] text-white shadow-sm">
                  <Sparkles className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-black text-[#111111]">
                  Start Your Free Account
                </h3>
                <p className="mt-1.5 text-xs font-medium leading-relaxed text-[#111111]/75">
                  Save your course enrollments, track accuracy, and unlock personalized study goals.
                </p>
              </div>
              <span className="mt-5 inline-flex w-fit items-center gap-1.5 rounded-full bg-[#111111] px-4 py-2 text-xs font-bold text-white shadow-xs transition group-hover:bg-neutral-800">
                Get Started <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
