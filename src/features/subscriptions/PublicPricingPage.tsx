import { type ReactNode, useState } from 'react';
import { useGlobalSpacePlans } from './globalSpacePlansShared';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Check, Diamond, Heart, Sparkles } from 'lucide-react';
import { env } from '@/config/env';
import {
  useEconomyWallet,
  type SubscriptionPlanId,
} from '@/features/economy/economyShared';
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
    <div className="bg-[#F6FDE8] pb-16 text-black">
      <section className="mx-auto max-w-[1520px] px-2 pt-2 sm:px-4 sm:pt-3">
        <div className="relative overflow-hidden rounded-[28px] bg-white px-6 py-10 shadow-xl shadow-[#ADFF2F]/15 sm:rounded-[36px] sm:px-10 sm:py-14">
          <div className="pointer-events-none absolute -top-20 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-[#ADFF2F]/40 blur-3xl" />
          <div className="relative mx-auto max-w-3xl text-center">
            <span className="inline-flex rounded-full bg-[#ADFF2F] px-3.5 py-1 text-xs font-extrabold">
              ✦ Four plans • Diamonds included
            </span>
            <h1 className="mt-5 text-4xl font-black uppercase leading-[0.95] tracking-tight sm:text-6xl">
              Learn more
              <br />
              for less
            </h1>
            <p className="mx-auto mt-4 max-w-xl text-sm font-medium leading-relaxed text-neutral-700 sm:text-base">
              New students start on Knowmili Free with 100 Diamonds and 20 questions that cost
              nothing. After that, each lesson question uses the Diamond price of your plan.
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto mt-4 max-w-[1520px] px-2 sm:px-4">
        <p className="text-xs font-extrabold tracking-[0.16em] text-neutral-500">KNOWMILI SUBSCRIPTIONS</p>
        <div className="mt-3 grid gap-4 lg:grid-cols-2 xl:grid-cols-4">
        {plans.map((plan) => {
          const current = Boolean(user && currentPlanId === plan.planId);
          const highlighted = plan.popular;
          return (
            <article
              key={plan.planId}
              className={`relative flex flex-col rounded-[28px] p-6 shadow-md shadow-black/5 ${
                highlighted ? 'bg-black text-white' : 'bg-white text-black'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`rounded-full px-3 py-1 text-[11px] font-extrabold ${
                    highlighted ? 'bg-[#ADFF2F] text-black' : 'bg-[#F6FDE8] text-black'
                  }`}
                >
                  {plan.badge}
                </span>
                {current && (
                  <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#ADFF2F]">
                    Current
                  </span>
                )}
              </div>
              <h2 className="mt-5 text-2xl font-black">{plan.name}</h2>
              <p className={`mt-2 min-h-12 text-sm font-medium ${highlighted ? 'text-white/75' : 'text-neutral-600'}`}>
                {plan.tagline}
              </p>
              <div className="mt-5">
                <p className="text-4xl font-black tracking-tight">
                  {(plan.listPriceMonthlyUsd ?? plan.priceMonthlyUsd) > plan.priceMonthlyUsd && (
                    <span className={`mr-2 text-lg line-through ${highlighted ? 'text-white/50' : 'text-neutral-400'}`}>
                      {money(plan.listPriceMonthlyUsd ?? plan.priceMonthlyUsd)}
                    </span>
                  )}
                  {money(plan.priceMonthlyUsd)}
                  <span className={`ml-1 text-sm font-bold ${highlighted ? 'text-white/60' : 'text-neutral-500'}`}>
                    / month
                  </span>
                </p>
                <p className={`mt-1 text-lg font-black ${highlighted ? 'text-[#ADFF2F]' : 'text-black'}`}>
                  {(plan.listPriceAnnualUsd ?? 0) > (plan.priceAnnualUsd ?? 0) && (
                    <span className="mr-2 text-sm line-through opacity-60">{money(plan.listPriceAnnualUsd ?? 0)}</span>
                  )}
                  {money(plan.priceAnnualUsd ?? plan.priceMonthlyUsd * 10)}
                  <span className={`ml-1 text-sm font-bold ${highlighted ? 'text-white/60' : 'text-neutral-500'}`}>
                    / year
                  </span>
                </p>
              </div>
              <ul className="mt-6 flex-1 space-y-2.5 text-sm font-medium">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2">
                    <Check className={`mt-0.5 h-4 w-4 shrink-0 ${highlighted ? 'text-[#ADFF2F]' : 'text-black'}`} />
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
                      ? 'bg-[#ADFF2F] text-black hover:bg-[#9BE629]'
                      : 'bg-black text-[#ADFF2F] hover:bg-neutral-900'
                  }`}
                >
                  Pay
                </button>
              )}
            </article>
          );
        })}
        </div>
      </section>

      <section className="mx-auto mt-8 max-w-[1520px] px-2 sm:px-4">
        <div className="rounded-[28px] bg-white p-6 shadow-md shadow-black/5 sm:p-8">
          <p className="text-xs font-extrabold tracking-[0.16em] text-neutral-500">COURSE SUBSCRIPTIONS</p>
          <h2 className="mt-2 text-3xl font-black">Pay for one course. Open its levels separately.</h2>
          <p className="mt-2 max-w-2xl text-sm text-neutral-600">
            This is separate from the Knowmili plans above. You choose a course, pay, and every level in that course can be started on its own.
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
            className="mt-5 inline-flex h-12 items-center justify-center rounded-full bg-black px-6 text-sm font-extrabold text-[#ADFF2F]"
          >
            Choose a course
          </button>
        </div>
      </section>

      <section className="mx-auto mt-10 max-w-[1520px] px-2 sm:px-4">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-black px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#ADFF2F]">
              Knowmili Global Space
            </span>
            <h2 className="mt-2 text-2xl font-black text-[#11183C]">
              Knowmili Global Space Subscriptions
            </h2>
            <p className="mt-1 text-xs font-semibold text-slate-600">
              Tailored plans for Students, Teams, Enterprises, and Schools.
            </p>
          </div>
          <div className="inline-flex rounded-full border border-slate-200 bg-white p-1 shadow-2xs">
            <button
              type="button"
              onClick={() => setGlobalBilling('month')}
              className={`rounded-full px-4 py-1.5 text-xs font-extrabold transition ${
                globalBilling === 'month' ? 'bg-black text-[#ADFF2F]' : 'text-slate-600'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setGlobalBilling('year')}
              className={`rounded-full px-4 py-1.5 text-xs font-extrabold transition ${
                globalBilling === 'year' ? 'bg-black text-[#ADFF2F]' : 'text-slate-600'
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
                  className="flex flex-col justify-between rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm transition hover:border-black hover:shadow-md"
                >
                  <div>
                    <span className="inline-block rounded-full bg-[#F6FDE8] px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-800">
                      {plan.seatsLabel}
                    </span>
                    <h3 className="mt-3 text-xl font-black text-[#11183C]">{plan.name}</h3>
                    <p className="mt-1 text-xs font-medium text-slate-500">{plan.tagline}</p>

                    <div className="mt-4 flex items-baseline gap-1">
                      <span className="text-3xl font-black text-[#11183C]">
                        ${price.toFixed(2).replace(/\.00$/, '')}
                      </span>
                      <span className="text-xs font-bold text-slate-500">
                        / {globalBilling === 'year' ? 'year' : 'month'}
                      </span>
                    </div>

                    <ul className="mt-4 space-y-2 text-xs font-semibold text-slate-700">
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
                    className="mt-6 inline-flex h-11 w-full items-center justify-center rounded-full bg-black px-4 text-xs font-extrabold text-[#ADFF2F] transition hover:opacity-90"
                  >
                    {plan.ctaText}
                  </button>
                </div>
              );
            })}
        </div>
      </section>

      <section className="mx-auto mt-8 grid max-w-[1520px] gap-4 px-2 sm:px-4 lg:grid-cols-3">
        <InfoCard
          icon={<Sparkles className="h-5 w-5" />}
          title="20 welcome questions"
          body="A new Free account can answer the first 20 lesson questions without spending Diamonds."
        />
        <InfoCard
          icon={<Diamond className="h-5 w-5" />}
          title="Then 5 Diamonds each"
          body="On Knowmili Free, every question after the welcome set costs 5 Diamonds. Higher plans cost less."
        />
        <InfoCard
          icon={<Heart className="h-5 w-5" />}
          title="+10 Diamonds daily"
          body="Free accounts receive 100 Diamonds at signup, then 10 more each new day. Max and Supreme also keep hearts unlimited."
        />
      </section>
    </div>
  );
}

function InfoCard({ icon, title, body }: { icon: ReactNode; title: string; body: string }) {
  return (
    <article className="rounded-[28px] bg-white p-6 shadow-md shadow-black/5">
      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#ADFF2F]">{icon}</div>
      <h3 className="mt-4 text-lg font-black">{title}</h3>
      <p className="mt-2 text-sm font-medium leading-relaxed text-neutral-600">{body}</p>
    </article>
  );
}
