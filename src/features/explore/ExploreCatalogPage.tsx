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

const BADGE_TINTS = ['#72D88E', '#FDE047', '#4D73FF', '#FF6B3D'] as const;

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
    <div className="min-h-screen bg-[#FAF9F5] pb-16 text-[#111111]">
      {/* Full-Width Warm Ivory Hero */}
      <section className="w-full px-3 pt-4 sm:px-5 sm:pt-5">
        <div className="rounded-[32px] border border-black/6 bg-[#F4F1E8] px-6 py-9 sm:px-10 sm:py-12">
          <span className="inline-flex items-center rounded-full bg-white px-3.5 py-1 text-xs font-extrabold text-[#111111] shadow-xs">
            Explore
          </span>
          <h1 className="mt-3 text-3xl font-black tracking-tight text-[#111111] sm:text-5xl">
            <span className="inline-block rounded-2xl bg-[#7CE59B] px-3 py-0.5 text-[#111111]">
              {item?.label ?? 'Explore Knowmili'}
            </span>
          </h1>
          <p className="mt-3 max-w-2xl text-sm font-medium text-neutral-600 sm:text-base">
            Courses and exams on this page follow the filter saved for this Explore path.
          </p>
        </div>
      </section>

      <div className="w-full space-y-10 px-3 py-8 sm:px-5">
        {(data?.children.length ?? 0) > 0 && (
          <section>
            <h2 className="text-xl font-black text-[#111111]">Browse {item?.label}</h2>
            <div className="mt-4 flex flex-wrap gap-2.5">
              {data?.children.map((child) => (
                <Link
                  key={child.id}
                  to={user ? `/${user.id}${child.path}` : child.path}
                  className="rounded-full border border-black/15 bg-white px-5 py-2 text-xs font-extrabold text-[#111111] shadow-xs transition hover:border-[#111111] hover:bg-[#111111] hover:text-white sm:text-sm"
                >
                  {child.label}
                </Link>
              ))}
            </div>
          </section>
        )}

        {isLoading ? (
          <div className="rounded-[24px] border border-black/8 bg-white p-10 text-center text-sm font-semibold text-neutral-500">
            Loading this Explore page...
          </div>
        ) : empty ? (
          <div className="rounded-[28px] border border-dashed border-black/15 bg-white p-12 text-center">
            <h2 className="text-lg font-black text-[#111111]">No matching courses yet</h2>
            <p className="mt-2 text-sm text-neutral-600">
              Add a course that matches this filter, or change the filter in Admin Explore Menu.
            </p>
          </div>
        ) : (
          <>
            {(data?.categories.length ?? 0) > 0 && (
              <section>
                <h2 className="text-2xl font-black text-[#111111]">Courses</h2>
                <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {data?.categories.map((card, idx) => {
                    const tint = BADGE_TINTS[idx % BADGE_TINTS.length];
                    const isDarkBadge = tint === '#4D73FF' || tint === '#FF6B3D';
                    return (
                      <Link
                        key={card.id}
                        to={withUserPrefix(card.ctaLink || '/courses', user?.id)}
                        className="group flex flex-col justify-between rounded-[26px] border border-black/8 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-[#111111]/30 hover:shadow-md"
                      >
                        <div>
                          <span
                            className={`inline-block rounded-full px-3 py-1 text-[11px] font-extrabold uppercase tracking-wide ${
                              isDarkBadge ? 'text-white' : 'text-[#111111]'
                            }`}
                            style={{ backgroundColor: tint }}
                          >
                            {card.badgeLabel || card.countryCode}
                          </span>
                          <h3 className="mt-4 text-lg font-black leading-snug text-[#111111]">
                            {card.title}
                          </h3>
                          <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-neutral-600">
                            {card.description}
                          </p>
                        </div>
                        <div className="mt-5 flex items-center justify-between border-t border-black/6 pt-4">
                          <span className="text-xs font-extrabold text-[#111111]">
                            {card.ctaText || 'Open course'}
                          </span>
                          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#111111] text-white transition group-hover:translate-x-0.5">
                            <ArrowRight className="h-3.5 w-3.5" />
                          </span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </section>
            )}

            {(data?.subCategories.length ?? 0) > 0 && (
              <section>
                <h2 className="text-2xl font-black text-[#111111]">Practice tracks</h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {data?.subCategories.map((card) => (
                    <Link
                      key={card.id}
                      to={withUserPrefix(card.targetRoute || `/exam/${card.id}`, user?.id)}
                      className="group flex flex-col justify-between rounded-[24px] border border-black/8 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-[#111111]/30 hover:shadow-md"
                    >
                      <div>
                        <p className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-500">
                          {card.categoryTitle}
                        </p>
                        <h3 className="mt-2 text-base font-black text-[#111111]">{card.title}</h3>
                      </div>
                      <span className="mt-4 inline-flex items-center gap-1 text-xs font-extrabold text-[#111111]">
                        <span>Start Track</span>
                        <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
                      </span>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {(data?.papers.length ?? 0) > 0 && (
              <section>
                <h2 className="text-2xl font-black text-[#111111]">Exam papers</h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {data?.papers.map((paper) => (
                    <div
                      key={paper.id}
                      className="rounded-[24px] border border-black/8 bg-white p-5 shadow-sm"
                    >
                      <span className="inline-block rounded-full bg-[#FDE047] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#111111]">
                        {paper.examKind} · {paper.paperType}
                      </span>
                      <h3 className="mt-3 text-base font-black text-[#111111]">{paper.title}</h3>
                      <p className="mt-2 text-xs font-medium text-neutral-600">
                        {paper.subCategoryTitle} · {paper.durationMinutes} min · Pass{' '}
                        {paper.passingScore}%
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {(data?.games.length ?? 0) > 0 && (
              <section>
                <h2 className="text-2xl font-black text-[#111111]">Games</h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {data?.games.map((game) => (
                    <Link
                      key={game.id}
                      to={withUserPrefix(game.path, user?.id)}
                      className="group rounded-[24px] border border-black/8 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-[#111111]/30 hover:shadow-md"
                    >
                      <span className="inline-block rounded-full bg-[#4D73FF] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
                        {game.kind}
                      </span>
                      <h3 className="mt-3 text-base font-black text-[#111111]">{game.title}</h3>
                      <p className="mt-2 text-sm text-neutral-600">{game.description}</p>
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
