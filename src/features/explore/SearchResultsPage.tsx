import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { env } from '@/config/env';
import { useAuthStore } from '@/stores/auth.store';
import type { ExploreCategoryCard, ExploreMenuItem, ExploreSubCategoryCard } from './exploreMenu';

function matches(text: string, query: string) {
  return text.toLowerCase().includes(query);
}

function courseHref(path: string, userId?: string) {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  if (!userId) return `/login?redirect=${encodeURIComponent(normalized)}`;
  if (normalized.startsWith(`/${userId}/`)) return normalized;
  if (normalized.startsWith('/explore') || normalized.startsWith('/teachers') || normalized.startsWith('/pricing')) {
    return normalized.startsWith('/explore') ? `/${userId}${normalized}` : normalized;
  }
  return `/${userId}${normalized}`;
}

export function SearchResultsPage() {
  const [params] = useSearchParams();
  const query = (params.get('q') ?? '').trim();
  const needle = query.toLowerCase();
  const user = useAuthStore((state) => state.user);

  const { data: categories = [] } = useQuery<ExploreCategoryCard[]>({
    queryKey: ['public-catalog-course-categories'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/course-categories`);
      if (!res.ok) return [];
      return (await res.json()) as ExploreCategoryCard[];
    },
  });
  const { data: subCategories = [] } = useQuery<ExploreSubCategoryCard[]>({
    queryKey: ['public-catalog-sub-categories'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/sub-categories`);
      if (!res.ok) return [];
      return (await res.json()) as ExploreSubCategoryCard[];
    },
  });
  const { data: menu = [] } = useQuery<ExploreMenuItem[]>({
    queryKey: ['catalog-explore-menu'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/explore-menu`);
      if (!res.ok) return [];
      return (await res.json()) as ExploreMenuItem[];
    },
  });

  const matchedMenu = needle
    ? menu.filter((item) => matches(`${item.label} ${item.path} ${item.filterValue}`, needle))
    : [];
  const matchedCategories = needle
    ? categories.filter((card) =>
        matches(`${card.title} ${card.description} ${card.badgeLabel} ${card.countryCode}`, needle),
      )
    : [];
  const matchedSubs = needle
    ? subCategories.filter((card) => matches(`${card.title} ${card.categoryTitle}`, needle))
    : [];
  const total = matchedMenu.length + matchedCategories.length + matchedSubs.length;

  return (
    <div className="min-h-screen bg-white text-[#1c1d1f]">
      <section className="border-b border-[#d1d7dc] px-4 py-8 sm:px-8">
        <div className="mx-auto max-w-[1180px]">
          <h1 className="text-3xl font-bold">
            {query ? `${total} results for “${query}”` : 'Search for anything'}
          </h1>
        </div>
      </section>
      <div className="mx-auto max-w-[1180px] space-y-8 px-4 py-8 sm:px-8">
        {!query ? (
          <p className="text-sm text-[#6a6f73]">Type a course, exam, or Explore topic in the search bar.</p>
        ) : total === 0 ? (
          <p className="text-sm text-[#6a6f73]">No matching courses or Explore pages.</p>
        ) : (
          <>
            {matchedMenu.length > 0 && (
              <section>
                <h2 className="text-xl font-bold">Explore</h2>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {matchedMenu.map((item) => (
                    <Link
                      key={item.id}
                      to={item.path}
                      className="border border-[#d1d7dc] p-4 hover:shadow-md"
                    >
                      <p className="font-bold">{item.label}</p>
                      <p className="mt-1 text-sm text-[#6a6f73]">{item.path}</p>
                    </Link>
                  ))}
                </div>
              </section>
            )}
            {matchedCategories.length > 0 && (
              <section>
                <h2 className="text-xl font-bold">Courses</h2>
                <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {matchedCategories.map((card) => (
                    <Link
                      key={card.id}
                      to={courseHref(card.ctaLink || '/courses', user?.id)}
                      className="border border-[#d1d7dc] p-4 hover:shadow-md"
                    >
                      <p className="text-xs font-bold text-[#6a6f73]">{card.badgeLabel || card.countryCode}</p>
                      <p className="mt-2 font-bold">{card.title}</p>
                      <p className="mt-2 line-clamp-2 text-sm text-[#6a6f73]">{card.description}</p>
                    </Link>
                  ))}
                </div>
              </section>
            )}
            {matchedSubs.length > 0 && (
              <section>
                <h2 className="text-xl font-bold">Practice tracks</h2>
                <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {matchedSubs.map((card) => (
                    <Link
                      key={card.id}
                      to={courseHref(card.targetRoute || `/exam/${card.id}`, user?.id)}
                      className="border border-[#d1d7dc] p-4 hover:shadow-md"
                    >
                      <p className="text-xs font-bold text-[#6a6f73]">{card.categoryTitle}</p>
                      <p className="mt-2 font-bold">{card.title}</p>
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
