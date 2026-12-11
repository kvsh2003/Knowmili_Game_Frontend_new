import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Diamond } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { env } from '@/config/env';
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

interface PublicConfig {
  allowInstantStudentPlanSwitch: boolean;
  plans: PublicPlan[];
}

export function StudentPricingPage() {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const { wallet } = useEconomyWallet(user?.id);
  const sub = wallet.subscription;

  const { data } = useQuery<PublicConfig>({
    queryKey: ['public-subscription-plans'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/subscriptions/plans`, {
        cache: 'no-store',
      });
      if (!res.ok) throw new Error('Could not load plans.');
      return (await res.json()) as PublicConfig;
    },
  });

  return (
    <div className="space-y-6">
      <section className="rounded-3xl bg-[#11183C] p-6 text-white">
        <p className="text-xs font-extrabold tracking-wide text-[#ADFF2F]">YOUR PLAN</p>
        <h1 className="mt-2 text-2xl font-black">{sub?.planName ?? 'Knowmili Free'}</h1>
        <div className="mt-4 flex flex-wrap gap-3 text-sm font-bold">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5">
            <Diamond className="h-4 w-4 text-[#ADFF2F]" />
            {sub?.diamonds ?? 0} Diamonds
          </span>
          <span className="rounded-full bg-white/10 px-3 py-1.5">
            {sub?.freeQuestionsRemaining ?? 0} welcome questions left
          </span>
          <span className="rounded-full bg-white/10 px-3 py-1.5">
            {sub?.unlimitedQuestions ? 'Questions are free' : `${sub?.diamondCostPerQuestion ?? 5} Diamonds / question`}
          </span>
          <span className="rounded-full bg-white/10 px-3 py-1.5">+{sub?.dailyDiamonds ?? 10} daily</span>
        </div>
        <p className="mt-3 max-w-2xl text-sm text-white/75">
          Welcome questions are answered with no Diamond cost. After those, each lesson question
          spends the cost of your current plan. Daily Diamonds are added the next calendar day.
        </p>
      </section>

      <section className="grid gap-4 lg:grid-cols-2 xl:grid-cols-4">
        {(data?.plans ?? []).filter((plan) => plan.isActive).map((plan) => {
          const current = sub?.planId === plan.planId;
          return (
            <article
              key={plan.planId}
              className={`flex flex-col rounded-3xl border bg-white p-5 shadow-sm ${
                current ? 'border-[#11183C]' : 'border-slate-200'
              }`}
            >
              <p className="text-[11px] font-extrabold uppercase tracking-wide text-slate-500">{plan.badge}</p>
              <h2 className="mt-1 text-xl font-black text-[#11183C]">{plan.name}</h2>
              <p className="mt-2 text-3xl font-black text-[#11183C]">
                {(plan.listPriceMonthlyUsd ?? 0) > plan.priceMonthlyUsd && (
                  <span className="mr-2 text-lg text-neutral-400 line-through">${(plan.listPriceMonthlyUsd ?? 0).toFixed(2)}</span>
                )}
                ${plan.priceMonthlyUsd.toFixed(2)}
                <span className="text-sm font-bold text-slate-500"> / month</span>
              </p>
              <p className="text-sm font-extrabold text-[#11183C]">
                {(plan.listPriceAnnualUsd ?? 0) > (plan.priceAnnualUsd ?? 0) && (
                  <span className="mr-2 text-sm text-neutral-400 line-through">${(plan.listPriceAnnualUsd ?? 0).toFixed(2)}</span>
                )}
                ${(plan.priceAnnualUsd ?? plan.priceMonthlyUsd * 10).toFixed(2)}
                <span className="font-bold text-slate-500"> / year</span>
              </p>
              <p className="mt-2 text-sm text-slate-600">{plan.tagline}</p>
              <ul className="mt-4 flex-1 space-y-1.5 text-sm text-slate-700">
                <li>{plan.welcomeDiamonds.toLocaleString()} welcome Diamonds</li>
                <li>+{plan.dailyDiamonds.toLocaleString()} Diamonds every day</li>
                <li>
                  {plan.unlimitedQuestions || plan.diamondCostPerQuestion === 0
                    ? 'Lesson questions cost 0 Diamonds'
                    : `${plan.diamondCostPerQuestion} Diamonds per question`}
                </li>
                <li>{plan.welcomeFreeQuestions.toLocaleString()} questions with no Diamond cost</li>
                {plan.features.slice(0, 2).map((feature) => (
                  <li key={feature}>{feature}</li>
                ))}
              </ul>
              {plan.planId !== 'FREE' && (
                <Button
                  type="button"
                  onClick={() => navigate(`/checkout?kind=knowmili&plan=${plan.planId}&billing=month`)}
                  className="mt-5 h-11 rounded-2xl bg-[#11183C] font-extrabold text-white hover:bg-black"
                >
                  Pay
                </Button>
              )}
            </article>
          );
        })}
      </section>
    </div>
  );
}
