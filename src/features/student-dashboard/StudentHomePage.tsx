import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import { env } from '@/config/env';
import { PlacementAd, SocialStrip } from '@/features/marketing/marketingShared';
import { useAuthStore } from '@/stores/auth.store';
import {
  exploreChildren,
  useExploreMenu,
  type ExplorePagePayload,
} from '@/features/explore/exploreMenu';

function courseHref(path: string, userId?: string) {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  if (!userId) return `/login?redirect=${encodeURIComponent(normalized)}`;
  if (normalized.startsWith(`/${userId}/`)) return normalized;
  return `/${userId}${normalized}`;
}

export function StudentHomePage() {
  const user = useAuthStore((state) => state.user);
  const { data: menu = [] } = useExploreMenu();
  const homeRoots = exploreChildren(menu, null).filter((item) => item.showOnHome);
  const languageItem = menu.find((item) => item.id === 'explore-japanese') ?? menu.find((item) => item.label === 'Japanese');
  const skillsItem =
    menu.find((item) => item.id === 'explore-ssw') ??
    menu.find((item) => item.label.toLowerCase().includes('ssw'));

  const { data: languagePage } = useQuery<ExplorePagePayload>({
    queryKey: ['catalog-explore-page', languageItem?.path ?? ''],
    enabled: Boolean(languageItem?.path),
    queryFn: async () => {
      const res = await fetch(
        `${env.VITE_API_BASE_URL}/catalog/explore-page?path=${encodeURIComponent(languageItem?.path ?? '')}`,
      );
      return (await res.json()) as ExplorePagePayload;
    },
  });

  const { data: skillsPage } = useQuery<ExplorePagePayload>({
    queryKey: ['catalog-explore-page', skillsItem?.path ?? ''],
    enabled: Boolean(skillsItem?.path),
    queryFn: async () => {
      const res = await fetch(
        `${env.VITE_API_BASE_URL}/catalog/explore-page?path=${encodeURIComponent(skillsItem?.path ?? '')}`,
      );
      return (await res.json()) as ExplorePagePayload;
    },
  });

  const featured = [
    ...(languagePage?.categories ?? []),
    ...(skillsPage?.categories ?? []),
  ].filter((card, index, list) => list.findIndex((item) => item.id === card.id) === index);

  return (
    <div className="min-h-screen bg-white text-[#1c1d1f]">
      <section className="bg-[#f7f9fa]">
        <div className="mx-auto grid max-w-[1340px] items-center gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_420px] lg:py-14">
          <div>
            <p className="text-sm font-bold text-[#a435f0]">Knowmili learning</p>
            <h1 className="mt-3 max-w-xl text-4xl font-bold leading-tight sm:text-5xl">
              Learn Japanese, exam skills, and career practice in one place
            </h1>
            <p className="mt-4 max-w-lg text-base text-[#6a6f73]">
              Open Explore to browse exam practice, certificates, complete exams, mock papers,
              teachers, and games. Each path shows only the matching courses.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to="/explore/exam-practice"
                className="inline-flex h-12 items-center bg-[#a435f0] px-5 text-sm font-bold text-white hover:bg-[#8710d8]"
              >
                Explore courses
              </Link>
              <Link
                to="/pricing"
                className="inline-flex h-12 items-center border border-[#1c1d1f] px-5 text-sm font-bold"
              >
                See plans
              </Link>
            </div>
          </div>
          <div className="overflow-hidden bg-[#1c1d1f] text-white">
            <img
              src="/images_hero/Green Dog Waving Animation.gif"
              alt="Knowmili mascot"
              className="h-56 w-full object-contain bg-[#2d2f31] sm:h-72"
            />
            <div className="p-5">
              <p className="text-lg font-bold">Start with Japanese N5 or Japan SSW practice</p>
              <p className="mt-2 text-sm text-[#d1d7dc]">
                Language tracks and skilled-worker exam practice stay on their own Explore paths.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1340px] px-4 py-10 sm:px-6">
        <h2 className="text-2xl font-bold">A broad selection of courses</h2>
        <p className="mt-2 text-sm text-[#6a6f73]">
          Choose a goal from Explore. The page filters to that path.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          {homeRoots.map((item) => (
            <Link
              key={item.id}
              to={item.path}
              className="border border-[#1c1d1f] px-4 py-2 text-sm font-bold hover:bg-[#f7f9fa]"
            >
              {item.label}
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-[1340px] px-4 pb-10 sm:px-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold">Students are viewing</h2>
            <p className="mt-1 text-sm text-[#6a6f73]">Japanese language and Japan SSW exam practice</p>
          </div>
          <Link to="/explore/exam-practice/languages/japanese" className="text-sm font-bold text-[#a435f0]">
            See Japanese
          </Link>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((card) => (
            <Link
              key={card.id}
              to={courseHref(card.ctaLink || '/courses', user?.id)}
              className="border border-[#d1d7dc] bg-white hover:shadow-md"
            >
              <div className="flex h-36 items-end p-4 text-white" style={{ backgroundColor: card.accentColor || '#1c1d1f' }}>
                <span className="text-xs font-bold uppercase tracking-wide">{card.badgeLabel || card.countryCode}</span>
              </div>
              <div className="p-4">
                <h3 className="text-base font-bold leading-snug">{card.title}</h3>
                <p className="mt-2 line-clamp-2 text-sm text-[#6a6f73]">{card.description}</p>
                <p className="mt-3 inline-flex items-center text-sm font-bold text-[#a435f0]">
                  {card.ctaText || 'Open course'}
                  <ArrowRight className="ml-1 h-4 w-4" />
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="border-y border-[#d1d7dc] bg-[#f7f9fa]">
        <div className="mx-auto grid max-w-[1340px] gap-4 px-4 py-8 sm:px-6 lg:grid-cols-2">
          <SocialStrip />
          <PlacementAd placement="home" />
        </div>
      </section>

      <section className="mx-auto max-w-[1340px] px-4 py-12 sm:px-6">
        <div className="grid gap-4 md:grid-cols-3">
          {[
            { title: 'Exam practice Courses', path: '/explore/exam-practice', text: 'Languages, SSW skills, and practice tracks.' },
            { title: 'Mock Exam Practice', path: '/explore/mock-exam-practice', text: 'Timed mock papers for exam day.' },
            { title: 'Find a Teacher', path: '/teachers', text: 'Learn with a teacher who matches your course.' },
          ].map((card) => (
            <Link key={card.path} to={card.path} className="border border-[#d1d7dc] p-5 hover:shadow-md">
              <h3 className="text-lg font-bold">{card.title}</h3>
              <p className="mt-2 text-sm text-[#6a6f73]">{card.text}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
