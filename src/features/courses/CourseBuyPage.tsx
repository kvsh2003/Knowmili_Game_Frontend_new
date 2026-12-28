import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Check, CreditCard } from 'lucide-react';
import { env } from '@/config/env';
import { broadcastEconomyUpdate } from '@/features/economy/economyShared';
import { useAuthStore } from '@/stores/auth.store';

interface DurationPlan {
  id: string;
  label: string;
  months: number;
  priceUsd: number;
  listPriceUsd?: number;
  pace: string;
  questionsPerWeek: number;
}

interface TimeFreezePlan {
  id: string;
  label: string;
  months: number;
  days: number;
  priceUsd: number;
  listPriceUsd?: number;
}

interface DurationOffer {
  subCategoryId: string;
  title: string;
  questionCount: number;
  suggestedMonths: number;
  plans: DurationPlan[];
  timeFreezePlans?: TimeFreezePlan[];
}

interface Receipt {
  amountUsd: number;
  planName: string;
  courseTitle: string | null;
  coursePath: string | null;
  benefits: string[];
  cardBrand: string;
  cardLast4: string;
}

function money(value: number) {
  return `$${value.toFixed(2)}`;
}

function formatCardNumber(raw: string) {
  return raw.replace(/\D/g, '').slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 ').trim();
}

export function CourseBuyPage() {
  const { subCategoryId = '' } = useParams();
  const user = useAuthStore((state) => state.user);
  const navigate = useNavigate();
  const [courseType, setCourseType] = useState<'TIME_FREEZE' | 'GUIDER_MILI'>('GUIDER_MILI');
  const [durationPlanId, setDurationPlanId] = useState('');
  const [cardholderName, setCardholderName] = useState(user?.displayName ?? '');
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);

  const { data: offer, isLoading } = useQuery({
    queryKey: ['course-duration-offer', subCategoryId],
    enabled: Boolean(subCategoryId),
    queryFn: async () => {
      const res = await fetch(
        `${env.VITE_API_BASE_URL}/catalog/course-duration-offers?subCategoryId=${encodeURIComponent(subCategoryId)}`,
        { cache: 'no-store' },
      );
      if (!res.ok) throw new Error('Could not load this course.');
      const body = (await res.json()) as { courses?: DurationOffer[] };
      return body.courses?.[0] ?? null;
    },
  });

  const freezePlans = offer?.timeFreezePlans ?? [];
  const guidedPlans = offer?.plans ?? [];

  useEffect(() => {
    if (courseType === 'TIME_FREEZE' && freezePlans.length === 0 && guidedPlans.length > 0) {
      setCourseType('GUIDER_MILI');
    }
    if (courseType === 'GUIDER_MILI' && guidedPlans.length === 0 && freezePlans.length > 0) {
      setCourseType('TIME_FREEZE');
    }
  }, [courseType, freezePlans.length, guidedPlans.length]);

  useEffect(() => {
    const plans = courseType === 'TIME_FREEZE' ? freezePlans : guidedPlans;
    setDurationPlanId((current) =>
      plans.some((plan) => plan.id === current) ? current : (plans[0]?.id ?? ''),
    );
  }, [courseType, freezePlans, guidedPlans]);

  const selectedFreeze = freezePlans.find((plan) => plan.id === durationPlanId) ?? null;
  const selectedGuided = guidedPlans.find((plan) => plan.id === durationPlanId) ?? null;
  const selected = courseType === 'TIME_FREEZE' ? selectedFreeze : selectedGuided;
  const amount = selected?.priceUsd ?? 0;
  const digits = cardNumber.replace(/\D/g, '');

  const pay = async () => {
    if (!user?.id || !offer || !selected) return;
    setPaying(true);
    setError(null);
    try {
      const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/payments/checkout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          kind: 'course',
          billing: 'month',
          subCategoryId: offer.subCategoryId,
          durationPlanId: selected.id,
          cardholderName,
          cardNumber: digits,
          expiry,
          cvc,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as Receipt & { message?: string | string[] };
      if (!res.ok) {
        const raw = body.message;
        throw new Error(Array.isArray(raw) ? raw.join(', ') : raw || 'Payment could not be completed.');
      }
      broadcastEconomyUpdate();
      setReceipt(body);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment could not be completed.');
    } finally {
      setPaying(false);
    }
  };

  if (receipt) {
    return (
      <div className="bg-[#F6FDE8] px-4 py-10">
        <div className="mx-auto max-w-xl rounded-[32px] bg-white p-8 text-center shadow-xl">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#ADFF2F]">
            <Check className="h-8 w-8" />
          </div>
          <p className="mt-5 text-xs font-extrabold tracking-[0.2em] text-neutral-500">COURSE UNLOCKED</p>
          <h1 className="mt-2 text-3xl font-black">{receipt.courseTitle || offer?.title}</h1>
          <p className="mt-3 text-sm text-neutral-600">
            {money(receipt.amountUsd)} for {receipt.planName} is active. During this time the course does not
            spend Diamonds, hearts, or gems.
          </p>
          <ul className="mt-4 space-y-2 text-left text-sm font-medium">
            {receipt.benefits.map((benefit) => (
              <li key={benefit} className="flex items-start gap-2">
                <Check className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{benefit}</span>
              </li>
            ))}
          </ul>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
            {receipt.coursePath && (
              <Link
                to={receipt.coursePath}
                className="inline-flex h-12 items-center justify-center rounded-full bg-black px-6 text-sm font-extrabold text-[#ADFF2F]"
              >
                Start the course
              </Link>
            )}
            <Link
              to={user ? `/${user.id}/courses` : '/courses'}
              className="inline-flex h-12 items-center justify-center rounded-full bg-[#F6FDE8] px-6 text-sm font-extrabold"
            >
              Back to courses
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#F6FDE8] px-4 py-8 sm:px-6">
      <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <section>
          <p className="text-xs font-extrabold tracking-[0.18em] text-neutral-500">BUY THIS COURSE</p>
          <h1 className="mt-2 text-3xl font-black sm:text-4xl">{offer?.title || 'Course'}</h1>
          <p className="mt-3 max-w-xl text-sm text-neutral-700">
            Choose Time Freeze to study whenever you want during the paid time, or Guider mili to follow the
            guided duration. The one you pay for stays open for that time, and lessons do not spend Diamonds,
            hearts, or gems.
          </p>
          {isLoading && <p className="mt-6 text-sm font-bold">Loading durations…</p>}
          {!isLoading && !offer && (
            <p className="mt-6 rounded-2xl bg-white p-4 text-sm font-bold">This course is not available to buy yet.</p>
          )}
          {offer && (
            <div className="mt-6 grid gap-2 sm:grid-cols-2">
              {freezePlans.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCourseType('TIME_FREEZE')}
                  className={`rounded-2xl p-4 text-left ${courseType === 'TIME_FREEZE' ? 'bg-black text-white' : 'bg-white text-black'}`}
                >
                  <span className="block text-sm font-extrabold">Time Freeze</span>
                  <span className={`mt-1 block text-xs ${courseType === 'TIME_FREEZE' ? 'text-white/70' : 'text-neutral-500'}`}>
                    Study any time during the paid period
                  </span>
                </button>
              )}
              {guidedPlans.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCourseType('GUIDER_MILI')}
                  className={`rounded-2xl p-4 text-left ${courseType === 'GUIDER_MILI' ? 'bg-black text-white' : 'bg-white text-black'}`}
                >
                  <span className="block text-sm font-extrabold">Guider mili</span>
                  <span className={`mt-1 block text-xs ${courseType === 'GUIDER_MILI' ? 'text-white/70' : 'text-neutral-500'}`}>
                    Follow the guided duration
                  </span>
                </button>
              )}
            </div>
          )}
          <div className="mt-6 space-y-2">
            {(courseType === 'TIME_FREEZE' ? freezePlans : guidedPlans).map((plan) => {
              const active = plan.id === durationPlanId;
              const freeze = 'days' in plan;
              return (
                <button
                  key={plan.id}
                  type="button"
                  onClick={() => setDurationPlanId(plan.id)}
                  className={`flex w-full items-center justify-between rounded-2xl p-4 text-left ${
                    active ? 'bg-black text-white' : 'bg-white text-black'
                  }`}
                >
                  <span>
                    <span className="block text-sm font-extrabold">{plan.label}</span>
                    <span className={`mt-1 block text-xs ${active ? 'text-white/70' : 'text-neutral-500'}`}>
                      {freeze
                        ? `${(plan as TimeFreezePlan).days} days · study any time`
                        : `${plan.months} months · ${
                            (plan as DurationPlan).questionsPerWeek >= 1
                              ? `about ${(plan as DurationPlan).questionsPerWeek} questions a week`
                              : 'a slower weekly pace'
                          }`}
                    </span>
                  </span>
                  <span className="text-sm font-black">
                    {(plan.listPriceUsd ?? plan.priceUsd) > plan.priceUsd && (
                      <span className={`mr-2 line-through ${active ? 'text-white/50' : 'text-neutral-400'}`}>{money(plan.listPriceUsd ?? plan.priceUsd)}</span>
                    )}
                    {money(plan.priceUsd)}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <aside className="h-fit rounded-[28px] bg-[#11183C] p-5 text-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-[#ADFF2F]">Course payment</span>
            <CreditCard className="h-4 w-4 text-white/60" />
          </div>
          <p className="mt-4 text-4xl font-black">{money(amount)}</p>
          <p className="text-xs font-bold text-white/60">{selected ? `${selected.label} · one payment` : 'Choose a duration'}</p>
          {!user ? (
            <button
              type="button"
              onClick={() =>
                navigate(`/login?redirect=${encodeURIComponent(`/buy-course/${subCategoryId}`)}`)
              }
              className="mt-5 h-12 w-full rounded-full bg-[#ADFF2F] text-sm font-extrabold text-black"
            >
              Sign in to buy
            </button>
          ) : (
            <form
              className="mt-5 space-y-3"
              onSubmit={(event) => {
                event.preventDefault();
                void pay();
              }}
            >
              <input
                required
                value={cardholderName}
                onChange={(event) => setCardholderName(event.target.value)}
                placeholder="Name on card"
                className="h-11 w-full rounded-xl bg-white px-3 text-sm font-bold text-black outline-none"
              />
              <input
                required
                inputMode="numeric"
                value={cardNumber}
                onChange={(event) => setCardNumber(formatCardNumber(event.target.value))}
                placeholder="4242 4242 4242 4242"
                className="h-11 w-full rounded-xl bg-white px-3 text-sm font-bold text-black outline-none"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  inputMode="numeric"
                  value={expiry}
                  onChange={(event) => {
                    const raw = event.target.value.replace(/\D/g, '').slice(0, 4);
                    setExpiry(raw.length > 2 ? `${raw.slice(0, 2)}/${raw.slice(2)}` : raw);
                  }}
                  placeholder="MM/YY"
                  className="h-11 rounded-xl bg-white px-3 text-sm font-bold text-black outline-none"
                />
                <input
                  required
                  inputMode="numeric"
                  value={cvc}
                  onChange={(event) => setCvc(event.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="CVC"
                  className="h-11 rounded-xl bg-white px-3 text-sm font-bold text-black outline-none"
                />
              </div>
              {error && <p className="rounded-xl bg-rose-500/20 px-3 py-2 text-xs font-bold text-rose-100">{error}</p>}
              <button
                type="submit"
                disabled={paying || !selected}
                className="h-12 w-full rounded-full bg-[#ADFF2F] text-sm font-extrabold text-black disabled:opacity-60"
              >
                {paying ? 'Processing…' : `Buy ${selected?.label ?? 'course'} · ${money(amount)}`}
              </button>
            </form>
          )}
        </aside>
      </div>
    </div>
  );
}
