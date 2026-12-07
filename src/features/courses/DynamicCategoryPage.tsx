import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, CheckCircle2, Lock, RotateCcw, Sparkles } from 'lucide-react';
import { env } from '@/config/env';
import { useAuthStore } from '@/stores/auth.store';

interface StartedCourseProgress {
  subCategoryId: string;
  totalLevels: number;
  completedLevelNumbers: number[];
}

interface SubCategoryCard {
  id: string;
  title: string;
  badgeLabel: string;
  description: string;
  ctaText: string;
  ctaLink: string;
  accentColor: string;
}

interface PublishedCategoryPage {
  id: string;
  targetRoute: string;
  welcomeMessage: string;
  heading: string;
  subheading?: string;
  subCategories: SubCategoryCard[];
}

/**
 * Renders the configured Category Page (Top Welcome Message, Heading, and Sub-Category Cards)
 * if configured in Admin -> Course Levels / Sub-Categories; otherwise renders a clean blank page.
 */
export function DynamicCategoryPage() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);

  const routeToFetch =
    user && pathname.startsWith(`/${user.id}/`) ? pathname.slice(`/${user.id}`.length) : pathname;

  const { data: pageConfig, isLoading } = useQuery<PublishedCategoryPage | null>({
    queryKey: ['public-category-page', routeToFetch],
    queryFn: async () => {
      const res = await fetch(
        `${env.VITE_API_BASE_URL}/catalog/category-page?route=${encodeURIComponent(routeToFetch)}`,
      );
      if (!res.ok) return null;
      const text = await res.text();
      if (!text) return null;
      return JSON.parse(text) as PublishedCategoryPage | null;
    },
    enabled: Boolean(user),
  });

  const { data: apiStartedCourses = [] } = useQuery<StartedCourseProgress[]>({
    queryKey: ['user-started-courses', user?.id ?? ''],
    queryFn: async () => {
      if (!user) return [];
      const res = await fetch(
        `${env.VITE_API_BASE_URL}/catalog/user-courses?userId=${encodeURIComponent(user.id)}`,
      );
      if (!res.ok) return [];
      return (await res.json()) as StartedCourseProgress[];
    },
    enabled: Boolean(user),
  });

  const startedCourses: StartedCourseProgress[] = (() => {
    if (!user) return [];
    if (apiStartedCourses.length > 0) return apiStartedCourses;
    try {
      const raw = localStorage.getItem(`knowmili_started_courses_${user.id}`);
      return raw ? (JSON.parse(raw) as StartedCourseProgress[]) : [];
    } catch {
      return [];
    }
  })();

  if (!user) {
    return <Navigate to={`/login?redirect=${encodeURIComponent(pathname)}`} replace />;
  }

  if (isLoading || !pageConfig) {
    return <div className="min-h-[70vh] w-full bg-white" data-dynamic-route={pathname} />;
  }

  const getTargetPath = (card: SubCategoryCard) => {
    const subPath =
      card.ctaLink && card.ctaLink !== '/play/lesson-1' ? card.ctaLink : `/exam/${card.id}`;
    const normalized = subPath.startsWith('/') ? subPath : `/${subPath}`;
    return normalized.startsWith(`/${user.id}/`) ? normalized : `/${user.id}${normalized}`;
  };

  const handleUnlockAndRedo = async (card: SubCategoryCard) => {
    try {
      localStorage.removeItem(`knowmili_completed_levels_${card.id}`);
      localStorage.removeItem(`knowmili_completed_levels_${user.id}_${card.id}`);
      const key = `knowmili_started_courses_${user.id}`;
      const raw = localStorage.getItem(key);
      if (raw) {
        const list = JSON.parse(raw) as Array<Record<string, unknown>>;
        const updated = list.map((item) =>
          item.subCategoryId === card.id
            ? { ...item, completedLevelNumbers: [], lastLevelNumber: 1, xpEarned: 0 }
            : item,
        );
        localStorage.setItem(key, JSON.stringify(updated));
      }
    } catch {
      // ignore storage errors
    }

    await fetch(`${env.VITE_API_BASE_URL}/catalog/user-courses`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: user.id,
        subCategoryId: card.id,
        subCategoryTitle: card.title,
        categoryPageRoute: routeToFetch,
        examPath: `/${user.id}/exam/${card.id}`,
        completedLevelNumbers: [],
        lastLevelNumber: 1,
        xpEarned: 0,
      }),
    }).catch(() => undefined);

    await queryClient.invalidateQueries({ queryKey: ['user-started-courses', user.id] });
    void navigate(getTargetPath(card));
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#F6FDE8] via-[#F6FDE8] to-white pb-20">
      <section className="mx-auto max-w-7xl px-4 pt-12 pb-8 sm:px-6 lg:px-8">
        {pageConfig.welcomeMessage && (
          <div className="inline-flex items-center gap-2 rounded-full bg-[#ADFF2F] px-3.5 py-1.5 text-xs font-bold text-[#000000]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>{pageConfig.welcomeMessage}</span>
          </div>
        )}
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[#11183C] sm:text-4xl">
          {pageConfig.heading}
        </h1>
        {pageConfig.subheading && (
          <p className="mt-2 max-w-2xl text-sm text-[#475073] sm:text-base">
            {pageConfig.subheading}
          </p>
        )}

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {pageConfig.subCategories.map((card) => {
            const progress = startedCourses.find((c) => c.subCategoryId === card.id);
            const totalLevels = progress?.totalLevels ?? 0;
            const completedCount = progress?.completedLevelNumbers?.length ?? 0;
            const isFinished = totalLevels > 0 && completedCount >= totalLevels;

            return (
              <div
                key={card.id}
                className={`flex flex-col justify-between rounded-2xl  p-5 shadow-md shadow-black/5 transition ${
                  isFinished
                    ? '-emerald-200 bg-slate-50/90'
                    : '-slate-200 bg-white hover:-translate-y-0.5 hover:shadow-md'
                }`}
                style={{
                  borderTopWidth: '4px',
                  borderTopColor: isFinished ? '#58CC02' : card.accentColor || '#000000',
                }}
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="text-lg font-extrabold text-[#11183C]">{card.title}</h2>
                    {isFinished ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-extrabold text-[#2E7D1B]">
                        <Lock className="h-3 w-3" />
                        Course Finished
                      </span>
                    ) : (
                      <span
                        className="rounded-full px-3 py-1 text-xs font-bold"
                        style={{
                          backgroundColor: `${card.accentColor || '#000000'}1A`,
                          color: card.accentColor || '#000000',
                        }}
                      >
                        {card.badgeLabel}
                      </span>
                    )}
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-[#5A6282]">{card.description}</p>
                </div>

                {isFinished ? (
                  <div className="mt-5 flex items-center justify-between gap-3 -t -slate-200 pt-3">
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#2E7D1B]">
                      <CheckCircle2 className="h-4 w-4" />
                      All {totalLevels} level{totalLevels > 1 ? 's' : ''} completed
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleUnlockAndRedo(card)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#000000] px-3.5 py-2 text-xs font-extrabold text-white shadow-md shadow-black/5 transition hover:bg-[#6844BF]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Unlock &amp; Redo</span>
                    </button>
                  </div>
                ) : (
                  <Link
                    to={getTargetPath(card)}
                    className="mt-5 inline-flex items-center text-sm font-bold text-[#000000] hover:underline"
                  >
                    <span>{card.ctaText || 'Start Practice'}</span>
                    <ArrowRight className="ml-1.5 h-4 w-4" />
                  </Link>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
