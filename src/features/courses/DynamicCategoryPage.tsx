import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, CheckCircle2, Layers, Lock, RotateCcw } from 'lucide-react';
import { GeminiIcon as Sparkles } from '@/components/ui/GeminiIcon';
import { CourseBookmarkButton } from '@/features/courses/CourseBookmarkButton';
import { CourseVocabKanjiTables } from '@/features/courses/CourseVocabKanjiTables';
import { CategoryTeachersSection } from '@/features/courses/CategoryTeachersSection';
import { env } from '@/config/env';
import { AlphabetCourseCardVisual } from '@/features/admin-courses/AdminAlphabetPracticePage';
import { useAuthStore } from '@/stores/auth.store';
import {
  TeacherIssuedExamList,
  useTeacherIssuedExamPapers,
} from '@/features/courses/TeacherIssuedExamList';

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
  categoryId?: string;
  categoryTitle?: string;
  targetRoute: string;
  welcomeMessage: string;
  heading: string;
  subheading?: string;
  subCategories: SubCategoryCard[];
}

interface PublishedCourseCategory {
  id: string;
  title: string;
  badgeLabel: string;
  description: string;
  ctaText: string;
  ctaLink: string;
  accentColor: string;
  countryCode: string;
}

interface PublishedAlphabetCard {
  id: string;
  countryCode: string;
  categoryId?: string;
  categoryTitle?: string;
  categoryRoute?: string;
  courseId?: string;
  courseTitle?: string;
  scriptName: string;
  scriptBadge?: string;
  title: string;
  description: string;
  cardTitle: string;
  cardBadge: string;
  cardDescription: string;
  cardCtaText: string;
  accentColor: string;
  xpReward: number;
  displayOrder: number;
  subTopics?: Array<{
    id: string;
    title: string;
    subtitle?: string;
    tilesPerRow?: number;
  }>;
  characters: Array<Record<string, unknown>>;
}

export const FOUNDATION_SYNC_CHANNEL = 'knowmili-foundation-sync';
export const FOUNDATION_SYNC_STORAGE_KEY = 'knowmili_foundation_updated_at';
export const FOUNDATION_SYNC_EVENT = 'knowmili:foundation-updated';

export function broadcastFoundationUpdate(): void {
  const payload = { updatedAt: Date.now() };
  try {
    localStorage.setItem(FOUNDATION_SYNC_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(FOUNDATION_SYNC_CHANNEL);
      ch.postMessage(payload);
      ch.close();
    }
  } catch {
    // ignore BroadcastChannel errors
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(FOUNDATION_SYNC_EVENT, { detail: payload }));
  }
}

function normalizeRoute(raw?: string): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  const withSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withSlash.length > 1 ? withSlash.replace(/\/+$/, '').toLowerCase() : withSlash;
}

/**
 * Renders the Course Category Page on the User Side:
 * 1. Shows any published Foundation Alphabet Practice Course Cards for this Course Category FIRST.
 * 2. Followed by the configured Sub-Category / Course Level Cards below.
 */
export function DynamicCategoryPage() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);

  const routeToFetch = (() => {
    if (user && pathname.startsWith(`/${user.id}/`)) {
      return pathname.slice(`/${user.id}`.length) || '/';
    }
    const segments = pathname.split('/').filter(Boolean);
    // Strip leading 24-hex userId prefix even if viewing another user-prefixed URL
    if (segments.length >= 2 && /^[a-f0-9]{24}$/i.test(segments[0] ?? '')) {
      return `/${segments.slice(1).join('/')}`;
    }
    return pathname;
  })();

  const normalizedCurrentRoute = normalizeRoute(routeToFetch);

  const { data: pageConfig, isLoading: loadingPage } = useQuery<PublishedCategoryPage | null>({
    queryKey: ['public-category-page', normalizedCurrentRoute],
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
    queryFn: async () => {
      const res = await fetch(
        `${env.VITE_API_BASE_URL}/catalog/category-page?route=${encodeURIComponent(normalizedCurrentRoute)}`,
        { cache: 'no-store' },
      );
      if (!res.ok) return null;
      const text = await res.text();
      if (!text) return null;
      return JSON.parse(text) as PublishedCategoryPage | null;
    },
  });

  const { data: publishedCategories = [] } = useQuery<PublishedCourseCategory[]>({
    queryKey: ['public-catalog-course-categories'],
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/course-categories`, {
        cache: 'no-store',
      });
      if (!res.ok) return [];
      return (await res.json()) as PublishedCourseCategory[];
    },
  });

  const { data: publishedAlphabets = [], isLoading: loadingAlphabets } = useQuery<
    PublishedAlphabetCard[]
  >({
    queryKey: ['catalog-foundation-alphabet'],
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/foundation/alphabet-practice`, {
        cache: 'no-store',
      });
      if (!res.ok) return [];
      return (await res.json()) as PublishedAlphabetCard[];
    },
  });

  const { data: teacherExamPapers = [] } = useTeacherIssuedExamPapers();
  const [lockedCourse, setLockedCourse] = useState<SubCategoryCard | null>(null);
  const { data: durationOffers = [] } = useQuery({
    queryKey: ['public-course-duration-offers'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/course-duration-offers`, { cache: 'no-store' });
      if (!res.ok) return [];
      const body = (await res.json()) as {
        courses?: Array<{ subCategoryId: string; plans: Array<{ priceUsd: number }> }>;
      };
      return body.courses ?? [];
    },
  });

  const lowestCoursePrice = (courseId: string) => {
    const prices = (durationOffers.find((offer) => offer.subCategoryId === courseId)?.plans ?? [])
      .map((plan) => Number(plan.priceUsd))
      .filter((price) => Number.isFinite(price));
    return prices.length > 0 ? Math.min(...prices) : null;
  };

  const buyCoursePath = (courseId: string) => {
    const path = `/buy-course/${courseId}`;
    if (!user) return `/login?redirect=${encodeURIComponent(path)}`;
    return `/${user.id}${path}`;
  };

  const { data: courseAccess } = useQuery({
    queryKey: ['free-course-access', user?.id ?? ''],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const res = await fetch(
        `${env.VITE_API_BASE_URL}/catalog/course-access?userId=${encodeURIComponent(user?.id ?? '')}`,
        { cache: 'no-store' },
      );
      if (!res.ok) return null;
      return (await res.json()) as {
        planId?: string;
        unlimitedCourses: boolean;
        freeCourseId: string | null;
        freeCourseTitle: string | null;
        subscribedCourseIds: string[];
      };
    },
  });

  const courseIsLocked = (courseId: string) => {
    if (!courseAccess || courseAccess.unlimitedCourses) return false;
    if (courseAccess.subscribedCourseIds.includes(courseId)) return false;
    if (!courseAccess.freeCourseId || courseAccess.freeCourseId === courseId) return false;
    return true;
  };

  const { data: publishedPaths = [] } = useQuery<Array<{ subCategoryId?: string; nodes?: unknown[] }>>({
    queryKey: ['catalog-learning-paths'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/learning-paths`, { cache: 'no-store' });
      if (!res.ok) return [];
      return (await res.json()) as Array<{ subCategoryId?: string; nodes?: unknown[] }>;
    },
  });

  const freeMustFollowPath = (courseId: string) => {
    if (!user || !courseAccess) return false;
    if (courseAccess.unlimitedCourses || (courseAccess.planId && courseAccess.planId !== 'FREE')) {
      return false;
    }
    if (courseAccess.subscribedCourseIds.includes(courseId)) return false;
    return publishedPaths.some(
      (path) => path.subCategoryId === courseId && (path.nodes?.length ?? 0) > 0,
    );
  };

  const { data: apiStartedCourses = [] } = useQuery<StartedCourseProgress[]>({
    queryKey: ['user-started-courses', user?.id ?? ''],
    queryFn: async () => {
      if (!user) return [];
      const res = await fetch(
        `${env.VITE_API_BASE_URL}/catalog/user-courses?userId=${encodeURIComponent(user.id)}`,
        { cache: 'no-store' },
      );
      if (!res.ok) return [];
      return (await res.json()) as StartedCourseProgress[];
    },
    enabled: Boolean(user),
  });

  useEffect(() => {
    const refresh = () => {
      void queryClient.invalidateQueries({ queryKey: ['catalog-foundation-alphabet'] });
      void queryClient.invalidateQueries({ queryKey: ['public-category-page'] });
      void queryClient.invalidateQueries({ queryKey: ['public-catalog-course-categories'] });
    };

    let ch: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        ch = new BroadcastChannel(FOUNDATION_SYNC_CHANNEL);
        ch.onmessage = refresh;
      }
    } catch {
      ch = null;
    }

    const onStorage = (e: StorageEvent) => {
      if (e.key === FOUNDATION_SYNC_STORAGE_KEY) refresh();
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener(FOUNDATION_SYNC_EVENT, refresh);

    return () => {
      if (ch) ch.close();
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(FOUNDATION_SYNC_EVENT, refresh);
    };
  }, [queryClient]);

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

  const matchedCourseCategory =
    publishedCategories.find(
      (cat) =>
        (pageConfig?.categoryId && cat.id === pageConfig.categoryId) ||
        normalizeRoute(cat.ctaLink) === normalizedCurrentRoute,
    ) ?? null;

  const resolvedCategoryId = pageConfig?.categoryId || matchedCourseCategory?.id || '';
  const subCategories = pageConfig?.subCategories ?? [];
  const subCategoryIdsOnPage = new Set(subCategories.map((s) => s.id));

  const alphabetCardsForPage = publishedAlphabets
    .filter((item) => {
      if (resolvedCategoryId && item.categoryId === resolvedCategoryId) return true;
      if (item.courseId && subCategoryIdsOnPage.has(item.courseId)) return true;
      const itemRoute = normalizeRoute(item.categoryRoute);
      if (itemRoute && itemRoute === normalizedCurrentRoute) return true;
      if (
        matchedCourseCategory?.title &&
        item.categoryTitle &&
        item.categoryTitle.trim().toLowerCase() ===
          matchedCourseCategory.title.trim().toLowerCase()
      ) {
        return true;
      }
      return false;
    })
    .sort((a, b) => (Number(a.displayOrder) || 9999) - (Number(b.displayOrder) || 9999));

  if (
    !user &&
    !loadingPage &&
    !loadingAlphabets &&
    !pageConfig &&
    !matchedCourseCategory &&
    alphabetCardsForPage.length === 0
  ) {
    return <Navigate to={`/login?redirect=${encodeURIComponent(pathname)}`} replace />;
  }

  const hasContent = Boolean(pageConfig || matchedCourseCategory || alphabetCardsForPage.length > 0);
  if (!hasContent && (loadingPage || loadingAlphabets)) {
    return (
      <div
        className="mx-auto flex min-h-[60vh] max-w-4xl items-center justify-center px-4 text-sm font-bold text-neutral-600"
        data-dynamic-route={pathname}
      >
        Loading course tracks...
      </div>
    );
  }
  if (!hasContent) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center" data-dynamic-route={pathname}>
        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
          <h1 className="text-2xl font-extrabold text-[#11183C]">No Published Course Found</h1>
          <p className="mt-2 text-sm text-[#5A6282]">
            There are no published levels or tracks for this route yet.
          </p>
          <Link
            to="/courses"
            className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-black px-5 py-2.5 text-xs font-extrabold text-[#ADFF2F]"
          >
            Back to Courses
          </Link>
        </div>
      </div>
    );
  }

  const effectiveWelcome =
    pageConfig?.welcomeMessage ||
    (matchedCourseCategory ? `Welcome to ${matchedCourseCategory.title}` : '');
  const effectiveHeading =
    pageConfig?.heading ||
    matchedCourseCategory?.title ||
    alphabetCardsForPage[0]?.categoryTitle ||
    'Course Tracks';
  const effectiveSubheading =
    pageConfig?.subheading || matchedCourseCategory?.description || '';

  const getTargetPath = (card: SubCategoryCard) => {
    if (user && freeMustFollowPath(card.id)) {
      return `/${user.id}/dashboard/guide?subCategoryId=${encodeURIComponent(card.id)}`;
    }
    const subPath =
      card.ctaLink && card.ctaLink !== '/play/lesson-1' ? card.ctaLink : `/exam/${card.id}`;
    const normalized = subPath.startsWith('/') ? subPath : `/${subPath}`;
    if (!user) {
      return `/login?redirect=${encodeURIComponent(normalized)}`;
    }
    return normalized.startsWith(`/${user.id}/`) ? normalized : `/${user.id}${normalized}`;
  };

  const getAlphabetTargetPath = (alphabetId: string) => {
    return user
      ? `/${user.id}/foundation/alphabet/${alphabetId}`
      : `/foundation/alphabet/${alphabetId}`;
  };

  const handleUnlockAndRedo = async (card: SubCategoryCard) => {
    if (!user) return;
    if (courseIsLocked(card.id)) {
      setLockedCourse(card);
      return;
    }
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
        categoryPageRoute: normalizedCurrentRoute,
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
    <div className="min-h-screen bg-gradient-to-b from-[#F6FDE8] via-[#F6FDE8] to-white px-4 pt-8 pb-20 sm:px-6 lg:px-10">
      <div className="grid items-start gap-6 lg:grid-cols-12 2xl:mx-auto 2xl:max-w-[1440px] 2xl:px-8">
        <div className="lg:col-span-6">
          <section className="pb-6">
        {effectiveWelcome && (
          <div className="inline-flex items-center gap-2 rounded-full bg-[#ADFF2F] px-3.5 py-1.5 text-xs font-bold text-[#000000]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>{effectiveWelcome}</span>
          </div>
        )}
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[#11183C] sm:text-4xl">
          {effectiveHeading}
        </h1>
        {effectiveSubheading && (
          <p className="mt-2 max-w-2xl text-sm text-[#475073] sm:text-base">{effectiveSubheading}</p>
        )}

        {/* 1. FIRST: Foundation Level — Alphabet Practice Course Cards for this Course Category */}
        {alphabetCardsForPage.length > 0 && (
          <div className="mt-8 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#000000] px-3.5 py-1 text-xs font-extrabold text-[#ADFF2F] shadow-xs">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Foundation Level • Alphabet Practice</span>
              </span>
              <span className="text-xs font-bold text-[#5A6282]">
                Start here to master characters &amp; pronunciation first
              </span>
            </div>

            <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
              {alphabetCardsForPage.map((alpha) => {
                const charsList = alpha.characters ?? [];
                const previewChars = charsList
                  .map((c) => ({
                    character: String(c.character ?? ''),
                    romaji: String(c.romaji ?? ''),
                    subTopicId: String(c.subTopicId ?? ''),
                  }))
                  .filter((c) => Boolean(c.character));
                const basePracticeUrl = getAlphabetTargetPath(alpha.id);
                const subTopicItems = (alpha.subTopics ?? []).map((st) => ({
                  id: st.id,
                  title: st.title,
                  charCount: charsList.filter((c) => String(c.subTopicId ?? '') === st.id).length,
                  to: `${basePracticeUrl}?topic=${encodeURIComponent(st.id)}`,
                }));
                return (
                  <AlphabetCourseCardVisual
                    key={alpha.id}
                    cardTitle={alpha.cardTitle || alpha.title}
                    cardBadge={alpha.cardBadge || `Foundation • ${alpha.scriptName}`}
                    cardDescription={alpha.cardDescription || alpha.description}
                    cardCtaText={alpha.cardCtaText || `Start ${alpha.scriptName} Practice`}
                    accentColor={alpha.accentColor || '#58CC02'}
                    scriptBadge={alpha.scriptBadge?.trim() || alpha.scriptName.slice(0, 2) || 'Aa'}
                    courseLabel={alpha.courseTitle || undefined}
                    characterCount={charsList.length}
                    xpReward={alpha.xpReward ?? 15}
                    characters={previewChars}
                    subTopicItems={subTopicItems}
                    ctaTo={basePracticeUrl}
                    headerExtra={
                      <CourseBookmarkButton
                        courseId={alpha.id}
                        kind="alphabet"
                        title={alpha.cardTitle || alpha.title}
                        description={alpha.cardDescription || alpha.description}
                        path={basePracticeUrl}
                      />
                    }
                  />
                );
              })}
            </div>
          </div>
        )}

        {/* 2. SECOND: Course Levels & Sub-Category Cards */}
        {subCategories.length > 0 && (
          <div className="mt-10 space-y-4">
            {alphabetCardsForPage.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1 text-xs font-extrabold text-[#11183C] shadow-xs">
                  <Layers className="h-3.5 w-3.5 text-[#0B5FFF]" />
                  <span>Course Levels &amp; Exam Practice</span>
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {subCategories.map((card) => {
                const progress = startedCourses.find((c) => c.subCategoryId === card.id);
                const totalLevels = progress?.totalLevels ?? 0;
                const completedCount = progress?.completedLevelNumbers?.length ?? 0;
                const isFinished = totalLevels > 0 && completedCount >= totalLevels;
                const barColor = isFinished ? '#58CC02' : card.accentColor || '#000000';

                return (
                  <div
                    key={card.id}
                    className={`flex flex-col justify-between overflow-hidden rounded-3xl border border-slate-200/80 shadow-sm transition-all duration-200 ${
                      isFinished
                        ? 'bg-slate-50/90'
                        : 'bg-white hover:-translate-y-1 hover:border-slate-300 hover:shadow-xl'
                    }`}
                  >
                    <div className="h-1.5 w-full shrink-0" style={{ backgroundColor: barColor }} />
                    <div className="flex flex-1 flex-col justify-between p-6">
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <h2 className="text-lg font-extrabold leading-snug text-[#11183C]">
                            {card.title}
                          </h2>
                          <CourseBookmarkButton
                            courseId={card.id}
                            kind="subcategory"
                            title={card.title}
                            description={card.description}
                            path={getTargetPath(card)}
                          />
                          {isFinished ? (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-extrabold text-[#2E7D1B]">
                              <Lock className="h-3 w-3" />
                              Course Finished
                            </span>
                          ) : (
                            <span
                              className="shrink-0 rounded-full px-3 py-1 text-[11px] font-extrabold"
                              style={{
                                backgroundColor: `${card.accentColor || '#000000'}18`,
                                color: card.accentColor || '#000000',
                              }}
                            >
                              {card.badgeLabel}
                            </span>
                          )}
                        </div>
                        <p className="mt-2.5 text-[13px] leading-relaxed text-[#5A6282]">
                          {card.description}
                        </p>
                        <TeacherIssuedExamList papers={teacherExamPapers} subCategoryId={card.id} />
                      </div>

                      {isFinished ? (
                        <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#2E7D1B]">
                            <CheckCircle2 className="h-4 w-4" />
                            All {totalLevels} level{totalLevels > 1 ? 's' : ''} completed
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleUnlockAndRedo(card)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#000000] px-3.5 py-2 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#6844BF]"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            <span>Unlock &amp; Redo</span>
                          </button>
                        </div>
                      ) : (
                        <div className="mt-5 flex flex-col gap-2 border-t border-slate-100 pt-4">
                          {courseIsLocked(card.id) ? (
                            <button
                              type="button"
                              onClick={() => setLockedCourse(card)}
                              className="inline-flex h-11 items-center justify-center rounded-full border-2 border-amber-400 bg-[#F6FDE8] px-4 text-sm font-extrabold text-black shadow-sm shadow-amber-200/70"
                            >
                              <Lock className="mr-1.5 h-4 w-4" />
                              Free play
                            </button>
                          ) : (
                            <Link
                              to={getTargetPath(card)}
                              className="inline-flex h-11 items-center justify-center rounded-full border-2 border-amber-400 bg-[#F6FDE8] px-4 text-sm font-extrabold text-black shadow-sm shadow-amber-200/70"
                            >
                              Free play
                              <ArrowRight className="ml-1.5 h-4 w-4" />
                            </Link>
                          )}
                          <Link
                            to={buyCoursePath(card.id)}
                            className="inline-flex h-11 items-center justify-center rounded-full bg-black px-4 text-sm font-extrabold text-[#ADFF2F]"
                          >
                            Buy course
                            {lowestCoursePrice(card.id) !== null
                              ? ` · from $${lowestCoursePrice(card.id)!.toFixed(2)}`
                              : ''}
                          </Link>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <CategoryTeachersSection
          categoryId={resolvedCategoryId}
          categoryTitle={matchedCourseCategory?.title || pageConfig?.categoryTitle || effectiveHeading}
          subCategories={subCategories.map((card) => ({ id: card.id, title: card.title }))}
        />
      </section>
      {lockedCourse && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
          <div className="w-full max-w-md rounded-[28px] bg-white p-6 shadow-2xl">
            <h2 className="text-2xl font-black text-[#11183C]">One course on the Free plan</h2>
            <p className="mt-2 text-sm text-slate-600">
              You are already studying {courseAccess?.freeCourseTitle || 'another course'}. A paid
              Knowmili plan opens more courses, or you can buy {lockedCourse.title} on its own.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                to="/checkout?kind=knowmili&plan=PRO&billing=month"
                className="inline-flex h-11 items-center rounded-full bg-black px-5 text-sm font-extrabold text-[#ADFF2F]"
              >
                See paid plans
              </Link>
              <Link
                to={buyCoursePath(lockedCourse.id)}
                className="inline-flex h-11 items-center rounded-full bg-[#F6FDE8] px-5 text-sm font-extrabold text-black"
              >
                Buy this course
                {lowestCoursePrice(lockedCourse.id) !== null
                  ? ` · from $${lowestCoursePrice(lockedCourse.id)!.toFixed(2)}`
                  : ''}
              </Link>
              <button
                type="button"
                onClick={() => setLockedCourse(null)}
                className="inline-flex h-11 items-center rounded-full px-3 text-sm font-extrabold text-slate-500"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
        </div>

        <div className="lg:sticky lg:top-6 lg:col-span-6">
          <CourseVocabKanjiTables
            categoryId={matchedCourseCategory?.id ?? ''}
            categoryTitle={
              matchedCourseCategory?.title ||
              pageConfig?.categoryTitle ||
              effectiveHeading ||
              'Course'
            }
          />
        </div>
      </div>
    </div>
  );
}
