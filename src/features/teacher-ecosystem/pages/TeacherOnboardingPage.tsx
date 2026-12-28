import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  FileCheck2,
  Globe,
  GraduationCap,
  Package,
  ShieldAlert,
  ShieldCheck,
  User,
  Wallet,
} from 'lucide-react';
import { ecoFetch } from '../api/ecosystemClient';
import { useTeacherPath } from '../teacherRoutePaths';
import { StatusBadge, useEcosystemToast } from '../components/EcosystemUiPrimitives';
import { PAYOUT_CURRENCY_LABELS, payoutCurrenciesForCountries } from '../countryRateCurrency';

interface ReleaseCourse {
  courseId: string;
  code: string;
  title: string;
  japaneseTitle: string;
  category: string;
  level: string;
}

const STEPS = [
  { step: 1, title: 'Personal Info', Icon: User },
  { step: 2, title: 'Professional', Icon: GraduationCap },
  { step: 3, title: 'Subjects', Icon: Globe },
  { step: 4, title: 'Availability', Icon: FileCheck2 },
  { step: 5, title: 'Packages', Icon: Package },
  { step: 6, title: 'Verification', Icon: ShieldCheck },
  { step: 7, title: 'Payouts', Icon: Wallet },
];

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function TeacherOnboardingPage() {
  const navigate = useNavigate();
  const { toTeacher } = useTeacherPath();
  const queryClient = useQueryClient();
  const { pushToast } = useEcosystemToast();

  const { data: bundle, isLoading } = useQuery({
    queryKey: ['eco-teacher-profile'],
    queryFn: () =>
      ecoFetch<{
        profile: Record<string, unknown>;
        availability: Record<string, unknown>;
        latestVerification: Record<string, unknown> | null;
      }>('/teacher-ecosystem/teacher/profile'),
  });

  const { data: courses } = useQuery({
    queryKey: ['eco-release-courses'],
    queryFn: () => ecoFetch<ReleaseCourse[]>('/teacher-ecosystem/courses'),
  });
  const { data: teachingCatalog } = useQuery({
    queryKey: ['eco-teacher-teaching-catalog'],
    queryFn: () =>
      ecoFetch<{
        countries: Array<{ code: string }>;
        categories: Array<{ countryCode: string; subCategories: Array<{ id: string }> }>;
        teachingCountryCodes: string[];
        teachingAllCountries: boolean;
        selectedCourseIds: string[];
      }>('/teacher-ecosystem/teacher/teaching-catalog'),
  });
  const payoutCurrencyOptions = useMemo(() => {
    if (!teachingCatalog) return ['USD'];
    const countryCodes = teachingCatalog.teachingAllCountries
      ? teachingCatalog.countries.map((country) => country.code)
      : teachingCatalog.teachingCountryCodes.length > 0
        ? teachingCatalog.teachingCountryCodes
        : Array.from(
            new Set(
              teachingCatalog.categories
                .filter((category) =>
                  category.subCategories.some((sub) => teachingCatalog.selectedCourseIds.includes(sub.id)),
                )
                .map((category) => category.countryCode),
            ),
          );
    return payoutCurrenciesForCountries(countryCodes);
  }, [teachingCatalog]);

  const [activeStep, setActiveStep] = useState(1);

  // Step 1
  const [fullName, setFullName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [country, setCountry] = useState('Japan');
  const [timezone, setTimezone] = useState('Asia/Tokyo');
  const [languagesCsv, setLanguagesCsv] = useState('Japanese, English');
  const [phone, setPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');

  // Step 2
  const [professionalTitle, setProfessionalTitle] = useState('');
  const [bio, setBio] = useState('');
  const [yearsOfExperience, setYearsOfExperience] = useState(3);
  const [degree, setDegree] = useState('');
  const [institution, setInstitution] = useState('');
  const [certName, setCertName] = useState('');
  const [introVideoUrl, setIntroVideoUrl] = useState('');

  // Step 3
  const [selectedCourses, setSelectedCourses] = useState<string[]>(['JLPT_N5']);

  // Step 4
  const [enabledDays, setEnabledDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('18:00');
  const [sessionMinutes, setSessionMinutes] = useState(60);
  const [maxStudents, setMaxStudents] = useState(15);

  // Step 5
  const [pkgName, setPkgName] = useState('Monthly Personal Guidance');
  const [pkgCourseId, setPkgCourseId] = useState('JLPT_N5');
  const [pkgPrice, setPkgPrice] = useState(10000);
  const [pkgClasses, setPkgClasses] = useState(4);

  // Step 6
  const [idDocUrl, setIdDocUrl] = useState('');
  const [qualDocUrl, setQualDocUrl] = useState('');
  const [verifNotes, setVerifNotes] = useState('');

  // Step 7
  const [payoutMethod, setPayoutMethod] = useState('STRIPE_CONNECT_SANDBOX');
  const [payoutCurrency, setPayoutCurrency] = useState('USD');
  const [accountHolderName, setAccountHolderName] = useState('');
  const [bankName, setBankName] = useState('');
  const [maskedAccountLast4, setMaskedAccountLast4] = useState('');

  useEffect(() => {
    if (!bundle?.profile) return;
    const p = bundle.profile;
    setActiveStep(Math.min(7, Math.max(1, Number(p.onboardingStep ?? 1))));
    setFullName(String(p.fullName ?? ''));
    setAvatarUrl(String(p.avatarUrl ?? ''));
    setCountry(String(p.country ?? 'Japan'));
    setTimezone(String(p.timezone ?? 'Asia/Tokyo'));
    setLanguagesCsv(
      Array.isArray(p.languages) && p.languages.length > 0
        ? p.languages.join(', ')
        : 'Japanese, English',
    );
    setPhone(String(p.phone ?? ''));
    setContactEmail(String(p.contactEmail ?? ''));
    setProfessionalTitle(String(p.professionalTitle ?? ''));
    setBio(String(p.bio ?? ''));
    setYearsOfExperience(Number(p.yearsOfExperience ?? 3));
    const quals = Array.isArray(p.qualifications)
      ? (p.qualifications as Array<Record<string, unknown>>)
      : [];
    if (quals[0]) {
      setDegree(String(quals[0].degree ?? ''));
      setInstitution(String(quals[0].institution ?? ''));
    }
    const certs = Array.isArray(p.certificates)
      ? (p.certificates as Array<Record<string, unknown>>)
      : [];
    if (certs[0]) {
      setCertName(String(certs[0].name ?? ''));
    }
    setIntroVideoUrl(String(p.introVideoUrl ?? ''));
    if (Array.isArray(p.supportedCourses) && p.supportedCourses.length > 0) {
      setSelectedCourses(p.supportedCourses.map(String));
      setPkgCourseId(String(p.supportedCourses[0]));
    }
    setSessionMinutes(Number(p.defaultSessionMinutes ?? 60));
    setMaxStudents(Number(p.maxActiveStudents ?? 15));
    setPayoutMethod(String(p.payoutMethod ?? 'STRIPE_CONNECT_SANDBOX'));
    setPayoutCurrency(String(p.payoutCurrency ?? 'USD').toUpperCase());
    setAccountHolderName(String(p.accountHolderName ?? ''));
    setBankName(String(p.bankName ?? ''));
    setMaskedAccountLast4(String(p.maskedAccountLast4 ?? ''));
  }, [bundle]);

  const saveStepMutation = useMutation({
    mutationFn: (vars: { step: number; payload: Record<string, unknown>; complete?: boolean }) =>
      ecoFetch('/teacher-ecosystem/teacher/onboarding/step', {
        method: 'POST',
        body: JSON.stringify({
          step: vars.step,
          completeOnboarding: vars.complete,
          payload: vars.payload,
        }),
      }),
    onSuccess: (_res, vars) => {
      void queryClient.invalidateQueries({ queryKey: ['eco-teacher-profile'] });
      void queryClient.invalidateQueries({ queryKey: ['eco-teacher-overview'] });
      pushToast({
        title: vars.complete ? 'Onboarding completed!' : `Step ${vars.step} saved`,
        description: 'Your progress is saved and can be resumed anytime.',
        tone: 'success',
      });
      if (vars.complete) {
        void navigate(toTeacher());
      } else {
        setActiveStep(Math.min(7, vars.step + 1));
      }
    },
    onError: (err: Error) => {
      pushToast({ title: 'Could not save step', description: err.message, tone: 'error' });
    },
  });

  const handleSaveCurrentStep = (complete = false) => {
    if (activeStep === 1) {
      if (!fullName.trim()) {
        pushToast({ title: 'Full name is required', tone: 'error' });
        return;
      }
      saveStepMutation.mutate({
        step: 1,
        payload: {
          fullName,
          avatarUrl,
          country,
          timezone,
          languages: languagesCsv
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          phone,
          contactEmail,
        },
      });
    } else if (activeStep === 2) {
      saveStepMutation.mutate({
        step: 2,
        payload: {
          professionalTitle,
          bio,
          yearsOfExperience,
          qualifications: degree ? [{ degree, institution, year: 2020 }] : [],
          certificates: certName ? [{ name: certName, issuer: 'Verified Body', year: 2021 }] : [],
          teachingLanguages: languagesCsv
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          introVideoUrl,
        },
      });
    } else if (activeStep === 3) {
      if (selectedCourses.length === 0) {
        pushToast({ title: 'Select at least one enabled teaching course', tone: 'error' });
        return;
      }
      saveStepMutation.mutate({
        step: 3,
        payload: { supportedCourses: selectedCourses },
      });
    } else if (activeStep === 4) {
      const weekdays = [0, 1, 2, 3, 4, 5, 6].map((d) => ({
        dayOfWeek: d,
        enabled: enabledDays.includes(d),
        windows: enabledDays.includes(d) ? [{ startTime, endTime }] : [],
      }));
      saveStepMutation.mutate({
        step: 4,
        payload: {
          timezone,
          defaultSessionMinutes: sessionMinutes,
          maxActiveStudents: maxStudents,
          weekdays,
        },
      });
    } else if (activeStep === 5) {
      saveStepMutation.mutate({
        step: 5,
        payload: {
          draftPackage: pkgName
            ? {
                name: pkgName,
                courseId: pkgCourseId,
                price: pkgPrice,
                liveClassesCount: pkgClasses,
                durationDays: 30,
                packageType: 'MONTHLY_GUIDANCE',
              }
            : null,
        },
      });
    } else if (activeStep === 6) {
      saveStepMutation.mutate({
        step: 6,
        payload:
          idDocUrl || qualDocUrl
            ? {
                identityDocuments: idDocUrl ? [{ name: 'Identity Document', url: idDocUrl }] : [],
                qualificationDocuments: qualDocUrl
                  ? [{ name: 'Teaching Qualification', url: qualDocUrl }]
                  : [],
                notes: verifNotes,
              }
            : {},
      });
    } else if (activeStep === 7) {
      saveStepMutation.mutate({
        step: 7,
        complete,
        payload: {
          payoutMethod,
          payoutCurrency,
          accountHolderName,
          bankName,
          maskedAccountLast4,
        },
      });
    }
  };

  if (isLoading) {
    return <div className="h-64 animate-pulse rounded-3xl bg-white dark:bg-slate-900" />;
  }

  const verifStatus = String(bundle?.profile?.verificationStatus ?? 'NOT_SUBMITTED');
  const latestVerif = bundle?.latestVerification;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="rounded-3xl border border-slate-200/80 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="rounded-full bg-[#ADFF2F] px-3 py-1 text-[11px] font-extrabold text-black">
              7-Step Teacher Onboarding
            </span>
            <h1 className="mt-2 text-2xl font-black">Complete Your Knowmili Educator Profile</h1>
            <p className="text-xs text-slate-500">
              Progress saves automatically at every step so you can resume anytime.
            </p>
          </div>
          <StatusBadge status={verifStatus} />
        </div>

        {/* Stepper */}
        <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
          {STEPS.map((s) => {
            const Icon = s.Icon;
            const isCurrent = activeStep === s.step;
            const isDone = activeStep > s.step;
            return (
              <button
                key={s.step}
                type="button"
                onClick={() => setActiveStep(s.step)}
                className={`flex flex-col items-center rounded-2xl border p-2.5 text-center transition ${
                  isCurrent
                    ? 'border-black bg-black text-[#ADFF2F] dark:border-[#ADFF2F] dark:bg-[#ADFF2F] dark:text-black'
                    : isDone
                      ? 'border-emerald-200 bg-emerald-50/70 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300'
                      : 'border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-800/50'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="mt-1 text-[10px] font-extrabold">
                  {s.step}. {s.title}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Step Form */}
      <div className="rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        {activeStep === 1 && (
          <div className="space-y-4">
            <h2 className="text-lg font-extrabold">Step 1 — Personal Information</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-bold">
                Full Name *
                <input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </label>
              <label className="block text-xs font-bold">
                Profile Photograph URL
                <input
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                  placeholder="https://... or /images_hero/..."
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </label>
              <label className="block text-xs font-bold">
                Country
                <input
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </label>
              <label className="block text-xs font-bold">
                Time Zone
                <select
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="Asia/Tokyo">Asia/Tokyo (JST UTC+9)</option>
                  <option value="Asia/Colombo">Asia/Colombo (IST UTC+5:30)</option>
                  <option value="Asia/Ho_Chi_Minh">Asia/Ho_Chi_Minh (UTC+7)</option>
                  <option value="Asia/Jakarta">Asia/Jakarta (UTC+7)</option>
                  <option value="Asia/Kathmandu">Asia/Kathmandu (UTC+5:45)</option>
                  <option value="UTC">UTC</option>
                </select>
              </label>
              <label className="block text-xs font-bold">
                Spoken Languages (comma-separated)
                <input
                  value={languagesCsv}
                  onChange={(e) => setLanguagesCsv(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </label>
              <label className="block text-xs font-bold">
                Private Contact Phone (never shown publicly)
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </label>
            </div>
          </div>
        )}

        {activeStep === 2 && (
          <div className="space-y-4">
            <h2 className="text-lg font-extrabold">Step 2 — Professional Information</h2>
            <label className="block text-xs font-bold">
              Professional Headline
              <input
                value={professionalTitle}
                onChange={(e) => setProfessionalTitle(e.target.value)}
                placeholder="e.g., Certified JLPT N5–N2 & SSW Kaigo Instructor"
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </label>
            <label className="block text-xs font-bold">
              Educator Biography
              <textarea
                rows={4}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Describe your teaching methodology, student outcomes, and exam expertise..."
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-bold">
                Years of Teaching Experience
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={yearsOfExperience}
                  onChange={(e) => setYearsOfExperience(Number(e.target.value))}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </label>
              <label className="block text-xs font-bold">
                Introduction Video URL (YouTube / MP4)
                <input
                  value={introVideoUrl}
                  onChange={(e) => setIntroVideoUrl(e.target.value)}
                  placeholder="https://..."
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </label>
              <label className="block text-xs font-bold">
                Highest Qualification / Degree
                <input
                  value={degree}
                  onChange={(e) => setDegree(e.target.value)}
                  placeholder="B.A. in Japanese Language Education"
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </label>
              <label className="block text-xs font-bold">
                University / Institution
                <input
                  value={institution}
                  onChange={(e) => setInstitution(e.target.value)}
                  placeholder="University name"
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </label>
              <label className="block text-xs font-bold sm:col-span-2">
                Primary Teaching Certificate
                <input
                  value={certName}
                  onChange={(e) => setCertName(e.target.value)}
                  placeholder="e.g., JLPT N1 / Japanese Language Teaching Competency Test"
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </label>
            </div>
          </div>
        )}

        {activeStep === 3 && (
          <div className="space-y-4">
            <h2 className="text-lg font-extrabold">Step 3 — Enabled Teaching Subjects</h2>
            <p className="text-xs text-slate-500">
              Select the active Knowmili courses you are qualified to guide students through.
            </p>
            <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3">
              {(courses ?? []).map((c) => {
                const checked = selectedCourses.includes(c.courseId);
                return (
                  <button
                    key={c.courseId}
                    type="button"
                    onClick={() =>
                      setSelectedCourses((prev) =>
                        prev.includes(c.courseId)
                          ? prev.filter((x) => x !== c.courseId)
                          : [...prev, c.courseId],
                      )
                    }
                    className={`flex items-start justify-between rounded-2xl border p-3.5 text-left transition ${
                      checked
                        ? 'border-emerald-500 bg-[#F6FDE8] text-slate-900 dark:bg-emerald-950/40 dark:text-white'
                        : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div>
                      <span className="text-[10px] font-extrabold text-emerald-700 dark:text-[#ADFF2F]">
                        {c.category}
                      </span>
                      <p className="text-xs font-extrabold">{c.title}</p>
                      <p className="text-[11px] text-slate-400">{c.japaneseTitle}</p>
                    </div>
                    {checked && <Check className="h-4 w-4 text-emerald-600" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {activeStep === 4 && (
          <div className="space-y-4">
            <h2 className="text-lg font-extrabold">Step 4 — Teaching Availability</h2>
            <div>
              <span className="block text-xs font-bold">Available Weekdays</span>
              <div className="mt-2 flex flex-wrap gap-2">
                {WEEKDAY_NAMES.map((name, idx) => {
                  const active = enabledDays.includes(idx);
                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() =>
                        setEnabledDays((prev) =>
                          prev.includes(idx) ? prev.filter((d) => d !== idx) : [...prev, idx],
                        )
                      }
                      className={`rounded-xl border px-3.5 py-2 text-xs font-extrabold ${
                        active
                          ? 'border-black bg-[#ADFF2F] text-black'
                          : 'border-slate-200 text-slate-500 dark:border-slate-700'
                      }`}
                    >
                      {name}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-bold">
                Default Window Start
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </label>
              <label className="block text-xs font-bold">
                Default Window End
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </label>
              <label className="block text-xs font-bold">
                Standard Session Duration (minutes)
                <select
                  value={sessionMinutes}
                  onChange={(e) => setSessionMinutes(Number(e.target.value))}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value={30}>30 minutes</option>
                  <option value={45}>45 minutes</option>
                  <option value={60}>60 minutes</option>
                  <option value={90}>90 minutes</option>
                </select>
              </label>
              <label className="block text-xs font-bold">
                Maximum Active Students
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={maxStudents}
                  onChange={(e) => setMaxStudents(Number(e.target.value))}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </label>
            </div>
          </div>
        )}

        {activeStep === 5 && (
          <div className="space-y-4">
            <h2 className="text-lg font-extrabold">Step 5 — Initial Teaching Package (Draft)</h2>
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
              <ShieldAlert className="mr-1.5 inline h-4 w-4" />
              Unapproved teachers cannot publish paid packages publicly. Your package is saved safely
              as a <strong>DRAFT</strong> until verification is approved!
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-bold">
                Package Name
                <input
                  value={pkgName}
                  onChange={(e) => setPkgName(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </label>
              <label className="block text-xs font-bold">
                Supported Course
                <select
                  value={pkgCourseId}
                  onChange={(e) => setPkgCourseId(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                >
                  {(courses ?? []).map((c) => (
                    <option key={c.courseId} value={c.courseId}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-bold">
                Price (JPY ¥)
                <input
                  type="number"
                  min={0}
                  value={pkgPrice}
                  onChange={(e) => setPkgPrice(Number(e.target.value))}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </label>
              <label className="block text-xs font-bold">
                Live 1-on-1 Classes Included
                <input
                  type="number"
                  min={0}
                  max={30}
                  value={pkgClasses}
                  onChange={(e) => setPkgClasses(Number(e.target.value))}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </label>
            </div>
          </div>
        )}

        {activeStep === 6 && (
          <div className="space-y-4">
            <h2 className="text-lg font-extrabold">Step 6 — Identity & Qualification Verification</h2>
            {latestVerif && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs dark:border-slate-700 dark:bg-slate-800">
                <div className="flex items-center justify-between">
                  <span className="font-bold">Current Verification Status:</span>
                  <StatusBadge status={verifStatus} />
                </div>
                {Boolean(latestVerif.rejectionReason) && (
                  <p className="mt-2 font-semibold text-rose-600">
                    Reviewer Feedback: {String(latestVerif.rejectionReason)}
                  </p>
                )}
              </div>
            )}
            <p className="text-xs text-slate-500">
              Verification documents are encrypted and reviewed strictly by authorized Knowmili
              administrators — never displayed on your public profile.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-bold">
                Identity Document Reference / Secure URL
                <input
                  value={idDocUrl}
                  onChange={(e) => setIdDocUrl(e.target.value)}
                  placeholder="s3://knowmili-media/id-verification.pdf"
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </label>
              <label className="block text-xs font-bold">
                Qualification Certificate Reference / URL
                <input
                  value={qualDocUrl}
                  onChange={(e) => setQualDocUrl(e.target.value)}
                  placeholder="s3://knowmili-media/jlpt-certificate.pdf"
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </label>
              <label className="block text-xs font-bold sm:col-span-2">
                Notes for Verification Reviewer
                <textarea
                  rows={2}
                  value={verifNotes}
                  onChange={(e) => setVerifNotes(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </label>
            </div>
          </div>
        )}

        {activeStep === 7 && (
          <div className="space-y-4">
            <h2 className="text-lg font-extrabold">Step 7 — Secure Payout Information</h2>
            <p className="text-xs text-slate-500">
              Collects only provider routing metadata and masked last 4 digits in sandbox/test mode.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-bold">
                Supported Payout Provider
                <select
                  value={payoutMethod}
                  onChange={(e) => setPayoutMethod(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="STRIPE_CONNECT_SANDBOX">Stripe Connect Express (Sandbox)</option>
                  <option value="BANK_TRANSFER_SANDBOX">Domestic Bank Transfer (Sandbox)</option>
                </select>
              </label>
              <label className="block text-xs font-bold">
                Settlement Currency
                <select
                  value={payoutCurrencyOptions.includes(payoutCurrency) ? payoutCurrency : payoutCurrencyOptions[0]}
                  onChange={(e) => setPayoutCurrency(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                >
                  {payoutCurrencyOptions.map((currency) => (
                    <option key={currency} value={currency}>
                      {PAYOUT_CURRENCY_LABELS[currency] ?? currency}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-bold">
                Account Holder Legal Name
                <input
                  value={accountHolderName}
                  onChange={(e) => setAccountHolderName(e.target.value)}
                  placeholder="KENJI TAKAHASHI"
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </label>
              <label className="block text-xs font-bold">
                Bank / Provider Institution Name
                <input
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="MUFG Bank"
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </label>
              <label className="block text-xs font-bold">
                Account Last 4 Digits (for statement verification)
                <input
                  maxLength={4}
                  value={maskedAccountLast4}
                  onChange={(e) => setMaskedAccountLast4(e.target.value.replace(/\D/g, ''))}
                  placeholder="4242"
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </label>
            </div>
          </div>
        )}

        {/* Navigation Footer */}
        <div className="mt-8 flex items-center justify-between border-t border-slate-100 pt-5 dark:border-slate-800">
          <button
            type="button"
            disabled={activeStep === 1}
            onClick={() => setActiveStep((s) => Math.max(1, s - 1))}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-4 py-2 text-xs font-bold disabled:opacity-40 dark:border-slate-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Previous
          </button>

          <div className="flex items-center gap-2.5">
            {activeStep < 7 ? (
              <button
                type="button"
                disabled={saveStepMutation.isPending}
                onClick={() => handleSaveCurrentStep(false)}
                className="inline-flex items-center gap-1.5 rounded-full bg-black px-5 py-2.5 text-xs font-extrabold text-[#ADFF2F] hover:bg-neutral-800 dark:bg-[#ADFF2F] dark:text-black"
              >
                {saveStepMutation.isPending ? 'Saving...' : 'Save & Continue'}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="button"
                disabled={saveStepMutation.isPending}
                onClick={() => handleSaveCurrentStep(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#ADFF2F] px-6 py-2.5 text-xs font-black text-black shadow-md hover:bg-[#9BE629]"
              >
                <Check className="h-4 w-4" />
                {saveStepMutation.isPending ? 'Completing...' : 'Complete Onboarding'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
