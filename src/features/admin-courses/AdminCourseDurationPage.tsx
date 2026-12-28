import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock, Plus, Save, Trash2 } from 'lucide-react';
import { env } from '@/config/env';

type Pace = 'STANDARD' | 'SEMI_SPEED' | 'SPEED' | 'CUSTOM';
type CourseTypeId = 'TIME_FREEZE' | 'GUIDER_MILI';
type GuiderItemKind =
  | 'LEVEL'
  | 'QUESTIONS'
  | 'THEORY_READ'
  | 'FREE_DAY'
  | 'REMINDER_EXAM'
  | 'FULL_EXAM'
  | 'THEORY_DOCUMENT'
  | 'ALPHABET'
  | 'READING'
  | 'GAME'
  | 'LEARNING_PATH'
  | 'CUSTOM';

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

interface TimeFreezePlan {
  id: string;
  label: string;
  months: number;
  days: number;
  priceUsd: number;
  active: boolean;
}

interface GuiderScheduleItem {
  id: string;
  day: number;
  kind: GuiderItemKind;
  title: string;
  levelNumber?: number;
  questionId?: string;
  questionIds?: string[];
  refId?: string;
  notes?: string;
}

interface GuiderSchedule {
  planId: string;
  items: GuiderScheduleItem[];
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
  timeFreezePlans: TimeFreezePlan[];
  guiderSchedules: GuiderSchedule[];
}

interface CountryOption {
  id: string;
  code: string;
  name: string;
  flagEmoji?: string;
  status: string;
  displayOrder?: number;
}

interface CourseCategoryOption {
  id: string;
  title: string;
  ctaLink?: string;
  countryCode?: string;
  status: string;
}

interface CategoryPageRecord {
  id: string;
  categoryId?: string;
  targetRoute: string;
  heading: string;
  subCategories: Array<{
    id: string;
    title: string;
  }>;
}

interface ExamQuestion {
  id?: string;
  prompt?: string;
}

interface ExamLevelRecord {
  id: string;
  subCategoryId: string;
  levelNumber: number;
  levelTitle?: string;
  status?: string;
  questions?: ExamQuestion[];
}

interface NamedRecord {
  id: string;
  title?: string;
  name?: string;
  subCategoryId?: string;
  courseCode?: string;
}

function normalizeRoute(route?: string) {
  const trimmed = String(route ?? '').trim();
  if (!trimmed) return '';
  const withSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withSlash.length > 1 ? withSlash.replace(/\/+$/, '').toLowerCase() : withSlash;
}

const PACES: Array<{ id: Pace; label: string }> = [
  { id: 'STANDARD', label: 'Standard' },
  { id: 'SEMI_SPEED', label: 'Semi-speed' },
  { id: 'SPEED', label: 'Speed' },
  { id: 'CUSTOM', label: 'Custom' },
];

const COURSE_TYPES: Array<{ id: CourseTypeId; title: string; summary: string }> = [
  {
    id: 'TIME_FREEZE',
    title: 'Time Freeze',
    summary: 'Pay for a time period, then do the course whenever you want inside that time.',
  },
  {
    id: 'GUIDER_MILI',
    title: 'Guider mili',
    summary: 'Buy a duration, then follow a day-by-day guide built from levels, questions, theory, free days, and exams.',
  },
];

const GUIDER_KINDS: Array<{ id: GuiderItemKind; label: string }> = [
  { id: 'LEVEL', label: 'Full level' },
  { id: 'QUESTIONS', label: 'Questions' },
  { id: 'THEORY_READ', label: 'Theory read day' },
  { id: 'FREE_DAY', label: 'Free day' },
  { id: 'REMINDER_EXAM', label: 'Reminder exam' },
  { id: 'FULL_EXAM', label: 'Full exam' },
  { id: 'THEORY_DOCUMENT', label: 'Theory document' },
  { id: 'ALPHABET', label: 'Alphabet practice' },
  { id: 'READING', label: 'Reading practice' },
  { id: 'GAME', label: 'Game' },
  { id: 'LEARNING_PATH', label: 'Learning path' },
  { id: 'CUSTOM', label: 'Other system item' },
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

function emptyDraft(course: CourseDuration): CourseDuration {
  return {
    ...course,
    timeFreezePlans: course.timeFreezePlans ?? [],
    guiderSchedules: course.guiderSchedules ?? [],
  };
}

function questionKey(question: ExamQuestion, index: number) {
  return String(question.id ?? `q-${index + 1}`);
}

function selectedQuestionIds(item: GuiderScheduleItem) {
  if (item.questionIds && item.questionIds.length > 0) return item.questionIds;
  return item.questionId ? [item.questionId] : [];
}

function FieldLabel({
  label,
  className = '',
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={`block text-xs font-extrabold text-slate-600 ${className}`}>
      {label}
      <div className="mt-1">{children}</div>
    </label>
  );
}

export function AdminCourseDurationPage() {
  const queryClient = useQueryClient();
  const [selectedCountryCode, setSelectedCountryCode] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [selectedCourseType, setSelectedCourseType] = useState<CourseTypeId | ''>('');
  const [selectedGuiderPlanId, setSelectedGuiderPlanId] = useState('');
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

  const { data: countries = [] } = useQuery<CountryOption[]>({
    queryKey: ['admin-countries'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/countries`);
      if (!res.ok) throw new Error('Failed to load countries');
      return (await res.json()) as CountryOption[];
    },
  });

  const { data: courseCategories = [] } = useQuery<CourseCategoryOption[]>({
    queryKey: ['admin-course-categories'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/course-categories`);
      if (!res.ok) throw new Error('Failed to load course categories');
      return (await res.json()) as CourseCategoryOption[];
    },
  });

  const { data: categoryPages = [] } = useQuery<CategoryPageRecord[]>({
    queryKey: ['admin-category-pages'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/category-pages`);
      if (!res.ok) throw new Error('Failed to load category pages');
      return (await res.json()) as CategoryPageRecord[];
    },
  });

  const { data: examLevels = [] } = useQuery<ExamLevelRecord[]>({
    queryKey: ['admin-exam-levels', selectedId],
    enabled: Boolean(selectedId),
    queryFn: async () => {
      const res = await fetch(
        `${env.VITE_API_BASE_URL}/admin/exam-levels?subCategoryId=${encodeURIComponent(selectedId)}`,
      );
      if (!res.ok) throw new Error('Failed to load levels');
      return (await res.json()) as ExamLevelRecord[];
    },
  });

  const { data: theories = [] } = useQuery<NamedRecord[]>({
    queryKey: ['admin-theory'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/theory`);
      if (!res.ok) return [];
      return (await res.json()) as NamedRecord[];
    },
  });

  const { data: games = [] } = useQuery<NamedRecord[]>({
    queryKey: ['admin-game-sequences'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/game-sequences`);
      if (!res.ok) return [];
      return (await res.json()) as NamedRecord[];
    },
  });

  const { data: learningPaths = [] } = useQuery<NamedRecord[]>({
    queryKey: ['admin-learning-paths'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/learning-paths`);
      if (!res.ok) return [];
      return (await res.json()) as NamedRecord[];
    },
  });

  const { data: alphabets = [] } = useQuery<NamedRecord[]>({
    queryKey: ['admin-alphabet-practice'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/foundation/alphabet-practice`);
      if (!res.ok) return [];
      const body = (await res.json()) as NamedRecord[] | { items?: NamedRecord[]; practices?: NamedRecord[] };
      return Array.isArray(body) ? body : (body.items ?? body.practices ?? []);
    },
  });

  const { data: readings = [] } = useQuery<NamedRecord[]>({
    queryKey: ['admin-reading-practice'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/foundation/reading-practice`);
      if (!res.ok) return [];
      const body = (await res.json()) as NamedRecord[] | { items?: NamedRecord[]; practices?: NamedRecord[] };
      return Array.isArray(body) ? body : (body.items ?? body.practices ?? []);
    },
  });

  const publishedCountries = useMemo(
    () =>
      countries
        .filter((country) => String(country.status ?? '').toUpperCase() === 'PUBLISHED')
        .slice()
        .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0) || a.name.localeCompare(b.name)),
    [countries],
  );

  const categoriesForCountry = useMemo(
    () =>
      courseCategories.filter(
        (category) =>
          String(category.status ?? '').toUpperCase() === 'PUBLISHED' &&
          String(category.countryCode ?? 'JP').toUpperCase() === selectedCountryCode.toUpperCase(),
      ),
    [courseCategories, selectedCountryCode],
  );

  const selectedCategory = categoriesForCountry.find((category) => category.id === selectedCategoryId) ?? null;

  const subCategoriesForCategory = useMemo(() => {
    if (!selectedCategory) return [];
    const targetRoute = normalizeRoute(selectedCategory.ctaLink);
    const matchedPage = categoryPages.find(
      (page) =>
        page.categoryId === selectedCategory.id ||
        (targetRoute && normalizeRoute(page.targetRoute) === targetRoute),
    );
    return (matchedPage?.subCategories ?? []).filter((sub) => sub.id && sub.title);
  }, [categoryPages, selectedCategory]);

  const courses = data?.courses ?? [];
  const selected = courses.find((course) => course.subCategoryId === selectedId) ?? null;
  const levelsForCourse = examLevels
    .filter((level) => level.subCategoryId === selectedId)
    .slice()
    .sort((a, b) => a.levelNumber - b.levelNumber);
  const theoriesForCourse = theories.filter(
    (item) => !item.subCategoryId || item.subCategoryId === selectedId,
  );
  const pathsForCourse = learningPaths.filter(
    (item) => !item.subCategoryId || item.subCategoryId === selectedId,
  );

  useEffect(() => {
    if (!selectedId) {
      setDraft(null);
      return;
    }
    if (selected) setDraft(emptyDraft(selected));
  }, [selected, selectedId]);

  useEffect(() => {
    if (!draft) {
      setSelectedGuiderPlanId('');
      return;
    }
    setSelectedGuiderPlanId((current) =>
      draft.plans.some((plan) => plan.id === current) ? current : (draft.plans[0]?.id ?? ''),
    );
  }, [draft]);

  const handleSelectCountry = (countryCode: string) => {
    setSelectedCountryCode(countryCode);
    setSelectedCategoryId('');
    setSelectedId('');
    setSelectedCourseType('');
    setDraft(null);
    setFeedback(null);
  };

  const handleSelectCategory = (categoryId: string) => {
    setSelectedCategoryId(categoryId);
    setSelectedId('');
    setSelectedCourseType('');
    setDraft(null);
    setFeedback(null);
  };

  const handleSelectSubCategory = (subCategoryId: string) => {
    setSelectedId(subCategoryId);
    setSelectedCourseType('');
    setFeedback(null);
    const match = courses.find((course) => course.subCategoryId === subCategoryId) ?? null;
    setDraft(match ? emptyDraft(match) : null);
  };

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
          timeFreezePlans: draft.timeFreezePlans.map((plan) => ({
            id: plan.id,
            label: plan.label,
            months: plan.months,
            days: plan.days,
            priceUsd: plan.priceUsd,
            active: plan.active,
          })),
          guiderSchedules: draft.guiderSchedules,
        }),
      });
      if (!res.ok) throw new Error('Could not save this paid course duration.');
      return (await res.json()) as CourseDuration;
    },
    onSuccess: async (saved) => {
      setDraft(emptyDraft(saved));
      setFeedback(`${saved.title} paid course durations are saved.`);
      await queryClient.invalidateQueries({ queryKey: ['admin-course-durations'] });
      await queryClient.invalidateQueries({ queryKey: ['public-course-duration-offers'] });
      await queryClient.invalidateQueries({ queryKey: ['course-duration-offer'] });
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

  const updateFreezePlan = (id: string, patch: Partial<TimeFreezePlan>) => {
    setDraft((current) =>
      current
        ? {
            ...current,
            timeFreezePlans: current.timeFreezePlans.map((plan) =>
              plan.id === id ? { ...plan, ...patch } : plan,
            ),
          }
        : current,
    );
  };

  const currentSchedule = draft?.guiderSchedules.find((schedule) => schedule.planId === selectedGuiderPlanId);

  const setScheduleItems = (items: GuiderScheduleItem[]) => {
    if (!draft || !selectedGuiderPlanId) return;
    const others = draft.guiderSchedules.filter((schedule) => schedule.planId !== selectedGuiderPlanId);
    setDraft({
      ...draft,
      guiderSchedules: [...others, { planId: selectedGuiderPlanId, items }],
    });
  };

  const updateGuideItem = (id: string, patch: Partial<GuiderScheduleItem>) => {
    const items = (currentSchedule?.items ?? []).map((item) => (item.id === id ? { ...item, ...patch } : item));
    setScheduleItems(items);
  };

  const selectedGuiderPlan = draft?.plans.find((plan) => plan.id === selectedGuiderPlanId) ?? null;
  const maxGuideDay = Math.max(1, (selectedGuiderPlan?.months ?? 1) * 31);

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Paid Course Duration Management</h1>
        <p className="mt-1 max-w-3xl text-sm text-slate-500">
          Set paid time durations for each course by hand. After you pick a country, course, and sub-category,
          choose Time Freeze or Guider mili and add the durations and guide for that course type.
        </p>
      </div>
      {isLoading && <p className="text-sm text-slate-500">Loading courses…</p>}
      {isError && <p className="text-sm font-semibold text-[#EA596F]">Course durations could not be loaded.</p>}
      {feedback && <p className="text-sm font-bold text-slate-800">{feedback}</p>}

      <div className="rounded-2xl bg-white p-5 shadow-md shadow-black/5">
        <h2 className="text-xs font-extrabold uppercase tracking-wider text-black">
          1. Select Country, Course, then Sub-Category
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="text-xs font-bold text-slate-700">
            Country
            <select
              value={selectedCountryCode}
              onChange={(event) => handleSelectCountry(event.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs font-semibold"
            >
              <option value="">-- Select Country --</option>
              {publishedCountries.map((country) => (
                <option key={country.id} value={country.code}>
                  {country.flagEmoji ? `${country.flagEmoji} ` : ''}
                  {country.name} ({country.code})
                </option>
              ))}
            </select>
          </label>

          {selectedCountryCode && (
            <label className="text-xs font-bold text-slate-700">
              Course
              <select
                value={selectedCategoryId}
                onChange={(event) => handleSelectCategory(event.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs font-semibold"
              >
                <option value="">-- Select Course --</option>
                {categoriesForCountry.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.title}
                  </option>
                ))}
              </select>
              {categoriesForCountry.length === 0 && (
                <p className="mt-1.5 text-[11px] font-semibold text-slate-500">
                  No courses in this country yet.
                </p>
              )}
            </label>
          )}

          {selectedCategory && (
            <label className="text-xs font-bold text-slate-700">
              Sub-Category
              <select
                value={selectedId}
                onChange={(event) => handleSelectSubCategory(event.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs font-semibold"
              >
                <option value="">-- Select Sub-Category --</option>
                {subCategoriesForCategory.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.title}
                  </option>
                ))}
              </select>
              {subCategoriesForCategory.length === 0 && (
                <p className="mt-1.5 text-[11px] font-semibold text-slate-500">
                  No sub-categories in this course yet.
                </p>
              )}
            </label>
          )}
        </div>
      </div>

      {selectedId && !draft && !isLoading && (
        <p className="rounded-2xl bg-white p-5 text-sm text-slate-500">
          Duration settings for this sub-category are not available yet.
        </p>
      )}

      {draft && (
        <div className="rounded-2xl bg-white p-5 shadow-md shadow-black/5">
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
          <h3 className="mt-5 text-xs font-extrabold uppercase tracking-wider text-black">2. Select course type</h3>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {COURSE_TYPES.map((type) => {
              const active = selectedCourseType === type.id;
              return (
                <button
                  key={type.id}
                  type="button"
                  onClick={() => setSelectedCourseType(type.id)}
                  className={`rounded-2xl p-4 text-left ${active ? 'bg-black text-white' : 'bg-[#F6FDE8] text-slate-900'}`}
                >
                  <span className="block text-sm font-extrabold">{type.title}</span>
                  <span className={`mt-1 block text-xs ${active ? 'text-white/70' : 'text-slate-600'}`}>
                    {type.summary}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {draft && selectedCourseType === 'TIME_FREEZE' && (
        <div className="space-y-4 rounded-[28px] bg-white p-5 shadow-md shadow-black/5">
          <div>
            <h2 className="text-xl font-black">Time Freeze</h2>
            <p className="mt-1 text-sm text-slate-500">
              Add the paid time periods by hand. After payment, the student can do this course at any time
              inside that period. Prices are in USD.
            </p>
          </div>
          <div className="space-y-3">
            {draft.timeFreezePlans.map((plan) => (
              <div key={plan.id} className="grid gap-3 rounded-2xl border border-slate-100 p-3 sm:grid-cols-12">
                <FieldLabel label="Duration name" className="sm:col-span-3">
                  <input
                    value={plan.label}
                    aria-label="Time Freeze duration name"
                    onChange={(event) => updateFreezePlan(plan.id, { label: event.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
                  />
                </FieldLabel>
                <FieldLabel label="Duration (days)" className="sm:col-span-2">
                  <input
                    type="number"
                    min={1}
                    value={plan.days}
                    aria-label="Duration in days"
                    onChange={(event) => {
                      const days = Math.max(1, Number(event.target.value) || 1);
                      updateFreezePlan(plan.id, { days, months: Math.max(1, Math.ceil(days / 30)) });
                    }}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
                  />
                </FieldLabel>
                <FieldLabel label="Price" className="sm:col-span-2">
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={plan.priceUsd}
                    aria-label="Price"
                    onChange={(event) =>
                      updateFreezePlan(plan.id, { priceUsd: Math.max(0, Number(event.target.value) || 0) })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
                  />
                </FieldLabel>
                <FieldLabel label="Currency" className="sm:col-span-2">
                  <input
                    value="USD"
                    readOnly
                    aria-label="Currency"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold"
                  />
                </FieldLabel>
                <label className="flex items-end gap-2 pb-2 text-xs font-extrabold sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={plan.active}
                    onChange={(event) => updateFreezePlan(plan.id, { active: event.target.checked })}
                  />
                  On sale
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      timeFreezePlans: draft.timeFreezePlans.filter((item) => item.id !== plan.id),
                    })
                  }
                  className="inline-flex items-end justify-center pb-2 text-slate-400 sm:col-span-1"
                  aria-label="Remove Time Freeze duration"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
                <p className="text-xs text-slate-500 sm:col-span-12">
                  {plan.days} days · {money(plan.priceUsd)} USD · study any time during this paid period
                </p>
              </div>
            ))}
            {draft.timeFreezePlans.length === 0 && (
              <p className="rounded-2xl bg-[#F6FDE8] px-4 py-3 text-sm font-bold text-slate-700">
                No Time Freeze durations yet. Add a time period and price.
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() =>
              setDraft({
                ...draft,
                timeFreezePlans: [
                  ...draft.timeFreezePlans,
                  {
                    id: `freeze-${Date.now()}`,
                    label: '30 days Time Freeze',
                    months: 1,
                    days: 30,
                    priceUsd: 0,
                    active: true,
                  },
                ],
              })
            }
            className="inline-flex items-center gap-2 text-sm font-extrabold"
          >
            <Plus className="h-4 w-4" />
            Add Time Freeze duration
          </button>
        </div>
      )}

      {draft && selectedCourseType === 'GUIDER_MILI' && (
        <div className="space-y-4 rounded-[28px] bg-white p-5 shadow-md shadow-black/5">
          <div>
            <h2 className="text-xl font-black">Guider mili</h2>
            <p className="mt-1 text-sm text-slate-500">
              Set the paid durations, then build the day-by-day guide for the duration the student buys.
              Split the course by level and questions, and add theory days, free days, reminder exams, full
              exams, or any other item already in the system. Prices are in USD.
            </p>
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
                  setDraft({
                    ...draft,
                    studyDaysPerWeek: Math.max(1, Math.min(7, Number(event.target.value) || 1)),
                  })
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
              <div key={plan.id} className="grid gap-3 rounded-2xl border border-slate-100 p-3 sm:grid-cols-12">
                <FieldLabel label="Duration name" className="sm:col-span-3">
                  <input
                    value={plan.label}
                    aria-label="Duration name"
                    onChange={(event) => updatePlan(plan.id, { label: event.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
                  />
                </FieldLabel>
                <FieldLabel label="Pace" className="sm:col-span-2">
                  <select
                    value={plan.pace}
                    aria-label="Pace"
                    onChange={(event) => updatePlan(plan.id, { pace: event.target.value as Pace })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
                  >
                    {PACES.map((pace) => (
                      <option key={pace.id} value={pace.id}>
                        {pace.label}
                      </option>
                    ))}
                  </select>
                </FieldLabel>
                <FieldLabel label="Duration (months)" className="sm:col-span-2">
                  <input
                    type="number"
                    min={1}
                    value={plan.months}
                    onChange={(event) => updatePlan(plan.id, { months: Math.max(1, Number(event.target.value) || 1) })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
                    aria-label="Duration in months"
                  />
                </FieldLabel>
                <FieldLabel label="Price" className="sm:col-span-2">
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={plan.priceUsd}
                    onChange={(event) => updatePlan(plan.id, { priceUsd: Math.max(0, Number(event.target.value) || 0) })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
                    aria-label="Price"
                  />
                </FieldLabel>
                <FieldLabel label="Currency" className="sm:col-span-2">
                  <input
                    value="USD"
                    readOnly
                    aria-label="Currency"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold"
                  />
                </FieldLabel>
                <label className="flex items-end gap-2 pb-2 text-xs font-extrabold sm:col-span-2">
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
                    setDraft({
                      ...draft,
                      plans: draft.plans.filter((item) => item.id !== plan.id),
                      guiderSchedules: draft.guiderSchedules.filter((schedule) => schedule.planId !== plan.id),
                    })
                  }
                  className="inline-flex items-end justify-center pb-2 text-slate-400 sm:col-span-1"
                  aria-label="Remove duration"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
                <p className="text-xs text-slate-500 sm:col-span-12">
                  {plan.months} months · {money(plan.priceUsd)} USD ·{' '}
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
            Add Guider mili duration
          </button>

          <div className="rounded-2xl bg-[#F6FDE8] p-4">
            <h3 className="text-sm font-extrabold">Guide for the selected duration</h3>
            <label className="mt-3 block text-xs font-bold text-slate-700">
              Duration
              <select
                value={selectedGuiderPlanId}
                onChange={(event) => setSelectedGuiderPlanId(event.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold"
              >
                {draft.plans.map((plan) => (
                  <option key={plan.id} value={plan.id}>
                    {plan.label} · {plan.months} months
                  </option>
                ))}
              </select>
            </label>
            <div className="mt-4 space-y-3">
              {(currentSchedule?.items ?? []).map((item) => (
                <div key={item.id} className="grid gap-3 rounded-2xl bg-white p-3 sm:grid-cols-12">
                  <FieldLabel label="Day" className="sm:col-span-2">
                    <input
                      type="number"
                      min={1}
                      max={maxGuideDay}
                      value={item.day}
                      aria-label="Day"
                      onChange={(event) =>
                        updateGuideItem(item.id, {
                          day: Math.max(1, Math.min(maxGuideDay, Number(event.target.value) || 1)),
                        })
                      }
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
                    />
                  </FieldLabel>
                  <FieldLabel label="Item type" className="sm:col-span-3">
                    <select
                      value={item.kind}
                      aria-label="Guide item type"
                      onChange={(event) => {
                        const kind = event.target.value as GuiderItemKind;
                        if (kind === 'LEVEL' && item.levelNumber) {
                          const level = levelsForCourse.find((entry) => entry.levelNumber === item.levelNumber);
                          const questionIds = (level?.questions ?? []).map((question, index) =>
                            questionKey(question, index),
                          );
                          updateGuideItem(item.id, {
                            kind,
                            questionIds,
                            questionId: questionIds[0],
                            title: level
                              ? `Full Level ${level.levelNumber}${level.levelTitle ? ` · ${level.levelTitle}` : ''}`
                              : 'Full level',
                          });
                          return;
                        }
                        updateGuideItem(item.id, { kind });
                      }}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
                    >
                      {GUIDER_KINDS.map((kind) => (
                        <option key={kind.id} value={kind.id}>
                          {kind.label}
                        </option>
                      ))}
                    </select>
                  </FieldLabel>
                  <FieldLabel label="Title" className="sm:col-span-6">
                    <input
                      value={item.title}
                      aria-label="Guide item title"
                      onChange={(event) => updateGuideItem(item.id, { title: event.target.value })}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
                    />
                  </FieldLabel>
                  <button
                    type="button"
                    onClick={() =>
                      setScheduleItems((currentSchedule?.items ?? []).filter((entry) => entry.id !== item.id))
                    }
                    className="inline-flex items-end justify-center pb-2 text-slate-400 sm:col-span-1"
                    aria-label="Remove guide item"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                  {(item.kind === 'LEVEL' ||
                    item.kind === 'QUESTIONS' ||
                    item.kind === 'REMINDER_EXAM' ||
                    item.kind === 'FULL_EXAM') && (
                    <FieldLabel label="Level" className="sm:col-span-4">
                      <select
                        value={item.levelNumber ?? ''}
                        aria-label="Level"
                        onChange={(event) => {
                          const levelNumber = Number(event.target.value) || undefined;
                          const level = levelsForCourse.find((entry) => entry.levelNumber === levelNumber);
                          const questions = level?.questions ?? [];
                          if (item.kind === 'LEVEL') {
                            const questionIds = questions.map((question, index) => questionKey(question, index));
                            updateGuideItem(item.id, {
                              levelNumber,
                              questionIds,
                              questionId: questionIds[0],
                              title: level
                                ? `Full Level ${level.levelNumber}${level.levelTitle ? ` · ${level.levelTitle}` : ''}`
                                : item.title,
                            });
                            return;
                          }
                          updateGuideItem(item.id, {
                            levelNumber,
                            questionIds: [],
                            questionId: undefined,
                            title:
                              item.kind === 'QUESTIONS'
                                ? `Level ${levelNumber ?? ''} questions`
                                : item.title || level?.levelTitle || `Level ${levelNumber ?? ''}`,
                          });
                        }}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
                      >
                        <option value="">Select level</option>
                        {levelsForCourse.map((level) => (
                          <option key={level.id} value={level.levelNumber}>
                            Level {level.levelNumber}
                            {level.levelTitle ? ` · ${level.levelTitle}` : ''}
                          </option>
                        ))}
                      </select>
                    </FieldLabel>
                  )}
                  {item.kind === 'LEVEL' && item.levelNumber && (
                    <div className="sm:col-span-8">
                      <p className="text-xs font-extrabold text-slate-600">Full level</p>
                      <label className="mt-1 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold">
                        <input type="checkbox" checked readOnly aria-label="Give full level" />
                        Give the full Level {item.levelNumber}
                      </label>
                      <p className="mt-1 text-xs font-semibold text-slate-500">
                        {(
                          levelsForCourse.find((entry) => entry.levelNumber === item.levelNumber)?.questions ?? []
                        ).length}{' '}
                        questions in this level are included.
                      </p>
                    </div>
                  )}
                  {item.kind === 'QUESTIONS' && (
                    <div className="sm:col-span-8">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-extrabold text-slate-600">Questions</p>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            className="text-xs font-extrabold"
                            onClick={() => {
                              const level = levelsForCourse.find((entry) => entry.levelNumber === item.levelNumber);
                              const questionIds = (level?.questions ?? []).map((question, index) =>
                                questionKey(question, index),
                              );
                              updateGuideItem(item.id, {
                                questionIds,
                                questionId: questionIds[0],
                                title: `Level ${item.levelNumber ?? ''} · ${questionIds.length} questions`,
                              });
                            }}
                          >
                            Select all
                          </button>
                          <button
                            type="button"
                            className="text-xs font-extrabold text-slate-500"
                            onClick={() =>
                              updateGuideItem(item.id, {
                                questionIds: [],
                                questionId: undefined,
                                title: `Level ${item.levelNumber ?? ''} questions`,
                              })
                            }
                          >
                            Clear
                          </button>
                        </div>
                      </div>
                      <div className="mt-1 max-h-56 space-y-1 overflow-y-auto rounded-xl border border-slate-200 p-2">
                        {(
                          levelsForCourse.find((entry) => entry.levelNumber === item.levelNumber)?.questions ?? []
                        ).map((question, index) => {
                          const questionId = questionKey(question, index);
                          const checked = selectedQuestionIds(item).includes(questionId);
                          return (
                            <label
                              key={questionId}
                              className="flex items-start gap-2 rounded-lg px-2 py-1 text-xs font-semibold text-slate-700"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                aria-label={`Question ${index + 1}`}
                                onChange={() => {
                                  const current = selectedQuestionIds(item);
                                  const next = checked
                                    ? current.filter((id) => id !== questionId)
                                    : [...current, questionId];
                                  updateGuideItem(item.id, {
                                    questionIds: next,
                                    questionId: next[0],
                                    title:
                                      next.length === 0
                                        ? `Level ${item.levelNumber ?? ''} questions`
                                        : next.length === 1
                                          ? question.prompt || `Question ${index + 1}`
                                          : `Level ${item.levelNumber ?? ''} · ${next.length} questions`,
                                  });
                                }}
                              />
                              <span>
                                Q{index + 1}
                                {question.prompt ? ` · ${question.prompt}` : ''}
                              </span>
                            </label>
                          );
                        })}
                        {!item.levelNumber && (
                          <p className="px-2 py-1 text-xs font-semibold text-slate-500">Select a level first.</p>
                        )}
                      </div>
                      <p className="mt-1 text-xs font-semibold text-slate-500">
                        {selectedQuestionIds(item).length} question
                        {selectedQuestionIds(item).length === 1 ? '' : 's'} selected
                      </p>
                    </div>
                  )}
                  {item.kind === 'THEORY_DOCUMENT' && (
                    <FieldLabel label="Theory document" className="sm:col-span-12">
                      <select
                        value={item.refId ?? ''}
                        aria-label="Theory document"
                        onChange={(event) => {
                          const refId = event.target.value;
                          const theory = theoriesForCourse.find((entry) => entry.id === refId);
                          updateGuideItem(item.id, { refId, title: theory?.title || item.title });
                        }}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
                      >
                        <option value="">Select theory document</option>
                        {theoriesForCourse.map((theory) => (
                          <option key={theory.id} value={theory.id}>
                            {theory.title || theory.id}
                          </option>
                        ))}
                      </select>
                    </FieldLabel>
                  )}
                  {item.kind === 'ALPHABET' && (
                    <FieldLabel label="Alphabet practice" className="sm:col-span-12">
                      <select
                        value={item.refId ?? ''}
                        aria-label="Alphabet practice"
                        onChange={(event) => {
                          const refId = event.target.value;
                          const row = alphabets.find((entry) => entry.id === refId);
                          updateGuideItem(item.id, { refId, title: row?.title || row?.name || item.title });
                        }}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
                      >
                        <option value="">Select alphabet practice</option>
                        {alphabets.map((row) => (
                          <option key={row.id} value={row.id}>
                            {row.title || row.name || row.id}
                          </option>
                        ))}
                      </select>
                    </FieldLabel>
                  )}
                  {item.kind === 'READING' && (
                    <FieldLabel label="Reading practice" className="sm:col-span-12">
                      <select
                        value={item.refId ?? ''}
                        aria-label="Reading practice"
                        onChange={(event) => {
                          const refId = event.target.value;
                          const row = readings.find((entry) => entry.id === refId);
                          updateGuideItem(item.id, { refId, title: row?.title || row?.name || item.title });
                        }}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
                      >
                        <option value="">Select reading practice</option>
                        {readings.map((row) => (
                          <option key={row.id} value={row.id}>
                            {row.title || row.name || row.id}
                          </option>
                        ))}
                      </select>
                    </FieldLabel>
                  )}
                  {item.kind === 'GAME' && (
                    <FieldLabel label="Game" className="sm:col-span-12">
                      <select
                        value={item.refId ?? ''}
                        aria-label="Game"
                        onChange={(event) => {
                          const refId = event.target.value;
                          const row = games.find((entry) => entry.id === refId);
                          updateGuideItem(item.id, { refId, title: row?.title || row?.name || item.title });
                        }}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
                      >
                        <option value="">Select game</option>
                        {games.map((row) => (
                          <option key={row.id} value={row.id}>
                            {row.title || row.name || row.id}
                          </option>
                        ))}
                      </select>
                    </FieldLabel>
                  )}
                  {item.kind === 'LEARNING_PATH' && (
                    <FieldLabel label="Learning path" className="sm:col-span-12">
                      <select
                        value={item.refId ?? ''}
                        aria-label="Learning path"
                        onChange={(event) => {
                          const refId = event.target.value;
                          const row = pathsForCourse.find((entry) => entry.id === refId);
                          updateGuideItem(item.id, { refId, title: row?.title || row?.name || item.title });
                        }}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
                      >
                        <option value="">Select learning path</option>
                        {pathsForCourse.map((row) => (
                          <option key={row.id} value={row.id}>
                            {row.title || row.name || row.id}
                          </option>
                        ))}
                      </select>
                    </FieldLabel>
                  )}
                  <FieldLabel label="Notes" className="sm:col-span-12">
                    <input
                      value={item.notes ?? ''}
                      aria-label="Guide notes"
                      placeholder="Notes for this day"
                      onChange={(event) => updateGuideItem(item.id, { notes: event.target.value })}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
                    />
                  </FieldLabel>
                </div>
              ))}
              {(currentSchedule?.items ?? []).length === 0 && (
                <p className="text-sm font-bold text-slate-600">
                  No guide days yet. Add levels, questions, theory days, free days, and exams for this duration.
                </p>
              )}
            </div>
            <button
              type="button"
              disabled={!selectedGuiderPlanId}
              onClick={() => {
                const nextDay = (currentSchedule?.items ?? []).reduce((max, item) => Math.max(max, item.day), 0) + 1;
                setScheduleItems([
                  ...(currentSchedule?.items ?? []),
                  {
                    id: `guide-${Date.now()}`,
                    day: Math.min(maxGuideDay, nextDay),
                    kind: 'LEVEL',
                    title: 'Full level',
                  },
                ]);
              }}
              className="mt-4 inline-flex items-center gap-2 text-sm font-extrabold disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              Add guide item
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
