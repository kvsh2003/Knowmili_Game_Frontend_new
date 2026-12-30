import { useMemo, useState } from 'react';
import { CountryGlobeSelector } from './CountryGlobeSelector';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, BookOpen, Gamepad2 } from 'lucide-react';
import { GeminiIcon as Sparkles } from '@/components/ui/GeminiIcon';
import { env } from '@/config/env';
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

  return (
    <div className="min-h-screen bg-[#FAF9F5] pb-20 text-[#111111]">
      {/* Header & 3D Earth Country Selector */}
      <section className="w-full px-3 pt-4 pb-4 sm:px-5">
        <div className="rounded-[36px] border border-black/6 bg-[#F4F1E8] px-6 py-8 sm:px-10 sm:py-10">
          <CountryGlobeSelector
          countries={countries.map((country) => ({
            code: country.code,
            name: country.name,
            nativeName: country.nativeName,
            tagline: country.tagline,
            flagEmoji: country.flagEmoji,
            isLocked: country.isLocked,
            publishedCount:
              courses.filter((c) => (c.countryCode || 'JP').toUpperCase() === country.code).length +
              categoryCards.filter((c) => (c.countryCode || 'JP').toUpperCase() === country.code)
                .length,
          }))}
          activeCountryCode={activeCountryCode}
          onSelectCountry={(code) => setSelectedCountry(code)}
        />
        </div>
      </section>

      <div className="w-full px-3 pt-2 sm:px-5">
        <PlacementAd placement="courses" />
      </div>

      <div className="w-full space-y-12 px-3 pt-4 sm:px-5">
        {/* Section 1: Learners Top Favourites */}
        <section>
          <div className="flex items-center justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FDE047] px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#111111]">
                <Gamepad2 className="h-3.5 w-3.5" />
                {activeCountryCode} • Practice Tracks
              </span>
              <h2 className="mt-2.5 text-2xl font-black text-[#111111] sm:text-3xl">
                Learners Top Favourites
              </h2>
            </div>
          </div>

          {isLoading ? (
            <div className="mt-5 rounded-[28px] border border-black/8 bg-white p-10 text-center text-sm font-semibold text-neutral-600">
              Loading published courses...
            </div>
          ) : !hasItems ? (
            <div className="mt-5 rounded-[28px] border border-dashed border-black/15 bg-white p-10 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FDE047] text-[#111111]">
                <BookOpen className="h-6 w-6" />
              </div>
              <h3 className="mt-3 text-lg font-extrabold text-black">
                No Published Courses for {activeCountryCode} Yet
              </h3>
              <p className="mt-1 text-xs text-neutral-600">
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
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-md shadow-black/5 transition hover:-translate-y-0.5 hover:shadow-md"
                  style={{ borderTopWidth: '4px', borderTopColor: card.accentColor }}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-lg font-extrabold text-[#11183C]">{card.title}</h3>
                      <div className="flex shrink-0 flex-col items-end gap-2">
                        <span
                          className="rounded-full px-3 py-1 text-xs font-bold"
                          style={{
                            backgroundColor: `${card.accentColor}1A`,
                            color: card.accentColor,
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
                    <p className="mt-3 text-sm leading-relaxed text-[#5A6282]">
                      {card.description}
                    </p>
                  </div>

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
                    className="mt-5 inline-flex items-center text-sm font-bold text-[#000000] hover:underline"
                  >
                    <span>{card.ctaText}</span>
                    <ArrowRight className="ml-1.5 h-4 w-4" />
                  </Link>
                </div>
              ))}

              {/* Real Courses from Admin All Courses */}
              {countryCourses.map((course) => (
                <div
                  key={course.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 border-t-4 border-t-[#000000] bg-white p-5 shadow-md shadow-black/5 transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-lg font-extrabold text-[#11183C]">
                        {course.englishName}
                      </h3>
                      <div className="flex shrink-0 flex-col items-end gap-2">
                        <span className="rounded-full bg-[#F6FDE8] px-3 py-1 text-xs font-bold text-[#000000]">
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
                      <p className="mt-1 text-xs font-semibold text-[#5A6282]">
                        {course.japaneseName}
                      </p>
                    )}
                    {course.shortDescription && (
                      <p className="mt-2.5 text-sm leading-relaxed text-[#5A6282]">
                        {course.shortDescription}
                      </p>
                    )}
                  </div>
                  <Link
                    to={`/play/${course.slug}`}
                    className="mt-5 inline-flex items-center text-sm font-bold text-[#000000] hover:underline"
                  >
                    Start {course.level} <ArrowRight className="ml-1.5 h-4 w-4" />
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Section 2: Learn with Knowmili */}
        <section>
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#4D73FF] px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-white">
              <Sparkles className="h-3.5 w-3.5" />
              Interactive Guided Study
            </span>
            <h2 className="mt-2.5 text-2xl font-black text-[#111111] sm:text-3xl">
              Learn with Knowmili
            </h2>
            <p className="mt-1 text-sm text-neutral-600">
              Combine bite-sized theory, native-language explanations, and game-based practice in
              every course.
            </p>
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-3">
            <Link
              to="/theory"
              className="group rounded-[28px] border border-black/8 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-[#111111]/30 hover:shadow-md"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#72D88E] text-[#111111]">
                <BookOpen className="h-5 w-5" />
              </div>
              <h3 className="mt-3 text-base font-extrabold text-[#111111]">
                Theory Library
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-neutral-600">
                Explore grammar, vocabulary, kana, and kanji notes with Sinhala &amp; English
                explanations.
              </p>
              <span className="mt-4 inline-flex items-center text-xs font-extrabold text-[#111111] underline decoration-[#72D88E] decoration-2 underline-offset-4">
                Open Theory <ArrowRight className="ml-1 h-3.5 w-3.5" />
              </span>
            </Link>

            <Link
              to="/dashboard"
              className="group rounded-[28px] border border-black/8 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-[#111111]/30 hover:shadow-md"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#4D73FF] text-white">
                <Gamepad2 className="h-5 w-5" />
              </div>
              <h3 className="mt-3 text-base font-extrabold text-[#111111]">Gamified Daily Progress</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-neutral-600">
                Build daily study streaks, earn XP, and review mistakes with smart answer feedback.
              </p>
              <span className="mt-4 inline-flex items-center text-xs font-extrabold text-[#111111] underline decoration-[#4D73FF] decoration-2 underline-offset-4">
                Go to Dashboard <ArrowRight className="ml-1 h-3.5 w-3.5" />
              </span>
            </Link>

            <Link
              to="/register"
              className="group rounded-[28px] bg-[#FDE047] p-6 text-[#111111] shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#111111] text-white">
                <Sparkles className="h-5 w-5" />
              </div>
              <h3 className="mt-3 text-base font-extrabold text-black">Start Your Free Account</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-neutral-800">
                Save your course enrollments, track accuracy, and unlock personalized study goals.
              </p>
              <span className="mt-4 inline-flex items-center rounded-full bg-black px-3.5 py-1.5 text-xs font-bold text-[#ADFF2F]">
                Get Started <ArrowRight className="ml-1 h-3.5 w-3.5" />
              </span>
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
