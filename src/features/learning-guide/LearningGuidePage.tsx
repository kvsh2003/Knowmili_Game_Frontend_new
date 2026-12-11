import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { PlacementAd } from '@/features/marketing/marketingShared';
import {
  ArrowRight,
  Atom,
  Award,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Code2,
  Compass,
  FileCheck2,
  Flame,
  Gamepad2,
  Globe2,
  GraduationCap,
  Heart,
  Languages,
  Layers,
  Lock,
  Mic,
  RefreshCw,
  Search,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { env } from '@/config/env';
import { StudentTheoryLibraryPage } from '@/features/student-dashboard/StudentTheoryLibraryPage';
import { useAuthStore } from '@/stores/auth.store';

interface GuideCountry {
  id: string;
  code: string;
  name: string;
  nativeName: string;
  tagline: string;
  isLocked: boolean;
  status: string;
  displayOrder: number;
}

interface GuideCourseCategory {
  id: string;
  title: string;
  badgeLabel: string;
  description: string;
  ctaText: string;
  ctaLink: string;
  countryCode: string;
  displayOrder: number;
  status: string;
}

interface GuideSubCategory {
  id: string;
  title: string;
  categoryId: string;
  categoryTitle: string;
  targetRoute?: string;
}

interface GuideLearningPath {
  id: string;
  title: string;
  subCategoryId?: string;
  nodes?: unknown[];
}

const FALLBACK_COUNTRIES: GuideCountry[] = [
  {
    id: 'jp',
    code: 'JP',
    name: 'Japan',
    nativeName: '日本',
    tagline: 'Languages, STEM, Vocational & Certification Tracks',
    isLocked: false,
    status: 'PUBLISHED',
    displayOrder: 1,
  },
  {
    id: 'kr',
    code: 'KR',
    name: 'South Korea',
    nativeName: '대한민국',
    tagline: 'Language, Tech, Academic & Career Tracks',
    isLocked: true,
    status: 'PUBLISHED',
    displayOrder: 2,
  },
  {
    id: 'de',
    code: 'DE',
    name: 'Germany',
    nativeName: 'Deutschland',
    tagline: 'Engineering, Language & Vocational Prep',
    isLocked: true,
    status: 'PUBLISHED',
    displayOrder: 3,
  },
  {
    id: 'au',
    code: 'AU',
    name: 'Australia',
    nativeName: 'Australia',
    tagline: 'Academic, Professional & Migration Assessments',
    isLocked: true,
    status: 'PUBLISHED',
    displayOrder: 4,
  },
  {
    id: 'uk',
    code: 'UK',
    name: 'United Kingdom',
    nativeName: 'United Kingdom',
    tagline: 'University, Healthcare & Professional Qualifications',
    isLocked: true,
    status: 'PUBLISHED',
    displayOrder: 5,
  },
  {
    id: 'ca',
    code: 'CA',
    name: 'Canada',
    nativeName: 'Canada',
    tagline: 'Bilingual Fluency, Skilled Trades & Licensing',
    isLocked: true,
    status: 'PUBLISHED',
    displayOrder: 6,
  },
];

interface SubjectDomainBlueprint {
  id: string;
  title: string;
  badge: string;
  tagline: string;
  description: string;
  Icon: typeof Globe2;
  highlights: string[];
  toolsUsed: string[];
  examples: string[];
}

const UNIVERSAL_SUBJECT_DOMAINS: ReadonlyArray<SubjectDomainBlueprint> = [
  {
    id: 'languages',
    title: 'World Languages & Scripts',
    badge: 'Any Language',
    tagline: 'Alphabets, pronunciation, grammar & fluency for every country',
    description:
      'Learn any spoken or written language from zero to full professional fluency using interactive character tiles, stroke-drawing pads, real-time voice recognition, and multi-topic vocabulary banks.',
    Icon: Languages,
    highlights: [
      'Interactive Alphabet & Character Lesson Arranger with stroke writing pad',
      'AI Voice Reading & Pronunciation detection with instant accuracy feedback',
      'Dynamic multi-topic Vocabulary & Character Banks with live native audio',
    ],
    toolsUsed: ['Alphabet Studio', 'Voice Reading Lab', 'Vocabulary & Script Banks', 'Listening Drills'],
    examples: ['English', 'Japanese', 'Korean', 'German', 'French', 'Spanish & Regional Languages'],
  },
  {
    id: 'stem',
    title: 'STEM, Science & Mathematics',
    badge: 'Core Sciences',
    tagline: 'Concept-first visual theory paired with step-by-step problem solving',
    description:
      'Break complex scientific laws, mathematical formulas, physics, chemistry, and biology into bite-sized path nodes with visual pre-question theory briefings and clear step-by-step explanations.',
    Icon: Atom,
    highlights: [
      'Pre-question Theory Pop-ups so you understand formulas before solving',
      'Custom-sized detailed Answer Explanations after every question',
      'End-of-lesson Mistake Replay until every missed problem is solved accurately',
    ],
    toolsUsed: ['Rich Theory Tables', 'Step-by-Step Quizzes', 'Mistake Replay', 'Spaced Repetition'],
    examples: ['Mathematics & Algebra', 'Physics & Chemistry', 'Biology', 'Data & Statistics'],
  },
  {
    id: 'tech',
    title: 'Technology, Coding & Digital Skills',
    badge: 'Future Skills',
    tagline: 'Structured skill trees for software, IT, AI & digital literacy',
    description:
      'Follow connected sub-category learning paths from foundational computing concepts to advanced software engineering, cloud certifications, cybersecurity, and AI fundamentals.',
    Icon: Code2,
    highlights: [
      'Connected multi-module Learning Path Organizer from beginner to architect',
      'fill-in-the-blank syntax, logic builder, and concept-matching challenges',
      'Bookmarkable rich reference sheets for syntax, patterns, and architectures',
    ],
    toolsUsed: ['Connected Skill Trees', 'Logic & Sequence Builders', 'Reference Library', 'Level Exams'],
    examples: ['Web & App Development', 'Computer Science', 'AI & Data Literacy', 'IT Certifications'],
  },
  {
    id: 'vocational',
    title: 'Career, Vocational & Trade Skills',
    badge: 'Country-Specific',
    tagline: 'Practical workplace readiness tailored to each nation’s standards',
    description:
      'Prepare for real-world careers across global industries — healthcare, caregiving, hospitality, food service, aviation, construction, manufacturing, and agriculture — aligned country by country.',
    Icon: Briefcase,
    highlights: [
      'Country-specific safety rules, workplace terminology, and scenario drills',
      'Audio-assisted technical vocabulary tables grouped by real job situations',
      'Timed skill-assessment simulations modeled after official industry boards',
    ],
    toolsUsed: ['Country Hubs', 'Scenario Simulations', 'Topic Vocab Grids', 'Timed Skill Mocks'],
    examples: ['Healthcare & Nursing', 'Hospitality & Culinary', 'Engineering & Trades', 'Agriculture'],
  },
  {
    id: 'academics',
    title: 'School, University & Humanities',
    badge: 'All Grades',
    tagline: 'History, economics, business, geography & general knowledge',
    description:
      'Study structured, Google-Docs-style illustrated chapters with color-coded tables, key takeaways, and automated Spaced Repetition flashcards that lock concepts into long-term memory.',
    Icon: GraduationCap,
    highlights: [
      'Rich document chapters with custom typography, tables, and visual callouts',
      '3-Box Spaced Repetition Inbox (Box 0 → Mastered) for effortless retention',
      'Daily XP Goals (10–100 XP) to maintain steady semester-long study habits',
    ],
    toolsUsed: ['Rich Theory Chapters', '3-Box Spaced Repetition', 'Daily XP Goals', 'Progress Analytics'],
    examples: ['Economics & Business', 'World History & Civics', 'Geography', 'Literature & Arts'],
  },
  {
    id: 'certifications',
    title: 'National & Global Certification Exams',
    badge: 'Exam Mastery',
    tagline: 'High-stakes exam preparation with real-time readiness tracking',
    description:
      'Conquer national licensing boards, language proficiency tests, university entrance exams, and skilled-migration assessments through level-wise exams and competitive Weekly Leagues.',
    Icon: FileCheck2,
    highlights: [
      'Progressive Level-Wise Exams linked directly inside your guided learning path',
      'Instant answer explanations and personal weak-area tracking after every run',
      '5-Tier Weekly Leagues (Bronze → Diamond) with real students for motivation',
    ],
    toolsUsed: ['Level-Wise Exams', 'Weak-Area Inbox', '5-Tier Weekly Leagues', 'Readiness Tracking'],
    examples: ['Language Proficiency', 'Professional Licensing', 'Entrance Exams', 'Global Benchmarks'],
  },
];

const METHODOLOGY_STEPS = [
  {
    step: '01',
    title: 'Select Country & Subject',
    subtitle: 'Country-Wise Curriculum Hubs',
    description:
      'Start by selecting any country hub to unlock courses, academic subjects, languages, and vocational tracks tailored specifically to that region or global standard.',
    Icon: Globe2,
  },
  {
    step: '02',
    title: 'Learn Foundations & Rich Theory',
    subtitle: 'Visual Docs, Audio & Interactive Labs',
    description:
      'Build rock-solid fundamentals first with structured rich-text theory guides, multi-topic vocabulary grids, writing pads, and voice reading labs.',
    Icon: BookOpen,
  },
  {
    step: '03',
    title: 'Follow Connected Path Nodes',
    subtitle: 'Step-by-Step Sub-Category Roadmap',
    description:
      'Never wonder what to study next. Sub-category paths connect seamlessly in order — guiding you through foundation drills, reading nodes, and level exams.',
    Icon: Compass,
  },
  {
    step: '04',
    title: 'Mistake Replay & Spaced Repetition',
    subtitle: 'Turn Every Wrong Answer Into Mastery',
    description:
      'Missed a question? You fix it at the end of the lesson before completing the node, and our 3-stage Spaced Repetition inbox schedules reviews until mastered.',
    Icon: RefreshCw,
  },
  {
    step: '05',
    title: 'Hearts, Gems & Daily Flame Streaks',
    subtitle: 'Game Mechanics That Build Real Habits',
    description:
      'Set your Daily XP Goal (Casual to Intense), protect your streak calendar with Streak Freezes, auto-refill Hearts, or practice missed questions to earn Hearts free.',
    Icon: Flame,
  },
  {
    step: '06',
    title: 'Weekly Leagues & Exam Confidence',
    subtitle: 'Bronze → Silver → Gold → Sapphire → Diamond',
    description:
      'Stay motivated alongside real learners in weekly XP leaderboards while verifying exam readiness through timed level exams and detailed explanations.',
    Icon: Trophy,
  },
] as const;

export function LearningGuidePage() {
  const location = useLocation();
  const user = useAuthStore((s) => s.user);
  const isInsideDashboard = location.pathname.startsWith('/guide');

  const [selectedDomainId, setSelectedDomainId] = useState<string>('languages');
  const [activeStepIndex, setActiveStepIndex] = useState<number>(0);
  const [hubTab, setHubTab] = useState<'TRACKS' | 'THEORY'>('TRACKS');

  const [countries, setCountries] = useState<GuideCountry[]>(FALLBACK_COUNTRIES);
  const [categories, setCategories] = useState<GuideCourseCategory[]>([]);
  const [subCategories, setSubCategories] = useState<GuideSubCategory[]>([]);
  const [learningPaths, setLearningPaths] = useState<GuideLearningPath[]>([]);
  const [selectedCountryCode, setSelectedCountryCode] = useState<string>('ALL');
  const [trackSearch, setTrackSearch] = useState<string>('');

  const loadLiveCatalog = useCallback(async () => {
    if (typeof fetch !== 'function') return;
    const base = env.VITE_API_BASE_URL;
    const [countriesRes, catsRes, subsRes, pathsRes] = await Promise.allSettled([
      fetch(`${base}/catalog/countries`, { cache: 'no-store' }),
      fetch(`${base}/catalog/course-categories`, { cache: 'no-store' }),
      fetch(`${base}/catalog/sub-categories`, { cache: 'no-store' }),
      fetch(`${base}/catalog/learning-paths`, { cache: 'no-store' }),
    ]);

    if (countriesRes.status === 'fulfilled' && countriesRes.value.ok) {
      try {
        const list = (await countriesRes.value.json()) as GuideCountry[];
        if (Array.isArray(list) && list.length > 0) {
          setCountries(list);
        }
      } catch {
        // keep fallback countries
      }
    }

    if (catsRes.status === 'fulfilled' && catsRes.value.ok) {
      try {
        const list = (await catsRes.value.json()) as GuideCourseCategory[];
        if (Array.isArray(list)) setCategories(list);
      } catch {
        setCategories([]);
      }
    }

    if (subsRes.status === 'fulfilled' && subsRes.value.ok) {
      try {
        const list = (await subsRes.value.json()) as GuideSubCategory[];
        if (Array.isArray(list)) setSubCategories(list);
      } catch {
        setSubCategories([]);
      }
    }

    if (pathsRes.status === 'fulfilled' && pathsRes.value.ok) {
      try {
        const list = (await pathsRes.value.json()) as GuideLearningPath[];
        if (Array.isArray(list)) setLearningPaths(list);
      } catch {
        setLearningPaths([]);
      }
    }
  }, []);

  useEffect(() => {
    void loadLiveCatalog();
  }, [loadLiveCatalog]);

  const activeDomain =
    UNIVERSAL_SUBJECT_DOMAINS.find((d) => d.id === selectedDomainId) ??
    UNIVERSAL_SUBJECT_DOMAINS[0]!;
  const ActiveDomainIcon = activeDomain.Icon;

  const activeMethodologyStep = METHODOLOGY_STEPS[activeStepIndex] ?? METHODOLOGY_STEPS[0];
  const ActiveStepIcon = activeMethodologyStep.Icon;

  const coursesHref = user ? `/${user.id}/courses` : '/courses';
  const personalRoadmapHref = user ? `/${user.id}/dashboard/guide` : '/register';

  const subCountByCategoryId = useMemo(() => {
    const map = new Map<string, number>();
    for (const sub of subCategories) {
      map.set(sub.categoryId, (map.get(sub.categoryId) ?? 0) + 1);
    }
    return map;
  }, [subCategories]);

  const filteredCategories = useMemo(() => {
    const q = trackSearch.trim().toLowerCase();
    return categories.filter((cat) => {
      if (
        selectedCountryCode !== 'ALL' &&
        (cat.countryCode || 'JP').toUpperCase() !== selectedCountryCode
      ) {
        return false;
      }
      if (!q) return true;
      return (
        cat.title.toLowerCase().includes(q) ||
        cat.description.toLowerCase().includes(q) ||
        cat.badgeLabel.toLowerCase().includes(q)
      );
    });
  }, [categories, selectedCountryCode, trackSearch]);

  const countryByCode = useMemo(() => {
    const map = new Map<string, GuideCountry>();
    for (const c of countries) {
      map.set(c.code.toUpperCase(), c);
    }
    return map;
  }, [countries]);

  const totalPathNodes = useMemo(
    () =>
      learningPaths.reduce(
        (acc, p) => acc + (Array.isArray(p.nodes) ? p.nodes.length : 0),
        0,
      ),
    [learningPaths],
  );

  return (
    <div
      className={
        isInsideDashboard
          ? 'mx-auto max-w-7xl space-y-8 text-black'
          : 'min-h-screen bg-[#F6FDE8] text-black'
      }
    >
      <div className={isInsideDashboard ? '' : 'mx-auto max-w-[1520px] px-2 pt-3 sm:px-4'}>
        <PlacementAd placement="learning-guide" />
      </div>
      {/* SECTION 1: Signature Knowmili Editorial Hero */}
      <section
        className={
          isInsideDashboard ? '' : 'mx-auto max-w-[1520px] px-2 pt-2 sm:px-4 sm:pt-3'
        }
      >
        <div className="relative overflow-hidden rounded-[28px] bg-white px-5 py-7 text-black shadow-xl shadow-[#ADFF2F]/15 sm:rounded-[36px] sm:px-9 sm:py-10 lg:px-12">
          <div className="pointer-events-none absolute -top-20 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-[#ADFF2F]/30 blur-3xl" />

          {/* Top Pill Bar */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ADFF2F] px-3.5 py-1 text-xs font-extrabold text-black">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Universal Learning Guide</span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-[#F6FDE8] px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-black">
                <BookOpen className="h-3.5 w-3.5" />
                <span>Interactive Reference</span>
              </span>
              <span className="hidden rounded-full border border-neutral-200 bg-white px-3.5 py-1 text-xs font-bold text-neutral-700 md:inline-block">
                Country-Wise • Every Subject
              </span>
            </div>

            <div className="hidden items-center gap-2 rounded-full bg-black px-4 py-1.5 text-[11px] font-extrabold text-[#ADFF2F] sm:inline-flex">
              <Globe2 className="h-3.5 w-3.5" />
              <span>{countries.length}+ Country Hubs • All Disciplines</span>
            </div>
          </div>

          {/* Main Editorial Split */}
          <div className="relative z-10 mt-7 grid items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <h1 className="text-4xl font-black leading-[1.02] tracking-tight text-black sm:text-5xl lg:text-[3.75rem]">
                Master Any Subject
                <br />
                in the World —
                <br />
                <span className="inline-block rounded-2xl bg-[#ADFF2F] px-3 py-0.5">
                  Step by Step.
                </span>
              </h1>

              <p className="mt-5 max-w-2xl text-sm font-medium leading-relaxed text-neutral-700 sm:text-base">
                Knowmili is built for more than a single language. Choose any country and master{' '}
                <strong className="font-extrabold text-black">
                  world languages, STEM, mathematics, coding, school &amp; university academics,
                  vocational career skills, and national certification exams
                </strong>{' '}
                through connected learning paths, rich theory guides, and adaptive game mechanics.
              </p>

              <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
                <Link
                  to={coursesHref}
                  className="inline-flex w-full items-center justify-between gap-3 rounded-full bg-[#ADFF2F] py-2 pr-2 pl-6 text-sm font-extrabold text-black shadow-md shadow-black/5 transition hover:bg-[#9BE629] sm:w-auto sm:justify-start"
                >
                  <span>Explore Country Courses</span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-black text-[#ADFF2F]">
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </Link>

                <Link
                  to={personalRoadmapHref}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-black px-6 py-3 text-sm font-bold text-white transition hover:bg-neutral-900 sm:w-auto"
                >
                  <Gamepad2 className="h-4 w-4 text-[#ADFF2F]" />
                  <span>{user ? 'Open My Guided Path' : 'Start Free Account'}</span>
                </Link>

                <a
                  href="#live-study-hub"
                  className="inline-flex w-full items-center justify-center rounded-full border border-neutral-200 bg-white px-5 py-3 text-sm font-bold text-black transition hover:bg-[#F6FDE8] sm:w-auto"
                >
                  Browse Study Library
                </a>
              </div>
            </div>

            {/* Right Interactive Ecosystem Snapshot Bento */}
            <div className="lg:col-span-5">
              <div className="rounded-[26px] border border-[#ADFF2F]/50 bg-gradient-to-br from-[#F6FDE8] via-white to-[#ADFF2F]/25 p-5 shadow-md sm:p-6">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-neutral-500">
                    How Every Subject Works
                  </span>
                  <span className="rounded-full bg-black px-2.5 py-0.5 text-[10px] font-extrabold text-[#ADFF2F]">
                    Unified Engine
                  </span>
                </div>

                <div className="mt-4 space-y-2.5">
                  {[
                    {
                      Icon: Layers,
                      title: 'Rich Visual Theory & Tables',
                      desc: 'Read structured docs & pop-up briefings before tackling questions.',
                    },
                    {
                      Icon: Mic,
                      title: 'Interactive Writing, Audio & Quizzes',
                      desc: 'Voice speech checks, stroke pads, sentence builders & matching drills.',
                    },
                    {
                      Icon: RefreshCw,
                      title: 'Mistake Replay & Spaced Repetition',
                      desc: 'Fix missed concepts immediately and master weak items across 3 SRS boxes.',
                    },
                    {
                      Icon: Heart,
                      title: 'Hearts, Gems, Streaks & 5 Leagues',
                      desc: 'Daily XP goals, Streak Freezes, and real student leaderboards.',
                    },
                  ].map((feat) => {
                    const FIcon = feat.Icon;
                    return (
                      <div
                        key={feat.title}
                        className="flex items-start gap-3 rounded-2xl border border-neutral-200/70 bg-white/90 p-3.5 shadow-2xs"
                      >
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-black text-[#ADFF2F]">
                          <FIcon className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="text-xs font-extrabold text-black">{feat.title}</p>
                          <p className="mt-0.5 hidden text-[11px] leading-snug text-neutral-600 sm:block">
                            {feat.desc}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Quick-Stat Strip */}
          <div className="relative z-10 mt-8 grid grid-cols-2 gap-2 border-t border-neutral-100 pt-6 sm:gap-3 lg:grid-cols-4">
            {[
              {
                label: 'Universal Subject Pillars',
                value: '6 Global Domains',
                sub: 'Languages, STEM, Tech, Career, Academics & Exams',
              },
              {
                label: 'Country Learning Hubs',
                value: `${countries.length} Countries`,
                sub: 'Region-specific & international curricula',
              },
              {
                label: 'Live Subject Categories',
                value: `${Math.max(categories.length, 1)}+ Active Tracks`,
                sub: `${subCategories.length} specialized sub-categories`,
              },
              {
                label: 'Guided Learning Nodes',
                value: `${Math.max(totalPathNodes, learningPaths.length * 4 || 12)}+ Path Steps`,
                sub: 'Foundation → Theory → Practice → Mastery',
              },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl border border-[#ADFF2F]/40 bg-[#F6FDE8]/75 p-4"
              >
                <p className="text-[11px] font-bold text-neutral-500">{stat.label}</p>
                <p className="mt-1 text-base font-black leading-tight text-black sm:text-lg">{stat.value}</p>
                <p className="mt-0.5 text-[11px] text-neutral-600">{stat.sub}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 2: Universal Subject Domains Explorer (Learn Any Subject on Earth) */}
      <section
        className={
          isInsideDashboard ? '' : 'mx-auto max-w-[1520px] px-2 pt-8 sm:px-4 sm:pt-10'
        }
      >
        <div className="rounded-[28px] bg-white p-4 shadow-md shadow-black/5 sm:rounded-[36px] sm:p-10">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-neutral-100 pb-6">
            <div>
              <span className="inline-block rounded-full bg-[#F6FDE8] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-black">
                Unlimited Subject Coverage
              </span>
              <h2 className="mt-2 text-2xl font-black tracking-tight text-black sm:text-4xl">
                One Platform for Every Subject in the World
              </h2>
              <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-neutral-600 sm:text-sm">
                Select any discipline below to see how Knowmili adapts its theory studio, interactive
                drills, and exam engine to help you master that subject completely.
              </p>
            </div>
            <Link
              to={coursesHref}
              className="inline-flex items-center gap-2 rounded-full bg-black px-5 py-2.5 text-xs font-extrabold text-[#ADFF2F] transition hover:bg-neutral-900"
            >
              <span>Choose a Country &amp; Start</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-7 grid gap-6 lg:grid-cols-12">
            {/* Left 6 Domain Selector Cards */}
            <div className="flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] sm:grid sm:grid-cols-2 sm:overflow-visible lg:col-span-5 lg:grid-cols-1 [&::-webkit-scrollbar]:hidden">
              {UNIVERSAL_SUBJECT_DOMAINS.map((domain) => {
                const DIcon = domain.Icon;
                const isSelected = domain.id === activeDomain.id;
                return (
                  <button
                    key={domain.id}
                    type="button"
                    onClick={() => setSelectedDomainId(domain.id)}
                    className={`flex w-[78%] shrink-0 items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition sm:w-auto sm:p-4 lg:w-full ${
                      isSelected
                        ? 'border-black bg-black text-white shadow-lg shadow-black/10'
                        : 'border-neutral-200/80 bg-[#FAFAFA] text-black hover:border-black/30 hover:bg-[#F6FDE8]'
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                          isSelected ? 'bg-[#ADFF2F] text-black' : 'bg-white text-black shadow-2xs'
                        }`}
                      >
                        <DIcon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-extrabold leading-snug">{domain.title}</p>
                        <p
                          className={`mt-0.5 hidden text-[11px] sm:line-clamp-2 ${
                            isSelected ? 'text-neutral-300' : 'text-neutral-500'
                          }`}
                        >
                          {domain.tagline}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`hidden shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold sm:inline ${
                        isSelected ? 'bg-[#ADFF2F] text-black' : 'bg-white text-neutral-700'
                      }`}
                    >
                      {domain.badge}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Right Active Domain Deep-Dive Blueprint */}
            <div className="flex flex-col justify-between rounded-[28px] border border-[#ADFF2F]/60 bg-gradient-to-br from-[#F6FDE8] via-white to-[#ADFF2F]/20 p-4 sm:p-8 lg:col-span-7">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-black text-[#ADFF2F] shadow-md">
                      <ActiveDomainIcon className="h-6 w-6" />
                    </div>
                    <div>
                      <span className="rounded-full bg-[#ADFF2F] px-2.5 py-0.5 text-[10px] font-black text-black">
                        {activeDomain.badge}
                      </span>
                      <h3 className="mt-1 text-lg font-black leading-tight text-black sm:text-2xl">
                        {activeDomain.title}
                      </h3>
                    </div>
                  </div>
                </div>

                <p className="mt-4 text-xs leading-relaxed text-neutral-700 sm:text-sm">
                  {activeDomain.description}
                </p>

                <div className="mt-6 space-y-2.5">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-500">
                    How You Master It on Knowmili
                  </p>
                  {activeDomain.highlights.map((pt) => (
                    <div
                      key={pt}
                      className="flex items-start gap-2.5 rounded-xl bg-white/90 p-3 shadow-2xs"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-black" />
                      <p className="text-xs font-semibold text-neutral-800">{pt}</p>
                    </div>
                  ))}
                </div>

                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  <div>
                    <p className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-neutral-500">
                      Interactive Tools Included
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {activeDomain.toolsUsed.map((tool) => (
                        <span
                          key={tool}
                          className="rounded-full bg-black px-3 py-1 text-[11px] font-bold text-[#ADFF2F]"
                        >
                          {tool}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-neutral-500">
                      Example Tracks &amp; Disciplines
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {activeDomain.examples.map((ex) => (
                        <span
                          key={ex}
                          className="rounded-full border border-neutral-200 bg-white px-2.5 py-1 text-[11px] font-bold text-neutral-800"
                        >
                          {ex}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-7 flex flex-col gap-3 border-t border-black/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs font-bold text-neutral-700">
                  Ready to explore live country tracks in this domain?
                </p>
                <Link
                  to={coursesHref}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#ADFF2F] px-5 py-2.5 text-xs font-extrabold text-black shadow-sm transition hover:bg-[#9BE629] sm:w-auto"
                >
                  <span>Browse Available Courses</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: 6-Stage Gamified Learning Roadmap */}
      <section
        className={
          isInsideDashboard ? '' : 'mx-auto max-w-[1520px] px-2 pt-8 sm:px-4 sm:pt-10'
        }
      >
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Left Interactive Step Nodes */}
          <div className="rounded-[28px] bg-white p-4 shadow-md shadow-black/5 sm:rounded-[36px] sm:p-9 lg:col-span-7">
            <span className="inline-block rounded-full bg-[#ADFF2F] px-3 py-1 text-[11px] font-extrabold text-black">
              Step-by-Step Methodology
            </span>
            <h2 className="mt-2.5 text-2xl font-black tracking-tight text-black sm:text-3xl">
              Your 6-Step Path From Beginner to Mastery
            </h2>
            <p className="mt-1 text-xs text-neutral-600 sm:text-sm">
              Click any stage in the roadmap to see how Knowmili guides your daily progress.
            </p>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {METHODOLOGY_STEPS.map((item, idx) => {
                const SIcon = item.Icon;
                const active = idx === activeStepIndex;
                return (
                  <button
                    key={item.step}
                    type="button"
                    onClick={() => setActiveStepIndex(idx)}
                    className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition ${
                      active
                        ? 'border-black bg-[#F6FDE8] shadow-md shadow-black/5'
                        : 'border-neutral-200/80 bg-white hover:border-neutral-300 hover:bg-neutral-50'
                    }`}
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-black ${
                        active ? 'bg-black text-[#ADFF2F]' : 'bg-neutral-100 text-black'
                      }`}
                    >
                      {item.step}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <SIcon className="h-3.5 w-3.5 shrink-0 text-black" />
                        <p className="text-xs font-extrabold leading-snug text-black">{item.title}</p>
                      </div>
                      <p className="mt-0.5 text-[11px] leading-snug text-neutral-500">
                        {item.subtitle}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Highlighted Active Stage Card */}
          <div className="flex flex-col justify-between rounded-[28px] bg-black p-7 text-white shadow-md shadow-black/10 sm:rounded-[36px] sm:p-9 lg:col-span-5">
            <div>
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-[#ADFF2F] px-3 py-1 text-xs font-black text-black">
                  Stage {activeMethodologyStep.step} of 06
                </span>
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10 text-[#ADFF2F]">
                  <ActiveStepIcon className="h-5 w-5" />
                </div>
              </div>

              <h3 className="mt-6 text-2xl font-black leading-tight text-white sm:text-3xl">
                {activeMethodologyStep.title}
              </h3>
              <p className="mt-1 text-xs font-bold text-[#ADFF2F]">
                {activeMethodologyStep.subtitle}
              </p>
              <p className="mt-4 text-sm leading-relaxed text-neutral-300">
                {activeMethodologyStep.description}
              </p>
            </div>

            <div className="mt-8 flex items-center justify-between border-t border-white/15 pt-5">
              <div className="flex gap-1.5">
                {METHODOLOGY_STEPS.map((s, idx) => (
                  <button
                    key={s.step}
                    type="button"
                    aria-label={`View stage ${s.step}`}
                    onClick={() => setActiveStepIndex(idx)}
                    className={`h-2 rounded-full transition-all ${
                      idx === activeStepIndex ? 'w-7 bg-[#ADFF2F]' : 'w-2 bg-white/25'
                    }`}
                  />
                ))}
              </div>

              <button
                type="button"
                onClick={() =>
                  setActiveStepIndex((prev) => (prev + 1) % METHODOLOGY_STEPS.length)
                }
                className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-4 py-2 text-xs font-bold text-[#ADFF2F] transition hover:bg-white/20"
              >
                <span>Next Stage</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 4: Live Country-Wise Subject Directory & Interactive Theory Library */}
      <section
        id="live-study-hub"
        className={
          isInsideDashboard
            ? 'scroll-mt-24'
            : 'mx-auto max-w-[1520px] scroll-mt-36 px-2 py-8 sm:px-4 sm:py-10'
        }
      >
        <div className="rounded-[28px] bg-white p-4 shadow-md shadow-black/5 sm:rounded-[36px] sm:p-10">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-100 pb-6">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F6FDE8] px-3 py-1 text-[11px] font-extrabold text-black">
                <Award className="h-3.5 w-3.5" />
                <span>Live Curriculum &amp; Study Reference</span>
              </span>
              <h2 className="mt-2 text-2xl font-black tracking-tight text-black sm:text-3xl">
                Explore Country-Wise Tracks &amp; Theory Guides
              </h2>
              <p className="mt-1 text-xs text-neutral-600 sm:text-sm">
                Browse active country course categories or switch to the full interactive Theory
                Library to study rich lesson documents directly.
              </p>
            </div>

            {/* View Switcher */}
            <div className="grid w-full grid-cols-2 gap-1 rounded-full bg-neutral-100 p-1 sm:inline-flex sm:w-auto">
              <button
                type="button"
                onClick={() => setHubTab('TRACKS')}
                className={`rounded-full px-3 py-2 text-center text-xs font-extrabold transition sm:px-4 ${
                  hubTab === 'TRACKS'
                    ? 'bg-black text-[#ADFF2F] shadow-sm'
                    : 'text-neutral-600 hover:text-black'
                }`}
              >
                <span className="sm:hidden">Tracks ({categories.length})</span>
                <span className="hidden sm:inline">Country Subject Tracks ({categories.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setHubTab('THEORY')}
                className={`rounded-full px-3 py-2 text-center text-xs font-extrabold transition sm:px-4 ${
                  hubTab === 'THEORY'
                    ? 'bg-black text-[#ADFF2F] shadow-sm'
                    : 'text-neutral-600 hover:text-black'
                }`}
              >
                <span className="sm:hidden">Theory</span>
                <span className="hidden sm:inline">Interactive Theory Library</span>
              </button>
            </div>
          </div>

          {hubTab === 'TRACKS' ? (
            <div className="mt-6 space-y-6">
              {/* Country Pills + Search Filter */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex w-full gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] sm:flex-wrap sm:overflow-visible [&::-webkit-scrollbar]:hidden">
                  <button
                    type="button"
                    onClick={() => setSelectedCountryCode('ALL')}
                    className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
                      selectedCountryCode === 'ALL'
                        ? 'bg-[#ADFF2F] text-black shadow-2xs'
                        : 'border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
                    }`}
                  >
                    All Countries
                  </button>
                  {countries.map((c) => {
                    const active = selectedCountryCode === c.code.toUpperCase();
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setSelectedCountryCode(c.code.toUpperCase())}
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold whitespace-nowrap transition ${
                          active
                            ? 'bg-black text-[#ADFF2F]'
                            : 'border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
                        }`}
                      >
                        <span>{c.name}</span>
                        {c.isLocked && <Lock className="h-3 w-3 opacity-60" />}
                      </button>
                    );
                  })}
                </div>

                <div className="relative w-full sm:w-72">
                  <Search className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
                  <input
                    type="search"
                    value={trackSearch}
                    onChange={(e) => setTrackSearch(e.target.value)}
                    placeholder="Search subjects or tracks..."
                    className="h-9 w-full rounded-full border border-neutral-200 bg-[#F6FDE8]/50 pr-4 pl-9 text-xs font-medium text-black placeholder:text-neutral-400 focus:border-black focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {filteredCategories.length === 0 ? (
                <div className="rounded-3xl border border-neutral-200/80 bg-[#F6FDE8]/60 p-8 text-center">
                  <Globe2 className="mx-auto h-8 w-8 text-black" />
                  <p className="mt-2.5 text-sm font-extrabold text-black">
                    {selectedCountryCode !== 'ALL' &&
                    countryByCode.get(selectedCountryCode)?.isLocked
                      ? `${countryByCode.get(selectedCountryCode)?.name} Subject Hub — Opening Soon`
                      : 'Explore & Launch New Country Subject Tracks'}
                  </p>
                  <p className="mx-auto mt-1 max-w-md text-xs text-neutral-600">
                    {selectedCountryCode !== 'ALL' &&
                    countryByCode.get(selectedCountryCode)?.isLocked
                      ? `${countryByCode.get(selectedCountryCode)?.tagline}. Switch to an active country hub or view all available tracks on the Courses page.`
                      : 'Browse all active country hubs and published subject categories directly in the Courses directory.'}
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                    {selectedCountryCode !== 'ALL' && (
                      <button
                        type="button"
                        onClick={() => setSelectedCountryCode('ALL')}
                        className="rounded-full border border-black bg-white px-4 py-2 text-xs font-extrabold text-black hover:bg-neutral-50"
                      >
                        Show All Active Tracks
                      </button>
                    )}
                    <Link
                      to={coursesHref}
                      className="inline-flex items-center gap-1.5 rounded-full bg-black px-5 py-2 text-xs font-extrabold text-[#ADFF2F]"
                    >
                      <span>Go to Courses Directory</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredCategories.map((cat) => {
                    const country = countryByCode.get((cat.countryCode || 'JP').toUpperCase());
                    const rawLink = cat.ctaLink?.startsWith('/')
                      ? cat.ctaLink
                      : `/${cat.ctaLink || 'courses'}`;
                    const resolvedHref = user ? `/${user.id}${rawLink}` : rawLink;
                    const subCount = subCountByCategoryId.get(cat.id) ?? 0;

                    return (
                      <div
                        key={cat.id}
                        className="group flex flex-col justify-between rounded-3xl border border-neutral-200/80 bg-[#FAFAFA] p-6 transition hover:-translate-y-0.5 hover:border-black hover:bg-white hover:shadow-lg hover:shadow-black/5"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="rounded-full bg-[#ADFF2F] px-3 py-0.5 text-[10px] font-black text-black">
                              {cat.badgeLabel || 'Guided Track'}
                            </span>
                            <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-extrabold text-neutral-600">
                              {country?.name ?? cat.countryCode ?? 'Global'}
                            </span>
                          </div>

                          <h3 className="mt-4 text-lg font-black text-black">{cat.title}</h3>
                          <p className="mt-1.5 text-xs leading-relaxed text-neutral-600">
                            {cat.description ||
                              'Structured learning path with foundation modules, rich theory guides, and level-wise interactive exams.'}
                          </p>
                        </div>

                        <div className="mt-6 flex items-center justify-between border-t border-neutral-200/70 pt-4">
                          <span className="text-[11px] font-bold text-neutral-500">
                            {subCount > 0 ? `${subCount} Sub-Categories` : 'Interactive Track'}
                          </span>
                          <Link
                            to={resolvedHref}
                            className="inline-flex items-center gap-1.5 rounded-full bg-black px-4 py-2 text-xs font-extrabold text-[#ADFF2F] transition group-hover:bg-[#ADFF2F] group-hover:text-black"
                          >
                            <span>{cat.ctaText || 'Start Learning'}</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="mt-6">
              <StudentTheoryLibraryPage />
            </div>
          )}
        </div>
      </section>

      {/* SECTION 5: Signature Editorial Black Footer (Public /learning-guide view) */}
      {!isInsideDashboard && (
        <footer className="bg-black pt-16 pb-8 text-center text-white sm:pt-24">
          <div className="mx-auto max-w-[1520px] px-4 sm:px-8">
            <h2 className="mx-auto max-w-3xl text-2xl font-medium leading-tight tracking-tight text-neutral-500 sm:text-4xl lg:text-[2.75rem]">
              Pick any country, choose any subject,
              <br />
              and turn daily curiosity into
              <br />
              <span className="text-white">real-world mastery with Knowmili.</span>
            </h2>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                to={coursesHref}
                className="inline-flex items-center gap-3 rounded-full bg-[#ADFF2F] py-2.5 pr-3 pl-6 text-sm font-extrabold text-black shadow-xl shadow-[#ADFF2F]/15 transition hover:scale-[1.02] hover:bg-[#9BE629]"
              >
                <span>Start Exploring Subjects</span>
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-black text-[#ADFF2F]">
                  <ArrowRight className="h-4 w-4" />
                </span>
              </Link>
            </div>

            <div className="mt-14 overflow-hidden select-none sm:mt-20">
              <p className="bg-gradient-to-b from-white/20 via-white/10 to-transparent bg-clip-text text-[clamp(4.2rem,17vw,13rem)] font-black leading-[0.85] tracking-tighter text-transparent">
                Knowmili
              </p>
            </div>

            <div className="mt-8 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-6 text-[11px] font-medium text-neutral-400 sm:flex-row">
              <p>© {new Date().getFullYear()} KNOWMILI. All rights reserved.</p>
              <div className="flex items-center gap-6 text-neutral-300">
                <Link to="/" className="hover:text-[#ADFF2F]">
                  Home
                </Link>
                <Link to={coursesHref} className="hover:text-[#ADFF2F]">
                  Courses
                </Link>
                <Link to="/login" className="hover:text-[#ADFF2F]">
                  Sign In
                </Link>
              </div>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
}
