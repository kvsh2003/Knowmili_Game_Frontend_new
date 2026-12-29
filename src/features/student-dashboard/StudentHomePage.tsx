import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Gamepad2,
  Globe,
  Play,
  Star,
  Users,
} from 'lucide-react';
import { GeminiIcon as Sparkles } from '@/components/ui/GeminiIcon';
import { env } from '@/config/env';
import { PlacementAd, SocialStrip } from '@/features/marketing/marketingShared';
import { useAuthStore } from '@/stores/auth.store';
import {
  exploreChildren,
  useExploreMenu,
  type ExplorePagePayload,
} from '@/features/explore/exploreMenu';
import heroBanner1 from '@/assets/landing/hero-banner-1.jpg';
import heroBanner3 from '@/assets/landing/hero-banner-3.jpg';
import skillCard1 from '@/assets/landing/skill-card-1.jpg';
import skillCard2 from '@/assets/landing/skill-card-2.jpg';
import skillCard3 from '@/assets/landing/skill-card-3.jpg';
import courseJlptN5 from '@/assets/landing/course-jlpt-n5.jpg';
import courseSswCare from '@/assets/landing/course-ssw-care.jpg';
import courseListening from '@/assets/landing/course-listening.jpg';
import courseKanji from '@/assets/landing/course-kanji.jpg';
import featureGamified from '@/assets/landing/feature-gamified.jpg';

interface PublicCategoryCard {
  id: string;
  title: string;
  badgeLabel: string;
  description: string;
  ctaText: string;
  ctaLink: string;
  accentColor: string;
  countryCode: string;
}

function courseHref(path: string, userId?: string) {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  if (!userId) return `/login?redirect=${encodeURIComponent(normalized)}`;
  if (normalized.startsWith(`/${userId}/`)) return normalized;
  return `/${userId}${normalized}`;
}

const COURSE_THUMBNAILS = [
  courseJlptN5,
  courseSswCare,
  courseListening,
  courseKanji,
] as const;

const CARD_PASTELS = ['#FEF08A', '#FED7AA', '#BAE6FD', '#BBF7D0'] as const;

const GOAL_FEATURES = [
  {
    id: 'hands-on',
    number: '01',
    title: 'Gamified hands-on drills',
    description:
      'Build real Japanese & exam fluency through bite-sized levels, XP streaks, listening prompts, and instant theory feedback.',
    badge: 'Interactive Practice',
    ctaLabel: 'Explore practice tracks',
    ctaTo: '/explore/exam-practice',
    image: featureGamified,
    tint: '#FEF08A',
    Icon: Gamepad2,
  },
  {
    id: 'cert-prep',
    number: '02',
    title: 'Timed mock exam papers',
    description:
      'Train for JLPT, JFT-Basic, and Japan SSW with realistic timed sections, auto-scoring, and mistake replay.',
    badge: 'Exam Readiness',
    ctaLabel: 'Open mock exams',
    ctaTo: '/explore/mock-exam-practice',
    image: courseListening,
    tint: '#BAE6FD',
    Icon: Clock,
  },
  {
    id: 'theory-kanji',
    number: '03',
    title: 'Theory, vocabulary & kanji banks',
    description:
      'Read clear Sinhala and English grammar explanations alongside stroke-guided kanji and native audio vocabulary.',
    badge: 'Deep Mastery',
    ctaLabel: 'Browse theory library',
    ctaTo: '/courses',
    image: courseKanji,
    tint: '#FED7AA',
    Icon: BookOpen,
  },
  {
    id: 'live-teachers',
    number: '04',
    title: '1-on-1 live teacher sessions',
    description:
      'Book verified tutors for conversation practice, exam coaching, and personalized study roadmaps.',
    badge: 'Live Coaching',
    ctaLabel: 'Meet our teachers',
    ctaTo: '/teachers',
    image: heroBanner3,
    tint: '#BBF7D0',
    Icon: Users,
  },
] as const;

const TESTIMONIALS = [
  {
    id: 't1',
    quote:
      'Knowmili made JLPT N5 grammar and listening feel effortless. Having Sinhala explanations right inside each question saved me months.',
    name: 'Kavindu Perera',
    role: 'Passed JLPT N5 • Tokyo Track',
    highlight: '#FDE047',
    courseLabel: 'View Japanese N5 track',
    to: '/explore/exam-practice/languages/japanese',
  },
  {
    id: 't2',
    quote:
      'The timed mock papers and mistake replay mode showed me the exact kanji and particles I kept missing before my JFT-Basic exam.',
    name: 'Nethmi Fernando',
    role: 'JFT-Basic Certified Learner',
    highlight: '#BAE6FD',
    courseLabel: 'Explore mock exams',
    to: '/explore/mock-exam-practice',
  },
  {
    id: 't3',
    quote:
      'Combining daily gamified drills with weekly 1-on-1 teacher sessions gave me total confidence for my Japan SSW interview.',
    name: 'Kasun Jayawardena',
    role: 'Japan SSW Hospitality Candidate',
    highlight: '#BBF7D0',
    courseLabel: 'Explore SSW practice',
    to: '/explore/exam-practice',
  },
] as const;

function StarburstIcon({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="currentColor" className={className} aria-hidden="true">
      <path d="M32 2l5.2 21.8L56 12l-11.8 18.8L62 32l-17.8 5.2L56 52l-18.8-11.8L32 62l-5.2-21.8L8 52l11.8-18.8L2 32l17.8-5.2L8 12l18.8 11.8z" />
    </svg>
  );
}

function CircularExploreBadge() {
  return (
    <Link
      to="/explore/exam-practice"
      aria-label="Explore more courses"
      className="group relative inline-flex h-[106px] w-[106px] items-center justify-center rounded-full transition hover:scale-105"
    >
      <svg
        viewBox="0 0 120 120"
        className="h-full w-full animate-[spin_18s_linear_infinite]"
        aria-hidden="true"
      >
        <defs>
          <path
            id="knowmiliCircleTextPath"
            d="M 60, 60 m -44, 0 a 44,44 0 1,1 88,0 a 44,44 0 1,1 -88,0"
          />
        </defs>
        <text
          fill="#111111"
          fontSize="10.2"
          fontWeight="700"
          letterSpacing="2.4"
        >
          <textPath href="#knowmiliCircleTextPath">
            EXPLORE MORE COURSES • START NOW •
          </textPath>
        </text>
      </svg>
      <span className="absolute flex h-11 w-11 items-center justify-center rounded-full border border-[#111111]/20 bg-white text-[#111111] shadow-xs transition group-hover:bg-[#111111] group-hover:text-white">
        <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
      </span>
    </Link>
  );
}

export function StudentHomePage() {
  const user = useAuthStore((state) => state.user);
  const { data: menu = [] } = useExploreMenu();
  const homeRoots = exploreChildren(menu, null).filter((item) => item.showOnHome);
  const languageItem =
    menu.find((item) => item.id === 'explore-japanese') ??
    menu.find((item) => item.label === 'Japanese');
  const skillsItem =
    menu.find((item) => item.id === 'explore-ssw') ??
    menu.find((item) => item.label.toLowerCase().includes('ssw'));

  const [activeTabId, setActiveTabId] = useState<string>('all');
  const [activeGoalId, setActiveGoalId] = useState<string>(GOAL_FEATURES[0].id);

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

  const { data: allCatalogCategories = [] } = useQuery<PublicCategoryCard[]>({
    queryKey: ['home-catalog-course-categories'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/course-categories`);
      if (!res.ok) return [];
      return (await res.json()) as PublicCategoryCard[];
    },
  });

  const featured = [
    ...(languagePage?.categories ?? []),
    ...(skillsPage?.categories ?? []),
    ...allCatalogCategories,
  ].filter((card, index, list) => list.findIndex((item) => item.id === card.id) === index);

  const currentGoal =
    GOAL_FEATURES.find((item) => item.id === activeGoalId) ?? GOAL_FEATURES[0];

  const scrollToCourses = () => {
    document.getElementById('courses-showcase')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-white text-[#111111]">
      {/* 1. Editorial Collage Hero — Exact Reference Layout */}
      <section className="relative overflow-hidden bg-white px-4 pt-8 pb-12 sm:px-6 lg:pt-12 lg:pb-16">
        <div className="mx-auto max-w-[1280px]">
          {/* Centered Editorial Headline with Playful Side Accents */}
          <div className="relative mx-auto max-w-3xl text-center">
            <span
              className="pointer-events-none absolute -left-2 top-3 hidden text-2xl sm:block lg:-left-16"
              aria-hidden="true"
            >
              🌻
            </span>
            <span
              className="pointer-events-none absolute -right-2 top-4 hidden text-2xl sm:block lg:-right-16"
              aria-hidden="true"
            >
              🌺
            </span>
            <h1 className="text-[36px] font-black leading-[1.08] tracking-tight text-[#111111] sm:text-[50px] lg:text-[60px]">
              Make Your Learning
              <br />
              Look More Effortless
            </h1>
          </div>

          {/* Staggered 5-Column Editorial Photo Collage */}
          <div className="relative mt-8 lg:mt-10">
            {/* Desktop Floating Left Editorial Caption */}
            <div className="mb-6 flex items-center justify-between lg:mb-0">
              <div className="lg:absolute lg:left-0 lg:top-0 lg:z-10 lg:max-w-[170px]">
                <p className="text-[11px] font-semibold tracking-wide text-neutral-500">
                  2026 Exam Tracks
                </p>
                <p className="mt-1.5 text-[13px] font-extrabold uppercase leading-[1.45] tracking-wide text-[#111111]">
                  JLPT, JFT &amp;
                  <br />
                  JAPAN SSW FOR
                  <br />
                  NEW LEARNERS
                </p>
              </div>

              {/* Desktop Floating Right Circular Explore Badge */}
              <div className="lg:absolute lg:right-2 lg:-top-6 lg:z-10">
                <CircularExploreBadge />
              </div>
            </div>

            {/* 5-Column Asymmetric Collage Grid */}
            <div className="grid grid-cols-2 items-center gap-3.5 sm:gap-4 lg:grid-cols-12 lg:gap-5">
              {/* Col 1: Left Square Tile (Warm Amber Frame) */}
              <div className="lg:col-span-2 lg:mt-24">
                <Link
                  to="/explore/exam-practice/languages/japanese"
                  className="group relative block aspect-square overflow-hidden rounded-[22px] bg-[#FDBA74] shadow-md shadow-black/5 transition duration-300 hover:-translate-y-1 hover:shadow-xl"
                >
                  <img
                    src={heroBanner1}
                    alt="Japanese language learner"
                    className="h-full w-full object-cover object-right transition duration-500 group-hover:scale-105"
                  />
                  <span className="absolute bottom-2.5 left-2.5 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-extrabold text-[#111111] shadow-xs">
                    JLPT N5
                  </span>
                </Link>
              </div>

              {/* Col 2: Two Stacked Tiles (Top Short Cream + Bottom Tall Teal) */}
              <div className="space-y-3.5 sm:space-y-4 lg:col-span-2 lg:mt-10">
                <Link
                  to="/courses"
                  className="group relative block aspect-[4/3] overflow-hidden rounded-[22px] bg-[#FEF3C7] shadow-md shadow-black/5 transition duration-300 hover:-translate-y-1 hover:shadow-xl"
                >
                  <img
                    src={courseJlptN5}
                    alt="Japanese study flashcards"
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                </Link>
                <Link
                  to="/explore/exam-practice"
                  className="group relative block aspect-[4/4.3] overflow-hidden rounded-[22px] bg-[#67E8F9] shadow-md shadow-black/5 transition duration-300 hover:-translate-y-1 hover:shadow-xl"
                >
                  <img
                    src={skillCard1}
                    alt="Interactive language blocks"
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                  <span className="absolute bottom-2.5 left-2.5 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-extrabold text-[#111111] shadow-xs">
                    Practice
                  </span>
                </Link>
              </div>

              {/* Col 3: Center TALL Hero Pillar + Black 8-Point Starburst on Top */}
              <div className="col-span-2 relative lg:col-span-4">
                <div className="pointer-events-none absolute -top-5 left-1/2 z-20 -translate-x-1/2 text-[#111111]">
                  <StarburstIcon className="h-10 w-10" />
                </div>
                <Link
                  to="/explore/certificate-courses"
                  className="group relative block aspect-[3/4] max-h-[430px] w-full overflow-hidden rounded-[26px] bg-[#FDE047] shadow-xl shadow-black/10 transition duration-300 hover:-translate-y-1"
                >
                  <img
                    src={skillCard2}
                    alt="Official exam certification trophy"
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-x-4 bottom-4 flex items-center justify-between rounded-2xl bg-white/95 px-4 py-3 shadow-md backdrop-blur-xs">
                    <div>
                      <p className="text-[10px] font-extrabold uppercase tracking-wider text-neutral-500">
                        Featured Goal
                      </p>
                      <p className="text-sm font-black text-[#111111]">
                        JLPT &amp; Japan SSW Mastery
                      </p>
                    </div>
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#111111] text-white transition group-hover:translate-x-0.5">
                      <ArrowRight className="h-4 w-4" />
                    </span>
                  </div>
                </Link>
              </div>

              {/* Col 4: Two Stacked Tiles (Top Tall Orange/Violet + Bottom Short Sky) */}
              <div className="space-y-3.5 sm:space-y-4 lg:col-span-2 lg:mt-10">
                <Link
                  to="/explore/mock-exam-practice"
                  className="group relative block aspect-[4/4.3] overflow-hidden rounded-[22px] bg-[#FB923C] shadow-md shadow-black/5 transition duration-300 hover:-translate-y-1 hover:shadow-xl"
                >
                  <img
                    src={skillCard3}
                    alt="Career progress skills"
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                  <span className="absolute bottom-2.5 left-2.5 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-extrabold text-[#111111] shadow-xs">
                    Mock Exams
                  </span>
                </Link>
                <Link
                  to="/teachers"
                  className="group relative block aspect-[4/3] overflow-hidden rounded-[22px] bg-[#38BDF8] shadow-md shadow-black/5 transition duration-300 hover:-translate-y-1 hover:shadow-xl"
                >
                  <img
                    src={courseListening}
                    alt="Listening and audio practice"
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                </Link>
              </div>

              {/* Col 5: Right Square Tile (Mint Green Frame) + #2026 Tag */}
              <div className="lg:col-span-2 lg:mt-24">
                <Link
                  to="/teachers"
                  className="group relative block aspect-square overflow-hidden rounded-[22px] bg-[#86EFAC] shadow-md shadow-black/5 transition duration-300 hover:-translate-y-1 hover:shadow-xl"
                >
                  <img
                    src={courseSswCare}
                    alt="Japan workplace career training"
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                  <span className="absolute bottom-2.5 left-2.5 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-extrabold text-[#111111] shadow-xs">
                    SSW Career
                  </span>
                </Link>
                <p className="mt-3 text-center text-sm font-extrabold tracking-wide text-[#111111]">
                  #2026
                </p>
              </div>
            </div>
          </div>

          {/* Bottom 3-Column Editorial Strip (Quote | Scroll Down Pill | 01 Counter + Black Arrow) */}
          <div className="mt-10 grid items-end gap-8 pt-2 lg:grid-cols-3">
            {/* Bottom-Left Quote + Highlighted Signature */}
            <div className="max-w-xs">
              <span className="font-serif text-4xl font-black leading-none text-[#111111]">“</span>
              <p className="mt-1 text-xs leading-relaxed text-neutral-600 sm:text-[13px]">
                I always wanted structured Japanese practice that actually feels fun—Knowmili made
                every single level click.
              </p>
              <div className="mt-3 inline-block">
                <span className="relative z-10 font-serif text-lg italic font-bold text-[#111111]">
                  Kavindu Perera
                  <span
                    className="absolute inset-x-0 bottom-0.5 -z-10 h-2.5 rounded-xs bg-[#FDE047]"
                    aria-hidden="true"
                  />
                </span>
              </div>
            </div>

            {/* Bottom-Center Floating Scroll Down Pill */}
            <div className="flex justify-center">
              <button
                type="button"
                onClick={scrollToCourses}
                className="inline-flex items-center gap-2 rounded-full border border-black/5 bg-white px-6 py-3 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#111111] shadow-[0_10px_28px_rgba(0,0,0,0.08)] transition hover:-translate-y-0.5 hover:shadow-[0_14px_32px_rgba(0,0,0,0.12)]"
              >
                <span>Scroll Down</span>
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Bottom-Right Editorial 01 Counter + Circular Black Arrow */}
            <div className="flex items-center justify-between gap-4 lg:justify-end">
              <div className="flex items-center gap-3.5">
                <span className="text-4xl font-light tracking-tight text-[#111111] sm:text-5xl">
                  01
                </span>
                <div>
                  <p className="text-[11px] font-semibold text-neutral-500">
                    JLPT • Mock Exams
                  </p>
                  <p className="mt-0.5 text-sm font-extrabold leading-snug text-[#111111]">
                    Always stay sharp
                    <br />
                    and pass with joy
                  </p>
                </div>
              </div>
              <Link
                to="/explore/exam-practice"
                aria-label="Start exploring courses"
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#111111] text-white shadow-md transition hover:scale-105 hover:bg-neutral-800"
              >
                <ArrowRight className="h-5 w-5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Section 02 — Broad Selection of Courses (Editorial Collage Cards + Real Backend Data) */}
      <section
        id="courses-showcase"
        className="border-t border-black/8 bg-[#FAFAFA] px-4 py-14 sm:px-6 lg:py-20"
      >
        <div className="mx-auto max-w-[1280px]">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <div className="flex items-center gap-2.5">
                <span className="text-2xl font-light text-neutral-400">02</span>
                <span className="rounded-full bg-[#FDE047] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#111111]">
                  Published Catalog
                </span>
              </div>
              <h2 className="mt-2 text-3xl font-black tracking-tight text-[#111111] sm:text-4xl">
                A broad selection of courses
              </h2>
              <p className="mt-2 max-w-xl text-sm text-neutral-600">
                Choose a goal from Explore. Every path filters directly to your Japanese, SSW,
                certificate, or mock exam tracks.
              </p>
            </div>

            <Link
              to="/courses"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-[#111111] px-5 text-xs font-extrabold uppercase tracking-wider text-white transition hover:bg-neutral-800"
            >
              <span>Browse All Courses</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {/* Editorial Filter Pills from Real Explore Menu */}
          <div className="mt-7 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => setActiveTabId('all')}
              className={`rounded-full px-4 py-2 text-xs font-extrabold transition ${
                activeTabId === 'all'
                  ? 'bg-[#111111] text-white'
                  : 'border border-black/15 bg-white text-[#111111] hover:border-[#111111]'
              }`}
            >
              All Featured Tracks
            </button>
            {homeRoots.map((item) => (
              <Link
                key={item.id}
                to={item.path}
                onClick={() => setActiveTabId(item.id)}
                className={`rounded-full px-4 py-2 text-xs font-extrabold transition ${
                  activeTabId === item.id
                    ? 'bg-[#111111] text-white'
                    : 'border border-black/15 bg-white text-[#111111] hover:border-[#111111]'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </div>

          {/* Rounded Pastel-Framed Course Cards */}
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {featured.slice(0, 8).map((card, idx) => {
              const thumb = COURSE_THUMBNAILS[idx % COURSE_THUMBNAILS.length];
              const pastel = CARD_PASTELS[idx % CARD_PASTELS.length];
              return (
                <Link
                  key={card.id}
                  to={courseHref(card.ctaLink || '/courses', user?.id)}
                  className="group flex flex-col justify-between overflow-hidden rounded-[24px] border border-black/8 bg-white p-3 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl"
                >
                  <div>
                    <div
                      className="relative aspect-[16/10] w-full overflow-hidden rounded-[18px]"
                      style={{ backgroundColor: pastel }}
                    >
                      <img
                        src={thumb}
                        alt={card.title}
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                      <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#111111] shadow-xs">
                        {card.badgeLabel || card.countryCode || 'TRACK'}
                      </span>
                    </div>

                    <div className="px-2 pt-4">
                      <h3 className="line-clamp-2 text-[16px] font-extrabold leading-snug text-[#111111]">
                        {card.title}
                      </h3>
                      <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-neutral-600">
                        {card.description}
                      </p>
                      <div className="mt-3 flex items-center gap-1.5 text-xs">
                        <span className="font-extrabold text-[#111111]">4.9</span>
                        <span className="flex items-center text-amber-500">
                          <Star className="h-3.5 w-3.5 fill-current" />
                          <Star className="h-3.5 w-3.5 fill-current" />
                          <Star className="h-3.5 w-3.5 fill-current" />
                          <Star className="h-3.5 w-3.5 fill-current" />
                          <Star className="h-3.5 w-3.5 fill-current" />
                        </span>
                        <span className="text-neutral-400">Interactive</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-black/5 px-2 pt-3">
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
        </div>
      </section>

      {/* 3. Section 03 — Learning Focused on Your Goals (Numbered Editorial Split) */}
      <section className="bg-white px-4 py-14 sm:px-6 lg:py-20">
        <div className="mx-auto max-w-[1280px]">
          <div className="flex items-center gap-2.5">
            <span className="text-2xl font-light text-neutral-400">03</span>
            <span className="rounded-full bg-[#BAE6FD] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#111111]">
              How It Works
            </span>
          </div>
          <h2 className="mt-2 text-3xl font-black tracking-tight text-[#111111] sm:text-4xl">
            Learning focused on your goals
          </h2>

          <div className="mt-9 grid items-center gap-8 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-5">
              {GOAL_FEATURES.map((item) => {
                const Icon = item.Icon;
                const active = item.id === currentGoal.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveGoalId(item.id)}
                    className={`w-full rounded-[22px] border p-5 text-left transition ${
                      active
                        ? 'border-[#111111] bg-[#FAFAFA] shadow-md'
                        : 'border-black/10 bg-white hover:border-black/30'
                    }`}
                  >
                    <div className="flex items-start gap-4">
                      <span
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-[#111111]"
                        style={{ backgroundColor: item.tint }}
                      >
                        <Icon className="h-5 w-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-base font-extrabold text-[#111111]">{item.title}</h3>
                          <span className="text-xs font-bold text-neutral-400">{item.number}</span>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-neutral-600 sm:text-sm">
                          {item.description}
                        </p>
                        {active && (
                          <Link
                            to={item.ctaTo}
                            className="mt-3 inline-flex items-center gap-1 text-xs font-extrabold text-[#111111] underline decoration-[#FDE047] decoration-2 underline-offset-4"
                          >
                            {item.ctaLabel}
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="relative lg:col-span-7">
              <div className="pointer-events-none absolute -right-3 -top-4 z-10 hidden text-[#111111] sm:block">
                <StarburstIcon className="h-10 w-10" />
              </div>
              <div
                className="overflow-hidden rounded-[28px] p-4 shadow-xl shadow-black/5 transition-colors duration-300 sm:p-5"
                style={{ backgroundColor: currentGoal.tint }}
              >
                <div className="aspect-[16/10] w-full overflow-hidden rounded-[20px] bg-white">
                  <img
                    key={currentGoal.id}
                    src={currentGoal.image}
                    alt={currentGoal.title}
                    className="h-full w-full object-cover transition duration-500"
                  />
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white/95 px-5 py-3.5">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-[#111111]" />
                    <span className="text-sm font-extrabold text-[#111111]">
                      {currentGoal.title}
                    </span>
                  </div>
                  <Link
                    to={currentGoal.ctaTo}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#111111] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-neutral-800"
                  >
                    {currentGoal.ctaLabel}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Section 04 — Flexible Plans (Editorial Rounded Cards) */}
      <section className="border-t border-black/8 bg-[#FAFAFA] px-4 py-14 sm:px-6 lg:py-20">
        <div className="mx-auto max-w-[1280px]">
          <div className="flex items-center gap-2.5">
            <span className="text-2xl font-light text-neutral-400">04</span>
            <span className="rounded-full bg-[#BBF7D0] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#111111]">
              Membership Plans
            </span>
          </div>
          <h2 className="mt-2 text-3xl font-black tracking-tight text-[#111111] sm:text-4xl">
            Accelerate growth — for you or your academy
          </h2>

          <div className="mt-8 grid gap-6 lg:grid-cols-3">
            {[
              {
                name: 'Starter Plan',
                audience: 'For individual learners',
                price: 'Free forever',
                note: 'Start with 1 active track & daily gems',
                cta: 'Get started free',
                to: '/register',
                dark: false,
                badgeColor: '#FEF08A',
                features: [
                  'Interactive JLPT & SSW practice drills',
                  'Daily gem gifts and XP streak tracking',
                  'Sinhala & English theory guides',
                  'Mistake replay mode for mastery',
                ],
              },
              {
                name: 'Pro Learner Plan',
                audience: 'For serious exam candidates',
                price: 'Monthly or yearly',
                note: 'Unlimited courses, mock exams & hearts',
                cta: 'See Pro plans',
                to: '/pricing',
                dark: true,
                badgeColor: '#FDE047',
                features: [
                  'Unlimited access to every published course',
                  'Full timed mock exam papers with scoring',
                  'Unlimited hearts and ad-free study mode',
                  'Kanji stroke banks & audio vocabulary',
                ],
              },
              {
                name: 'Knowmili Business',
                audience: 'For academies & training centers',
                price: 'Custom team seats',
                note: 'Manage cohorts, teachers & readiness',
                cta: 'Explore Business',
                to: '/knowmili-business',
                dark: false,
                badgeColor: '#BAE6FD',
                features: [
                  'Dedicated teacher & academy tools',
                  'Live cohort progress analytics',
                  'Custom exam papers & theory publishing',
                  'Priority onboarding & support',
                ],
              },
            ].map((plan) => (
              <div
                key={plan.name}
                className={`flex flex-col justify-between rounded-[26px] p-7 shadow-sm ${
                  plan.dark
                    ? 'bg-[#111111] text-white shadow-xl'
                    : 'border border-black/10 bg-white text-[#111111]'
                }`}
              >
                <div>
                  <span
                    className="inline-block rounded-full px-3 py-1 text-[11px] font-extrabold text-[#111111]"
                    style={{ backgroundColor: plan.badgeColor }}
                  >
                    {plan.audience}
                  </span>
                  <h3 className="mt-4 text-2xl font-black">{plan.name}</h3>
                  <p className="mt-2 text-lg font-extrabold">{plan.price}</p>
                  <p
                    className={`mt-1 text-xs ${
                      plan.dark ? 'text-neutral-300' : 'text-neutral-500'
                    }`}
                  >
                    {plan.note}
                  </p>

                  <ul className="mt-6 space-y-3 text-sm">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <CheckCircle2
                          className={`mt-0.5 h-4 w-4 shrink-0 ${
                            plan.dark ? 'text-[#FDE047]' : 'text-[#111111]'
                          }`}
                        />
                        <span className={plan.dark ? 'text-neutral-200' : 'text-neutral-700'}>
                          {feat}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  to={plan.to}
                  className={`mt-7 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full text-sm font-extrabold transition ${
                    plan.dark
                      ? 'bg-[#FDE047] text-[#111111] hover:bg-[#FEF08A]'
                      : 'bg-[#111111] text-white hover:bg-neutral-800'
                  }`}
                >
                  <span>{plan.cta}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Section 05 — Learner Stories + SocialStrip & PlacementAd */}
      <section className="bg-white px-4 py-14 sm:px-6 lg:py-20">
        <div className="mx-auto max-w-[1280px]">
          <div className="flex items-center gap-2.5">
            <span className="text-2xl font-light text-neutral-400">05</span>
            <span className="rounded-full bg-[#FED7AA] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#111111]">
              Learner Stories
            </span>
          </div>
          <h2 className="mt-2 text-3xl font-black tracking-tight text-[#111111] sm:text-4xl">
            See what learners are achieving
          </h2>

          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {TESTIMONIALS.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between rounded-[24px] border border-black/10 bg-[#FAFAFA] p-6"
              >
                <div>
                  <span className="font-serif text-4xl font-black leading-none text-[#111111]">
                    “
                  </span>
                  <p className="mt-2 text-sm leading-relaxed text-neutral-700">{item.quote}</p>
                </div>
                <div className="mt-6 border-t border-black/8 pt-4">
                  <span className="relative z-10 inline-block font-serif text-lg italic font-bold text-[#111111]">
                    {item.name}
                    <span
                      className="absolute inset-x-0 bottom-0.5 -z-10 h-2.5 rounded-xs"
                      style={{ backgroundColor: item.highlight }}
                      aria-hidden="true"
                    />
                  </span>
                  <p className="mt-0.5 text-xs text-neutral-500">{item.role}</p>
                  <Link
                    to={item.to}
                    className="mt-3 inline-flex items-center gap-1 text-xs font-extrabold text-[#111111] hover:underline"
                  >
                    {item.courseLabel}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-10 grid gap-4 lg:grid-cols-2">
            <SocialStrip />
            <PlacementAd placement="home" />
          </div>
        </div>
      </section>

      {/* 6. Teach on Knowmili Editorial Banner */}
      <section className="border-t border-black/8 bg-[#FEF9C3]/55 px-4 py-14 sm:px-6 lg:py-20">
        <div className="mx-auto grid max-w-[1160px] items-center gap-10 md:grid-cols-2">
          <div className="relative">
            <div className="pointer-events-none absolute -left-4 -top-4 z-10 text-[#111111]">
              <StarburstIcon className="h-10 w-10" />
            </div>
            <div className="overflow-hidden rounded-[28px] bg-white p-3 shadow-xl shadow-black/5">
              <img
                src={heroBanner3}
                alt="Teach on Knowmili"
                className="aspect-[4/3] w-full rounded-[22px] object-cover object-right"
              />
            </div>
          </div>

          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#111111] px-3.5 py-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#FDE047]">
              <Award className="h-3.5 w-3.5" />
              Teach on Knowmili
            </span>
            <h2 className="mt-4 text-3xl font-black leading-tight text-[#111111] sm:text-4xl">
              Become an instructor &amp; inspire global learners
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-neutral-700 sm:text-base">
              Host live classes, build interactive exam papers, and mentor Japanese &amp; career
              track students with all-in-one teaching tools.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to="/teachers"
                className="inline-flex h-12 items-center gap-2 rounded-full bg-[#111111] px-6 text-sm font-extrabold text-white transition hover:bg-neutral-800"
              >
                <span>Explore Teachers</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/knowmili-business"
                className="inline-flex h-12 items-center rounded-full border border-[#111111] bg-white px-6 text-sm font-extrabold text-[#111111] transition hover:bg-[#111111] hover:text-white"
              >
                Start Teaching Today
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Crisp Editorial Dark Footer */}
      <footer className="bg-[#111111] text-white">
        <div className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <h3 className="text-sm font-extrabold text-white">Explore</h3>
              <ul className="mt-3 space-y-2 text-sm text-neutral-300">
                <li>
                  <Link to="/explore/exam-practice" className="hover:text-white hover:underline">
                    Exam Practice Courses
                  </Link>
                </li>
                <li>
                  <Link
                    to="/explore/mock-exam-practice"
                    className="hover:text-white hover:underline"
                  >
                    Mock Exam Practice
                  </Link>
                </li>
                <li>
                  <Link
                    to="/explore/certificate-courses"
                    className="hover:text-white hover:underline"
                  >
                    Certificate Courses
                  </Link>
                </li>
                <li>
                  <Link to="/courses" className="hover:text-white hover:underline">
                    All Courses &amp; Countries
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-extrabold text-white">Learn</h3>
              <ul className="mt-3 space-y-2 text-sm text-neutral-300">
                <li>
                  <Link to="/learning-guide" className="hover:text-white hover:underline">
                    Learning Guide
                  </Link>
                </li>
                <li>
                  <Link to="/theory" className="hover:text-white hover:underline">
                    Theory Library
                  </Link>
                </li>
                <li>
                  <Link to="/teachers" className="hover:text-white hover:underline">
                    Find a Teacher
                  </Link>
                </li>
                <li>
                  <Link to="/pricing" className="hover:text-white hover:underline">
                    Pricing &amp; Plans
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-extrabold text-white">Business &amp; Teaching</h3>
              <ul className="mt-3 space-y-2 text-sm text-neutral-300">
                <li>
                  <Link to="/knowmili-business" className="hover:text-white hover:underline">
                    Knowmili Business
                  </Link>
                </li>
                <li>
                  <Link to="/register" className="hover:text-white hover:underline">
                    Teach on Knowmili
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-extrabold text-white">Account</h3>
              <ul className="mt-3 space-y-2 text-sm text-neutral-300">
                <li>
                  <Link to="/login" className="hover:text-white hover:underline">
                    Log in
                  </Link>
                </li>
                <li>
                  <Link to="/register" className="hover:text-white hover:underline">
                    Sign up
                  </Link>
                </li>
                <li className="pt-2">
                  <Link
                    to="/courses"
                    className="inline-flex items-center gap-2 rounded-full border border-white/25 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-white/10"
                  >
                    <Globe className="h-3.5 w-3.5" />
                    English / සිංහල / 日本語
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-white/15 pt-6">
            <Link to="/" className="flex items-center gap-2">
              <img
                src="/images/knowmili-logo.jpg"
                alt="Knowmili"
                className="h-7 w-7 rounded-full object-cover"
              />
              <span className="text-lg font-black tracking-tight text-white">Knowmili</span>
            </Link>
            <p className="text-xs text-neutral-400">
              © {new Date().getFullYear()} Knowmili Learning Platform. All rights reserved.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
