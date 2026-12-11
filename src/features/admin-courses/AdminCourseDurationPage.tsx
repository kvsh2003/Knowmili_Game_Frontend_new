import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock, Plus, Save, Trash2 } from 'lucide-react';
import { env } from '@/config/env';

type Pace = 'STANDARD' | 'SEMI_SPEED' | 'SPEED' | 'CUSTOM';

interface DurationPlan {
  id: string;
  label: string;
  pace: Pace;
  months: number;
  priceUsd: number;
  active: boolean;
  questionsPerWeek?: number;
  minutesPerWeek?: number;
}

interface CourseDuration {
  subCategoryId: string;
  title: string;
  categoryTitle: string;
  questionCount: number;
  publishedQuestions: number;
  minutesPerQuestion: number;
  minutesPerStudyDay: number;
  studyDaysPerWeek: number;
  totalMinutes: number;
  suggestedMonths: number;
  plans: DurationPlan[];
}

const PACES: Array<{ id: Pace; label: string }> = [
  { id: 'STANDARD', label: 'Standard' },
  { id: 'SEMI_SPEED', label: 'Semi-speed' },
  { id: 'SPEED', label: 'Speed' },
  { id: 'CUSTOM', label: 'Custom' },
];

function money(amount: number) {
  return `$${amount.toFixed(2)}`;
}

function estimateMonths(questions: number, minutesPerQuestion: number, minutesPerDay: number, daysPerWeek: number) {
  const weekly = Math.max(1, minutesPerDay) * Math.max(1, daysPerWeek);
  const weeks = (Math.max(0, questions) * Math.max(1, minutesPerQuestion)) / weekly;
  return Math.max(1, Math.round(weeks / 4.345));
}

function paceLine(questions: number, totalMinutes: number, months: number) {
  const weeks = Math.max(1, months * 4.345);
  const perWeek = questions / weeks;
  const minutes = Math.round(totalMinutes / weeks);
  const questionLine =
    perWeek >= 1
      ? `about ${Math.round(perWeek * 10) / 10} questions a week`
      : `about 1 question every ${Math.max(1, Math.round(weeks / Math.max(questions, 1)))} weeks`;
  const minuteLine =
    minutes < 1 && totalMinutes > 0
      ? 'under 1 minute a week'
      : `${minutes} minute${minutes === 1 ? '' : 's'} a week`;
  return `${questionLine} · ${minuteLine}`;
}

export function AdminCourseDurationPage() {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState('');
  const [draft, setDraft] = useState<CourseDuration | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-course-durations'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/course-durations`, { cache: 'no-store' });
      if (!res.ok) throw new Error('Failed to load course durations');
      return (await res.json()) as { courses: CourseDuration[] };
    },
  });

  const courses = data?.courses ?? [];
  const selected = courses.find((course) => course.subCategoryId === selectedId) ?? courses[0] ?? null;

  useEffect(() => {
    if (!selected) return;
    if (!selectedId) setSelectedId(selected.subCategoryId);
    setDraft(selected);
  }, [selected, selectedId]);

  const save = useMutation({
    mutationFn: async () => {
      if (!draft) throw new Error('Choose a course.');
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/course-durations`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subCategoryId: draft.subCategoryId,
          minutesPerQuestion: draft.minutesPerQuestion,
          minutesPerStudyDay: draft.minutesPerStudyDay,
          studyDaysPerWeek: draft.studyDaysPerWeek,
          plans: draft.plans.map((plan) => ({
            id: plan.id,
            label: plan.label,
            pace: plan.pace,
            months: plan.months,
            priceUsd: plan.priceUsd,
            active: plan.active,
          })),
        }),
      });
      if (!res.ok) throw new Error('Could not save this course duration.');
      return (await res.json()) as CourseDuration;
    },
    onSuccess: async (saved) => {
      setDraft(saved);
      setFeedback(`${saved.title} durations are saved. Checkout uses these prices.`);
      await queryClient.invalidateQueries({ queryKey: ['admin-course-durations'] });
    },
    onError: (error: Error) => setFeedback(error.message),
  });

  const updatePlan = (id: string, patch: Partial<DurationPlan>) => {
    setDraft((current) =>
      current
        ? { ...current, plans: current.plans.map((plan) => (plan.id === id ? { ...plan, ...patch } : plan)) }
        : current,
    );
  };

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Course Duration Management</h1>
        <p className="mt-1 max-w-3xl text-sm text-slate-500">
          Set how long each course takes from its question time, then sell that same course as a 1 year, 6 month
          semi-speed, or 3 month speed plan. Each duration has its own price.
        </p>
      </div>
      {isLoading && <p className="text-sm text-slate-500">Loading courses…</p>}
      {isError && <p className="text-sm font-semibold text-[#EA596F]">Course durations could not be loaded.</p>}
      {feedback && <p className="text-sm font-bold text-slate-800">{feedback}</p>}
      {!isLoading && courses.length === 0 && (
        <p className="rounded-2xl bg-white p-5 text-sm text-slate-500">No courses yet. Add a sub-category first.</p>
      )}
      {draft && (
        <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
          <div className="space-y-2">
            {courses.map((course) => (
              <button
                key={course.subCategoryId}
                type="button"
                onClick={() => {
                  setSelectedId(course.subCategoryId);
                  setDraft(course);
                  setFeedback(null);
                }}
                className={`w-full rounded-2xl p-4 text-left ${
                  course.subCategoryId === draft.subCategoryId ? 'bg-black text-white' : 'bg-white text-slate-900'
                }`}
              >
                <span className="block text-sm font-extrabold">{course.title}</span>
                <span className={`mt-1 block text-xs ${course.subCategoryId === draft.subCategoryId ? 'text-white/70' : 'text-slate-500'}`}>
                  {course.publishedQuestions} question{course.publishedQuestions === 1 ? '' : 's'} · about {course.suggestedMonths} month
                  {course.suggestedMonths === 1 ? '' : 's'}
                </span>
              </button>
            ))}
          </div>
          <div className="space-y-4 rounded-[28px] bg-white p-5 shadow-md shadow-black/5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-extrabold tracking-wide text-slate-500">{draft.categoryTitle}</p>
                <h2 className="text-xl font-black">{draft.title}</h2>
              </div>
              <button
                type="button"
                disabled={save.isPending}
                onClick={() => save.mutate()}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-black px-4 text-sm font-extrabold text-[#ADFF2F] disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                Save
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="text-xs font-extrabold text-slate-600">
                Minutes per question
                <input
                  type="number"
                  min={1}
                  value={draft.minutesPerQuestion}
                  onChange={(event) =>
                    setDraft({ ...draft, minutesPerQuestion: Math.max(1, Number(event.target.value) || 1) })
                  }
                  className="mt-1 w-full rounded-2xl border border-slate-200 px-3 py-2 text-sm font-black text-slate-900"
                />
              </label>
              <label className="text-xs font-extrabold text-slate-600">
                Study minutes per day
                <input
                  type="number"
                  min={1}
                  value={draft.minutesPerStudyDay}
                  onChange={(event) =>
                    setDraft({ ...draft, minutesPerStudyDay: Math.max(1, Number(event.target.value) || 1) })
                  }
                  className="mt-1 w-full rounded-2xl border border-slate-200 px-3 py-2 text-sm font-black text-slate-900"
                />
              </label>
              <label className="text-xs font-extrabold text-slate-600">
                Study days per week
                <input
                  type="number"
                  min={1}
                  max={7}
                  value={draft.studyDaysPerWeek}
                  onChange={(event) =>
                    setDraft({ ...draft, studyDaysPerWeek: Math.max(1, Math.min(7, Number(event.target.value) || 1)) })
                  }
                  className="mt-1 w-full rounded-2xl border border-slate-200 px-3 py-2 text-sm font-black text-slate-900"
                />
              </label>
            </div>
            <p className="flex items-center gap-2 rounded-2xl bg-[#F6FDE8] px-4 py-3 text-sm font-bold text-slate-800">
              <Clock className="h-4 w-4" />
              {draft.publishedQuestions} published question{draft.publishedQuestions === 1 ? '' : 's'} ·{' '}
              {draft.publishedQuestions * draft.minutesPerQuestion} minutes · suggested{' '}
              {estimateMonths(
                draft.publishedQuestions,
                draft.minutesPerQuestion,
                draft.minutesPerStudyDay,
                draft.studyDaysPerWeek,
              )}{' '}
              month
              {estimateMonths(
                draft.publishedQuestions,
                draft.minutesPerQuestion,
                draft.minutesPerStudyDay,
                draft.studyDaysPerWeek,
              ) === 1
                ? ''
                : 's'}{' '}
              at this study pace.
            </p>
            <div className="space-y-3">
              {draft.plans.map((plan) => (
                <div key={plan.id} className="grid gap-2 rounded-2xl border border-slate-100 p-3 sm:grid-cols-12">
                  <input
                    value={plan.label}
                    aria-label="Duration name"
                    onChange={(event) => updatePlan(plan.id, { label: event.target.value })}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold sm:col-span-3"
                  />
                  <select
                    value={plan.pace}
                    aria-label="Pace"
                    onChange={(event) => updatePlan(plan.id, { pace: event.target.value as Pace })}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold sm:col-span-2"
                  >
                    {PACES.map((pace) => (
                      <option key={pace.id} value={pace.id}>
                        {pace.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    value={plan.months}
                    onChange={(event) => updatePlan(plan.id, { months: Math.max(1, Number(event.target.value) || 1) })}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold sm:col-span-2"
                    aria-label="Months"
                  />
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={plan.priceUsd}
                    onChange={(event) => updatePlan(plan.id, { priceUsd: Math.max(0, Number(event.target.value) || 0) })}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold sm:col-span-2"
                    aria-label="Price USD"
                  />
                  <label className="flex items-center gap-2 text-xs font-extrabold sm:col-span-2">
                    <input
                      type="checkbox"
                      checked={plan.active}
                      onChange={(event) => updatePlan(plan.id, { active: event.target.checked })}
                    />
                    On sale
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({ ...draft, plans: draft.plans.filter((item) => item.id !== plan.id) })
                    }
                    className="inline-flex items-center justify-center text-slate-400 sm:col-span-1"
                    aria-label="Remove duration"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                  <p className="text-xs text-slate-500 sm:col-span-12">
                    {plan.months} months · {money(plan.priceUsd)} ·{' '}
                    {paceLine(
                      draft.publishedQuestions,
                      draft.publishedQuestions * draft.minutesPerQuestion,
                      plan.months,
                    )}
                  </p>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() =>
                setDraft({
                  ...draft,
                  plans: [
                    ...draft.plans,
                    {
                      id: `plan-${Date.now()}`,
                      label: 'New duration',
                      pace: 'CUSTOM',
                      months: 1,
                      priceUsd: 0,
                      active: true,
                    },
                  ],
                })
              }
              className="inline-flex items-center gap-2 text-sm font-extrabold"
            >
              <Plus className="h-4 w-4" />
              Add another duration
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
