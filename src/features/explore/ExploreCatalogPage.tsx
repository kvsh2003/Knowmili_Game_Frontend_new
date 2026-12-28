import { Link, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import { env } from '@/config/env';
import { useAuthStore } from '@/stores/auth.store';
import {
  stripUserExplorePath,
  type ExplorePagePayload,
} from '@/features/explore/exploreMenu';

function withUserPrefix(path: string, userId?: string) {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  if (!userId) return `/login?redirect=${encodeURIComponent(normalized)}`;
  if (normalized.startsWith(`/${userId}/`)) return normalized;
  if (
    normalized.startsWith('/teachers') ||
    normalized.startsWith('/explore') ||
    normalized.startsWith('/pricing')
  ) {
    return userId && normalized.startsWith('/explore') ? `/${userId}${normalized}` : normalized;
  }
  return `/${userId}${normalized}`;
}

export function ExploreCatalogPage() {
  const { pathname } = useLocation();
  const user = useAuthStore((state) => state.user);
  const path = stripUserExplorePath(pathname, user?.id);

  const { data, isLoading } = useQuery<ExplorePagePayload>({
    queryKey: ['catalog-explore-page', path],
    queryFn: async () => {
      const res = await fetch(
        `${env.VITE_API_BASE_URL}/catalog/explore-page?path=${encodeURIComponent(path)}`,
        { cache: 'no-store' },
      );
      if (!res.ok) {
        return {
          item: null,
          children: [],
          categories: [],
          subCategories: [],
          papers: [],
          games: [],
        };
      }
      return (await res.json()) as ExplorePagePayload;
    },
  });

  const item = data?.item;
  const empty =
    !isLoading &&
    (data?.categories.length ?? 0) === 0 &&
    (data?.subCategories.length ?? 0) === 0 &&
    (data?.papers.length ?? 0) === 0 &&
    (data?.games.length ?? 0) === 0 &&
    (data?.children.length ?? 0) === 0;

  return (
    <div className="min-h-screen bg-white text-[#1c1d1f]">
      <section className="border-b border-[#d1d7dc] bg-[#1c1d1f] px-4 py-10 text-white sm:px-8">
        <div className="mx-auto max-w-[1180px]">
          <p className="text-sm font-medium text-[#cec0fc]">Explore</p>
          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">{item?.label ?? 'Explore Knowmili'}</h1>
          <p className="mt-3 max-w-2xl text-sm text-[#d1d7dc]">
            Courses and exams on this page follow the filter saved for this Explore path.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-[1180px] space-y-10 px-4 py-8 sm:px-8">
        {(data?.children.length ?? 0) > 0 && (
          <section>
            <h2 className="text-xl font-bold">Browse {item?.label}</h2>
            <div className="mt-4 flex flex-wrap gap-2">
              {data?.children.map((child) => (
                <Link
                  key={child.id}
                  to={user ? `/${user.id}${child.path}` : child.path}
                  className="border border-[#1c1d1f] px-4 py-2 text-sm font-bold hover:bg-[#f7f9fa]"
                >
                  {child.label}
                </Link>
              ))}
            </div>
          </section>
        )}

        {isLoading ? (
          <p className="text-sm font-medium text-[#6a6f73]">Loading this Explore page...</p>
        ) : empty ? (
          <div className="border border-dashed border-[#d1d7dc] p-10 text-center">
            <h2 className="text-lg font-bold">No matching courses yet</h2>
            <p className="mt-2 text-sm text-[#6a6f73]">
              Add a course that matches this filter, or change the filter in Admin Explore Menu.
            </p>
          </div>
        ) : (
          <>
            {(data?.categories.length ?? 0) > 0 && (
              <section>
                <h2 className="text-xl font-bold">Courses</h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {data?.categories.map((card) => (
                    <Link
                      key={card.id}
                      to={withUserPrefix(card.ctaLink || '/courses', user?.id)}
                      className="flex flex-col border border-[#d1d7dc] p-4 hover:shadow-md"
                    >
                      <span
                        className="w-fit px-2 py-0.5 text-[11px] font-bold text-white"
                        style={{ backgroundColor: card.accentColor || '#a435f0' }}
                      >
                        {card.badgeLabel || card.countryCode}
                      </span>
                      <h3 className="mt-3 text-base font-bold">{card.title}</h3>
                      <p className="mt-2 line-clamp-3 text-sm text-[#6a6f73]">{card.description}</p>
                      <span className="mt-4 inline-flex items-center text-sm font-bold text-[#a435f0]">
                        {card.ctaText || 'Open course'}
                        <ArrowRight className="ml-1 h-4 w-4" />
                      </span>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {(data?.subCategories.length ?? 0) > 0 && (
              <section>
                <h2 className="text-xl font-bold">Practice tracks</h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {data?.subCategories.map((card) => (
                    <Link
                      key={card.id}
                      to={withUserPrefix(card.targetRoute || `/exam/${card.id}`, user?.id)}
                      className="border border-[#d1d7dc] p-4 hover:shadow-md"
                    >
                      <p className="text-xs font-bold uppercase tracking-wide text-[#6a6f73]">
                        {card.categoryTitle}
                      </p>
                      <h3 className="mt-2 text-base font-bold">{card.title}</h3>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {(data?.papers.length ?? 0) > 0 && (
              <section>
                <h2 className="text-xl font-bold">Exam papers</h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {data?.papers.map((paper) => (
                    <div key={paper.id} className="border border-[#d1d7dc] p-4">
                      <p className="text-xs font-bold uppercase tracking-wide text-[#6a6f73]">
                        {paper.examKind} · {paper.paperType}
                      </p>
                      <h3 className="mt-2 text-base font-bold">{paper.title}</h3>
                      <p className="mt-2 text-sm text-[#6a6f73]">
                        {paper.subCategoryTitle} · {paper.durationMinutes} min · Pass {paper.passingScore}%
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {(data?.games.length ?? 0) > 0 && (
              <section>
                <h2 className="text-xl font-bold">Games</h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {data?.games.map((game) => (
                    <Link
                      key={game.id}
                      to={withUserPrefix(game.path, user?.id)}
                      className="border border-[#d1d7dc] p-4 hover:shadow-md"
                    >
                      <p className="text-xs font-bold uppercase tracking-wide text-[#6a6f73]">{game.kind}</p>
                      <h3 className="mt-2 text-base font-bold">{game.title}</h3>
                      <p className="mt-2 text-sm text-[#6a6f73]">{game.description}</p>
                    </Link>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
