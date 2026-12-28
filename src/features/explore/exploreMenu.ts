import { useQuery } from '@tanstack/react-query';
import { env } from '@/config/env';

export interface ExploreMenuItem {
  id: string;
  parentId: string | null;
  label: string;
  path: string;
  filterType: string;
  filterValue: string;
  displayOrder: number;
  status: string;
  showOnHome: boolean;
}

export interface ExploreCategoryCard {
  id: string;
  title: string;
  badgeLabel: string;
  description: string;
  ctaText: string;
  ctaLink: string;
  accentColor: string;
  countryCode: string;
}

export interface ExploreSubCategoryCard {
  id: string;
  title: string;
  categoryId: string;
  categoryTitle: string;
  targetRoute: string;
}

export interface ExplorePaperCard {
  id: string;
  title: string;
  examKind: string;
  paperType: string;
  subCategoryId: string;
  subCategoryTitle: string;
  durationMinutes: number;
  passingScore: number;
}

export interface ExploreGameCard {
  id: string;
  title: string;
  description: string;
  path: string;
  kind: string;
}

export interface ExplorePagePayload {
  item: ExploreMenuItem | null;
  children: ExploreMenuItem[];
  categories: ExploreCategoryCard[];
  subCategories: ExploreSubCategoryCard[];
  papers: ExplorePaperCard[];
  games: ExploreGameCard[];
}

export function useExploreMenu() {
  return useQuery<ExploreMenuItem[]>({
    queryKey: ['catalog-explore-menu'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/explore-menu`, { cache: 'no-store' });
      if (!res.ok) return [];
      return (await res.json()) as ExploreMenuItem[];
    },
  });
}

export function exploreChildren(items: ExploreMenuItem[], parentId: string | null) {
  return items
    .filter((item) => item.parentId === parentId)
    .sort((a, b) => a.displayOrder - b.displayOrder || a.label.localeCompare(b.label));
}

export function stripUserExplorePath(pathname: string, userId?: string) {
  if (userId && pathname.startsWith(`/${userId}/explore`)) {
    return pathname.slice(`/${userId}`.length) || '/explore';
  }
  return pathname;
}
