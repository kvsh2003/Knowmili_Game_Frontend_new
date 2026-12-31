import { type ReactNode, useState } from 'react';
import { useGlobalSpacePlans } from './globalSpacePlansShared';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Check, Diamond, Globe2, Heart, ShieldCheck, Zap } from 'lucide-react';
import { GeminiIcon as Sparkles } from '@/components/ui/GeminiIcon';
import { env } from '@/config/env';
import pricingGlobalHero from '@/assets/banners/pricing-global-hero.jpg';
import pricingGlobalAccent from '@/assets/banners/pricing-global-accent.jpg';
import { useEconomyWallet, type SubscriptionPlanId } from '@/features/economy/economyShared';
import { useAuthStore } from '@/stores/auth.store';

interface PublicPlan {
  planId: SubscriptionPlanId;
  name: string;
  tagline: string;
  badge: string;
  priceMonthlyUsd: number;
  priceAnnualUsd?: number;
  listPriceMonthlyUsd?: number;
  listPriceAnnualUsd?: number;
  billingIntervalLabel: string;
  accentColor: string;
  popular: boolean;
  isActive: boolean;
  welcomeDiamonds: number;
  dailyDiamonds: number;
  diamondCostPerQuestion: number;
  welcomeFreeQuestions: number;
  unlimitedQuestions: boolean;
  unlimitedHearts: boolean;
  features: string[];
}

const FALLBACK_PLANS: PublicPlan[] = [
  {
    planId: 'FREE',
    name: 'Knowmili Free',
    tagline: 'Start any subject with welcome questions and a daily Diamond drop.',
    badge: 'Starter',
    priceMonthlyUsd: 0,
    priceAnnualUsd: 0,
    billingIntervalLabel: '/ month',
    accentColor: '#171717',
    popular: false,
    isActive: true,
    welcomeDiamonds: 100,
    dailyDiamonds: 10,
    diamondCostPerQuestion: 5,
    welcomeFreeQuestions: 20,
    unlimitedQuestions: false,
    unlimitedHearts: false,
    features: [
      '20 welcome questions with no Diamond cost',
      '100 Diamonds when you register',
      '+10 Diamonds every day',
      '5 Diamonds per lesson question',
    ],
  },
  {
    planId: 'PRO',
    name: 'Knowmili Pro',
    tagline: 'More daily Diamonds and a lower cost on every question.',
    badge: 'Smart learner',
    priceMonthlyUsd: 4.99,
    priceAnnualUsd: 49.9,
    billingIntervalLabel: '/ month',
    accentColor: '#0284C7',
    popular: false,
    isActive: true,
    welcomeDiamonds: 600,
    dailyDiamonds: 40,
    diamondCostPerQuestion: 3,
    welcomeFreeQuestions: 50,
    unlimitedQuestions: false,
    unlimitedHearts: false,
    features: [
      '600 Diamonds when the plan starts',
      '50 questions with no Diamond cost',
      '+40 Diamonds every day',
      '3 Diamonds per lesson question',
    ],
  },
  {
    planId: 'MAX',
    name: 'Knowmili Max',
    tagline: 'High-volume practice with unlimited hearts for exam season.',
    badge: 'Most popular',
    priceMonthlyUsd: 9.99,
    priceAnnualUsd: 99.9,
    billingIntervalLabel: '/ month',
    accentColor: '#16A34A',
    popular: true,
    isActive: true,
    welcomeDiamonds: 1500,
    dailyDiamonds: 100,
    diamondCostPerQuestion: 2,
    welcomeFreeQuestions: 150,
    unlimitedQuestions: false,
    unlimitedHearts: true,
    features: [
      '1,500 Diamonds when the plan starts',
      '150 questions with no Diamond cost',
      '+100 Diamonds every day',
      '2 Diamonds per lesson question',
      'Unlimited hearts',
    ],
  },
  {
    planId: 'SUPREME',
    name: 'Knowmili Supreme',
    tagline: 'Every lesson question is free, with unlimited hearts and VIP Diamonds.',
    badge: 'All access',
    priceMonthlyUsd: 19.99,
    priceAnnualUsd: 199.9,
    billingIntervalLabel: '/ month',
    accentColor: '#7C3AED',
    popular: false,
    isActive: true,
    welcomeDiamonds: 4000,
    dailyDiamonds: 250,
    diamondCostPerQuestion: 0,
    welcomeFreeQuestions: 500,
    unlimitedQuestions: true,
    unlimitedHearts: true,
    features: [
      'Lesson questions cost 0 Diamonds',
      'Unlimited hearts',
      '4,000 Diamonds when the plan starts',
      '+250 Diamonds every day',
    ],
  },
];

function money(value: number): string {
  return value === 0 ? '$0' : `$${value.toFixed(2)}`;
}

export function PublicPricingPage() {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const globalSpacePlans = useGlobalSpacePlans();
  const [globalBilling, setGlobalBilling] = useState<'month' | 'year'>('month');
  const { wallet } = useEconomyWallet(user?.id);
  const currentPlanId = wallet.subscription?.planId;

  const { data } = useQuery({
    queryKey: ['public-subscription-plans'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/subscriptions/plans`, {
        cache: 'no-store',
      });
      if (!res.ok) throw new Error('Could not load plans.');
      return (await res.json()) as {
        allowInstantStudentPlanSwitch: boolean;
        plans: PublicPlan[];
      };
    },
  });

  const plans = (data?.plans ?? FALLBACK_PLANS).filter((plan) => plan.isActive);

  const openCheckout = (planId: SubscriptionPlanId) => {
    const dest = `/checkout?kind=knowmili&plan=${planId}&billing=month`;
    if (!user?.id) {
      navigate(`/login?redirect=${encodeURIComponent(dest)}`);
      return;
    }
    navigate(dest);
  };

  return (
    <div className="bg-[#FAF9F5] pb-16 text-[#111111]">
      <section className="w-full px-3 pt-4 sm:px-5 sm:pt-6">
        <div className="relative overflow-hidden rounded-[36px] bg-[#111111] px-6 py-12 shadow-lg sm:px-10 sm:py-16">
          {/* Generated Global Learning Studio Background */}
          <img
            src={pricingGlobalHero}
            alt="Global learners studying across countries on Knowmili"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-50"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#FAF9F5]/90 via-[#FAF9F5]/82 to-[#FAF9F5]/92"
          />

          <div className="relative z-10 mx-auto max-w-4xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white/95 px-4 py-1.5 text-xs font-extrabold text-[#111111] shadow-xs backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5 text-[#4D73FF]" />
              Global Learning Plans • Four tiers • Diamonds included
            </span>
            <h1 className="mt-5 text-4xl font-black leading-[1.06] tracking-tight text-[#111111] sm:text-6xl">
              Learn More{' '}
              <span className="inline-block rounded-2xl bg-[#7CE59B] px-3.5 py-0.5 text-[#111111] shadow-xs">
                For Less
              </span>
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-sm font-semibold leading-relaxed text-neutral-700 sm:text-base">
              New students worldwide start on Knowmili Free with 100 Diamonds and 20 questions that
              cost nothing. Unlock international language tracks, national exam syllabi, and daily
              Diamond drops across every country on Knowmili.
            </p>

            {/* Rich Global Trust & Perks Strip */}
            <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
              {[
                { Icon: Globe2, label: 'Global Exam & Language Tracks' },
                { Icon: Diamond, label: '100 Welcome Diamonds Free' },
                { Icon: Zap, label: 'Daily Diamond Drops' },
                { Icon: ShieldCheck, label: 'Switch or Cancel Anytime' },
              ].map((perk) => (
                <span
                  key={perk.label}
                  className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-white/90 px-3.5 py-1.5 text-xs font-extrabold text-[#111111] shadow-2xs backdrop-blur-sm"
                >
                  <perk.Icon className="h-3.5 w-3.5 text-violet-600" />
                  <span>{perk.label}</span>
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Global Value Visual Showcase Banner */}
      <section className="mt-5 w-full px-3 sm:px-5">
        <div className="grid items-center gap-6 overflow-hidden rounded-[32px] border border-black/[0.07] bg-white p-5 shadow-sm lg:grid-cols-12 lg:p-6">
          <div className="overflow-hidden rounded-[24px] lg:col-span-5">
            <img
              src={pricingGlobalAccent}
              alt="Global study desk with progress analytics and Knowmili Diamonds"
              className="h-52 w-full object-cover sm:h-60"
            />
          </div>
          <div className="space-y-3 lg:col-span-7">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-50 px-3 py-1 text-[11px] font-extrabold text-violet-700">
              ONE GLOBAL WALLET • EVERY SUBJECT
            </span>
            <h2 className="text-2xl font-black tracking-tight text-[#111111] sm:text-3xl">
              One subscription works across every country &amp; exam track
            </h2>
            <p className="text-sm leading-relaxed text-neutral-600">
              Whether you are preparing for language proficiency tests, international migration
              exams, university admissions, or career certifications, your Diamonds and unlimited
              hearts travel seamlessly across every published course on Knowmili.
            </p>
            <div className="grid grid-cols-3 gap-3 pt-1">
              <div className="rounded-2xl bg-[#F8F8FA] p-3">
                <p className="text-lg font-black text-[#111111]">0 Fees</p>
                <p className="text-[11px] font-semibold text-neutral-500">To start Free tier</p>
              </div>
              <div className="rounded-2xl bg-[#F8F8FA] p-3">
                <p className="text-lg font-black text-[#111111]">24/7</p>
                <p className="text-[11px] font-semibold text-neutral-500">Global exam access</p>
              </div>
              <div className="rounded-2xl bg-[#F8F8FA] p-3">
                <p className="text-lg font-black text-[#111111]">Multi-Country</p>
                <p className="text-[11px] font-semibold text-neutral-500">Verified syllabi</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mt-6 w-full px-3 sm:px-5">
        <p className="text-xs font-extrabold tracking-[0.16em] text-neutral-500">
          KNOWMILI SUBSCRIPTIONS
        </p>
        <div className="mt-4 grid gap-5 lg:grid-cols-2 xl:grid-cols-4">
          {plans.map((plan, idx) => {
            const current = Boolean(user && currentPlanId === plan.planId);
            const highlighted = plan.popular;
            const pillColors = ['#FDE047', '#BAE6FD', '#72D88E', '#FED7AA'];
            const badgeBg = pillColors[idx % pillColors.length];
            return (
              <article
                key={plan.planId}
                className={`relative flex flex-col rounded-[28px] border p-6 transition hover:-translate-y-0.5 ${
                  highlighted
                    ? 'border-[#111111] bg-[#111111] text-white shadow-xl'
                    : 'border-black/8 bg-white text-[#111111] shadow-sm hover:shadow-md'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="rounded-full px-3.5 py-1 text-[11px] font-extrabold text-[#111111]"
                    style={{ backgroundColor: highlighted ? '#72D88E' : badgeBg }}
                  >
                    {plan.badge}
                  </span>
                  {current && (
                    <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#72D88E]">
                      Current
                    </span>
                  )}
                </div>
                <h2 className="mt-5 text-2xl font-black">{plan.name}</h2>
                <p
                  className={`mt-2 min-h-12 text-sm font-medium ${
                    highlighted ? 'text-white/75' : 'text-neutral-600'
                  }`}
                >
                  {plan.tagline}
                </p>
                <div className="mt-5">
                  <p className="text-4xl font-black tracking-tight">
                    {(plan.listPriceMonthlyUsd ?? plan.priceMonthlyUsd) > plan.priceMonthlyUsd && (
                      <span
                        className={`mr-2 text-lg line-through ${
                          highlighted ? 'text-white/50' : 'text-neutral-400'
                        }`}
                      >
                        {money(plan.listPriceMonthlyUsd ?? plan.priceMonthlyUsd)}
                      </span>
                    )}
                    {money(plan.priceMonthlyUsd)}
                    <span
                      className={`ml-1 text-sm font-bold ${
                        highlighted ? 'text-white/60' : 'text-neutral-500'
                      }`}
                    >
                      / month
                    </span>
                  </p>
                  <p
                    className={`mt-1 text-lg font-black ${
                      highlighted ? 'text-[#FDE047]' : 'text-[#111111]'
                    }`}
                  >
                    {(plan.listPriceAnnualUsd ?? 0) > (plan.priceAnnualUsd ?? 0) && (
                      <span className="mr-2 text-sm line-through opacity-60">
                        {money(plan.listPriceAnnualUsd ?? 0)}
                      </span>
                    )}
                    {money(plan.priceAnnualUsd ?? plan.priceMonthlyUsd * 10)}
                    <span
                      className={`ml-1 text-sm font-bold ${
                        highlighted ? 'text-white/60' : 'text-neutral-500'
                      }`}
                    >
                      / year
                    </span>
                  </p>
                </div>
                <ul className="mt-6 flex-1 space-y-2.5 text-sm font-medium">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5">
                      <Check
                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                          highlighted ? 'text-[#72D88E]' : 'text-[#4D73FF]'
                        }`}
                      />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
                {plan.planId !== 'FREE' && (
                  <button
                    type="button"
                    onClick={() => openCheckout(plan.planId)}
                    className={`mt-6 inline-flex h-12 items-center justify-center rounded-full text-sm font-extrabold transition ${
                      highlighted
                        ? 'bg-[#72D88E] text-[#111111] hover:bg-[#5ECF7D]'
                        : 'bg-[#111111] text-white hover:bg-neutral-800'
                    }`}
                  >
                    Get Started
                  </button>
                )}
              </article>
            );
          })}
        </div>
      </section>

      <section className="mt-6 w-full px-3 sm:px-5">
        <div className="rounded-[32px] border border-black/8 bg-white p-6 shadow-sm sm:p-9">
          <span className="inline-block rounded-full bg-[#FDE047] px-3 py-1 text-[11px] font-extrabold tracking-[0.14em] text-[#111111]">
            COURSE SUBSCRIPTIONS
          </span>
          <h2 className="mt-3 text-3xl font-black text-[#111111]">
            Pay for one course. Open its levels separately.
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-neutral-600">
            This is separate from the Knowmili plans above. You choose a course, pay, and every
            level in that course can be started on its own.
          </p>
          <button
            type="button"
            onClick={() => {
              const dest = '/checkout?kind=course&billing=month';
              if (!user?.id) {
                navigate(`/login?redirect=${encodeURIComponent(dest)}`);
                return;
              }
              navigate(dest);
            }}
            className="mt-5 inline-flex h-12 items-center justify-center rounded-full bg-[#111111] px-7 text-sm font-extrabold text-white transition hover:bg-neutral-800"
          >
            Choose a course
          </button>
        </div>
      </section>

      <section className="mt-10 w-full px-3 sm:px-5">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#111111] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-white">
              Knowmili Global Space
            </span>
            <h2 className="mt-2 text-2xl font-black text-[#111111]">
              Knowmili Global Space Subscriptions
            </h2>
            <p className="mt-1 text-xs font-semibold text-neutral-500">
              Tailored plans for Students, Teams, Enterprises, and Schools.
            </p>
          </div>
          <div className="inline-flex rounded-full border border-black/10 bg-white p-1 shadow-2xs">
            <button
              type="button"
              onClick={() => setGlobalBilling('month')}
              className={`rounded-full px-4 py-1.5 text-xs font-extrabold transition ${
                globalBilling === 'month' ? 'bg-[#111111] text-white' : 'text-neutral-600'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setGlobalBilling('year')}
              className={`rounded-full px-4 py-1.5 text-xs font-extrabold transition ${
                globalBilling === 'year' ? 'bg-[#111111] text-white' : 'text-neutral-600'
              }`}
            >
              Yearly (Save 20%)
            </button>
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {globalSpacePlans
            .filter((p) => p.active)
            .map((plan) => {
              const price = globalBilling === 'year' ? plan.annualPriceUsd : plan.monthlyPriceUsd;
              return (
                <div
                  key={plan.id}
                  className="flex flex-col justify-between rounded-[28px] border border-black/8 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div>
                    <span className="inline-block rounded-full bg-violet-50 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-violet-700">
                      {plan.seatsLabel}
                    </span>
                    <h3 className="mt-3 text-xl font-black text-[#111111]">{plan.name}</h3>
                    <p className="mt-1 text-xs font-medium text-neutral-500">{plan.tagline}</p>

                    <div className="mt-4 flex items-baseline gap-1">
                      <span className="text-3xl font-black text-[#111111]">
                        ${price.toFixed(2).replace(/\.00$/, '')}
                      </span>
                      <span className="text-xs font-bold text-neutral-500">
                        / {globalBilling === 'year' ? 'year' : 'month'}
                      </span>
                    </div>

                    <ul className="mt-4 space-y-2 text-xs font-semibold text-neutral-700">
                      {plan.features.map((feat, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="mt-0.5 text-emerald-600">✓</span>
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      void navigate(
                        `/checkout?kind=knowmili&plan=${encodeURIComponent(plan.id)}&billing=${globalBilling}`,
                      )
                    }
                    className="mt-6 inline-flex h-11 w-full items-center justify-center rounded-full bg-[#111111] px-4 text-xs font-extrabold text-white transition hover:bg-neutral-800"
                  >
                    {plan.ctaText}
                  </button>
                </div>
              );
            })}
        </div>
      </section>

      <section className="mt-6 grid w-full gap-4 px-3 sm:px-5 lg:grid-cols-3">
        <InfoCard
          icon={<Sparkles className="h-5 w-5 text-white" />}
          bg="#4D73FF"
          lightText
          title="20 welcome questions"
          body="A new Free account can answer the first 20 lesson questions without spending Diamonds."
        />
        <InfoCard
          icon={<Diamond className="h-5 w-5 text-[#111111]" />}
          bg="#72D88E"
          title="Then 5 Diamonds each"
          body="On Knowmili Free, every question after the welcome set costs 5 Diamonds. Higher plans cost less."
        />
        <InfoCard
          icon={<Heart className="h-5 w-5 text-[#111111]" />}
          bg="#FDE047"
          title="+10 Diamonds daily"
          body="Free accounts receive 100 Diamonds at signup, then 10 more each new day. Max and Supreme also keep hearts unlimited."
        />
      </section>
    </div>
  );
}

function InfoCard({
  icon,
  bg,
  lightText = false,
  title,
  body,
}: {
  icon: ReactNode;
  bg: string;
  lightText?: boolean;
  title: string;
  body: string;
}) {
  return (
    <article
      className={`rounded-[28px] p-6 shadow-sm ${lightText ? 'text-white' : 'text-[#111111]'}`}
      style={{ backgroundColor: bg }}
    >
      <div
        className={`flex h-11 w-11 items-center justify-center rounded-2xl ${
          lightText ? 'bg-white/20' : 'bg-white/70'
        }`}
      >
        {icon}
      </div>
      <h3 className="mt-4 text-xl font-black">{title}</h3>
      <p
        className={`mt-2 text-sm font-medium leading-relaxed ${
          lightText ? 'text-white/85' : 'text-[#111111]/80'
        }`}
      >
        {body}
      </p>
    </article>
  );
}
