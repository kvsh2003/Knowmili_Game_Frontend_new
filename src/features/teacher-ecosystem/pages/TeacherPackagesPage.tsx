import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock3,
  GraduationCap,
  Layers,
  Package,
  Plus,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { env } from '@/config/env';
import { useAuthStore } from '@/stores/auth.store';
import { ecoFetch } from '../api/ecosystemClient';
import { PAYOUT_CURRENCY_LABELS, payoutCurrenciesForCountries } from '../countryRateCurrency';
import {
  ConfirmDialog,
  EmptyStateCard,
  StatusBadge,
  formatMoney,
  useEcosystemToast,
} from '../components/EcosystemUiPrimitives';
import {
  discountLabel,
  formatPackageHoursSummary,
  teachingPackageQuote,
  type TeachingPackageDiscountType,
} from '../teachingPackagePrice';

type PackageStatus = 'DRAFT' | 'PUBLISHED' | 'UNPUBLISHED';
type HireKind = 'HOUR_HIRE' | 'DAY_HIRE' | 'LEVEL_HIRE' | 'MONTH_HIRE' | 'FULL_COURSE_HIRE';

type TeachingPackage = {
  id: string;
  name: string;
  description: string;
  packageType: string;
  courseId: string;
  courseTitle: string;
  levelNumber?: number;
  levelTitle?: string;
  price: number;
  listPrice?: number;
  salePrice?: number;
  discountEnabled?: boolean;
  discountType?: TeachingPackageDiscountType;
  discountValue?: number;
  currency: string;
  durationDays: number;
  liveClassesCount: number;
  classDurationMinutes: number;
  hourlyRate?: number;
  hoursPerDay?: number;
  daysPerWeek?: number;
  weeksPerMonth?: number;
  teachingDaysCount?: number;
  totalHours?: number;
  assignmentsCount: number;
  messagingSupport: boolean;
  progressReviewFrequency: string;
  mockExamAccess: boolean;
  maxStudents: number;
  cancellationPolicy: string;
  autoRenewEligible: boolean;
  features: string[];
  status: PackageStatus;
};

type TeacherCourseOption = {
  courseId: string;
  title: string;
};

type CourseLevelOption = {
  levelNumber: number;
  levelTitle: string;
};

type LevelRate = {
  key: string;
  packageId?: string;
  levelNumber: number;
  levelTitle: string;
  days: number;
  hoursPerDay: number;
  totalHours: number;
  price: number;
  discountEnabled: boolean;
  discountType: TeachingPackageDiscountType;
  discountValue: number;
};

type HireForm = {
  courseId: string;
  currency: string;
  status: PackageStatus;
  hourEnabled: boolean;
  hourPrice: number;
  hourDiscountEnabled: boolean;
  hourDiscountType: TeachingPackageDiscountType;
  hourDiscountValue: number;
  dayEnabled: boolean;
  dayHours: number;
  dayPrice: number;
  dayDiscountEnabled: boolean;
  dayDiscountType: TeachingPackageDiscountType;
  dayDiscountValue: number;
  monthEnabled: boolean;
  monthWeeks: number;
  monthDaysPerWeek: number;
  monthTeachingDays: number;
  monthHoursPerDay: number;
  monthTotalHours: number;
  monthPrice: number;
  monthDiscountEnabled: boolean;
  monthDiscountType: TeachingPackageDiscountType;
  monthDiscountValue: number;
  fullEnabled: boolean;
  fullTotalHours: number;
  fullPrice: number;
  fullDiscountEnabled: boolean;
  fullDiscountType: TeachingPackageDiscountType;
  fullDiscountValue: number;
  levels: LevelRate[];
};

function roundHrs(value: number): number {
  return Math.round(Math.max(0.25, value) * 100) / 100;
}

function discountFromPackage(pkg?: TeachingPackage) {
  return {
    discountEnabled: pkg?.discountEnabled === true,
    discountType: (pkg?.discountType === 'AMOUNT'
      ? 'AMOUNT'
      : 'PERCENT') as TeachingPackageDiscountType,
    discountValue: Number(pkg?.discountValue ?? 0),
  };
}

const HIRE_TYPES: HireKind[] = [
  'HOUR_HIRE',
  'DAY_HIRE',
  'LEVEL_HIRE',
  'MONTH_HIRE',
  'FULL_COURSE_HIRE',
];

const inputClass =
  'mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800';

function hireKind(pkg: TeachingPackage): HireKind | 'LEGACY' {
  if (HIRE_TYPES.includes(pkg.packageType as HireKind)) return pkg.packageType as HireKind;
  if (
    pkg.packageType === 'PAY_PER_CLASS' ||
    pkg.packageType === 'TRIAL_LESSON' ||
    pkg.durationDays === 1
  ) {
    return 'DAY_HIRE';
  }
  if (pkg.packageType === 'MONTHLY_GUIDANCE' || pkg.packageType === 'PRIVATE_SUBSCRIPTION') {
    return 'MONTH_HIRE';
  }
  if (pkg.packageType === 'FULL_EXAM_PREP') return 'FULL_COURSE_HIRE';
  return 'LEGACY';
}

function hireLabel(pkg: TeachingPackage) {
  const kind = hireKind(pkg);
  if (kind === 'HOUR_HIRE') return 'One hour (1 hr)';
  if (kind === 'DAY_HIRE') return 'One day';
  if (kind === 'LEVEL_HIRE') {
    const level = pkg.levelTitle || (pkg.levelNumber ? `Level ${pkg.levelNumber}` : 'Level');
    return `${level} · ${pkg.durationDays} day${pkg.durationDays === 1 ? '' : 's'}`;
  }
  if (kind === 'MONTH_HIRE') return 'One month';
  if (kind === 'FULL_COURSE_HIRE') return 'Full course';
  return pkg.packageType.replace(/_/g, ' ');
}

function roundCurrencyAmount(amount: number, currency: string): number {
  const code = currency.toUpperCase();
  if (code === 'JPY' || code === 'KRW') return Math.round(amount);
  return Math.round(amount * 100) / 100;
}

function emptyLevel(levels: CourseLevelOption[]): LevelRate {
  const first = levels[0];
  return {
    key: `level-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    levelNumber: first?.levelNumber ?? 1,
    levelTitle: first?.levelTitle || `Level ${first?.levelNumber ?? 1}`,
    days: 3,
    hoursPerDay: 2,
    totalHours: 6,
    price: 0,
    discountEnabled: false,
    discountType: 'PERCENT',
    discountValue: 0,
  };
}

function emptyForm(courseId: string, currency: string, status: PackageStatus): HireForm {
  return {
    courseId,
    currency,
    status,
    hourEnabled: true,
    hourPrice: 0,
    hourDiscountEnabled: false,
    hourDiscountType: 'PERCENT',
    hourDiscountValue: 0,
    dayEnabled: true,
    dayHours: 2,
    dayPrice: 0,
    dayDiscountEnabled: false,
    dayDiscountType: 'PERCENT',
    dayDiscountValue: 0,
    monthEnabled: true,
    monthWeeks: 4,
    monthDaysPerWeek: 2,
    monthTeachingDays: 8,
    monthHoursPerDay: 2,
    monthTotalHours: 16,
    monthPrice: 0,
    monthDiscountEnabled: false,
    monthDiscountType: 'PERCENT',
    monthDiscountValue: 0,
    fullEnabled: true,
    fullTotalHours: 0,
    fullPrice: 0,
    fullDiscountEnabled: false,
    fullDiscountType: 'PERCENT',
    fullDiscountValue: 0,
    levels: [],
  };
}

export function TeacherPackagesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { pushToast } = useEcosystemToast();
  const teacherId = useAuthStore((s) => s.user?.id);

  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'ALL' | PackageStatus>('ALL');
  const [courseFilter, setCourseFilter] = useState('ALL');
  const [form, setForm] = useState<HireForm>(emptyForm('', 'JPY', 'DRAFT'));
  const [saving, setSaving] = useState(false);

  const { data: profileBundle } = useQuery({
    queryKey: ['eco-teacher-profile'],
    queryFn: () =>
      ecoFetch<{
        profile: {
          isVerified: boolean;
          verificationStatus: string;
          pricingCurrency?: string;
          hourlyRate?: number;
          teachingCountryCodes?: string[];
        };
      }>('/teacher-ecosystem/teacher/profile'),
  });

  const {
    data: pkgData,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['eco-teacher-packages'],
    queryFn: () => ecoFetch<{ packages: TeachingPackage[] }>('/teacher-ecosystem/teacher/packages'),
  });

  const { data: courseData } = useQuery({
    queryKey: ['eco-teacher-courses', teacherId],
    queryFn: () =>
      ecoFetch<{
        services: Array<{ courseId: string; courseTitle: string; isActive: boolean }>;
        enabledCourses?: Array<{ courseId: string; title: string }>;
        teachingCountryCodes?: string[];
      }>('/teacher-ecosystem/teacher/courses'),
  });

  const { data: catalog } = useQuery({
    queryKey: ['eco-teacher-teaching-catalog', teacherId],
    queryFn: () =>
      ecoFetch<{
        teachingCountryCodes?: string[];
        countries?: Array<{ code: string; currency?: string }>;
      }>('/teacher-ecosystem/teacher/teaching-catalog'),
  });

  const { data: examLevels = [] } = useQuery({
    queryKey: ['catalog-exam-levels-for-packages'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/exam-levels`, {
        cache: 'no-store',
      });
      if (!res.ok)
        return [] as Array<{ subCategoryId: string; levelNumber: number; levelTitle: string }>;
      return (await res.json()) as Array<{
        subCategoryId: string;
        levelNumber: number;
        levelTitle: string;
      }>;
    },
  });

  const profile = profileBundle?.profile;
  const isVerified = profile?.isVerified === true && profile?.verificationStatus === 'APPROVED';
  const teachingCourses: TeacherCourseOption[] = (courseData?.services ?? [])
    .filter((service) => service.isActive !== false)
    .map((service) => ({ courseId: service.courseId, title: service.courseTitle }));
  const realCourseIds = new Set(
    (courseData?.enabledCourses ?? teachingCourses).map((course) => course.courseId),
  );

  const countryCodes =
    (courseData?.teachingCountryCodes?.length
      ? courseData.teachingCountryCodes
      : catalog?.teachingCountryCodes) ??
    profile?.teachingCountryCodes ??
    [];
  const currencyOptions = useMemo(() => {
    const options = payoutCurrenciesForCountries(countryCodes);
    const saved = String(profile?.pricingCurrency ?? form.currency ?? '').toUpperCase();
    if (saved && !options.includes(saved)) options.unshift(saved);
    return options;
  }, [countryCodes, profile?.pricingCurrency, form.currency]);

  const defaultCurrency = currencyOptions[0] ?? 'USD';
  const packages = (pkgData?.packages ?? []).filter(
    (pkg) => realCourseIds.size === 0 || realCourseIds.has(pkg.courseId),
  );
  const filteredPackages = packages.filter((pkg) => {
    if (statusFilter !== 'ALL' && pkg.status !== statusFilter) return false;
    if (courseFilter !== 'ALL' && pkg.courseId !== courseFilter) return false;
    return true;
  });
  const publishedCount = packages.filter((pkg) => pkg.status === 'PUBLISHED').length;
  const draftCount = packages.filter((pkg) => pkg.status === 'DRAFT').length;

  const courseLevels = useMemo(() => {
    const rows = examLevels
      .filter((level) => level.subCategoryId === form.courseId)
      .map((level) => ({
        levelNumber: Number(level.levelNumber || 1),
        levelTitle: level.levelTitle || `Level ${level.levelNumber || 1}`,
      }));
    const unique = new Map<number, CourseLevelOption>();
    for (const row of rows) unique.set(row.levelNumber, row);
    return [...unique.values()].sort((a, b) => a.levelNumber - b.levelNumber);
  }, [examLevels, form.courseId]);

  const loadCourseIntoForm = (courseId: string) => {
    const coursePackages = packages.filter((pkg) => pkg.courseId === courseId);
    const hour = coursePackages.find((pkg) => hireKind(pkg) === 'HOUR_HIRE');
    const day = coursePackages.find((pkg) => hireKind(pkg) === 'DAY_HIRE');
    const month = coursePackages.find((pkg) => hireKind(pkg) === 'MONTH_HIRE');
    const full = coursePackages.find((pkg) => hireKind(pkg) === 'FULL_COURSE_HIRE');
    const levels = coursePackages
      .filter((pkg) => hireKind(pkg) === 'LEVEL_HIRE' || pkg.packageType === 'LEVEL_HIRE')
      .map((pkg) => {
        const days = Math.max(1, Math.min(7, Number(pkg.durationDays || 3)));
        const hpd = Number(pkg.hoursPerDay || day?.hoursPerDay || 2);
        const tot = roundHrs(days * hpd);
        return {
          key: pkg.id,
          packageId: pkg.id,
          levelNumber: Number(pkg.levelNumber || 1),
          levelTitle: pkg.levelTitle || `Level ${pkg.levelNumber || 1}`,
          days,
          hoursPerDay: roundHrs(hpd),
          totalHours: tot,
          price: Number(pkg.price || 0),
          ...discountFromPackage(pkg),
        };
      });

    const hourDiscount = discountFromPackage(hour);
    const dayDiscount = discountFromPackage(day);
    const monthDiscount = discountFromPackage(month);
    const fullDiscount = discountFromPackage(full);

    const mWeeks = Math.max(1, Number(month?.weeksPerMonth || 4));
    const mDaysPerWk = Math.max(1, Number(month?.daysPerWeek || 2));
    const mTeachDays = Math.max(1, Number(month?.teachingDaysCount || mWeeks * mDaysPerWk));
    const mHrsPerDay = roundHrs(Number(month?.hoursPerDay || 2));
    const mTotalHrs =
      Number(month?.totalHours || 0) > 0
        ? roundHrs(Number(month?.totalHours))
        : roundHrs(mTeachDays * mHrsPerDay);

    const dayHours = roundHrs(Number(day?.hoursPerDay || day?.totalHours || 2));
    const fallbackHourly = Number(
      hour?.price ?? day?.hourlyRate ?? month?.hourlyRate ?? profile?.hourlyRate ?? 0,
    );

    setForm({
      courseId,
      currency: String(
        hour?.currency || day?.currency || month?.currency || full?.currency || defaultCurrency,
      ).toUpperCase(),
      status: (hour?.status ||
        day?.status ||
        month?.status ||
        full?.status ||
        (isVerified ? 'PUBLISHED' : 'DRAFT')) as PackageStatus,
      hourEnabled: Boolean(hour) || coursePackages.length === 0,
      hourPrice: Number(hour?.price ?? fallbackHourly),
      hourDiscountEnabled: hourDiscount.discountEnabled,
      hourDiscountType: hourDiscount.discountType,
      hourDiscountValue: hourDiscount.discountValue,
      dayEnabled: Boolean(day) || coursePackages.length === 0,
      dayHours,
      dayPrice: Number(day?.price ?? 0),
      dayDiscountEnabled: dayDiscount.discountEnabled,
      dayDiscountType: dayDiscount.discountType,
      dayDiscountValue: dayDiscount.discountValue,
      monthEnabled: Boolean(month) || coursePackages.length === 0,
      monthWeeks: mWeeks,
      monthDaysPerWeek: mDaysPerWk,
      monthTeachingDays: mTeachDays,
      monthHoursPerDay: mHrsPerDay,
      monthTotalHours: mTotalHrs,
      monthPrice: Number(month?.price ?? 0),
      monthDiscountEnabled: monthDiscount.discountEnabled,
      monthDiscountType: monthDiscount.discountType,
      monthDiscountValue: monthDiscount.discountValue,
      fullEnabled: Boolean(full) || coursePackages.length === 0,
      fullTotalHours: Number(full?.totalHours ?? 0),
      fullPrice: Number(full?.price ?? 0),
      fullDiscountEnabled: fullDiscount.discountEnabled,
      fullDiscountType: fullDiscount.discountType,
      fullDiscountValue: fullDiscount.discountValue,
      levels,
    });
  };

  useEffect(() => {
    if (!form.courseId && teachingCourses[0]?.courseId) {
      loadCourseIntoForm(teachingCourses[0].courseId);
    }
    // Load the first teaching course once courses and packages are ready.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teachingCourses[0]?.courseId, packages.length, defaultCurrency]);

  useEffect(() => {
    if (searchParams.get('create') === '1') {
      const next = new URLSearchParams(searchParams);
      next.delete('create');
      setSearchParams(next, { replace: true });
      document.getElementById('teaching-package-form')?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [searchParams, setSearchParams]);

  const packageBody = (source: {
    name: string;
    description: string;
    packageType: HireKind;
    price: number;
    durationDays: number;
    liveClassesCount: number;
    classDurationMinutes: number;
    hourlyRate?: number;
    hoursPerDay?: number;
    daysPerWeek?: number;
    weeksPerMonth?: number;
    teachingDaysCount?: number;
    totalHours?: number;
    levelNumber?: number;
    levelTitle?: string;
    features: string[];
    discountEnabled: boolean;
    discountType: TeachingPackageDiscountType;
    discountValue: number;
  }) => ({
    name: source.name,
    description: source.description,
    packageType: source.packageType,
    courseId: form.courseId,
    price: Number(source.price) || 0,
    discountEnabled: source.discountEnabled,
    discountType: source.discountType,
    discountValue: Number(source.discountValue) || 0,
    currency: form.currency,
    durationDays: source.durationDays,
    liveClassesCount: Math.max(0, Math.min(365, Math.round(source.liveClassesCount))),
    classDurationMinutes: Math.max(15, Math.min(1440, Math.round(source.classDurationMinutes))),
    ...(source.hourlyRate && source.hourlyRate > 0 ? { hourlyRate: source.hourlyRate } : {}),
    ...(source.hoursPerDay && source.hoursPerDay > 0 ? { hoursPerDay: source.hoursPerDay } : {}),
    ...(source.daysPerWeek && source.daysPerWeek > 0 ? { daysPerWeek: source.daysPerWeek } : {}),
    ...(source.weeksPerMonth && source.weeksPerMonth > 0
      ? { weeksPerMonth: source.weeksPerMonth }
      : {}),
    ...(source.teachingDaysCount && source.teachingDaysCount > 0
      ? { teachingDaysCount: source.teachingDaysCount }
      : {}),
    ...(source.totalHours && source.totalHours > 0 ? { totalHours: source.totalHours } : {}),
    assignmentsCount: 0,
    messagingSupport: true,
    progressReviewFrequency: 'WEEKLY',
    mockExamAccess: source.packageType === 'FULL_COURSE_HIRE',
    maxStudents: 1,
    cancellationPolicy: 'Cancel up to 24 hours before scheduled sessions.',
    autoRenewEligible: source.packageType === 'MONTH_HIRE',
    status:
      !isVerified && Number(source.price) > 0 && form.status === 'PUBLISHED'
        ? 'DRAFT'
        : form.status,
    features: source.features,
    levelNumber: source.levelNumber,
    levelTitle: source.levelTitle,
  });

  const saveHire = async (
    existing: TeachingPackage | undefined,
    body: ReturnType<typeof packageBody>,
  ) => {
    return ecoFetch(
      existing
        ? `/teacher-ecosystem/teacher/packages/${existing.id}`
        : '/teacher-ecosystem/teacher/packages',
      {
        method: existing ? 'PUT' : 'POST',
        body: JSON.stringify(body),
      },
    );
  };

  const removeHire = async (existing?: TeachingPackage) => {
    if (!existing) return;
    await ecoFetch(`/teacher-ecosystem/teacher/packages/${existing.id}`, { method: 'DELETE' });
  };

  const handleSave = async () => {
    if (!form.courseId) return;
    const courseTitle =
      teachingCourses.find((course) => course.courseId === form.courseId)?.title ?? 'Course';
    const coursePackages = packages.filter((pkg) => pkg.courseId === form.courseId);
    const hourPkg = coursePackages.find((pkg) => hireKind(pkg) === 'HOUR_HIRE');
    const dayPkg = coursePackages.find((pkg) => hireKind(pkg) === 'DAY_HIRE');
    const monthPkg = coursePackages.find((pkg) => hireKind(pkg) === 'MONTH_HIRE');
    const fullPkg = coursePackages.find((pkg) => hireKind(pkg) === 'FULL_COURSE_HIRE');
    const levelPkgs = coursePackages.filter((pkg) => pkg.packageType === 'LEVEL_HIRE');

    if (
      !form.hourEnabled &&
      !form.dayEnabled &&
      !form.monthEnabled &&
      !form.fullEnabled &&
      form.levels.length === 0
    ) {
      pushToast({ title: 'Add at least one hire price', tone: 'error' });
      return;
    }
    if (form.dayEnabled && !(form.dayHours > 0)) {
      pushToast({ title: 'Enter how many hours are taught in the One day package', tone: 'error' });
      return;
    }
    if (
      form.monthEnabled &&
      (!(form.monthTeachingDays >= 1) ||
        !(form.monthHoursPerDay > 0) ||
        !(form.monthTotalHours > 0))
    ) {
      pushToast({
        title: 'Enter teaching days, hours per day, and total hours for One month',
        tone: 'error',
      });
      return;
    }
    const oneDayQuote =
      form.dayEnabled && form.dayPrice > 0
        ? teachingPackageQuote({
            price: form.dayPrice,
            currency: form.currency,
            discountEnabled: form.dayDiscountEnabled,
            discountType: form.dayDiscountType,
            discountValue: form.dayDiscountValue,
          })
        : null;
    const oneDayUnitPrice = oneDayQuote?.salePrice ?? 0;
    const oneDayUnitHours = form.dayEnabled && form.dayHours > 0 ? roundHrs(form.dayHours) : 2;

    if (form.levels.length > 0 && (!form.dayEnabled || !(oneDayUnitPrice > 0))) {
      pushToast({
        title: 'Enable and enter the One day price first — Course level hire uses One day rates',
        tone: 'error',
      });
      return;
    }
    if (form.levels.some((level) => !level.levelTitle.trim() || level.days < 1 || level.days > 7)) {
      pushToast({
        title: 'Each level needs a level name and 1 to 7 days (within one week)',
        tone: 'error',
      });
      return;
    }

    const baseHourlyRate = form.hourPrice > 0 ? form.hourPrice : undefined;

    setSaving(true);
    try {
      // 1. One Hour package
      if (form.hourEnabled) {
        await saveHire(
          hourPkg,
          packageBody({
            name: `${courseTitle} · 1 hour`,
            description: `1 hour live teaching session on ${courseTitle}.`,
            packageType: 'HOUR_HIRE',
            price: form.hourPrice,
            durationDays: 1,
            liveClassesCount: 1,
            classDurationMinutes: 60,
            hourlyRate: form.hourPrice,
            hoursPerDay: 1,
            teachingDaysCount: 1,
            totalHours: 1,
            discountEnabled: form.hourDiscountEnabled,
            discountType: form.hourDiscountType,
            discountValue: form.hourDiscountValue,
            features: ['1 hour live teaching session', 'Course messaging support'],
          }),
        );
      } else {
        await removeHire(hourPkg);
      }

      // 2. One Day package (with exact hours taught in that 1 day)
      if (form.dayEnabled) {
        const dayHrs = roundHrs(form.dayHours);
        await saveHire(
          dayPkg,
          packageBody({
            name: `${courseTitle} · One day (${dayHrs} hr${dayHrs === 1 ? '' : 's'})`,
            description: `One day hire (${dayHrs} teaching hour${dayHrs === 1 ? '' : 's'}) on ${courseTitle}.`,
            packageType: 'DAY_HIRE',
            price: form.dayPrice,
            durationDays: 1,
            liveClassesCount: 1,
            classDurationMinutes: Math.round(dayHrs * 60),
            hourlyRate: baseHourlyRate,
            hoursPerDay: dayHrs,
            teachingDaysCount: 1,
            totalHours: dayHrs,
            discountEnabled: form.dayDiscountEnabled,
            discountType: form.dayDiscountType,
            discountValue: form.dayDiscountValue,
            features: [
              `1 day hire · ${dayHrs} teaching hour${dayHrs === 1 ? '' : 's'}`,
              'Course messaging support',
            ],
          }),
        );
      } else {
        await removeHire(dayPkg);
      }

      // 3. One Month package (weeks, days/week, teaching days in month, hours/day, total hours)
      if (form.monthEnabled) {
        const mWeeks = Math.max(1, Math.min(6, Math.round(form.monthWeeks)));
        const mDaysPerWk = Math.max(1, Math.min(7, Math.round(form.monthDaysPerWeek)));
        const mDays = Math.max(1, Math.min(31, Math.round(form.monthTeachingDays)));
        const mHrsDay = roundHrs(form.monthHoursPerDay);
        const mTotal = roundHrs(form.monthTotalHours);
        await saveHire(
          monthPkg,
          packageBody({
            name: `${courseTitle} · One month (${mTotal} hrs)`,
            description: `One month hire on ${courseTitle}: ${mDays} teaching days (${mDaysPerWk} days/week × ${mWeeks} weeks), ${mHrsDay} hr${mHrsDay === 1 ? '' : 's'}/day, ${mTotal} total hours.`,
            packageType: 'MONTH_HIRE',
            price: form.monthPrice,
            durationDays: 30,
            liveClassesCount: mDays,
            classDurationMinutes: Math.round(mHrsDay * 60),
            hourlyRate: baseHourlyRate,
            weeksPerMonth: mWeeks,
            daysPerWeek: mDaysPerWk,
            teachingDaysCount: mDays,
            hoursPerDay: mHrsDay,
            totalHours: mTotal,
            discountEnabled: form.monthDiscountEnabled,
            discountType: form.monthDiscountType,
            discountValue: form.monthDiscountValue,
            features: [
              `${mDays} teaching days/month (${mDaysPerWk} days/week × ${mWeeks} weeks)`,
              `${mHrsDay} hr${mHrsDay === 1 ? '' : 's'}/day · ${mTotal} total hours`,
              'Weekly progress review & messaging support',
            ],
          }),
        );
      } else {
        await removeHire(monthPkg);
      }

      // 4. Full Course package
      if (form.fullEnabled) {
        const fullTot = form.fullTotalHours > 0 ? roundHrs(form.fullTotalHours) : undefined;
        await saveHire(
          fullPkg,
          packageBody({
            name: `${courseTitle} · Full course`,
            description: fullTot
              ? `Hire this teacher until ${courseTitle} is finished (${fullTot} total teaching hours).`
              : `Hire this teacher until ${courseTitle} is finished.`,
            packageType: 'FULL_COURSE_HIRE',
            price: form.fullPrice,
            durationDays: 365,
            liveClassesCount: 0,
            classDurationMinutes: 60,
            hourlyRate: baseHourlyRate,
            totalHours: fullTot,
            discountEnabled: form.fullDiscountEnabled,
            discountType: form.fullDiscountType,
            discountValue: form.fullDiscountValue,
            features: [
              ...(fullTot ? [`${fullTot} total teaching hours`] : []),
              'Support until the course is finished',
              'Mock exam access',
            ],
          }),
        );
      } else {
        await removeHire(fullPkg);
      }

      // 5. Course Level packages (days-only from One Day Individual rate, within 1 week: 1-7 days)
      const keptLevelIds = new Set<string>();
      for (const level of form.levels) {
        const existing =
          levelPkgs.find((pkg) => pkg.id === level.packageId) ||
          levelPkgs.find(
            (pkg) =>
              Number(pkg.levelNumber || 0) === level.levelNumber &&
              String(pkg.levelTitle || '') === level.levelTitle,
          );
        const lDays = Math.max(1, Math.min(7, Math.round(level.days)));
        const lHrsPerDay = oneDayUnitHours;
        const lTotalHrs = roundHrs(lDays * lHrsPerDay);
        const lPrice = roundCurrencyAmount(oneDayUnitPrice * lDays, form.currency);
        const levelDesc = `Hire this teacher for ${level.levelTitle} of ${courseTitle}: ${lDays} Individual (1-on-1) class day${lDays === 1 ? '' : 's'} within one week (${lHrsPerDay} hr${lHrsPerDay === 1 ? '' : 's'}/day · ${lTotalHrs} total hours).`;
        const levelFeatures = [
          `${level.levelTitle} · ${lDays} Individual (1-on-1) day${lDays === 1 ? '' : 's'} (same week)`,
          `${lHrsPerDay} hr${lHrsPerDay === 1 ? '' : 's'}/day · ${lTotalHrs} total hours`,
          'Course messaging support',
        ];

        const saved = (await saveHire(
          existing,
          packageBody({
            name: `${courseTitle} · ${level.levelTitle}`,
            description: levelDesc,
            packageType: 'LEVEL_HIRE',
            price: lPrice,
            durationDays: lDays,
            liveClassesCount: lDays,
            classDurationMinutes: Math.round(lHrsPerDay * 60),
            hourlyRate: baseHourlyRate,
            hoursPerDay: lHrsPerDay,
            teachingDaysCount: lDays,
            totalHours: lTotalHrs,
            levelNumber: level.levelNumber,
            levelTitle: level.levelTitle,
            discountEnabled: level.discountEnabled,
            discountType: level.discountType,
            discountValue: level.discountValue,
            features: levelFeatures,
          }),
        )) as { id?: string };
        if (existing?.id) keptLevelIds.add(existing.id);
        else if (saved?.id) keptLevelIds.add(saved.id);
      }
      for (const pkg of levelPkgs) {
        if (!keptLevelIds.has(pkg.id)) await removeHire(pkg);
      }

      await queryClient.invalidateQueries({ queryKey: ['eco-teacher-packages'] });
      await queryClient.invalidateQueries({ queryKey: ['eco-teacher-profile'] });
      pushToast({ title: 'Teaching prices & hours saved', tone: 'success' });
    } catch (err) {
      pushToast({
        title: 'Could not save teaching prices',
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const statusMutation = useMutation({
    mutationFn: (pkg: TeachingPackage) => {
      const nextStatus: PackageStatus = pkg.status === 'PUBLISHED' ? 'UNPUBLISHED' : 'PUBLISHED';
      return ecoFetch(`/teacher-ecosystem/teacher/packages/${pkg.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: pkg.name,
          description: pkg.description,
          packageType: pkg.packageType,
          courseId: pkg.courseId,
          price: pkg.price,
          discountEnabled: pkg.discountEnabled === true,
          discountType: pkg.discountType === 'AMOUNT' ? 'AMOUNT' : 'PERCENT',
          discountValue: Number(pkg.discountValue ?? 0),
          currency: pkg.currency,
          durationDays: pkg.durationDays,
          liveClassesCount: pkg.liveClassesCount,
          classDurationMinutes: pkg.classDurationMinutes,
          ...(pkg.hourlyRate ? { hourlyRate: pkg.hourlyRate } : {}),
          ...(pkg.hoursPerDay ? { hoursPerDay: pkg.hoursPerDay } : {}),
          ...(pkg.daysPerWeek ? { daysPerWeek: pkg.daysPerWeek } : {}),
          ...(pkg.weeksPerMonth ? { weeksPerMonth: pkg.weeksPerMonth } : {}),
          ...(pkg.teachingDaysCount ? { teachingDaysCount: pkg.teachingDaysCount } : {}),
          ...(pkg.totalHours ? { totalHours: pkg.totalHours } : {}),
          assignmentsCount: pkg.assignmentsCount,
          messagingSupport: pkg.messagingSupport,
          progressReviewFrequency: pkg.progressReviewFrequency || 'WEEKLY',
          mockExamAccess: pkg.mockExamAccess,
          maxStudents: pkg.maxStudents,
          cancellationPolicy: pkg.cancellationPolicy,
          autoRenewEligible: pkg.autoRenewEligible,
          features: pkg.features ?? [],
          status: nextStatus,
          levelNumber: pkg.levelNumber,
          levelTitle: pkg.levelTitle,
        }),
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-teacher-packages'] });
      pushToast({ title: 'Package status updated', tone: 'success' });
    },
    onError: (err: Error) => {
      pushToast({ title: 'Could not update package', description: err.message, tone: 'error' });
    },
  });

  const deletePkgMutation = useMutation({
    mutationFn: (id: string) =>
      ecoFetch(`/teacher-ecosystem/teacher/packages/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-teacher-packages'] });
      pushToast({ title: 'Package deleted', tone: 'info' });
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black">Teaching Packages</h1>
        <p className="text-xs text-slate-500">
          Choose a course you support, then set your 1-hour price and exact teaching hours & prices
          for one day, one month, course levels, or the full course.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="ts-tactile-card rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Total</p>
          <p className="mt-1 text-2xl font-black">{packages.length}</p>
        </div>
        <div className="ts-tactile-card rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Published</p>
          <p className="mt-1 text-2xl font-black">{publishedCount}</p>
        </div>
        <div className="ts-tactile-card rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Drafts</p>
          <p className="mt-1 text-2xl font-black">{draftCount}</p>
        </div>
      </div>

      {!isVerified && (
        <div className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          <ShieldAlert className="h-5 w-5 shrink-0 text-amber-600" />
          <span>
            Your teacher verification status is{' '}
            <strong>{profile?.verificationStatus ?? 'NOT_SUBMITTED'}</strong>. Paid packages can be
            saved as <strong>DRAFT</strong> and published once approved by Knowmili Administration.
          </span>
        </div>
      )}

      {teachingCourses.length === 0 ? (
        <EmptyStateCard
          title="Add a teaching course first"
          description="Teaching packages are created for the real courses you added in My Courses."
          actionLabel="Open My Courses"
          onAction={() => {
            window.location.assign(`/teacher/${teacherId}/courses`);
          }}
        />
      ) : (
        <section
          id="teaching-package-form"
          className="overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="border-b border-slate-100 bg-gradient-to-r from-[#11183C] to-[#1E293B] px-5 py-5 text-white sm:px-7">
            <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#ADFF2F]">
              Course hire prices & teaching hours
            </p>
            <h2 className="mt-1 text-xl font-black">Set how students can hire you</h2>
            <p className="mt-1 text-xs text-white/75">
              Set your 1-hour price, how many hours are included in 1 day, weekly/daily/total hours
              for 1 month, and exact hours per level.
            </p>
          </div>

          <div className="space-y-5 p-5 sm:p-7">
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block text-xs font-bold sm:col-span-1">
                Teaching course
                <select
                  value={form.courseId}
                  onChange={(e) => loadCourseIntoForm(e.target.value)}
                  className={inputClass}
                >
                  {teachingCourses.map((course) => (
                    <option key={course.courseId} value={course.courseId}>
                      {course.title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-bold">
                Currency
                <select
                  value={currencyOptions.includes(form.currency) ? form.currency : defaultCurrency}
                  onChange={(e) => setForm((prev) => ({ ...prev, currency: e.target.value }))}
                  className={inputClass}
                >
                  {currencyOptions.map((code) => (
                    <option key={code} value={code}>
                      {PAYOUT_CURRENCY_LABELS[code] ?? code}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-bold">
                Publication status
                <select
                  value={form.status}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, status: e.target.value as PackageStatus }))
                  }
                  className={inputClass}
                >
                  <option value="DRAFT">Draft</option>
                  <option value="PUBLISHED" disabled={!isVerified}>
                    Published {!isVerified ? '(Requires Verification)' : ''}
                  </option>
                  <option value="UNPUBLISHED">Unpublished</option>
                </select>
              </label>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {/* 1. One Hour Price Card */}
              <HirePriceCard
                icon={Clock3}
                title="1 Hour"
                subtitle="Charge for a single 1-hour live teaching session."
                enabled={form.hourEnabled}
                price={form.hourPrice}
                priceLabel={`1 Hour Price (${form.currency})`}
                currency={form.currency}
                discountEnabled={form.hourDiscountEnabled}
                discountType={form.hourDiscountType}
                discountValue={form.hourDiscountValue}
                onEnabled={(hourEnabled) => setForm((prev) => ({ ...prev, hourEnabled }))}
                onPrice={(hourPrice) => setForm((prev) => ({ ...prev, hourPrice }))}
                onDiscountEnabled={(hourDiscountEnabled) =>
                  setForm((prev) => ({ ...prev, hourDiscountEnabled }))
                }
                onDiscountType={(hourDiscountType) =>
                  setForm((prev) => ({ ...prev, hourDiscountType }))
                }
                onDiscountValue={(hourDiscountValue) =>
                  setForm((prev) => ({ ...prev, hourDiscountValue }))
                }
              >
                <div className="ts-tactile-card mt-3 rounded-2xl border border-emerald-200/80 bg-white/80 px-3 py-2 text-[11px] font-bold text-emerald-900 dark:border-slate-700 dark:bg-slate-900/50 dark:text-emerald-300">
                  Includes: 1 hour live teaching session
                </div>
              </HirePriceCard>

              {/* 2. One Day Price + Hours Taught in 1 Day */}
              <HirePriceCard
                icon={CalendarDays}
                title="One day"
                subtitle="Student hires you for 1 day — set how many hours that day covers."
                enabled={form.dayEnabled}
                price={form.dayPrice}
                priceLabel={`1 Day Price (${form.currency})`}
                currency={form.currency}
                suggestedFromHourly={
                  form.hourPrice > 0 && form.dayHours > 0
                    ? Math.round(form.hourPrice * form.dayHours * 100) / 100
                    : undefined
                }
                discountEnabled={form.dayDiscountEnabled}
                discountType={form.dayDiscountType}
                discountValue={form.dayDiscountValue}
                onEnabled={(dayEnabled) => setForm((prev) => ({ ...prev, dayEnabled }))}
                onPrice={(dayPrice) => setForm((prev) => ({ ...prev, dayPrice }))}
                onDiscountEnabled={(dayDiscountEnabled) =>
                  setForm((prev) => ({ ...prev, dayDiscountEnabled }))
                }
                onDiscountType={(dayDiscountType) =>
                  setForm((prev) => ({ ...prev, dayDiscountType }))
                }
                onDiscountValue={(dayDiscountValue) =>
                  setForm((prev) => ({ ...prev, dayDiscountValue }))
                }
              >
                <div className="mt-3">
                  <label className="block text-xs font-bold">
                    Hours taught for 1 day charge
                    <input
                      type="number"
                      min={0.5}
                      max={24}
                      step={0.5}
                      disabled={!form.dayEnabled}
                      value={form.dayHours}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          dayHours: Math.max(0.5, Number(e.target.value) || 0.5),
                        }))
                      }
                      className={inputClass}
                    />
                  </label>
                  <p className="mt-1.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
                    1 day · {form.dayHours} teaching hour{form.dayHours === 1 ? '' : 's'}
                  </p>
                </div>
              </HirePriceCard>

              {/* 3. One Month Price + Weeks, Days/Week, Days/Month, Hours/Day, Total Hours */}
              <HirePriceCard
                icon={CalendarDays}
                title="One month"
                subtitle="Set teaching weeks, days, daily hours, and total monthly hours."
                enabled={form.monthEnabled}
                price={form.monthPrice}
                priceLabel={`One Month Price (${form.currency})`}
                currency={form.currency}
                suggestedFromHourly={
                  form.hourPrice > 0 && form.monthTotalHours > 0
                    ? Math.round(form.hourPrice * form.monthTotalHours * 100) / 100
                    : undefined
                }
                discountEnabled={form.monthDiscountEnabled}
                discountType={form.monthDiscountType}
                discountValue={form.monthDiscountValue}
                onEnabled={(monthEnabled) => setForm((prev) => ({ ...prev, monthEnabled }))}
                onPrice={(monthPrice) => setForm((prev) => ({ ...prev, monthPrice }))}
                onDiscountEnabled={(monthDiscountEnabled) =>
                  setForm((prev) => ({ ...prev, monthDiscountEnabled }))
                }
                onDiscountType={(monthDiscountType) =>
                  setForm((prev) => ({ ...prev, monthDiscountType }))
                }
                onDiscountValue={(monthDiscountValue) =>
                  setForm((prev) => ({ ...prev, monthDiscountValue }))
                }
              >
                <div className="ts-tactile-card mt-3 space-y-2.5 rounded-2xl border border-slate-200/80 bg-white/80 p-3 dark:border-slate-700 dark:bg-slate-900/50">
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    <label className="block text-[11px] font-bold">
                      Weeks in month
                      <input
                        type="number"
                        min={1}
                        max={5}
                        disabled={!form.monthEnabled}
                        value={form.monthWeeks}
                        onChange={(e) => {
                          const weeks = Math.max(
                            1,
                            Math.min(5, Math.round(Number(e.target.value) || 1)),
                          );
                          setForm((prev) => {
                            const nextDays = weeks * prev.monthDaysPerWeek;
                            return {
                              ...prev,
                              monthWeeks: weeks,
                              monthTeachingDays: nextDays,
                              monthTotalHours: roundHrs(nextDays * prev.monthHoursPerDay),
                            };
                          });
                        }}
                        className={inputClass}
                      />
                    </label>
                    <label className="block text-[11px] font-bold">
                      Days / week
                      <input
                        type="number"
                        min={1}
                        max={7}
                        disabled={!form.monthEnabled}
                        value={form.monthDaysPerWeek}
                        onChange={(e) => {
                          const dpw = Math.max(
                            1,
                            Math.min(7, Math.round(Number(e.target.value) || 1)),
                          );
                          setForm((prev) => {
                            const nextDays = prev.monthWeeks * dpw;
                            return {
                              ...prev,
                              monthDaysPerWeek: dpw,
                              monthTeachingDays: nextDays,
                              monthTotalHours: roundHrs(nextDays * prev.monthHoursPerDay),
                            };
                          });
                        }}
                        className={inputClass}
                      />
                    </label>
                    <label className="col-span-2 block text-[11px] font-bold sm:col-span-1">
                      Days / month
                      <input
                        type="number"
                        min={1}
                        max={31}
                        disabled={!form.monthEnabled}
                        value={form.monthTeachingDays}
                        onChange={(e) => {
                          const days = Math.max(
                            1,
                            Math.min(31, Math.round(Number(e.target.value) || 1)),
                          );
                          setForm((prev) => ({
                            ...prev,
                            monthTeachingDays: days,
                            monthTotalHours: roundHrs(days * prev.monthHoursPerDay),
                          }));
                        }}
                        className={inputClass}
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="block text-[11px] font-bold">
                      Hours per day
                      <input
                        type="number"
                        min={0.5}
                        max={24}
                        step={0.5}
                        disabled={!form.monthEnabled}
                        value={form.monthHoursPerDay}
                        onChange={(e) => {
                          const hpd = Math.max(0.5, Number(e.target.value) || 0.5);
                          setForm((prev) => ({
                            ...prev,
                            monthHoursPerDay: hpd,
                            monthTotalHours: roundHrs(prev.monthTeachingDays * hpd),
                          }));
                        }}
                        className={inputClass}
                      />
                    </label>
                    <label className="block text-[11px] font-bold">
                      Total hours / month
                      <input
                        type="number"
                        min={0.5}
                        max={744}
                        step={0.5}
                        disabled={!form.monthEnabled}
                        value={form.monthTotalHours}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            monthTotalHours: Math.max(0.5, Number(e.target.value) || 0.5),
                          }))
                        }
                        className={inputClass}
                      />
                    </label>
                  </div>

                  <p className="text-[11px] font-extrabold text-emerald-800 dark:text-emerald-300">
                    {form.monthTeachingDays} days/month ({form.monthDaysPerWeek} days/wk ×{' '}
                    {form.monthWeeks} wks) · {form.monthHoursPerDay} hr
                    {form.monthHoursPerDay === 1 ? '' : 's'}/day = {form.monthTotalHours} total hrs
                  </p>
                </div>
              </HirePriceCard>

              {/* 4. Full Course Price */}
              <HirePriceCard
                icon={GraduationCap}
                title="Full course"
                subtitle="Student hires you until the entire course is finished."
                enabled={form.fullEnabled}
                price={form.fullPrice}
                priceLabel={`Full Course Price (${form.currency})`}
                currency={form.currency}
                suggestedFromHourly={
                  form.hourPrice > 0 && form.fullTotalHours > 0
                    ? Math.round(form.hourPrice * form.fullTotalHours * 100) / 100
                    : undefined
                }
                discountEnabled={form.fullDiscountEnabled}
                discountType={form.fullDiscountType}
                discountValue={form.fullDiscountValue}
                onEnabled={(fullEnabled) => setForm((prev) => ({ ...prev, fullEnabled }))}
                onPrice={(fullPrice) => setForm((prev) => ({ ...prev, fullPrice }))}
                onDiscountEnabled={(fullDiscountEnabled) =>
                  setForm((prev) => ({ ...prev, fullDiscountEnabled }))
                }
                onDiscountType={(fullDiscountType) =>
                  setForm((prev) => ({ ...prev, fullDiscountType }))
                }
                onDiscountValue={(fullDiscountValue) =>
                  setForm((prev) => ({ ...prev, fullDiscountValue }))
                }
              >
                <div className="mt-3">
                  <label className="block text-xs font-bold">
                    Estimated total hours (optional)
                    <input
                      type="number"
                      min={0}
                      max={2000}
                      step={0.5}
                      disabled={!form.fullEnabled}
                      value={form.fullTotalHours}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          fullTotalHours: Math.max(0, Number(e.target.value) || 0),
                        }))
                      }
                      className={inputClass}
                    />
                  </label>
                </div>
              </HirePriceCard>
            </div>

            {/* 5. Course Level Hire (Days only — derived from One Day Individual rate, within 1 week) */}
            <div className="rounded-3xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-700 dark:bg-slate-800/40">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="flex items-center gap-2 text-sm font-black">
                    <Layers className="h-4 w-4 text-[#1A73E8]" />
                    Course level hire
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Belongs to One day Individual (1-on-1) slots. Set only the number of teaching
                    days (1–7 days within the same week); price and hours calculate automatically
                    from your One day rate.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      levels: [...prev.levels, emptyLevel(courseLevels)],
                    }))
                  }
                  className="inline-flex items-center gap-1.5 rounded-full bg-black px-4 py-2 text-xs font-extrabold text-[#ADFF2F]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add level days
                </button>
              </div>

              {(!form.dayEnabled || !(form.dayPrice > 0)) && form.levels.length > 0 && (
                <p className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-900">
                  Enable and enter your One day price & hours above — Course level hire uses your
                  One day Individual rate × days.
                </p>
              )}

              {form.levels.length === 0 ? (
                <p className="mt-4 text-xs text-slate-500">No course level hire configured yet.</p>
              ) : (
                <div className="mt-4 space-y-3">
                  {form.levels.map((level, index) => {
                    const oneDayActiveQuote =
                      form.dayEnabled && form.dayPrice > 0
                        ? teachingPackageQuote({
                            price: form.dayPrice,
                            currency: form.currency,
                            discountEnabled: form.dayDiscountEnabled,
                            discountType: form.dayDiscountType,
                            discountValue: form.dayDiscountValue,
                          })
                        : null;
                    const unitDayPrice = oneDayActiveQuote?.salePrice ?? 0;
                    const unitDayHours =
                      form.dayEnabled && form.dayHours > 0 ? roundHrs(form.dayHours) : 2;
                    const autoLevelPrice =
                      unitDayPrice > 0
                        ? roundCurrencyAmount(unitDayPrice * level.days, form.currency)
                        : level.price;
                    const autoLevelHours = roundHrs(unitDayHours * level.days);

                    return (
                      <div
                        key={level.key}
                        className="ts-tactile-card space-y-3 rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-900"
                      >
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.2fr)_140px_minmax(0,1.6fr)_auto]">
                          <label className="block text-xs font-bold">
                            Level
                            {courseLevels.length > 0 ? (
                              <select
                                value={String(level.levelNumber)}
                                onChange={(e) => {
                                  const levelNumber = Number(e.target.value);
                                  const match = courseLevels.find(
                                    (item) => item.levelNumber === levelNumber,
                                  );
                                  setForm((prev) => ({
                                    ...prev,
                                    levels: prev.levels.map((row, rowIndex) =>
                                      rowIndex === index
                                        ? {
                                            ...row,
                                            levelNumber,
                                            levelTitle: match?.levelTitle || `Level ${levelNumber}`,
                                          }
                                        : row,
                                    ),
                                  }));
                                }}
                                className={inputClass}
                              >
                                {courseLevels.map((item) => (
                                  <option key={item.levelNumber} value={item.levelNumber}>
                                    {item.levelTitle}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <input
                                value={level.levelTitle}
                                onChange={(e) =>
                                  setForm((prev) => ({
                                    ...prev,
                                    levels: prev.levels.map((row, rowIndex) =>
                                      rowIndex === index
                                        ? { ...row, levelTitle: e.target.value }
                                        : row,
                                    ),
                                  }))
                                }
                                placeholder="Level 1"
                                className={inputClass}
                              />
                            )}
                          </label>

                          <label className="block text-xs font-bold">
                            Days (1–7, same week)
                            <input
                              type="number"
                              min={1}
                              max={7}
                              value={level.days}
                              onChange={(e) => {
                                const nextDays = Math.max(
                                  1,
                                  Math.min(7, Math.round(Number(e.target.value) || 1)),
                                );
                                setForm((prev) => ({
                                  ...prev,
                                  levels: prev.levels.map((row, rowIndex) =>
                                    rowIndex === index
                                      ? {
                                          ...row,
                                          days: nextDays,
                                          hoursPerDay: unitDayHours,
                                          totalHours: roundHrs(nextDays * unitDayHours),
                                        }
                                      : row,
                                  ),
                                }));
                              }}
                              className={inputClass}
                            />
                          </label>

                          <div className="flex flex-col justify-center rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 dark:border-emerald-800/50 dark:bg-emerald-950/30">
                            <span className="text-[10px] font-extrabold tracking-wide text-emerald-800 uppercase dark:text-emerald-300">
                              One day Individual rate × {level.days} day
                              {level.days === 1 ? '' : 's'}
                            </span>
                            <span className="mt-0.5 text-sm font-black text-slate-900 dark:text-white">
                              {formatMoney(autoLevelPrice, form.currency)}{' '}
                              <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                                ({autoLevelHours} hr{autoLevelHours === 1 ? '' : 's'} total ·{' '}
                                {unitDayHours} hr{unitDayHours === 1 ? '' : 's'}/day)
                              </span>
                            </span>
                          </div>

                          <div className="flex items-end">
                            <button
                              type="button"
                              onClick={() =>
                                setForm((prev) => ({
                                  ...prev,
                                  levels: prev.levels.filter((_, rowIndex) => rowIndex !== index),
                                }))
                              }
                              className="inline-flex h-10 items-center gap-1 rounded-xl border border-rose-200 px-3 text-xs font-bold text-rose-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Remove
                            </button>
                          </div>
                        </div>

                        <p className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
                          Student selects {level.days} Individual (1-on-1) class date
                          {level.days === 1 ? '' : 's'} within the same week on your calendar.
                        </p>

                        <DiscountFields
                          enabled={level.discountEnabled}
                          disabled={false}
                          price={autoLevelPrice}
                          currency={form.currency}
                          discountType={level.discountType}
                          discountValue={level.discountValue}
                          onEnabled={(discountEnabled) =>
                            setForm((prev) => ({
                              ...prev,
                              levels: prev.levels.map((row, rowIndex) =>
                                rowIndex === index ? { ...row, discountEnabled } : row,
                              ),
                            }))
                          }
                          onType={(discountType) =>
                            setForm((prev) => ({
                              ...prev,
                              levels: prev.levels.map((row, rowIndex) =>
                                rowIndex === index ? { ...row, discountType } : row,
                              ),
                            }))
                          }
                          onValue={(discountValue) =>
                            setForm((prev) => ({
                              ...prev,
                              levels: prev.levels.map((row, rowIndex) =>
                                rowIndex === index ? { ...row, discountValue } : row,
                              ),
                            }))
                          }
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                disabled={saving || !form.courseId}
                onClick={() => void handleSave()}
                className="rounded-full bg-black px-6 py-2.5 text-xs font-extrabold text-[#ADFF2F] disabled:opacity-40"
              >
                {saving ? 'Saving...' : 'Save hire prices'}
              </button>
            </div>
          </div>
        </section>
      )}

      {isLoading ? (
        <div className="ts-tactile-card h-48 animate-pulse rounded-3xl bg-white dark:bg-slate-900" />
      ) : isError ? (
        <div className="rounded-3xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
          <p>{error instanceof Error ? error.message : 'Could not load teaching packages.'}</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-3 rounded-full bg-black px-4 py-2 text-xs font-extrabold text-[#ADFF2F]"
          >
            Retry
          </button>
        </div>
      ) : packages.length === 0 ? (
        teachingCourses.length === 0 ? null : (
          <EmptyStateCard
            title="No hire prices saved yet"
            description="Save a 1-hour, 1-day, level, 1-month, or full-course price for the course you selected above."
          />
        )
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {(['ALL', 'PUBLISHED', 'DRAFT', 'UNPUBLISHED'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold ${
                  statusFilter === status
                    ? 'bg-black text-[#ADFF2F]'
                    : 'border border-slate-200 bg-white text-slate-600'
                }`}
              >
                {status.replace(/_/g, ' ')}
              </button>
            ))}
            <select
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
              className="h-8 rounded-full border border-slate-200 bg-white px-3 text-xs font-bold"
            >
              <option value="ALL">All courses</option>
              {teachingCourses.map((course) => (
                <option key={course.courseId} value={course.courseId}>
                  {course.title}
                </option>
              ))}
            </select>
          </div>

          {filteredPackages.length === 0 ? (
            <EmptyStateCard
              title="No packages match this filter"
              description="Change the status or course filter to see your other packages."
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filteredPackages.map((pkg) => (
                <div
                  key={pkg.id}
                  className="ts-tactile-card flex flex-col justify-between rounded-3xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-[#F6FDE8] px-2.5 py-0.5 text-[10px] font-extrabold text-[#2E7D1B]">
                        {pkg.courseTitle || pkg.courseId}
                      </span>
                      <StatusBadge status={pkg.status ?? 'DRAFT'} />
                    </div>
                    <h2 className="mt-2.5 flex items-center gap-2 text-base font-extrabold">
                      <Package className="h-4 w-4 text-emerald-600" />
                      {hireLabel(pkg)}
                    </h2>
                    <PackagePriceDisplay pkg={pkg} fallbackCurrency={defaultCurrency} />
                    <p className="mt-2 rounded-xl bg-slate-50 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      {formatPackageHoursSummary(pkg)}
                    </p>
                    <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                      {pkg.description}
                    </p>
                    {pkg.features?.length > 0 && (
                      <ul className="mt-3 space-y-1 text-[11px] text-slate-500">
                        {pkg.features.slice(0, 3).map((feature) => (
                          <li key={feature} className="flex items-start gap-1.5">
                            <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-emerald-600" />
                            {feature}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => loadCourseIntoForm(pkg.courseId)}
                      className="rounded-full border border-slate-200 px-3.5 py-1.5 text-xs font-bold hover:bg-slate-50"
                    >
                      Edit course prices
                    </button>
                    <button
                      type="button"
                      disabled={!isVerified && pkg.price > 0 && pkg.status !== 'PUBLISHED'}
                      onClick={() => statusMutation.mutate(pkg)}
                      className="rounded-full border border-slate-200 px-3.5 py-1.5 text-xs font-bold hover:bg-slate-50 disabled:opacity-40"
                    >
                      {pkg.status === 'PUBLISHED' ? 'Unpublish' : 'Publish'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTargetId(pkg.id)}
                      className="inline-flex items-center gap-1 rounded-full border border-rose-200 px-3 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50 dark:border-rose-800"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {teachingCourses.length === 0 && (
        <Link
          to={`/teacher/${teacherId}/courses`}
          className="inline-flex items-center gap-1.5 rounded-full bg-black px-4 py-2 text-xs font-extrabold text-[#ADFF2F]"
        >
          <BookOpen className="h-3.5 w-3.5" />
          Open My Courses
        </Link>
      )}

      <ConfirmDialog
        open={Boolean(deleteTargetId)}
        title="Delete Teaching Package?"
        description="Existing active student contracts keep their package snapshot, while new marketplace bookings for this package will be disabled."
        confirmLabel="Delete Package"
        destructive
        onConfirm={() => deleteTargetId && deletePkgMutation.mutate(deleteTargetId)}
        onClose={() => setDeleteTargetId(null)}
      />
    </div>
  );
}

function PackagePriceDisplay({
  pkg,
  fallbackCurrency,
}: {
  pkg: TeachingPackage;
  fallbackCurrency: string;
}) {
  const currency = String(pkg.currency ?? fallbackCurrency);
  const quote = teachingPackageQuote({ ...pkg, currency });
  const kind = hireKind(pkg);
  return (
    <div className="mt-2">
      {quote.hasDiscount && (
        <p className="text-xs font-bold text-slate-400 line-through">
          {formatMoney(quote.listPrice, currency)}
        </p>
      )}
      <p className="text-2xl font-black">
        {formatMoney(quote.salePrice, currency)}
        <span className="text-xs font-semibold text-slate-400">
          {' '}
          /{' '}
          {kind === 'HOUR_HIRE'
            ? '1 hour'
            : kind === 'FULL_COURSE_HIRE'
              ? 'full course'
              : `${pkg.durationDays} day${pkg.durationDays === 1 ? '' : 's'}`}
        </span>
      </p>
      {quote.hasDiscount && (
        <p className="mt-1 text-[11px] font-extrabold text-emerald-700">
          {discountLabel(quote, currency, formatMoney)}
        </p>
      )}
    </div>
  );
}

function DiscountFields({
  enabled,
  disabled,
  price,
  currency,
  discountType,
  discountValue,
  onEnabled,
  onType,
  onValue,
}: {
  enabled: boolean;
  disabled: boolean;
  price: number;
  currency: string;
  discountType: TeachingPackageDiscountType;
  discountValue: number;
  onEnabled: (enabled: boolean) => void;
  onType: (type: TeachingPackageDiscountType) => void;
  onValue: (value: number) => void;
}) {
  const quote = teachingPackageQuote({
    price,
    currency,
    discountEnabled: enabled,
    discountType,
    discountValue,
  });
  return (
    <div className="ts-tactile-card rounded-2xl border border-dashed border-slate-200 bg-white/70 p-3 dark:border-slate-700 dark:bg-slate-900/40">
      <label className="flex items-center gap-2 text-[11px] font-bold">
        <input
          type="checkbox"
          checked={enabled}
          disabled={disabled}
          onChange={(e) => onEnabled(e.target.checked)}
        />
        Give discount
      </label>
      {enabled && (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-bold">
            Discount type
            <select
              value={discountType}
              disabled={disabled}
              onChange={(e) => onType(e.target.value as TeachingPackageDiscountType)}
              className={inputClass}
            >
              <option value="PERCENT">Percent (%)</option>
              <option value="AMOUNT">Amount ({currency})</option>
            </select>
          </label>
          <label className="block text-xs font-bold">
            {discountType === 'PERCENT' ? 'Discount percent' : `Discount amount (${currency})`}
            <input
              type="number"
              min={0}
              max={discountType === 'PERCENT' ? 100 : undefined}
              disabled={disabled}
              value={discountValue}
              onChange={(e) => onValue(Number(e.target.value))}
              className={inputClass}
            />
          </label>
          <p className="text-xs font-bold text-emerald-700 sm:col-span-2">
            Students pay {formatMoney(quote.salePrice, currency)}
            {quote.hasDiscount ? ` · ${discountLabel(quote, currency, formatMoney)}` : ''}
          </p>
        </div>
      )}
    </div>
  );
}

function HirePriceCard({
  icon: Icon,
  title,
  subtitle,
  enabled,
  price,
  priceLabel,
  currency,
  suggestedFromHourly,
  discountEnabled,
  discountType,
  discountValue,
  onEnabled,
  onPrice,
  onDiscountEnabled,
  onDiscountType,
  onDiscountValue,
  children,
}: {
  icon: typeof CalendarDays;
  title: string;
  subtitle: string;
  enabled: boolean;
  price: number;
  priceLabel?: string;
  currency: string;
  suggestedFromHourly?: number;
  discountEnabled: boolean;
  discountType: TeachingPackageDiscountType;
  discountValue: number;
  onEnabled: (enabled: boolean) => void;
  onPrice: (price: number) => void;
  onDiscountEnabled: (enabled: boolean) => void;
  onDiscountType: (type: TeachingPackageDiscountType) => void;
  onDiscountValue: (value: number) => void;
  children?: ReactNode;
}) {
  return (
    <div
      className={`rounded-3xl border p-4 ${
        enabled
          ? 'border-black bg-[#F6FDE8] dark:border-emerald-500 dark:bg-slate-800/80'
          : 'border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-900'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-sm font-black">
            <Icon className="h-4 w-4" />
            {title}
          </p>
          <p className="mt-1 text-xs text-slate-500">{subtitle}</p>
        </div>
        <label className="flex items-center gap-1.5 text-[11px] font-bold">
          <input type="checkbox" checked={enabled} onChange={(e) => onEnabled(e.target.checked)} />
          Offer
        </label>
      </div>

      {children}

      <div className="mt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold">{priceLabel ?? `Price (${currency})`}</span>
          {enabled &&
            suggestedFromHourly !== undefined &&
            suggestedFromHourly > 0 &&
            suggestedFromHourly !== price && (
              <button
                type="button"
                onClick={() => onPrice(suggestedFromHourly)}
                className="rounded-full border border-emerald-300 bg-white px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-900 hover:bg-emerald-50"
              >
                Use 1-hr rate ({formatMoney(suggestedFromHourly, currency)})
              </button>
            )}
        </div>
        <input
          type="number"
          min={0}
          disabled={!enabled}
          value={price}
          onChange={(e) => onPrice(Number(e.target.value))}
          aria-label={priceLabel ?? `${title} price`}
          className={inputClass}
        />
      </div>

      <div className="mt-3">
        <DiscountFields
          enabled={discountEnabled}
          disabled={!enabled}
          price={price}
          currency={currency}
          discountType={discountType}
          discountValue={discountValue}
          onEnabled={onDiscountEnabled}
          onType={onDiscountType}
          onValue={onDiscountValue}
        />
      </div>
    </div>
  );
}
