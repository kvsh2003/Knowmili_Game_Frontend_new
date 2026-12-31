import { useEffect, useMemo, useState } from 'react';
import { useGlobalSpacePlans } from './globalSpacePlansShared';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Check, CreditCard, Lock } from 'lucide-react';
import { GeminiIcon as Sparkles } from '@/components/ui/GeminiIcon';
import { env } from '@/config/env';
import { broadcastEconomyUpdate, type SubscriptionPlanId } from '@/features/economy/economyShared';
import { useAuthStore } from '@/stores/auth.store';

interface CheckoutPlan {
  planId: SubscriptionPlanId;
  name: string;
  tagline: string;
  priceMonthlyUsd: number;
  priceAnnualUsd?: number;
  isActive: boolean;
  welcomeDiamonds: number;
  dailyDiamonds: number;
  diamondCostPerQuestion: number;
  welcomeFreeQuestions: number;
  unlimitedQuestions: boolean;
  unlimitedHearts: boolean;
  features: string[];
}

interface CourseOption {
  id: string;
  title: string;
  categoryTitle: string;
  targetRoute: string;
}

interface Receipt {
  kind: 'knowmili' | 'course';
  amountUsd: number;
  billing: 'month' | 'year' | 'duration';
  planName: string;
  courseTitle: string | null;
  coursePath: string | null;
  benefits: string[];
  cardBrand: string;
  cardLast4: string;
}

const PLAN_IDS: SubscriptionPlanId[] = ['FREE', 'PRO', 'MAX', 'SUPREME'];

function money(value: number): string {
  return value === 0 ? '$0.00' : `$${value.toFixed(2)}`;
}

function formatCardNumber(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 ').trim();
}

export function CheckoutPage() {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const kind = searchParams.get('kind') === 'course' ? 'course' : 'knowmili';
  const requestedPlan = (searchParams.get('plan') ?? 'PRO').toUpperCase();
  const planId = (PLAN_IDS.includes(requestedPlan as SubscriptionPlanId) ? requestedPlan : 'PRO') as SubscriptionPlanId;
  const billing = searchParams.get('billing') === 'year' ? 'year' : 'month';

  const [courseId, setCourseId] = useState(() => searchParams.get('course') ?? '');
  const [cardholderName, setCardholderName] = useState(user?.displayName ?? '');
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);

  const { data: plans = [] } = useQuery({
    queryKey: ['public-subscription-plans'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/subscriptions/plans`, { cache: 'no-store' });
      if (!res.ok) return [] as CheckoutPlan[];
      const body = (await res.json()) as { plans?: CheckoutPlan[] };
      return body.plans ?? [];
    },
  });

  const { data: courses = [], isFetched: coursesFetched } = useQuery({
    queryKey: ['checkout-courses'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/sub-categories`, { cache: 'no-store' });
      if (!res.ok) return [] as CourseOption[];
      const body = (await res.json()) as CourseOption[] | { items?: CourseOption[] };
      return Array.isArray(body) ? body : (body.items ?? []);
    },
  });

  const { data: durationOffer } = useQuery({
    queryKey: ['course-duration-offer', courseId],
    enabled: kind === 'course' && Boolean(courseId),
    queryFn: async () => {
      const res = await fetch(
        `${env.VITE_API_BASE_URL}/catalog/course-duration-offers?subCategoryId=${encodeURIComponent(courseId)}`,
        { cache: 'no-store' },
      );
      if (!res.ok) return null;
      const body = (await res.json()) as {
        courses?: Array<{
          suggestedMonths: number;
          questionCount: number;
          plans: Array<{
            id: string;
            label: string;
            months: number;
            priceUsd: number;
            questionsPerWeek: number;
            minutesPerWeek: number;
          }>;
          timeFreezePlans?: Array<{
            id: string;
            label: string;
            months: number;
            days: number;
            priceUsd: number;
          }>;
        }>;
      };
      return body.courses?.[0] ?? null;
    },
  });
  const [durationPlanId, setDurationPlanId] = useState('');
  const checkoutPlans = [
    ...(durationOffer?.timeFreezePlans ?? []).map((plan) => ({
      ...plan,
      kind: 'TIME_FREEZE' as const,
      questionsPerWeek: 0,
    })),
    ...(durationOffer?.plans ?? []).map((plan) => ({
      ...plan,
      kind: 'GUIDER_MILI' as const,
      days: plan.months * 30,
    })),
  ];
  useEffect(() => {
    setDurationPlanId((current) =>
      checkoutPlans.some((plan) => plan.id === current) ? current : (checkoutPlans[0]?.id ?? ''),
    );
  }, [durationOffer]);
  const selectedDuration = checkoutPlans.find((plan) => plan.id === durationPlanId) ?? null;

  const fallbackTopupPlans: Record<string, { name: string; monthly: number; annual: number; features: string[]; diamonds: number; daily: number; unlimitedHearts: boolean; unlimitedQ: boolean }> = {
    PRO: { name: 'Knowmili Pro', monthly: 4.99, annual: 49.9, features: ['Ad-free study', '2 Diamonds per question', '+150 Diamonds daily'], diamonds: 2, daily: 150, unlimitedHearts: false, unlimitedQ: false },
    MAX: { name: 'Knowmili Max', monthly: 9.99, annual: 99.9, features: ['Unlimited Hearts', '1 Diamond per question', '+300 Diamonds daily'], diamonds: 1, daily: 300, unlimitedHearts: true, unlimitedQ: false },
    SUPREME: { name: 'Knowmili Supreme', monthly: 19.99, annual: 199.9, features: ['Unlimited Questions', 'Unlimited Hearts', '+1,000 Diamonds daily'], diamonds: 0, daily: 1000, unlimitedHearts: true, unlimitedQ: true },
  };
  const safePlans = Array.isArray(plans) ? plans : [];
  const globalSpacePlans = useGlobalSpacePlans();
  const matchedGlobalPlan = globalSpacePlans.find((item) => item.id === planId) ?? null;
  const plan = safePlans.find((item) => item.planId === planId) ?? safePlans[0];
  const fallbackTopup = fallbackTopupPlans[planId.toUpperCase()] ?? null;
  const amount =
    kind === 'course'
      ? (selectedDuration?.priceUsd ?? 0)
      : matchedGlobalPlan
        ? billing === 'year'
          ? matchedGlobalPlan.annualPriceUsd
          : matchedGlobalPlan.monthlyPriceUsd
        : plan
          ? billing === 'year'
            ? (plan.priceAnnualUsd ?? plan.priceMonthlyUsd * 10)
            : plan.priceMonthlyUsd
          : fallbackTopup
            ? billing === 'year'
              ? fallbackTopup.annual
              : fallbackTopup.monthly
            : 0;
  const planBenefits = matchedGlobalPlan
    ? [matchedGlobalPlan.seatsLabel, ...matchedGlobalPlan.features]
    : plan
      ? [
          ...plan.features,
          plan.unlimitedQuestions
            ? 'Lesson questions cost 0 Diamonds'
            : `${plan.diamondCostPerQuestion} Diamonds per lesson question`,
          plan.unlimitedHearts ? 'Unlimited hearts' : 'Hearts follow the normal refill',
          `+${plan.dailyDiamonds.toLocaleString()} Diamonds every day`,
        ]
      : fallbackTopup
        ? fallbackTopup.features
        : [];
  const selectedCourse = courses.find((course) => course.id === courseId) ?? null;
  const digits = cardNumber.replace(/\D/g, '');
  const previewNumber = digits.padEnd(16, '•').replace(/(.{4})/g, '$1 ').trim();

  const groupedCourses = useMemo(() => {
    const groups = new Map<string, CourseOption[]>();
    for (const course of courses) {
      const key = course.categoryTitle || 'Courses';
      groups.set(key, [...(groups.get(key) ?? []), course]);
    }
    return [...groups.entries()];
  }, [courses]);

  const setBilling = (next: 'month' | 'year') => {
    const params = new URLSearchParams(searchParams);
    params.set('billing', next);
    params.set('kind', kind);
    if (kind === 'knowmili') params.set('plan', planId);
    setSearchParams(params, { replace: true });
  };

  const pay = async () => {
    if (!user?.id) {
      navigate(`/login?redirect=${encodeURIComponent(`/checkout?kind=${kind}&plan=${planId}&billing=${billing}`)}`);
      return;
    }
    if (kind === 'course' && !courseId) {
      setError('Choose the course this payment should unlock.');
      return;
    }
    if (kind === 'course' && !durationPlanId) {
      setError('Choose how long you want this course to run.');
      return;
    }
    setPaying(true);
    setError(null);
    try {
      const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/payments/checkout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          kind,
          planId: kind === 'knowmili' ? planId : undefined,
          billing,
          subCategoryId: kind === 'course' ? courseId : undefined,
          durationPlanId: kind === 'course' ? durationPlanId : undefined,
          cardholderName,
          cardNumber: digits,
          expiry,
          cvc,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as Receipt & { message?: string | string[]; wallet?: unknown };
      if (!res.ok) {
        const raw = body.message;
        throw new Error(Array.isArray(raw) ? raw.join(', ') : raw || 'Payment could not be completed.');
      }
      if (body.wallet) broadcastEconomyUpdate();
      setReceipt({
        kind: body.kind === 'course' ? 'course' : 'knowmili',
        amountUsd: body.amountUsd,
        billing: body.billing,
        planName: body.planName,
        courseTitle: body.courseTitle,
        coursePath: body.coursePath,
        benefits: body.benefits ?? [],
        cardBrand: body.cardBrand,
        cardLast4: body.cardLast4,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment could not be completed.');
    } finally {
      setPaying(false);
    }
  };

  if (receipt) {
    return (
      <div className="bg-[#F6FDE8] px-3 py-8 sm:px-6">
        <div className="mx-auto max-w-xl rounded-[32px] bg-white p-8 text-center shadow-xl shadow-[#ADFF2F]/20">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#ADFF2F]">
            <Check className="h-8 w-8" />
          </div>
          <p className="mt-5 text-xs font-extrabold tracking-[0.2em] text-neutral-500">PAYMENT SUCCESSFUL</p>
          <h1 className="mt-2 text-3xl font-black">You&apos;re in.</h1>
          <p className="mt-3 text-sm text-neutral-600">
            {money(receipt.amountUsd)}{' '}
            {receipt.billing === 'year' ? 'yearly' : receipt.billing === 'duration' ? 'for' : 'monthly'}{' '}
            {receipt.planName} is active.
            {receipt.kind === 'course'
              ? ' Every level in this course can be started on its own.'
              : ' This payment includes only the benefits on that Knowmili plan.'}
          </p>
          {receipt.benefits.length > 0 && (
            <ul className="mt-4 space-y-2 text-left text-sm font-medium">
              {receipt.benefits.map((benefit) => (
                <li key={benefit} className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{benefit}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 text-xs font-bold text-neutral-500">
            {receipt.cardBrand} •••• {receipt.cardLast4}
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
            {receipt.coursePath && (
            <Link
              to={receipt.coursePath}
              className="inline-flex h-12 items-center justify-center rounded-full bg-black px-6 text-sm font-extrabold text-[#ADFF2F]"
            >
              Open {receipt.courseTitle}
            </Link>
            )}
            <Link
              to={user ? `/${user.id}/dashboard` : '/'}
              className="inline-flex h-12 items-center justify-center rounded-full bg-[#F6FDE8] px-6 text-sm font-extrabold"
            >
              Back to dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#F6FDE8] px-3 py-6 text-black sm:px-6 sm:py-8">
      <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <section>
          <p className="text-xs font-extrabold tracking-[0.18em] text-neutral-500">
            {kind === 'course' ? 'COURSE SUBSCRIPTION' : 'KNOWMILI SUBSCRIPTION'}
          </p>
          <h1 className="mt-2 text-4xl font-black tracking-tight sm:text-5xl">
            {kind === 'course' ? 'Unlock one course. Open every level.' : 'Pay for the plan. Nothing else.'}
          </h1>
          <p className="mt-3 max-w-xl text-sm text-neutral-700">
            {kind === 'course'
              ? 'A course subscription lets you start each level of that course on its own.'
              : `${plan?.name ?? 'This plan'} includes only the benefits listed on the pricing page.`}
          </p>

          {kind === 'knowmili' && (
            <div className="mt-6 flex gap-2">
              {(['month', 'year'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setBilling(option)}
                  className={`rounded-full px-4 py-2 text-xs font-extrabold ${
                    billing === option ? 'bg-black text-[#ADFF2F]' : 'bg-white text-black'
                  }`}
                >
                  {option === 'month'
                    ? `Monthly ${money(plan?.priceMonthlyUsd ?? 0)}`
                    : `Annual ${money(plan?.priceAnnualUsd ?? (plan?.priceMonthlyUsd ?? 0) * 10)}`}
                </button>
              ))}
            </div>
          )}

          {kind === 'knowmili' ? (
            <ul className="mt-6 space-y-2 rounded-[28px] bg-white p-5 text-sm font-medium">
              {planBenefits.map((benefit) => (
                <li key={benefit} className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{benefit}</span>
                </li>
              ))}
            </ul>
          ) : (
          <div className="mt-6 space-y-5">
            {groupedCourses.map(([category, items]) => (
              <div key={category}>
                <h2 className="text-xs font-extrabold uppercase tracking-wide text-neutral-500">{category}</h2>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {items.map((course) => {
                    const selected = course.id === courseId;
                    return (
                      <button
                        key={course.id}
                        type="button"
                        onClick={() => setCourseId(course.id)}
                        className={`rounded-2xl border p-4 text-left transition ${
                          selected ? 'border-black bg-black text-white' : 'border-transparent bg-white hover:border-black/10'
                        }`}
                      >
                        <span className="flex items-center justify-between gap-3">
                          <span className="text-sm font-extrabold">{course.title}</span>
                          {selected && <Check className="h-4 w-4 text-[#ADFF2F]" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
            {coursesFetched && courses.length === 0 && (
              <p className="rounded-2xl bg-white p-4 text-sm font-bold">No published courses yet. Add a course in admin, then come back to pay.</p>
            )}
            {selectedCourse && (
              <div className="space-y-2">
                <p className="text-xs font-extrabold uppercase tracking-wide text-neutral-500">
                  Question time suggests about {durationOffer?.suggestedMonths ?? 1} month
                  {(durationOffer?.suggestedMonths ?? 1) === 1 ? '' : 's'}. Pick a duration and price.
                </p>
                {checkoutPlans.map((option) => {
                  const selected = option.id === durationPlanId;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setDurationPlanId(option.id)}
                      className={`flex w-full items-center justify-between rounded-2xl p-4 text-left ${
                        selected ? 'bg-black text-white' : 'bg-white text-black'
                      }`}
                    >
                      <span>
                        <span className="block text-sm font-extrabold">
                          {option.kind === 'TIME_FREEZE' ? 'Time Freeze · ' : 'Guider mili · '}
                          {option.label}
                        </span>
                        <span className={`mt-1 block text-xs ${selected ? 'text-white/70' : 'text-neutral-500'}`}>
                          {option.kind === 'TIME_FREEZE'
                            ? `${option.days} days · study any time`
                            : `${option.months} months · ${
                                option.questionsPerWeek >= 1
                                  ? `about ${option.questionsPerWeek} questions a week`
                                  : `about 1 question every ${Math.max(1, Math.round(option.months * 4.345 / Math.max(durationOffer?.questionCount ?? 1, 1)))} weeks`
                              }`}
                        </span>
                      </span>
                      <span className="text-sm font-black">{money(option.priceUsd)}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          )}
        </section>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="overflow-hidden rounded-[28px] bg-[#11183C] p-5 text-white shadow-2xl">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#ADFF2F]">
                <Sparkles className="h-3.5 w-3.5" />
                {kind === 'course' ? 'Course subscription' : (plan?.name ?? 'Plan')}
              </span>
              <Lock className="h-4 w-4 text-white/60" />
            </div>
            <p className="mt-4 text-4xl font-black">{money(amount)}</p>
            <p className="text-xs font-bold text-white/60">
              {kind === 'course'
                ? selectedDuration
                  ? `${selectedDuration.label} · one payment`
                  : 'Choose a duration'
                : billing === 'year'
                  ? 'billed yearly'
                  : 'billed monthly'}
            </p>
            <p className="mt-3 text-sm text-white/80">
              {kind === 'course'
                ? selectedCourse
                  ? selectedCourse.title
                  : 'Select a course on the left'
                : 'Plan benefits only. No course is included.'}
            </p>

            <div className="relative mt-5 h-40 overflow-hidden rounded-2xl bg-gradient-to-br from-[#ADFF2F] to-[#d6ff8a] p-4 text-black">
              <CreditCard className="h-6 w-6" />
              <p className="mt-6 font-mono text-lg tracking-widest">{previewNumber}</p>
              <div className="mt-3 flex justify-between text-[11px] font-extrabold uppercase">
                <span>{cardholderName || 'Name on card'}</span>
                <span>{expiry || 'MM/YY'}</span>
              </div>
            </div>

            {!user ? (
              <button
                type="button"
                onClick={() =>
                  navigate(`/login?redirect=${encodeURIComponent(`/checkout?kind=${kind}&plan=${planId}&billing=${billing}`)}`)
                }
                className="mt-5 h-12 w-full rounded-full bg-[#ADFF2F] text-sm font-extrabold text-black"
              >
                Sign in to pay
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
                  onChange={(e) => setCardholderName(e.target.value)}
                  placeholder="Name on card"
                  className="h-11 w-full rounded-xl bg-white px-3 text-sm font-bold text-black outline-none"
                />
                <input
                  required
                  inputMode="numeric"
                  autoComplete="cc-number"
                  value={cardNumber}
                  onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                  placeholder="4242 4242 4242 4242"
                  className="h-11 w-full rounded-xl bg-white px-3 text-sm font-bold text-black outline-none"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    required
                    inputMode="numeric"
                    autoComplete="cc-exp"
                    value={expiry}
                    onChange={(e) => {
                      const raw = e.target.value.replace(/\D/g, '').slice(0, 4);
                      setExpiry(raw.length > 2 ? `${raw.slice(0, 2)}/${raw.slice(2)}` : raw);
                    }}
                    placeholder="MM/YY"
                    className="h-11 rounded-xl bg-white px-3 text-sm font-bold text-black outline-none"
                  />
                  <input
                    required
                    inputMode="numeric"
                    autoComplete="cc-csc"
                    value={cvc}
                    onChange={(e) => setCvc(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="CVC"
                    className="h-11 rounded-xl bg-white px-3 text-sm font-bold text-black outline-none"
                  />
                </div>
                {error && <p className="rounded-xl bg-rose-500/20 px-3 py-2 text-xs font-bold text-rose-100">{error}</p>}
                <button
                  type="submit"
                  disabled={paying || (kind === 'course' && (!courseId || !durationPlanId))}
                  className="h-12 w-full rounded-full bg-[#ADFF2F] text-sm font-extrabold text-black disabled:opacity-60"
                >
                  {paying ? 'Processing…' : `Pay ${money(amount)}`}
                </button>
                <p className="text-center text-[11px] text-white/50">
                  Try 4242 4242 4242 4242, any future date, and any 3-digit code.
                </p>
              </form>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
