import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, CheckCircle2, Diamond, Plus, Save, Trash2, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { env } from '@/config/env';
import { broadcastEconomyUpdate, type SubscriptionPlanId } from '@/features/economy/economyShared';
import {
  DEFAULT_GLOBAL_SPACE_PLANS,
  fetchGlobalSpacePlans,
  saveGlobalSpacePlans,
  type GlobalSpacePlan,
} from '@/features/subscriptions/globalSpacePlansShared';

interface PlanForm {
  planId: SubscriptionPlanId;
  name: string;
  tagline: string;
  badge: string;
  priceMonthlyUsd: number;
  priceAnnualUsd: number;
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
  displayOrder: number;
  features: string[];
}

interface SubscriptionConfig {
  enforceDiamondQuestionCost: boolean;
  chargeDiamondsOnMistakeReplay: boolean;
  allowInstantStudentPlanSwitch: boolean;
  plans: PlanForm[];
  updatedAt?: string;
}

interface StudentRow {
  userId: string;
  displayName: string;
  email: string;
  planId: SubscriptionPlanId;
  planName: string;
  diamonds: number;
  freeQuestionsRemaining: number;
  totalQuestionsAnswered: number;
}

interface LedgerRow {
  id: string;
  displayName: string;
  email: string;
  fromPlanId: string;
  toPlanId: string;
  status: string;
  actor: string;
  note: string;
  createdAt: string;
}

interface Overview {
  config: SubscriptionConfig;
  students: StudentRow[];
  ledger: LedgerRow[];
  summary: {
    totalStudents: number;
    paidSubscribersCount: number;
    estimatedMonthlyRevenueUsd: number;
    totalDiamondsInCirculation: number;
    pendingRequestsCount: number;
  };
}

function configPayload(config: SubscriptionConfig) {
  const { updatedAt: _updatedAt, ...rest } = config;
  return {
    ...rest,
    plans: rest.plans.map((plan, order) => ({ ...plan, displayOrder: order })),
  };
}

interface ManualDraft {
  planId: SubscriptionPlanId;
  setDiamonds: string;
  setFreeQuestions: string;
  grantPlanBundle: boolean;
}

export function AdminSubscriptionPlansPage() {
  const queryClient = useQueryClient();
  const [config, setConfig] = useState<SubscriptionConfig | null>(null);
  const [drafts, setDrafts] = useState<Record<string, ManualDraft>>({});
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data, isFetched } = useQuery<Overview>({
    queryKey: ['admin-subscriptions-overview'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/subscriptions/overview`, {
        cache: 'no-store',
      });
      if (!res.ok) throw new Error('Could not load subscription plans.');
      return (await res.json()) as Overview;
    },
  });

  useEffect(() => {
    if (isFetched && data) {
      setConfig(data.config);
      setDrafts((prev) => {
        const next = { ...prev };
        for (const student of data.students) {
          if (!next[student.userId]) {
            next[student.userId] = {
              planId: student.planId,
              setDiamonds: String(student.diamonds),
              setFreeQuestions: String(student.freeQuestionsRemaining),
              grantPlanBundle: false,
            };
          }
        }
        return next;
      });
    }
  }, [data, isFetched]);

  const saveConfig = useMutation({
    mutationFn: async () => {
      if (!config) throw new Error('Plans are still loading.');
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/subscriptions/config`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(configPayload(config)),
      });
      if (!res.ok) throw new Error('Could not save pricing plans.');
      return res.json();
    },
    onSuccess: async () => {
      broadcastEconomyUpdate();
      await queryClient.invalidateQueries({ queryKey: ['admin-subscriptions-overview'] });
      setFeedback('Pricing plans saved. Student lessons now use these Diamond rules.');
    },
    onError: (err: Error) => setFeedback(err.message),
  });

  const saveStudent = useMutation({
    mutationFn: async (student: StudentRow) => {
      const draft = drafts[student.userId];
      if (!draft) throw new Error('Missing student draft.');
      const plan = config?.plans.find((item) => item.planId === draft.planId);
      const bonusDiamonds = draft.grantPlanBundle ? (plan?.welcomeDiamonds ?? 0) : 0;
      const bonusQuestions = draft.grantPlanBundle ? (plan?.welcomeFreeQuestions ?? 0) : 0;
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/subscriptions/user-wallet`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: student.userId,
          planId: draft.planId,
          setDiamonds: Math.max(0, Math.round(Number(draft.setDiamonds) || 0) + bonusDiamonds),
          setFreeQuestions: Math.max(0, Math.round(Number(draft.setFreeQuestions) || 0) + bonusQuestions),
          note: 'Manual admin subscription control',
        }),
      });
      if (!res.ok) throw new Error('Could not update this student.');
      return res.json();
    },
    onSuccess: async () => {
      broadcastEconomyUpdate();
      await queryClient.invalidateQueries({ queryKey: ['admin-subscriptions-overview'] });
      setFeedback('Student plan, Diamonds, and welcome questions updated.');
    },
    onError: (err: Error) => setFeedback(err.message),
  });

  const resolveRequest = useMutation({
    mutationFn: async (input: { id: string; decision: 'APPROVED' | 'REJECTED' }) => {
      const res = await fetch(
        `${env.VITE_API_BASE_URL}/admin/subscriptions/ledger/${input.id}/resolve`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ decision: input.decision }),
        },
      );
      if (!res.ok) throw new Error('Could not resolve the request.');
      return res.json();
    },
    onSuccess: async () => {
      broadcastEconomyUpdate();
      await queryClient.invalidateQueries({ queryKey: ['admin-subscriptions-overview'] });
      setFeedback('Subscription request updated.');
    },
    onError: (err: Error) => setFeedback(err.message),
  });

  const pending = useMemo(
    () => (data?.ledger ?? []).filter((row) => row.status === 'PENDING'),
    [data],
  );

  const updatePlan = (planId: SubscriptionPlanId, patch: Partial<PlanForm>) => {
    setConfig((prev) =>
      prev
        ? { ...prev, plans: prev.plans.map((plan) => (plan.planId === planId ? { ...plan, ...patch } : plan)) }
        : prev,
    );
  };

  const reorderPlans = (index: number, direction: -1 | 1) => {
    setConfig((prev) => {
      if (!prev) return prev;
      const nextIndex = index + direction;
      if (nextIndex < 0 || nextIndex >= prev.plans.length) return prev;
      const plans = [...prev.plans];
      const [moved] = plans.splice(index, 1);
      if (!moved) return prev;
      plans.splice(nextIndex, 0, moved);
      return { ...prev, plans: plans.map((plan, order) => ({ ...plan, displayOrder: order })) };
    });
  };

  const updateFeature = (planId: SubscriptionPlanId, index: number, value: string) => {
    setConfig((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        plans: prev.plans.map((plan) => {
          if (plan.planId !== planId) return plan;
          const features = [...(plan.features ?? [])];
          features[index] = value;
          return { ...plan, features };
        }),
      };
    });
  };

  const moveFeature = (planId: SubscriptionPlanId, index: number, direction: -1 | 1) => {
    setConfig((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        plans: prev.plans.map((plan) => {
          if (plan.planId !== planId) return plan;
          const features = [...(plan.features ?? [])];
          const nextIndex = index + direction;
          if (nextIndex < 0 || nextIndex >= features.length) return plan;
          const [line] = features.splice(index, 1);
          if (line === undefined) return plan;
          features.splice(nextIndex, 0, line);
          return { ...plan, features };
        }),
      };
    });
  };

  const applyBenefits = useMutation({
    mutationFn: async (planId: SubscriptionPlanId) => {
      if (!config) throw new Error('Plans are still loading.');
      const saveRes = await fetch(`${env.VITE_API_BASE_URL}/admin/subscriptions/config`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(configPayload(config)),
      });
      if (!saveRes.ok) throw new Error('Could not save the organizer before applying benefits.');
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/subscriptions/apply-benefits`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planId }),
      });
      if (!res.ok) throw new Error('Could not give these benefits to students.');
      return (await res.json()) as {
        planName: string;
        studentsUpdated: number;
      };
    },
    onSuccess: async (result) => {
      broadcastEconomyUpdate();
      await queryClient.invalidateQueries({ queryKey: ['admin-subscriptions-overview'] });
      await queryClient.invalidateQueries({ queryKey: ['public-subscription-plans'] });
      setFeedback(
        `${result.planName} benefits are live for ${result.studentsUpdated} users. Diamonds and welcome questions were raised up to this plan, and question cost, daily Diamonds, and unlimited hearts follow this arrangement.`,
      );
    },
    onError: (err: Error) => setFeedback(err.message),
  });

  return (
    <div className="space-y-6 pb-12">
      <section className="rounded-3xl bg-[#11183C] p-6 text-white shadow-lg sm:p-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-extrabold tracking-wide text-[#ADFF2F]">SUBSCRIPTIONS</p>
            <h1 className="mt-2 text-2xl font-black sm:text-3xl">Pricing plans & Diamond control</h1>
            <p className="mt-2 max-w-2xl text-sm text-white/80">
              The same four plans drive the student pricing page and lesson questions. New Free
              students receive the welcome Diamonds and free questions saved here.
            </p>
          </div>
          <Button
            type="button"
            onClick={() => saveConfig.mutate()}
            disabled={!config || saveConfig.isPending}
            className="rounded-2xl bg-[#ADFF2F] font-extrabold text-black hover:bg-[#9BE22A]"
          >
            <Save className="mr-1.5 h-4 w-4" />
            Save plans
          </Button>
        </div>
        {data && (
          <div className="mt-6 grid gap-3 sm:grid-cols-4">
            <Stat label="Students" value={String(data.summary.totalStudents)} />
            <Stat label="Paid plans" value={String(data.summary.paidSubscribersCount)} />
            <Stat label="Est. monthly" value={`$${data.summary.estimatedMonthlyRevenueUsd.toFixed(2)}`} />
            <Stat label="Diamonds out" value={String(data.summary.totalDiamondsInCirculation)} />
          </div>
        )}
      </section>

      {feedback && (
        <p className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800">{feedback}</p>
      )}

      {config && (
        <section className="grid gap-3 rounded-3xl border border-slate-200 bg-white p-4 sm:grid-cols-3">
          <Toggle
            label="Charge Diamonds on lesson questions"
            checked={config.enforceDiamondQuestionCost}
            onChange={(checked) => setConfig({ ...config, enforceDiamondQuestionCost: checked })}
          />
          <Toggle
            label="Also charge Diamonds on mistake replay"
            checked={config.chargeDiamondsOnMistakeReplay}
            onChange={(checked) => setConfig({ ...config, chargeDiamondsOnMistakeReplay: checked })}
          />
          <Toggle
            label="Students can switch plans instantly"
            checked={config.allowInstantStudentPlanSwitch}
            onChange={(checked) => setConfig({ ...config, allowInstantStudentPlanSwitch: checked })}
          />
        </section>
      )}

      <section className="grid gap-4 xl:grid-cols-2">
        {(config?.plans ?? []).map((plan) => (
          <article key={plan.planId} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-black text-[#11183C]">{plan.name}</h2>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-extrabold text-slate-600">
                {plan.planId}
              </span>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Field label="Display name" value={plan.name} onChange={(name) => updatePlan(plan.planId, { name })} />
              <Field
                label="Price USD / month"
                value={String(plan.priceMonthlyUsd)}
                onChange={(value) => updatePlan(plan.planId, { priceMonthlyUsd: Math.max(0, Number(value) || 0) })}
              />
              <Field
                label="Price USD / year"
                value={String(plan.priceAnnualUsd ?? 0)}
                onChange={(value) => updatePlan(plan.planId, { priceAnnualUsd: Math.max(0, Number(value) || 0) })}
              />
              <Field
                label="Welcome Diamonds"
                value={String(plan.welcomeDiamonds)}
                onChange={(value) =>
                  updatePlan(plan.planId, { welcomeDiamonds: Math.max(0, Math.round(Number(value) || 0)) })
                }
              />
              <Field
                label="Daily Diamonds"
                value={String(plan.dailyDiamonds)}
                onChange={(value) =>
                  updatePlan(plan.planId, { dailyDiamonds: Math.max(0, Math.round(Number(value) || 0)) })
                }
              />
              <Field
                label="Diamonds per question"
                value={String(plan.diamondCostPerQuestion)}
                onChange={(value) =>
                  updatePlan(plan.planId, {
                    diamondCostPerQuestion: Math.max(0, Math.round(Number(value) || 0)),
                  })
                }
              />
              <Field
                label="Welcome free questions"
                value={String(plan.welcomeFreeQuestions)}
                onChange={(value) =>
                  updatePlan(plan.planId, {
                    welcomeFreeQuestions: Math.max(0, Math.round(Number(value) || 0)),
                  })
                }
              />
            </div>
            <div className="mt-3 flex flex-wrap gap-3 text-xs font-bold text-slate-700">
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={plan.unlimitedQuestions}
                  onChange={(e) => updatePlan(plan.planId, { unlimitedQuestions: e.target.checked })}
                />
                Unlimited questions
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={plan.unlimitedHearts}
                  onChange={(e) => updatePlan(plan.planId, { unlimitedHearts: e.target.checked })}
                />
                Unlimited hearts
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={plan.isActive}
                  onChange={(e) => updatePlan(plan.planId, { isActive: e.target.checked })}
                />
                Active for students
              </label>
            </div>
          </article>
        ))}
      </section>

      {config && (
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[11px] font-extrabold tracking-wide text-violet-700">SUBSCRIPTION ORGANIZER</p>
              <h2 className="mt-1 text-lg font-black text-[#11183C]">Arrange each plan</h2>
              <p className="mt-1 max-w-2xl text-sm text-slate-600">
                Move plans and benefit lines into the order students should see. Apply sends that
                plan&apos;s Diamonds, welcome questions, daily Diamonds, question cost, and unlimited
                hearts or questions to everyone already on the plan.
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-4">
            {config.plans.map((plan, planIndex) => {
              const studentCount = (data?.students ?? []).filter((student) => student.planId === plan.planId).length;
              return (
                <article key={plan.planId} className="rounded-2xl border border-slate-200 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-extrabold text-slate-500">
                        {planIndex + 1}. {plan.planId}
                      </p>
                      <h3 className="text-base font-black text-[#11183C]">{plan.name}</h3>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        aria-label={`Move ${plan.name} up`}
                        disabled={planIndex === 0}
                        onClick={() => reorderPlans(planIndex, -1)}
                        className="rounded-xl border border-slate-200 p-2 text-slate-700 disabled:opacity-40"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Move ${plan.name} down`}
                        disabled={planIndex === config.plans.length - 1}
                        onClick={() => reorderPlans(planIndex, 1)}
                        className="rounded-xl border border-slate-200 p-2 text-slate-700 disabled:opacity-40"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>
                      <Button
                        type="button"
                        disabled={applyBenefits.isPending}
                        onClick={() => applyBenefits.mutate(plan.planId)}
                        className="h-9 rounded-xl bg-[#11183C] px-3 text-xs font-extrabold text-white"
                      >
                        Give benefits ({studentCount})
                      </Button>
                    </div>
                  </div>

                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <Field
                      label="Tagline"
                      value={plan.tagline}
                      onChange={(tagline) => updatePlan(plan.planId, { tagline })}
                    />
                    <Field
                      label="Badge"
                      value={plan.badge}
                      onChange={(badge) => updatePlan(plan.planId, { badge })}
                    />
                  </div>

                  <div className="mt-4 space-y-2">
                    <p className="text-xs font-extrabold uppercase tracking-wide text-slate-500">Benefit lines</p>
                    {(plan.features ?? []).map((feature, featureIndex) => (
                      <div key={`${plan.planId}-feature-${featureIndex}`} className="flex items-center gap-2">
                        <input
                          className="h-9 min-w-0 flex-1 rounded-xl border border-slate-200 px-3 text-sm"
                          value={feature}
                          onChange={(e) => updateFeature(plan.planId, featureIndex, e.target.value)}
                        />
                        <button
                          type="button"
                          aria-label="Move benefit up"
                          disabled={featureIndex === 0}
                          onClick={() => moveFeature(plan.planId, featureIndex, -1)}
                          className="rounded-lg border border-slate-200 p-2 disabled:opacity-40"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Move benefit down"
                          disabled={featureIndex === plan.features.length - 1}
                          onClick={() => moveFeature(plan.planId, featureIndex, 1)}
                          className="rounded-lg border border-slate-200 p-2 disabled:opacity-40"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Remove benefit"
                          onClick={() =>
                            updatePlan(plan.planId, {
                              features: plan.features.filter((_, index) => index !== featureIndex),
                            })
                          }
                          className="rounded-lg border border-rose-200 p-2 text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => updatePlan(plan.planId, { features: [...(plan.features ?? []), ''] })}
                      className="inline-flex items-center gap-1.5 rounded-xl px-2 py-1 text-xs font-extrabold text-[#11183C]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add benefit line
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      <section className="rounded-3xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex items-center gap-2">
          <Users className="h-5 w-5 text-[#11183C]" />
          <h2 className="text-lg font-black text-[#11183C]">Manual student control</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="text-xs font-extrabold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="py-2">Student</th>
                <th>Plan</th>
                <th>Diamonds</th>
                <th>Free questions</th>
                <th>Grant plan bundle</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {(data?.students ?? []).map((student) => {
                const draft = drafts[student.userId];
                return (
                  <tr key={student.userId} className="border-t border-slate-100">
                    <td className="py-3">
                      <p className="font-bold text-[#11183C]">{student.displayName}</p>
                      <p className="text-xs text-slate-500">{student.email}</p>
                      <p className="text-[11px] text-slate-400">
                        Answered {student.totalQuestionsAnswered} • now {student.planName}
                      </p>
                    </td>
                    <td>
                      <select
                        className="h-9 rounded-xl border border-slate-200 px-2 text-xs font-bold"
                        value={draft?.planId ?? student.planId}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [student.userId]: {
                              ...(draft ?? {
                                planId: student.planId,
                                setDiamonds: String(student.diamonds),
                                setFreeQuestions: String(student.freeQuestionsRemaining),
                                grantPlanBundle: false,
                              }),
                              planId: e.target.value as SubscriptionPlanId,
                            },
                          }))
                        }
                      >
                        {(config?.plans ?? []).map((plan) => (
                          <option key={plan.planId} value={plan.planId}>
                            {plan.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <input
                        className="h-9 w-24 rounded-xl border border-slate-200 px-2 text-xs font-bold"
                        value={draft?.setDiamonds ?? String(student.diamonds)}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [student.userId]: {
                              ...(prev[student.userId] as ManualDraft),
                              setDiamonds: e.target.value,
                            },
                          }))
                        }
                      />
                    </td>
                    <td>
                      <input
                        className="h-9 w-24 rounded-xl border border-slate-200 px-2 text-xs font-bold"
                        value={draft?.setFreeQuestions ?? String(student.freeQuestionsRemaining)}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [student.userId]: {
                              ...(prev[student.userId] as ManualDraft),
                              setFreeQuestions: e.target.value,
                            },
                          }))
                        }
                      />
                    </td>
                    <td>
                      <input
                        type="checkbox"
                        checked={Boolean(draft?.grantPlanBundle)}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [student.userId]: {
                              ...(prev[student.userId] as ManualDraft),
                              grantPlanBundle: e.target.checked,
                            },
                          }))
                        }
                      />
                    </td>
                    <td>
                      <Button
                        type="button"
                        onClick={() => saveStudent.mutate(student)}
                        className="h-9 rounded-xl bg-[#11183C] px-3 text-xs font-extrabold text-white"
                      >
                        Apply
                      </Button>
                    </td>
                  </tr>
                );
              })}
              {(data?.students.length ?? 0) === 0 && (
                <tr>
                  <td colSpan={6} className="py-6 text-sm text-slate-500">
                    No students yet. A new registration lands on Knowmili Free automatically.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-3xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex items-center gap-2">
          <Diamond className="h-5 w-5 text-violet-600" />
          <h2 className="text-lg font-black text-[#11183C]">Pending student requests</h2>
        </div>
        {pending.length === 0 ? (
          <p className="text-sm text-slate-500">
            No pending requests. Turn off instant switching above if every upgrade should wait for
            your approval.
          </p>
        ) : (
          <ul className="space-y-3">
            {pending.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-50 p-3">
                <div>
                  <p className="text-sm font-bold text-[#11183C]">
                    {row.displayName} • {row.fromPlanId} → {row.toPlanId}
                  </p>
                  <p className="text-xs text-slate-500">{row.email}</p>
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    onClick={() => resolveRequest.mutate({ id: row.id, decision: 'APPROVED' })}
                    className="h-9 rounded-xl bg-emerald-600 text-xs font-extrabold text-white"
                  >
                    <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                    Approve
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => resolveRequest.mutate({ id: row.id, decision: 'REJECTED' })}
                    className="h-9 rounded-xl text-xs font-extrabold"
                  >
                    Reject
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white/10 px-4 py-3">
      <p className="text-[11px] font-bold uppercase tracking-wide text-white/60">{label}</p>
      <p className="mt-1 text-xl font-black">{value}</p>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block text-xs font-bold text-slate-600">
      {label}
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold text-[#11183C]"
      />
    </label>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-sm font-bold text-[#11183C]">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

export function GlobalSpacePlansEditor() {
  const [plans, setPlans] = useState<GlobalSpacePlan[]>(DEFAULT_GLOBAL_SPACE_PLANS);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    void fetchGlobalSpacePlans().then(setPlans);
  }, []);

  const updatePlan = (idx: number, patch: Partial<GlobalSpacePlan>) => {
    setPlans((prev) => prev.map((p, i) => (i === idx ? { ...p, ...patch } : p)));
  };

  const handleSave = async () => {
    setSaving(true);
    setSavedNotice('');
    try {
      await saveGlobalSpacePlans(plans);
      setSavedNotice('Knowmili Global Space plans saved!');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-8 space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-block rounded-full bg-black px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#ADFF2F]">
            Knowmili Global Space
          </span>
          <h2 className="mt-1.5 text-lg font-black text-slate-900">
            Manage Global Space Plans (Student, Teams, Enterprise, Schools)
          </h2>
        </div>
        <Button
          type="button"
          disabled={saving}
          onClick={() => void handleSave()}
          className="rounded-xl bg-black text-xs font-extrabold text-[#ADFF2F]"
        >
          <Save className="mr-1.5 h-3.5 w-3.5" />
          {saving ? 'Saving...' : 'Save Global Space Plans'}
        </Button>
      </div>

      {savedNotice && <p className="text-xs font-bold text-emerald-600">{savedNotice}</p>}

      <div className="grid gap-4 md:grid-cols-2">
        {plans.map((plan, idx) => (
          <div
            key={plan.id}
            className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-black text-slate-900">{plan.name}</span>
              <Toggle
                label="Active"
                checked={plan.active}
                onChange={(checked) => updatePlan(idx, { active: checked })}
              />
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <input
                value={plan.name}
                onChange={(e) => updatePlan(idx, { name: e.target.value })}
                placeholder="Plan Name"
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-bold"
              />
              <input
                value={plan.seatsLabel}
                onChange={(e) => updatePlan(idx, { seatsLabel: e.target.value })}
                placeholder="Seats Label"
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-bold"
              />
              <input
                type="number"
                value={plan.monthlyPriceUsd}
                onChange={(e) => updatePlan(idx, { monthlyPriceUsd: Number(e.target.value) || 0 })}
                placeholder="Monthly ($)"
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-bold"
              />
              <input
                type="number"
                value={plan.annualPriceUsd}
                onChange={(e) => updatePlan(idx, { annualPriceUsd: Number(e.target.value) || 0 })}
                placeholder="Annual ($)"
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-bold"
              />
            </div>

            <input
              value={plan.tagline}
              onChange={(e) => updatePlan(idx, { tagline: e.target.value })}
              placeholder="Tagline"
              className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold"
            />
            <input
              value={plan.ctaText}
              onChange={(e) => updatePlan(idx, { ctaText: e.target.value })}
              placeholder="CTA Button Text"
              className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold"
            />
            <textarea
              rows={3}
              value={plan.features.join('\n')}
              onChange={(e) =>
                updatePlan(idx, {
                  features: e.target.value
                    .split('\n')
                    .map((s) => s.trim())
                    .filter(Boolean),
                })
              }
              placeholder="Features (one per line)"
              className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs font-medium"
            />
          </div>
        ))}
      </div>
    </div>
  );
}
