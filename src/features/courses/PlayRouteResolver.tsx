import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { env } from '@/config/env';
import { DynamicCategoryPage } from '@/features/courses/DynamicCategoryPage';
import { GamePlayerPage } from '@/features/game-player/GamePlayerPage';
import { StudentLayout } from '@/layouts/StudentLayout';

const STATIC_PLAYER_SLUGS = new Set(['demo', 'n4-lesson-08', 'mock-jft', 'lesson-1']);

function normalizeRoute(route?: string): string {
  const cleaned = (route || '').trim();
  if (!cleaned) return '';
  const withSlash = cleaned.startsWith('/') ? cleaned : `/${cleaned}`;
  return withSlash.length > 1 && withSlash.endsWith('/') ? withSlash.slice(0, -1) : withSlash;
}

/**
 * Resolves `/play/:lessonId` routes cleanly:
 * if a published admin category page or course-category card owns `/play/<slug>` (e.g. `/play/japanese-sl-exm`),
 * render `DynamicCategoryPage` inside `StudentLayout`; otherwise render `GamePlayerPage`.
 */
export function PlayRouteResolver() {
  const { lessonId = '' } = useParams();
  const normalizedTarget = normalizeRoute(`/play/${lessonId}`);
  const isStaticDemo = STATIC_PLAYER_SLUGS.has(lessonId.trim().toLowerCase());

  const { data: hasCategoryRoute, isLoading } = useQuery<boolean>({
    queryKey: ['play-route-category-match', normalizedTarget],
    enabled: Boolean(lessonId) && !isStaticDemo,
    staleTime: 30_000,
    queryFn: async () => {
      const [pageRes, categoriesRes] = await Promise.allSettled([
        fetch(
          `${env.VITE_API_BASE_URL}/catalog/category-page?route=${encodeURIComponent(normalizedTarget)}`,
          { cache: 'no-store' },
        ),
        fetch(`${env.VITE_API_BASE_URL}/catalog/course-categories`, { cache: 'no-store' }),
      ]);

      if (pageRes.status === 'fulfilled' && pageRes.value.ok) {
        const text = await pageRes.value.text();
        if (text && text !== 'null') {
          try {
            const parsed = JSON.parse(text) as { id?: string; targetRoute?: string } | null;
            if (parsed && (parsed.id || parsed.targetRoute)) return true;
          } catch {
            // ignore JSON parse issues
          }
        }
      }

      if (categoriesRes.status === 'fulfilled' && categoriesRes.value.ok) {
        try {
          const cats = (await categoriesRes.value.json()) as Array<{ ctaLink?: string }>;
          if (cats.some((cat) => normalizeRoute(cat.ctaLink) === normalizedTarget)) {
            return true;
          }
        } catch {
          // ignore JSON parse issues
        }
      }

      return false;
    },
  });

  if (!isStaticDemo && isLoading) {
    return (
      <StudentLayout>
        <div className="mx-auto flex min-h-[60vh] max-w-4xl items-center justify-center px-4 text-sm font-bold text-neutral-600">
          Loading course...
        </div>
      </StudentLayout>
    );
  }

  if (!isStaticDemo && hasCategoryRoute) {
    return (
      <StudentLayout>
        <DynamicCategoryPage />
      </StudentLayout>
    );
  }

  return <GamePlayerPage />;
}
