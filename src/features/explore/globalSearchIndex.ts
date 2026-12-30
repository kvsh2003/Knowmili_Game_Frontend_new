import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { env } from '@/config/env';

export type SearchItemCategory = 'courses' | 'study' | 'actions' | 'people';

export interface GlobalSearchItem {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  category: SearchItemCategory;
  to: string;
  keywords: string;
  iconType:
    | 'course'
    | 'category'
    | 'track'
    | 'theory'
    | 'alphabet'
    | 'reading'
    | 'vocab'
    | 'kanji'
    | 'path'
    | 'teacher'
    | 'country'
    | 'explore'
    | 'shop'
    | 'action';
}

async function safeFetchJson<T>(url: string, fallback: T): Promise<T> {
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return fallback;
    return (await res.json()) as T;
  } catch {
    return fallback;
  }
}

function resolveUserRoute(path: string, userId?: string) {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  if (!userId) return normalized;
  if (
    normalized.startsWith(`/${userId}/`) ||
    normalized.startsWith('/teachers/') ||
    normalized === '/pricing' ||
    normalized === '/knowmili-business' ||
    normalized === '/courses' ||
    normalized === '/login' ||
    normalized === '/register'
  ) {
    return normalized;
  }
  return `/${userId}${normalized}`;
}

export function useGlobalSearchIndex(userId?: string, enabled = true) {
  const { data: rawItems = [], isLoading, isFetching, refetch } = useQuery<GlobalSearchItem[]>({
    queryKey: ['global-web-search-index', userId ?? 'guest'],
    enabled,
    staleTime: 15_000,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      const base = env.VITE_API_BASE_URL;
      const [
        courses,
        categories,
        subCategories,
        countries,
        theoryLessons,
        learningPaths,
        exploreMenu,
        alphabets,
        readings,
        vocabBanks,
        kanjiBanks,
        shopProducts,
        lecturersPayload,
      ] = await Promise.all([
        safeFetchJson<
          Array<{
            id: string;
            slug?: string;
            englishName?: string;
            japaneseName?: string;
            shortDescription?: string;
            level?: string;
            countryCode?: string;
          }>
        >(`${base}/catalog/courses`, []),
        safeFetchJson<
          Array<{
            id: string;
            title?: string;
            description?: string;
            badgeLabel?: string;
            ctaLink?: string;
            countryCode?: string;
          }>
        >(`${base}/catalog/course-categories`, []),
        safeFetchJson<
          Array<{
            id: string;
            title?: string;
            categoryTitle?: string;
            targetRoute?: string;
            description?: string;
          }>
        >(`${base}/catalog/sub-categories`, []),
        safeFetchJson<
          Array<{
            id: string;
            code?: string;
            name?: string;
            nativeName?: string;
            tagline?: string;
            isLocked?: boolean;
          }>
        >(`${base}/catalog/countries`, []),
        safeFetchJson<
          Array<{
            id: string;
            title?: string;
            summary?: string;
            topic?: string;
            subCategoryTitle?: string;
          }>
        >(`${base}/catalog/theory`, []),
        safeFetchJson<
          Array<{
            id: string;
            title?: string;
            subCategoryId?: string;
            subCategoryTitle?: string;
            description?: string;
          }>
        >(`${base}/catalog/learning-paths`, []),
        safeFetchJson<
          Array<{
            id: string;
            label?: string;
            path?: string;
            filterValue?: string;
          }>
        >(`${base}/catalog/explore-menu`, []),
        safeFetchJson<
          Array<{
            id: string;
            title?: string;
            scriptType?: string;
            description?: string;
          }>
        >(`${base}/catalog/foundation/alphabet-practice`, []),
        safeFetchJson<
          Array<{
            id: string;
            title?: string;
            subCategoryTitle?: string;
            description?: string;
          }>
        >(`${base}/catalog/foundation/reading-practice`, []),
        safeFetchJson<
          Array<{
            id: string;
            title?: string;
            courseTitle?: string;
            entries?: Array<{ japanese?: string; romaji?: string; meaning?: string }>;
          }>
        >(`${base}/catalog/vocabulary-banks`, []),
        safeFetchJson<
          Array<{
            id: string;
            title?: string;
            courseTitle?: string;
            chapters?: Array<{ title?: string; characters?: Array<{ character?: string; meaning?: string }> }>;
          }>
        >(`${base}/catalog/kanji-banks`, []),
        safeFetchJson<
          Array<{
            id: string;
            title?: string;
            description?: string;
            category?: string;
          }>
        >(`${base}/catalog/shop/products`, []),
        safeFetchJson<{
          lecturers?: Array<{
            userId?: string;
            id?: string;
            fullName?: string;
            professionalTitle?: string;
            bio?: string;
            country?: string;
            subjects?: Array<{ title?: string }>;
          }>;
        }>(`${base}/teacher-ecosystem/lecturers`, { lecturers: [] }),
      ]);

      const items: GlobalSearchItem[] = [];

      // 1. Live Published Courses
      for (const c of Array.isArray(courses) ? courses : []) {
        if (!c.englishName) continue;
        items.push({
          id: `course:${c.id}`,
          title: c.englishName,
          subtitle: c.japaneseName || c.shortDescription || `${c.countryCode ?? 'JP'} Course`,
          badge: c.level || 'Course',
          category: 'courses',
          to: c.slug ? `/play/${c.slug}` : '/courses',
          keywords: `${c.englishName} ${c.japaneseName ?? ''} ${c.shortDescription ?? ''} ${c.level ?? ''} ${c.countryCode ?? ''}`,
          iconType: 'course',
        });
      }

      // 2. Live Course Categories
      for (const cat of Array.isArray(categories) ? categories : []) {
        if (!cat.title) continue;
        items.push({
          id: `cat:${cat.id}`,
          title: cat.title,
          subtitle: cat.description || `${cat.countryCode ?? 'JP'} Category`,
          badge: cat.badgeLabel || cat.countryCode || 'Category',
          category: 'courses',
          to: resolveUserRoute(cat.ctaLink || '/courses', userId),
          keywords: `${cat.title} ${cat.description ?? ''} ${cat.badgeLabel ?? ''} ${cat.countryCode ?? ''}`,
          iconType: 'category',
        });
      }

      // 3. Live Sub-Categories / Exam Tracks
      for (const sub of Array.isArray(subCategories) ? subCategories : []) {
        if (!sub.title) continue;
        items.push({
          id: `sub:${sub.id}`,
          title: sub.title,
          subtitle: sub.categoryTitle ? `${sub.categoryTitle} • Practice Track` : 'Practice Track',
          badge: 'Track',
          category: 'courses',
          to: resolveUserRoute(sub.targetRoute || `/exam/${sub.id}`, userId),
          keywords: `${sub.title} ${sub.categoryTitle ?? ''} ${sub.description ?? ''}`,
          iconType: 'track',
        });
      }

      // 4. Live Learning Paths
      for (const lp of Array.isArray(learningPaths) ? learningPaths : []) {
        if (!lp.title) continue;
        items.push({
          id: `path:${lp.id}`,
          title: lp.title,
          subtitle: lp.subCategoryTitle || lp.description || 'Guided Learning Map',
          badge: 'Roadmap',
          category: 'courses',
          to: userId
            ? `/${userId}/dashboard/guide${lp.subCategoryId ? `?subCategoryId=${encodeURIComponent(lp.subCategoryId)}` : ''}`
            : `/login?redirect=${encodeURIComponent('/dashboard/guide')}`,
          keywords: `${lp.title} ${lp.subCategoryTitle ?? ''} ${lp.description ?? ''} roadmap guide path`,
          iconType: 'path',
        });
      }

      // 5. Live Theory Lessons
      for (const th of Array.isArray(theoryLessons) ? theoryLessons : []) {
        if (!th.title) continue;
        items.push({
          id: `theory:${th.id}`,
          title: th.title,
          subtitle: th.summary || th.subCategoryTitle || th.topic || 'Theory Lesson',
          badge: 'Theory',
          category: 'study',
          to: resolveUserRoute(`/foundation/theory/${th.id}`, userId),
          keywords: `${th.title} ${th.summary ?? ''} ${th.topic ?? ''} ${th.subCategoryTitle ?? ''} theory grammar notes`,
          iconType: 'theory',
        });
      }

      // 6. Live Alphabet Practices
      for (const al of Array.isArray(alphabets) ? alphabets : []) {
        if (!al.title) continue;
        items.push({
          id: `alpha:${al.id}`,
          title: al.title,
          subtitle: al.description || `${al.scriptType ?? 'Japanese'} Alphabet Practice`,
          badge: 'Alphabet',
          category: 'study',
          to: resolveUserRoute(`/foundation/alphabet/${al.id}`, userId),
          keywords: `${al.title} ${al.scriptType ?? ''} ${al.description ?? ''} hiragana katakana alphabet letters`,
          iconType: 'alphabet',
        });
      }

      // 7. Live Reading Practices
      for (const rd of Array.isArray(readings) ? readings : []) {
        if (!rd.title) continue;
        items.push({
          id: `read:${rd.id}`,
          title: rd.title,
          subtitle: rd.subCategoryTitle || rd.description || 'Voice Reading Practice',
          badge: 'Reading',
          category: 'study',
          to: resolveUserRoute(`/foundation/reading/${rd.id}`, userId),
          keywords: `${rd.title} ${rd.subCategoryTitle ?? ''} ${rd.description ?? ''} reading voice speaking`,
          iconType: 'reading',
        });
      }

      // 8. Live Vocabulary Banks
      for (const vb of Array.isArray(vocabBanks) ? vocabBanks : []) {
        if (!vb.title) continue;
        const sampleWords = (vb.entries ?? [])
          .slice(0, 12)
          .map((e) => `${e.japanese ?? ''} ${e.romaji ?? ''} ${e.meaning ?? ''}`)
          .join(' ');
        items.push({
          id: `vocab:${vb.id}`,
          title: vb.title,
          subtitle: vb.courseTitle ? `${vb.courseTitle} • Vocabulary Bank` : 'Vocabulary Bank',
          badge: 'Vocab',
          category: 'study',
          to: userId ? `/${userId}/dashboard/vocabulary` : '/login?redirect=/dashboard/vocabulary',
          keywords: `${vb.title} ${vb.courseTitle ?? ''} ${sampleWords} vocabulary words`,
          iconType: 'vocab',
        });
      }

      // 9. Live Kanji Banks
      for (const kb of Array.isArray(kanjiBanks) ? kanjiBanks : []) {
        if (!kb.title) continue;
        const sampleKanji = (kb.chapters ?? [])
          .slice(0, 6)
          .flatMap((ch) => [
            ch.title ?? '',
            ...(ch.characters ?? []).slice(0, 8).map((c) => `${c.character ?? ''} ${c.meaning ?? ''}`),
          ])
          .join(' ');
        items.push({
          id: `kanji:${kb.id}`,
          title: kb.title,
          subtitle: kb.courseTitle ? `${kb.courseTitle} • Kanji Bank` : 'Kanji Bank',
          badge: 'Kanji',
          category: 'study',
          to: userId ? `/${userId}/dashboard/kanji` : '/login?redirect=/dashboard/kanji',
          keywords: `${kb.title} ${kb.courseTitle ?? ''} ${sampleKanji} kanji stroke writing`,
          iconType: 'kanji',
        });
      }

      // 10. Live Explore Menu Pages
      for (const ex of Array.isArray(exploreMenu) ? exploreMenu : []) {
        if (!ex.label || !ex.path) continue;
        items.push({
          id: `explore:${ex.id}`,
          title: ex.label,
          subtitle: ex.path,
          badge: 'Explore',
          category: 'actions',
          to: ex.path,
          keywords: `${ex.label} ${ex.path} ${ex.filterValue ?? ''} explore`,
          iconType: 'explore',
        });
      }

      // 11. Live Countries
      for (const cn of Array.isArray(countries) ? countries : []) {
        if (!cn.name) continue;
        items.push({
          id: `country:${cn.id}`,
          title: `${cn.name}${cn.nativeName && cn.nativeName !== cn.name ? ` (${cn.nativeName})` : ''}`,
          subtitle: cn.tagline || (cn.isLocked ? 'Coming soon destination' : 'Open study destination'),
          badge: cn.isLocked ? 'Soon' : cn.code || 'Country',
          category: 'people',
          to: '/courses',
          keywords: `${cn.name} ${cn.nativeName ?? ''} ${cn.code ?? ''} ${cn.tagline ?? ''} country destination`,
          iconType: 'country',
        });
      }

      // 12. Live Verified Teachers / Lecturers
      const lecturers = Array.isArray(lecturersPayload?.lecturers)
        ? lecturersPayload.lecturers
        : Array.isArray(lecturersPayload)
          ? (lecturersPayload as Array<{
              userId?: string;
              id?: string;
              fullName?: string;
              professionalTitle?: string;
              bio?: string;
              country?: string;
              subjects?: Array<{ title?: string }>;
            }>)
          : [];
      for (const t of lecturers) {
        const tid = t.userId || t.id;
        if (!tid || !t.fullName) continue;
        const subj = (t.subjects ?? []).map((s) => s.title ?? '').join(' ');
        items.push({
          id: `teacher:${tid}`,
          title: t.fullName,
          subtitle: t.professionalTitle || t.country || 'Verified Knowmili Teacher',
          badge: 'Teacher',
          category: 'people',
          to: `/teachers/${tid}`,
          keywords: `${t.fullName} ${t.professionalTitle ?? ''} ${t.bio ?? ''} ${t.country ?? ''} ${subj} teacher tutor mentor`,
          iconType: 'teacher',
        });
      }

      // 13. Live Shop Items
      for (const prod of Array.isArray(shopProducts) ? shopProducts : []) {
        if (!prod.title) continue;
        items.push({
          id: `shop:${prod.id}`,
          title: prod.title,
          subtitle: prod.description || 'Knowmili Reward Shop',
          badge: 'Shop',
          category: 'actions',
          to: userId ? `/${userId}/dashboard/shop` : '/pricing',
          keywords: `${prod.title} ${prod.description ?? ''} ${prod.category ?? ''} shop gems hearts`,
          iconType: 'shop',
        });
      }

      return items;
    },
  });

  // Always-available core platform pages & actions (merged with live DB items)
  const staticActions = useMemo<GlobalSearchItem[]>(() => {
    const dashBase = userId ? `/${userId}/dashboard` : '/dashboard';
    return [
      {
        id: 'act:courses',
        title: 'Explore Courses & Destinations',
        subtitle: 'Interactive 3D globe & country skill tracks',
        badge: 'Page',
        category: 'actions',
        to: '/courses',
        keywords: 'courses countries globe jlpt jft ssw explore catalog',
        iconType: 'course',
      },
      {
        id: 'act:dashboard',
        title: 'Student Dashboard',
        subtitle: 'Your daily XP, active courses & quests',
        badge: 'Workspace',
        category: 'actions',
        to: dashBase,
        keywords: 'dashboard home student workspace quests xp',
        iconType: 'action',
      },
      {
        id: 'act:guide',
        title: 'Learning Guide Adventure Map',
        subtitle: 'Interactive 3D level roadmap & skip exams',
        badge: 'Map',
        category: 'actions',
        to: `${dashBase}/guide`,
        keywords: 'learning guide map roadmap levels skip exam adventure',
        iconType: 'path',
      },
      {
        id: 'act:theory',
        title: 'Theory Library',
        subtitle: 'Grammar, kana, kanji & SSW notes',
        badge: 'Library',
        category: 'study',
        to: userId ? `${dashBase}/theory` : '/theory',
        keywords: 'theory library grammar notes kanji kana explanations',
        iconType: 'theory',
      },
      {
        id: 'act:pricing',
        title: 'Subscribe & Plans',
        subtitle: 'Knowmili Pro, unlimited hearts & mock exams',
        badge: 'Plans',
        category: 'actions',
        to: '/pricing',
        keywords: 'pricing subscribe plans pro membership checkout',
        iconType: 'shop',
      },
      {
        id: 'act:teach',
        title: 'Teach on Knowmili',
        subtitle: 'Educator studio, live classes & verified teachers',
        badge: 'Educators',
        category: 'people',
        to: '/knowmili-business',
        keywords: 'teach on knowmili business teacher studio become instructor',
        iconType: 'teacher',
      },
      {
        id: 'act:streak',
        title: 'Streak Calendar & Daily Goal',
        subtitle: 'Protect your flame streak and view monthly XP',
        badge: 'Events',
        category: 'actions',
        to: `${dashBase}/streak`,
        keywords: 'streak calendar flame freeze daily xp goal',
        iconType: 'action',
      },
      {
        id: 'act:leaderboards',
        title: 'Weekly Leaderboards',
        subtitle: 'Compete in live Knowmili leagues',
        badge: 'Leagues',
        category: 'actions',
        to: `${dashBase}/leaderboards`,
        keywords: 'leaderboards league rank trophy competition',
        iconType: 'action',
      },
      {
        id: 'act:find-teacher',
        title: 'Find a Personal Teacher',
        subtitle: 'Browse 1-on-1 verified exam coaches',
        badge: 'Coaching',
        category: 'people',
        to: `${dashBase}/find-teacher`,
        keywords: 'find teacher hire coach tutor mentor 1 on 1',
        iconType: 'teacher',
      },
    ];
  }, [userId]);

  const allItems = useMemo(() => [...rawItems, ...staticActions], [rawItems, staticActions]);

  return { items: allItems, isLoading, isFetching, refetch };
}

export function searchGlobalItems(
  items: GlobalSearchItem[],
  query: string,
  categoryFilter: SearchItemCategory | 'all' = 'all',
): GlobalSearchItem[] {
  const filteredByCat =
    categoryFilter === 'all' ? items : items.filter((item) => item.category === categoryFilter);

  const q = query.trim().toLowerCase();
  if (!q) return filteredByCat;

  const tokens = q.split(/\s+/).filter(Boolean);

  return filteredByCat
    .map((item) => {
      const titleLower = item.title.toLowerCase();
      const subLower = item.subtitle.toLowerCase();
      const hay = `${titleLower} ${subLower} ${item.badge.toLowerCase()} ${item.keywords.toLowerCase()}`;

      const matchesAll = tokens.every((t) => hay.includes(t));
      if (!matchesAll) return null;

      let score = 10;
      if (titleLower === q) score += 100;
      else if (titleLower.startsWith(q)) score += 60;
      else if (titleLower.includes(q)) score += 35;
      else if (subLower.includes(q)) score += 15;

      return { item, score };
    })
    .filter((entry): entry is { item: GlobalSearchItem; score: number } => Boolean(entry))
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.item);
}
