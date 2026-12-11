import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  FileCheck2,
  HardHat,
  Play,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { PlacementAd, SocialStrip } from '@/features/marketing/marketingShared';

function ToriiIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M3 6c5 1.5 13 1.5 18 0" />
      <path d="M5 10h14" />
      <path d="M7 6v14" />
      <path d="M17 6v14" />
      <path d="M12 6v4" />
    </svg>
  );
}

const TRACKS = [
  {
    id: 'n5',
    title: 'Global Languages',
    subtitle: 'Country-Wise • Fluency',
    description:
      'Master alphabets, pronunciation, vocabulary, and grammar across world languages through bite-sized interactive games.',
    badge: 'Most Popular',
    gradient: 'from-[#2563EB] via-[#1D4ED8] to-[#1E3A8A]',
    cardBg: 'bg-[#EFF6FF] hover:bg-[#DBEAFE]',
    iconColor: 'text-[#2563EB]',
    Icon: ToriiIcon,
    to: '/courses',
  },
  {
    id: 'n4',
    title: 'Academic Subjects',
    subtitle: 'STEM • Arts & Humanities',
    description:
      'Level up in science, mathematics, technology, and core academic disciplines with guided paths and interactive challenges.',
    badge: 'Core Mastery',
    gradient: 'from-[#F97316] via-[#EA580C] to-[#9A3412]',
    cardBg: 'bg-[#FFF1E6] hover:bg-[#FFE6D4]',
    iconColor: 'text-[#F97316]',
    Icon: ToriiIcon,
    to: '/courses',
  },
  {
    id: 'ssw',
    title: 'Career & Vocational',
    subtitle: 'Country-Specific Skills',
    description:
      'Targeted industry knowledge, workplace scenarios, and practical skill simulations tailored to each country.',
    badge: 'Career Ready',
    gradient: 'from-[#16A34A] via-[#15803D] to-[#14532D]',
    cardBg: 'bg-[#E6F8EE] hover:bg-[#D9F3E4]',
    iconColor: 'text-[#16A34A]',
    Icon: HardHat,
    to: '/courses',
  },
  {
    id: 'jft',
    title: 'Global Certifications',
    subtitle: 'National & Global Exams',
    description:
      'Timed mock exams, rich theory guides, and spaced-repetition drills built to help you pass any exam with confidence.',
    badge: 'Exam Focused',
    gradient: 'from-[#000000] via-[#171717] to-[#3B0764]',
    cardBg: 'bg-[#F6FDE8] hover:bg-[#ECE1FF]',
    iconColor: 'text-[#000000]',
    Icon: FileCheck2,
    to: '/courses',
  },
] as const;

export function StudentHomePage() {
  const [activeTrackIndex, setActiveTrackIndex] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isVideoMuted, setIsVideoMuted] = useState(true);
  const [isVideoPlaying, setIsVideoPlaying] = useState(false);
  const activeTrack = TRACKS[activeTrackIndex] ?? TRACKS[0];

  const handlePrevTrack = () => {
    setActiveTrackIndex((prev) => (prev === 0 ? TRACKS.length - 1 : prev - 1));
  };

  const handleNextTrack = () => {
    setActiveTrackIndex((prev) => (prev === TRACKS.length - 1 ? 0 : prev + 1));
  };

  return (
    <div className="min-h-screen bg-[#F6FDE8] text-black">
      {/* SECTION 1: Playful Minimalist Hero (Reference-Inspired) */}
      <section className="mx-auto max-w-[1520px] px-2 pt-2 sm:px-4 sm:pt-3">
        <div className="relative overflow-hidden rounded-[28px] bg-white px-5 pt-6 pb-6 text-black shadow-xl shadow-[#ADFF2F]/15 sm:rounded-[36px] sm:px-8 sm:pt-8 sm:pb-8 lg:px-12">
          {/* Subtle Green Glow */}
          <div className="pointer-events-none absolute -top-16 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-[#ADFF2F]/30 blur-3xl" />

          {/* Top Bar: Creative Pill Tags + Circular Badge */}
          <div className="relative z-10 flex items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[#ADFF2F] px-3.5 py-1 text-xs font-extrabold text-black">
                ✦ Game-Based Learning
              </span>
              <span className="hidden rounded-full  -neutral-200 bg-white px-3.5 py-1 text-xs font-bold text-black sm:inline-block">
                98% Pass Rate
              </span>
            </div>

            <div className="hidden h-20 w-20 shrink-0 items-center justify-center rounded-full -2 -dashed -[#ADFF2F] bg-[#ADFF2F]/25 text-center text-[10px] font-extrabold uppercase tracking-wider text-black sm:flex">
              GLOBAL • ANY
              <br />
              SUBJECT
            </div>
          </div>

          {/* Main Split Typography + Centered Mascot */}
          <div className="relative z-10 mx-auto mt-2 grid max-w-7xl items-center gap-4 lg:grid-cols-12 lg:gap-6">
            {/* Left Headline */}
            <div className="relative text-center lg:col-span-4 lg:text-right">
              <h1 className="text-5xl font-black uppercase leading-[0.92] tracking-tight text-black sm:text-6xl lg:text-[4.5rem] xl:text-[5.25rem]">
                LEARN
                <br />
                SUBJECTS
              </h1>
            </div>

            {/* Center Mascot */}
            <div className="flex justify-center lg:col-span-4">
              <img
                src="/images_hero/Green Dog Waving Animation.gif"
                alt="Knowmili Mascot Global Learning"
                className="h-64 w-auto object-contain drop-shadow-[0_20px_32px_rgba(173,255,47,0.4)] transition-transform duration-500 hover:scale-105 sm:h-80 lg:h-[22rem]"
              />
            </div>

            {/* Right Headline + Description */}
            <div className="text-center lg:col-span-4 lg:text-left">
              <h2 className="text-5xl font-black uppercase leading-[0.92] tracking-tight text-black sm:text-6xl lg:text-[4.5rem] xl:text-[5.25rem]">
                ANY
                <br />
                COUNTRY
              </h2>
              <p className="mx-auto mt-4 max-w-sm text-sm font-medium leading-relaxed text-neutral-700 lg:mx-0">
                A fun, game-based learning platform to master any subject, language, skill, or exam
                country-wise across the world.
              </p>
            </div>
          </div>

          {/* Bottom Action Bar */}
          <div className="relative z-10 mt-6 flex flex-col items-center justify-between gap-4 -t -neutral-100 pt-5 sm:flex-row">
            <div className="hidden sm:block sm:w-10" />

            {/* Center: Pill CTAs */}
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/courses"
                className="inline-flex items-center gap-3 rounded-full bg-[#ADFF2F] py-2 pr-2 pl-6 text-sm font-bold text-black shadow-md shadow-black/5 transition hover:bg-[#9BE629]"
              >
                <span>Start exploring</span>
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-black text-[#ADFF2F]">
                  <ArrowRight className="h-4 w-4" />
                </span>
              </Link>
              <Link
                to="/learning-guide"
                className="inline-flex items-center justify-center rounded-full  -neutral-200 bg-white px-6 py-3 text-sm font-bold text-black transition hover:-neutral-300 hover:bg-[#ADFF2F]/20"
              >
                Learn more
              </Link>
            </div>

            {/* Right: Scroll Down */}
            <a
              href="#tracks"
              aria-label="Scroll to tracks"
              className="hidden h-10 w-10 items-center justify-center rounded-full  -neutral-200 text-black transition hover:-[#ADFF2F] hover:bg-[#ADFF2F] sm:inline-flex"
            >
              <ArrowDown className="h-4 w-4" />
            </a>
          </div>

          {/* Tracks Row */}
          <div id="tracks" className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {TRACKS.map((track) => {
              const Icon = track.Icon;
              return (
                <Link
                  key={track.id}
                  to={track.to}
                  className="flex items-center gap-3 rounded-2xl  -[#ADFF2F]/40 bg-[#F6FDE8] p-4 transition hover:bg-[#ADFF2F]/35"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#ADFF2F] text-black shadow-md shadow-black/5">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-medium text-neutral-600">
                      {track.title}
                    </p>
                    <p className="text-sm font-extrabold text-black">{track.subtitle}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-[1520px] gap-4 px-2 py-4 sm:px-4 lg:grid-cols-2">
        <SocialStrip />
        <PlacementAd placement="home" />
      </div>

      {/* SECTION 2: Asymmetric Bento Showcase */}
      <section className="mx-auto max-w-[1520px] px-2 py-8 sm:px-4 sm:py-10">
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Left Column: 2 Stacked White Cards */}
          <div className="flex flex-col gap-4 lg:col-span-6">
            {/* Top White Card */}
            <div className="flex flex-1 flex-col justify-between rounded-[28px] bg-white p-7 text-black shadow-md shadow-black/5 sm:p-9">
              <div>
                <h2 className="text-3xl font-normal leading-[1.12] tracking-tight text-black sm:text-4xl lg:text-[2.65rem]">
                  Master Any
                  <br />
                  Subject With
                  <br />
                  Knowmili
                  <br />
                  Learning
                </h2>
                <p className="mt-4 text-sm font-semibold text-neutral-800">
                  Experience the next frontier of country-wise learning.
                </p>
                <p className="mt-1.5 max-w-md text-xs leading-relaxed text-neutral-600">
                  Select your target country and switch effortlessly between languages, academic
                  subjects, career skills, and certification exams.
                </p>
              </div>

              <div className="mt-7">
                <Link
                  to="/courses"
                  className="inline-flex items-center gap-3 rounded-full bg-black py-1.5 pr-1.5 pl-5 text-xs font-semibold text-white transition hover:bg-neutral-900"
                >
                  <span>Explore Courses</span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#ADFF2F] text-black">
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </Link>
              </div>
            </div>

            {/* Bottom White Card */}
            <div className="flex flex-col items-start gap-5 rounded-[28px] bg-white p-5 text-black shadow-md shadow-black/5 sm:flex-row sm:items-center sm:p-6">
              <div className="relative h-28 w-full shrink-0 overflow-hidden rounded-2xl bg-black sm:h-32 sm:w-36">
                <img
                  src="/images/knowmili-3d-bg.png"
                  alt="Knowmili 3D Learning"
                  className="h-full w-full object-cover opacity-75 grayscale"
                />
              </div>
              <div className="flex-1">
                <h3 className="text-base font-bold leading-snug text-black">
                  Game-Based Learning,
                  <br />
                  Country-Wise Mastery
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-neutral-600">
                  Delve into interactive lessons, master any subject step by step, and achieve your
                  goals with confidence.
                </p>
                <Link
                  to="/learning-guide"
                  className="mt-3 inline-block text-xs font-bold text-black underline decoration-[#ADFF2F] decoration-2 underline-offset-4 hover:text-neutral-700"
                >
                  Learn more
                </Link>
              </div>
            </div>
          </div>

          {/* Right Column: Tall Green & White 3D Visual Card */}
          <div className="relative flex min-h-[440px] flex-col justify-between overflow-hidden rounded-[28px]  -[#ADFF2F]/40 bg-gradient-to-br from-[#ADFF2F] via-[#C8FF6B] to-white p-6 text-black shadow-md shadow-black/5 sm:p-8 lg:col-span-6">
            {/* Centered Mascot */}
            <div className="relative z-10 flex flex-1 items-center justify-center py-4">
              <img
                src="/images_hero/winning_trophy.png"
                alt="Knowmili Mascot"
                className="h-64 w-auto object-contain drop-shadow-[0_24px_32px_rgba(0,0,0,0.18)] sm:h-80"
              />
            </div>

            {/* Bottom Glassmorphic Overlay Card */}
            <div className="relative z-20 rounded-2xl  -neutral-200/70 bg-white/85 p-5 backdrop-blur-md sm:p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-xl font-semibold leading-tight text-black sm:text-2xl">
                    {activeTrack.title}
                    <br />
                    <span className="text-neutral-600">{activeTrack.subtitle}</span>
                  </h3>
                  <p className="mt-2 max-w-md text-xs leading-relaxed text-neutral-700">
                    {activeTrack.description}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePrevTrack}
                    aria-label="Previous track"
                    className="flex h-8 w-8 items-center justify-center rounded-full  -neutral-200 bg-white text-black transition hover:bg-black hover:text-[#ADFF2F]"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNextTrack}
                    aria-label="Next track"
                    className="flex h-8 w-8 items-center justify-center rounded-full  -neutral-200 bg-white text-black transition hover:bg-black hover:text-[#ADFF2F]"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: Editorial Feature Showcase */}
      <section className="mx-auto max-w-[1520px] px-2 pb-12 sm:px-4">
        <div className="rounded-[28px] bg-white p-6 text-black shadow-md shadow-black/5 sm:rounded-[36px] sm:p-10">
          {/* Top Micro-Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 -b -neutral-200 pb-4 text-xs text-neutral-600">
            <div className="flex items-center gap-6">
              <span className="font-extrabold tracking-tight text-black">KNOWMILI</span>
              <span>#1 Learning platform</span>
            </div>
            <Link
              to="/learning-guide"
              className="inline-flex items-center gap-1.5 font-semibold text-black hover:underline"
            >
              Read Learning Guide
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {/* Giant Editorial Headline */}
          <div className="mt-8 text-center">
            <h2 className="text-4xl font-normal tracking-tight text-black sm:text-6xl lg:text-[4.25rem] lg:leading-[1.04]">
              Everything You Need
            </h2>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-3 sm:gap-5">
              <div className="hidden flex-col items-end gap-1 sm:flex">
                <span className="rounded-full  -neutral-300 px-3 py-0.5 text-[10px] font-medium text-neutral-700">
                  Learn
                </span>
                <span className="rounded-full  -neutral-300 px-3 py-0.5 text-[10px] font-medium text-neutral-700">
                  Explore with us
                </span>
              </div>
              <span className="text-4xl font-normal tracking-tight text-black sm:text-6xl lg:text-[4.25rem] lg:leading-[1.04]">
                For Any Subject
              </span>
              <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-[#ADFF2F] text-center text-[10px] font-bold leading-tight text-black sm:h-16 sm:w-16">
                New
                <br />
                Tracks
              </span>
            </div>
          </div>

          {/* 3-Column Editorial Grid */}
          <div className="mt-10 grid gap-6 lg:grid-cols-12 lg:items-end">
            {/* Left Column: Intro + Lime-Green Highlight Card */}
            <div className="flex flex-col justify-between gap-6 lg:col-span-4">
              <div>
                <span className="mb-2 inline-block h-2 w-2 rounded-full bg-black" />
                <p className="text-xs leading-relaxed text-neutral-600">
                  Welcome to Knowmili — your global, country-wise platform to learn any subject in
                  the world. We combine interactive mini-games with structured learning paths, real
                  exam-style practice, and multilingual support.
                </p>
              </div>

              <Link
                to="/courses"
                className="group flex flex-col justify-between rounded-2xl bg-[#ADFF2F] p-5 text-black transition hover:bg-[#9BE629]"
              >
                <div className="flex items-center gap-1.5">
                  <span className="rounded-full  -neutral-200 px-2.5 py-0.5 text-[10px] font-bold">
                    New
                  </span>
                </div>
                <div className="mt-6 flex items-end justify-between gap-4">
                  <p className="text-lg font-semibold leading-snug">
                    Start learning
                    <br />
                    any subject free
                  </p>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-black text-[#ADFF2F] shadow-md shadow-black/5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                    <ArrowRight className="h-4 w-4 -rotate-45" />
                  </span>
                </div>
              </Link>
            </div>

            {/* Middle Column: Numbered 01-04 Feature List */}
            <div className="lg:col-span-4">
              <div className="divide-y divide-neutral-200 -t -b -neutral-200">
                {[
                  { num: '01', title: 'Game-Based Lessons' },
                  { num: '02', title: 'Real Exam Practice' },
                  { num: '03', title: 'Multilingual Support' },
                  { num: '04', title: 'Structured Roadmap' },
                ].map((item) => (
                  <div
                    key={item.num}
                    className="flex items-center justify-between py-3.5 text-xs font-medium text-neutral-800"
                  >
                    <span>{item.title}</span>
                    <span className="font-bold text-neutral-400">{item.num}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Right Column: Video Card with Read More Pill */}
            <div className="lg:col-span-4">
              <div className="relative h-56 overflow-hidden rounded-2xl bg-neutral-100 p-4 sm:h-60">
                <video
                  ref={videoRef}
                  src="/images_hero/Knowmili_educational_video_anima…_4a67a6f8.mp4"
                  muted={isVideoMuted}
                  playsInline
                  preload="metadata"
                  onEnded={() => setIsVideoPlaying(false)}
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                />
                <div className="relative z-10 flex h-full flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="inline-block rounded-full  -white/60 bg-white/85 px-3 py-1 text-[10px] font-bold text-black backdrop-blur-sm">
                      COUNTRIES • ALL SUBJECTS
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsVideoMuted((prev) => !prev)}
                      aria-label={isVideoMuted ? 'Unmute video' : 'Mute video'}
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-black shadow-md shadow-black/5 backdrop-blur-sm transition hover:bg-white"
                    >
                      {isVideoMuted ? (
                        <VolumeX className="h-4 w-4" />
                      ) : (
                        <Volume2 className="h-4 w-4" />
                      )}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const video = videoRef.current;
                      if (!video) return;
                      if (video.paused) {
                        void video.play();
                        setIsVideoPlaying(true);
                      } else {
                        video.pause();
                        setIsVideoPlaying(false);
                      }
                    }}
                    aria-label={isVideoPlaying ? 'Pause video' : 'Play video'}
                    className="absolute top-1/2 left-1/2 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[#ADFF2F] text-black shadow-lg shadow-black/20 transition hover:scale-105"
                  >
                    {isVideoPlaying ? (
                      <span className="flex gap-1" aria-hidden>
                        <span className="h-4 w-1 rounded-sm bg-black" />
                        <span className="h-4 w-1 rounded-sm bg-black" />
                      </span>
                    ) : (
                      <Play className="h-5 w-5 fill-black" />
                    )}
                  </button>

                  <div className="flex items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#ADFF2F] text-sm font-bold text-black shadow-md shadow-black/5">
                      ✦
                    </span>
                    <Link
                      to="/learning-guide"
                      className="inline-flex items-center gap-1.5 rounded-full bg-black px-4 py-2 text-[11px] font-semibold text-[#ADFF2F] transition hover:bg-neutral-900"
                    >
                      Read more
                      <ArrowRight className="h-3 w-3 -rotate-45" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 4 & FOOTER: Minimalist Editorial CTA + Giant Faded Wordmark */}
      <footer className="bg-black pt-16 pb-8 text-center text-white sm:pt-24">
        <div className="mx-auto max-w-[1520px] px-4 sm:px-8">
          <h2 className="mx-auto max-w-3xl text-2xl font-medium leading-tight tracking-tight text-neutral-500 sm:text-4xl lg:text-[2.75rem]">
            Master any subject at your own pace
            <br />
            with country-wise interactive games
            <br />
            <span className="text-white">built to help you succeed anywhere.</span>
          </h2>

          {/* Centered Lime Pill CTA */}
          <div className="mt-8 flex justify-center">
            <Link
              to="/courses"
              className="group inline-flex items-center gap-3.5 rounded-full bg-[#ADFF2F] py-2 pr-6 pl-2.5 text-left text-black shadow-xl shadow-[#ADFF2F]/15 transition hover:scale-[1.02] hover:bg-[#9BE629]"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-black">
                <img
                  src="/images_hero/thumbs_up.png"
                  alt="Knowmili Mascot"
                  className="h-9 w-auto object-contain"
                />
              </div>
              <div>
                <p className="flex items-center gap-1.5 text-xs font-bold text-black">
                  Begin Your Journey
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </p>
                <p className="text-[10px] font-medium text-black/70">
                  Country-Wise Subjects &amp; Global Tracks
                </p>
              </div>
            </Link>
          </div>

          {/* Giant Faded Wordmark */}
          <div className="mt-14 overflow-hidden select-none sm:mt-20">
            <p className="bg-gradient-to-b from-white/20 via-white/10 to-transparent bg-clip-text text-[clamp(4.2rem,17vw,13rem)] font-black leading-[0.85] tracking-tighter text-transparent">
              Knowmili
            </p>
          </div>

          {/* Minimal Bottom Bar */}
          <div className="mt-8 flex flex-col items-center justify-between gap-4 -t -white/10 pt-6 text-[11px] font-medium text-neutral-400 sm:flex-row">
            <p>© {new Date().getFullYear()} KNOWMILI. All rights reserved.</p>
            <div className="flex items-center gap-6 text-neutral-300">
              <Link to="/courses" className="hover:text-[#ADFF2F]">
                Courses
              </Link>
              <Link to="/learning-guide" className="hover:text-[#ADFF2F]">
                Learning Guide
              </Link>
              <Link to="/login" className="hover:text-[#ADFF2F]">
                Sign In
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
