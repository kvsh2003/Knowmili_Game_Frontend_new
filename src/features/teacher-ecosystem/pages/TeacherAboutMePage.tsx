import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Camera, ImagePlus, MapPin } from 'lucide-react';
import { ecoFetch } from '../api/ecosystemClient';
import { useEcosystemToast } from '../components/EcosystemUiPrimitives';
import {
  PAYOUT_CURRENCY_LABELS,
  countryRateCurrency,
  payoutCurrenciesForCountries,
} from '../countryRateCurrency';

type QualificationItem = {
  institution: string;
  degree: string;
  fieldOfStudy: string;
  startYear: string;
  graduationYear: string;
  certificateUrl: string;
};

type CertificationItem = {
  name: string;
  issuer: string;
  year: string;
  fileUrl: string;
};

type WorkItem = {
  company: string;
  jobTitle: string;
  employmentType: string;
  startDate: string;
  endDate: string;
  currentlyWorking: boolean;
  description: string;
};

type WeekdayItem = {
  dayOfWeek: number;
  enabled: boolean;
  windows: Array<{ startTime: string; endTime: string }>;
};

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const EXAM_TYPES = ['JLPT', 'JFT', 'SSW'];
const TEACHING_LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1'];
const STUDENT_LEVELS = ['Beginner', 'Intermediate', 'Advanced'];
const EMPLOYMENT_TYPES = ['Full-time', 'Part-time', 'Contract', 'Freelance', 'Internship'];

const emptyQualification = (): QualificationItem => ({
  institution: '',
  degree: '',
  fieldOfStudy: '',
  startYear: '',
  graduationYear: '',
  certificateUrl: '',
});

const emptyCertification = (): CertificationItem => ({
  name: '',
  issuer: '',
  year: '',
  fileUrl: '',
});

const emptyWork = (): WorkItem => ({
  company: '',
  jobTitle: '',
  employmentType: 'Full-time',
  startDate: '',
  endDate: '',
  currentlyWorking: false,
  description: '',
});

function splitList(value: string): string[] {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function joinList(value: unknown): string {
  return Array.isArray(value) ? value.map(String).join(', ') : '';
}

function asQualifications(value: unknown): QualificationItem[] {
  if (!Array.isArray(value) || value.length === 0) return [emptyQualification()];
  return value.map((item) => {
    const row = (item ?? {}) as Record<string, unknown>;
    return {
      institution: String(row.institution ?? ''),
      degree: String(row.degree ?? ''),
      fieldOfStudy: String(row.fieldOfStudy ?? ''),
      startYear: String(row.startYear ?? ''),
      graduationYear: String(row.graduationYear ?? row.year ?? ''),
      certificateUrl: String(row.certificateUrl ?? row.fileUrl ?? ''),
    };
  });
}

function asCertifications(value: unknown): CertificationItem[] {
  if (!Array.isArray(value) || value.length === 0) return [emptyCertification()];
  return value.map((item) => {
    const row = (item ?? {}) as Record<string, unknown>;
    return {
      name: String(row.name ?? ''),
      issuer: String(row.issuer ?? ''),
      year: String(row.year ?? ''),
      fileUrl: String(row.fileUrl ?? ''),
    };
  });
}

function asWork(value: unknown): WorkItem[] {
  if (!Array.isArray(value) || value.length === 0) return [emptyWork()];
  return value.map((item) => {
    const row = (item ?? {}) as Record<string, unknown>;
    return {
      company: String(row.company ?? ''),
      jobTitle: String(row.jobTitle ?? ''),
      employmentType: String(row.employmentType ?? 'Full-time'),
      startDate: String(row.startDate ?? ''),
      endDate: String(row.endDate ?? ''),
      currentlyWorking: row.currentlyWorking === true,
      description: String(row.description ?? ''),
    };
  });
}

async function fileToStoredUrl(file: File): Promise<string> {
  if (file.size > 8_000_000) {
    throw new Error('Please upload a file smaller than 8 MB, or paste a file link.');
  }
  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Could not read that file.'));
    reader.readAsDataURL(file);
  });
}

async function compressProfileImage(file: File, kind: 'avatar' | 'cover'): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose an image file.');
  }
  if (file.size > 8_000_000) {
    throw new Error('Please upload an image smaller than 8 MB.');
  }
  const dataUrl = await fileToStoredUrl(file);
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not read that image.'));
    img.src = dataUrl;
  });
  const maxEdge = kind === 'cover' ? 1600 : 640;
  const scale = Math.min(1, maxEdge / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext('2d');
  if (!context) return dataUrl;
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', kind === 'cover' ? 0.82 : 0.86);
}

function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block text-xs font-extrabold text-slate-500">
      {label}
      <div className="mt-1">{children}</div>
    </label>
  );
}

const inputClass =
  'h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold text-black dark:border-slate-700 dark:bg-slate-800 dark:text-white';
const areaClass =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-black dark:border-slate-700 dark:bg-slate-800 dark:text-white';

export function TeacherAboutMePage() {
  const queryClient = useQueryClient();
  const { pushToast } = useEcosystemToast();
  const { data: bundle, isLoading } = useQuery({
    queryKey: ['eco-teacher-profile'],
    queryFn: () =>
      ecoFetch<{
        profile: Record<string, unknown>;
        availability: Record<string, unknown>;
        latestVerification: Record<string, unknown> | null;
        services: Array<{ courseTitle?: string; isActive?: boolean }>;
      }>('/teacher-ecosystem/teacher/profile'),
  });
  const { data: teachingCatalog } = useQuery({
    queryKey: ['eco-teacher-teaching-catalog'],
    queryFn: () =>
      ecoFetch<{
        countries: Array<{ code: string; currency?: string }>;
        categories: Array<{
          countryCode: string;
          subCategories: Array<{ id: string }>;
        }>;
        teachingCountryCodes: string[];
        teachingAllCountries: boolean;
        selectedCourseIds: string[];
      }>('/teacher-ecosystem/teacher/teaching-catalog'),
  });

  const avatarInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const [avatarUrl, setAvatarUrl] = useState('');
  const [coverImageUrl, setCoverImageUrl] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState<'avatar' | 'cover' | null>(null);
  const [fullName, setFullName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [professionalTitle, setProfessionalTitle] = useState('');
  const [country, setCountry] = useState('');
  const [city, setCity] = useState('');
  const [languages, setLanguages] = useState('');
  const [timezone, setTimezone] = useState('Asia/Tokyo');
  const [shortIntroduction, setShortIntroduction] = useState('');
  const [bio, setBio] = useState('');
  const [teachingPhilosophy, setTeachingPhilosophy] = useState('');
  const [teachingStyle, setTeachingStyle] = useState('');
  const [introVideoUrl, setIntroVideoUrl] = useState('');
  const [yearsOfExperience, setYearsOfExperience] = useState('0');
  const [teachingSubjects, setTeachingSubjects] = useState('');
  const [specializations, setSpecializations] = useState('');
  const [supportedExamTypes, setSupportedExamTypes] = useState<string[]>([]);
  const [teachingLevels, setTeachingLevels] = useState<string[]>([]);
  const [studentLevels, setStudentLevels] = useState<string[]>([]);
  const [teachingLanguages, setTeachingLanguages] = useState('');
  const [teachingMethods, setTeachingMethods] = useState('');
  const [offersIndividualClasses, setOffersIndividualClasses] = useState(true);
  const [offersGroupClasses, setOffersGroupClasses] = useState(false);
  const [offersOnlineClasses, setOffersOnlineClasses] = useState(true);
  const [offersPhysicalClasses, setOffersPhysicalClasses] = useState(false);
  const [qualifications, setQualifications] = useState<QualificationItem[]>([emptyQualification()]);
  const [professionalCertifications, setProfessionalCertifications] = useState<CertificationItem[]>([
    emptyCertification(),
  ]);
  const [japaneseLanguageQualifications, setJapaneseLanguageQualifications] = useState<
    CertificationItem[]
  >([emptyCertification()]);
  const [workExperience, setWorkExperience] = useState<WorkItem[]>([emptyWork()]);
  const [weekdays, setWeekdays] = useState<WeekdayItem[]>([]);
  const [freeTrialLesson, setFreeTrialLesson] = useState(false);
  const [acceptingNewStudents, setAcceptingNewStudents] = useState(true);
  const [legalFullName, setLegalFullName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [identityDocumentUrl, setIdentityDocumentUrl] = useState('');
  const [qualificationDocumentUrl, setQualificationDocumentUrl] = useState('');
  const [accountHolderName, setAccountHolderName] = useState('');
  const [bankName, setBankName] = useState('');
  const [maskedAccountLast4, setMaskedAccountLast4] = useState('');
  const [payoutCurrency, setPayoutCurrency] = useState('USD');
  const [savedNote, setSavedNote] = useState('');

  useEffect(() => {
    if (!bundle?.profile) return;
    const profile = bundle.profile;
    setAvatarUrl(String(profile.avatarUrl ?? ''));
    setCoverImageUrl(String(profile.coverImageUrl ?? ''));
    setFullName(String(profile.fullName ?? ''));
    setDisplayName(String(profile.displayName ?? profile.fullName ?? ''));
    setProfessionalTitle(String(profile.professionalTitle ?? ''));
    setCountry(String(profile.country ?? ''));
    setCity(String(profile.city ?? ''));
    setLanguages(joinList(profile.languages));
    setTimezone(String(profile.timezone ?? 'Asia/Tokyo'));
    setShortIntroduction(String(profile.shortIntroduction ?? ''));
    setBio(String(profile.bio ?? ''));
    setTeachingPhilosophy(String(profile.teachingPhilosophy ?? ''));
    setTeachingStyle(String(profile.teachingStyle ?? ''));
    setIntroVideoUrl(String(profile.introVideoUrl ?? ''));
    setYearsOfExperience(String(profile.yearsOfExperience ?? 0));
    const serviceSubjects = (bundle.services ?? [])
      .filter((service) => service.isActive !== false)
      .map((service) => String(service.courseTitle ?? '').trim())
      .filter(Boolean);
    setTeachingSubjects(joinList(profile.teachingSubjects) || serviceSubjects.join(', '));
    setSpecializations(joinList(profile.specializations));
    setSupportedExamTypes(
      Array.isArray(profile.supportedExamTypes) ? profile.supportedExamTypes.map(String) : [],
    );
    setTeachingLevels(Array.isArray(profile.teachingLevels) ? profile.teachingLevels.map(String) : []);
    setStudentLevels(Array.isArray(profile.studentLevels) ? profile.studentLevels.map(String) : []);
    setTeachingLanguages(joinList(profile.teachingLanguages));
    setTeachingMethods(joinList(profile.teachingMethods));
    setOffersIndividualClasses(profile.offersIndividualClasses !== false);
    setOffersGroupClasses(profile.offersGroupClasses === true);
    setOffersOnlineClasses(profile.offersOnlineClasses !== false);
    setOffersPhysicalClasses(profile.offersPhysicalClasses === true);
    setQualifications(asQualifications(profile.qualifications));
    setProfessionalCertifications(asCertifications(profile.professionalCertifications));
    setJapaneseLanguageQualifications(asCertifications(profile.japaneseLanguageQualifications));
    setWorkExperience(asWork(profile.workExperience));
    const availabilityDays = Array.isArray(bundle.availability?.weekdays)
      ? (bundle.availability.weekdays as WeekdayItem[])
      : DAY_NAMES.map((_, dayOfWeek) => ({
          dayOfWeek,
          enabled: dayOfWeek >= 1 && dayOfWeek <= 5,
          windows: [{ startTime: '09:00', endTime: '17:00' }],
        }));
    setWeekdays(availabilityDays);
    setFreeTrialLesson(profile.freeTrialLesson === true);
    setAcceptingNewStudents(profile.acceptingNewStudents !== false);
    setLegalFullName(String(profile.legalFullName ?? ''));
    setContactEmail(String(profile.contactEmail ?? ''));
    setPhone(String(profile.phone ?? ''));
    setAccountHolderName(String(profile.accountHolderName ?? ''));
    setBankName(String(profile.bankName ?? ''));
    setMaskedAccountLast4(String(profile.maskedAccountLast4 ?? ''));
    setPayoutCurrency(String(profile.payoutCurrency ?? 'USD').toUpperCase());
  }, [bundle]);

  const selectedCountryCodes = useMemo(() => {
    if (!teachingCatalog) return [] as string[];
    if (teachingCatalog.teachingAllCountries) {
      return teachingCatalog.countries.map((country) => country.code);
    }
    if (teachingCatalog.teachingCountryCodes.length > 0) {
      return teachingCatalog.teachingCountryCodes;
    }
    const selected = new Set(teachingCatalog.selectedCourseIds);
    return Array.from(
      new Set(
        teachingCatalog.categories
          .filter((category) => category.subCategories.some((sub) => selected.has(sub.id)))
          .map((category) => category.countryCode),
      ),
    );
  }, [teachingCatalog]);
  const payoutCurrencyOptions = useMemo(() => {
    const currencies = payoutCurrenciesForCountries(selectedCountryCodes);
    for (const code of selectedCountryCodes) {
      const catalogCurrency =
        teachingCatalog?.countries.find((country) => country.code === code)?.currency ||
        countryRateCurrency(code);
      if (catalogCurrency && catalogCurrency !== 'USD' && !currencies.includes(catalogCurrency)) {
        currencies.unshift(catalogCurrency);
      }
    }
    if (payoutCurrency && PAYOUT_CURRENCY_LABELS[payoutCurrency] && !currencies.includes(payoutCurrency)) {
      currencies.unshift(payoutCurrency);
    }
    return currencies;
  }, [selectedCountryCodes, teachingCatalog, payoutCurrency]);

  useEffect(() => {
    if (!teachingCatalog || payoutCurrencyOptions.length === 0) return;
    if (!payoutCurrencyOptions.includes(payoutCurrency)) {
      setPayoutCurrency(payoutCurrencyOptions[0] ?? 'USD');
    }
  }, [teachingCatalog, payoutCurrency, payoutCurrencyOptions]);

  const toggleValue = (list: string[], value: string, setter: (next: string[]) => void) => {
    setter(list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);
  };

  const handleProfileImage = async (file: File | undefined, kind: 'avatar' | 'cover') => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      pushToast({ title: 'Please choose an image file.', tone: 'error' });
      return;
    }
    setUploadingPhoto(kind);
    try {
      const stored = await compressProfileImage(file, kind);
      if (kind === 'avatar') setAvatarUrl(stored);
      else setCoverImageUrl(stored);
    } catch (error) {
      pushToast({
        title: error instanceof Error ? error.message : 'Could not upload that image.',
        tone: 'error',
      });
    } finally {
      setUploadingPhoto(null);
    }
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      await ecoFetch('/teacher-ecosystem/teacher/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          avatarUrl: avatarUrl.trim(),
          coverImageUrl: coverImageUrl.trim(),
          fullName: fullName.trim(),
          displayName: displayName.trim() || fullName.trim(),
          professionalTitle: professionalTitle.trim(),
          country: country.trim(),
          city: city.trim(),
          languages: splitList(languages),
          timezone: timezone.trim() || 'Asia/Tokyo',
          shortIntroduction: shortIntroduction.trim(),
          bio: bio.trim(),
          teachingPhilosophy: teachingPhilosophy.trim(),
          teachingStyle: teachingStyle.trim(),
          introVideoUrl: introVideoUrl.trim(),
          yearsOfExperience: Math.max(0, Number(yearsOfExperience) || 0),
          teachingSubjects: splitList(teachingSubjects),
          specializations: splitList(specializations),
          supportedExamTypes,
          teachingLevels,
          studentLevels,
          teachingLanguages: splitList(teachingLanguages),
          teachingMethods: splitList(teachingMethods),
          offersIndividualClasses,
          offersGroupClasses,
          offersOnlineClasses,
          offersPhysicalClasses,
          qualifications: qualifications.filter((item) => item.institution || item.degree),
          professionalCertifications: professionalCertifications.filter((item) => item.name),
          japaneseLanguageQualifications: japaneseLanguageQualifications.filter((item) => item.name),
          workExperience: workExperience.filter((item) => item.company || item.jobTitle),
          freeTrialLesson,
          acceptingNewStudents,
          legalFullName: legalFullName.trim(),
          contactEmail: contactEmail.trim(),
          phone: phone.trim(),
          accountHolderName: accountHolderName.trim(),
          bankName: bankName.trim(),
          maskedAccountLast4: maskedAccountLast4.trim(),
          payoutCurrency,
        }),
      });
      await ecoFetch('/teacher-ecosystem/teacher/availability', {
        method: 'PUT',
        body: JSON.stringify({
          timezone: timezone.trim() || 'Asia/Tokyo',
          weekdays,
        }),
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-teacher-profile'] });
      void queryClient.invalidateQueries({ queryKey: ['eco-teacher-overview'] });
      void queryClient.invalidateQueries({ queryKey: ['eco-public-teacher'] });
      void queryClient.invalidateQueries({ queryKey: ['eco-public-lecturer-detail'] });
      void queryClient.invalidateQueries({ queryKey: ['category-page-teachers'] });
      void queryClient.invalidateQueries({ queryKey: ['eco-business-lecturers-preview'] });
      void queryClient.invalidateQueries({ queryKey: ['eco-all-system-lecturers'] });
      setSavedNote('About me saved. Students can see the public details on your teacher profile.');
      pushToast({ title: 'About me saved', tone: 'success' });
    },
    onError: (error: Error) => {
      setSavedNote('');
      pushToast({ title: 'Could not save About me', description: error.message, tone: 'error' });
    },
  });

  const verificationMutation = useMutation({
    mutationFn: () =>
      ecoFetch('/teacher-ecosystem/teacher/verification', {
        method: 'POST',
        body: JSON.stringify({
          identityDocuments: identityDocumentUrl
            ? [{ name: 'Identity document', fileUrl: identityDocumentUrl }]
            : [],
          qualificationDocuments: qualificationDocumentUrl
            ? [{ name: 'Qualification document', fileUrl: qualificationDocumentUrl }]
            : [],
          notes: `Legal name: ${legalFullName.trim()}`,
        }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-teacher-profile'] });
      pushToast({ title: 'Verification documents submitted', tone: 'success' });
    },
    onError: (error: Error) => {
      pushToast({
        title: 'Could not submit verification',
        description: error.message,
        tone: 'error',
      });
    },
  });

  if (isLoading) {
    return <p className="text-sm font-bold text-slate-500">Loading About me…</p>;
  }

  return (
    <form
      className="space-y-6"
      onSubmit={(event) => {
        event.preventDefault();
        setSavedNote('');
        saveMutation.mutate();
      }}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="inline-flex items-center rounded-full bg-[#EDE9FE] px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#6D28D2]">
            Educator Profile
          </span>
          <h1 className="mt-1.5 text-2xl font-black tracking-tight text-[#111111] dark:text-white">
            About me
          </h1>
          <p className="mt-0.5 text-xs text-neutral-500">
            Complete your public teacher profile. Verification and payout details stay private.
          </p>
        </div>
        <button
          type="submit"
          disabled={saveMutation.isPending}
          className="h-11 w-full rounded-full bg-[#111111] px-6 text-sm font-bold text-white shadow-sm transition hover:bg-neutral-800 disabled:opacity-50 sm:w-auto dark:bg-white dark:text-[#111111]"
        >
          {saveMutation.isPending ? 'Saving…' : 'Save About me'}
        </button>
      </div>
      {savedNote && (
        <p className="rounded-2xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800">
          {savedNote}
        </p>
      )}

      <section className="overflow-hidden rounded-[32px] border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-3 px-5 pt-5 sm:px-6">
          <div>
            <h2 className="text-lg font-black">01. Personal Information</h2>
            <p className="mt-1 text-xs font-semibold text-slate-500">
              Upload a cover photo and profile picture, then complete your public details.
            </p>
          </div>
        </div>

        <div className="relative mt-4">
          <button
            type="button"
            onClick={() => coverInputRef.current?.click()}
            className="group relative block h-40 w-full overflow-hidden bg-[#111111] sm:h-56"
          >
            {coverImageUrl ? (
              <img src={coverImageUrl} alt="Cover" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center bg-[radial-gradient(circle_at_18%_22%,rgba(195,232,255,0.45)_0,transparent_40%),radial-gradient(circle_at_82%_75%,rgba(246,168,210,0.4)_0,transparent_45%),linear-gradient(135deg,#111111_0%,#1F2430_55%,#2E2A4A_100%)] px-4 text-white">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10 backdrop-blur-xs">
                  <ImagePlus className="h-5 w-5 text-white" />
                </span>
                <span className="mt-2.5 text-sm font-extrabold">Add a cover photo</span>
                <span className="mt-0.5 text-[11px] font-medium text-white/70">
                  This appears at the top of your public educator profile
                </span>
              </div>
            )}
            <span className="absolute inset-0 bg-black/0 transition group-hover:bg-black/20" />
            <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3.5 py-1.5 text-[11px] font-bold text-[#111111] shadow-md">
              <Camera className="h-3.5 w-3.5" />
              {uploadingPhoto === 'cover' ? 'Uploading…' : coverImageUrl ? 'Edit cover photo' : 'Upload cover photo'}
            </span>
          </button>
          <input
            ref={coverInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              void handleProfileImage(file, 'cover');
            }}
          />

          <div className="px-5 pt-4 pb-6 sm:px-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <div className="relative -mt-12 shrink-0 sm:-mt-16">
                  <img
                    src={avatarUrl || '/images/knowmili-logo.jpg.png'}
                    alt={displayName || fullName || 'Profile picture'}
                    className="h-20 w-20 rounded-full border-4 border-white bg-[#F1F2F6] object-cover shadow-lg sm:h-28 sm:w-28"
                  />
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    className="absolute bottom-0 right-0 inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#111111] text-white shadow-md hover:bg-neutral-800 sm:h-9 sm:w-9"
                    aria-label="Upload profile picture"
                  >
                    <Camera className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  </button>
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      void handleProfileImage(file, 'avatar');
                    }}
                  />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-lg font-black text-[#111111] sm:text-xl dark:text-white">
                    {displayName || fullName || 'Your display name'}
                  </p>
                  <p className="mt-0.5 truncate text-xs font-semibold text-neutral-500 sm:text-sm">
                    {professionalTitle || 'Add your professional title'}
                  </p>
                  <p className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-slate-400">
                    <MapPin className="h-3.5 w-3.5" />
                    {[city, country].filter(Boolean).join(', ') || 'Add your city and country'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                className="inline-flex h-10 items-center justify-center rounded-full bg-slate-100 px-4 text-xs font-extrabold text-slate-800 hover:bg-slate-200"
              >
                {uploadingPhoto === 'avatar' ? 'Uploading…' : 'Update profile picture'}
              </button>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <Field label="Full Name">
                <input value={fullName} onChange={(e) => setFullName(e.target.value)} className={inputClass} />
              </Field>
              <Field label="Display Name">
                <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} className={inputClass} />
              </Field>
              <Field label="Professional Title">
                <input value={professionalTitle} onChange={(e) => setProfessionalTitle(e.target.value)} className={inputClass} />
              </Field>
              <Field label="Country">
                <input value={country} onChange={(e) => setCountry(e.target.value)} className={inputClass} />
              </Field>
              <Field label="City">
                <input value={city} onChange={(e) => setCity(e.target.value)} className={inputClass} />
              </Field>
              <Field label="Languages Spoken">
                <input value={languages} onChange={(e) => setLanguages(e.target.value)} className={inputClass} placeholder="Japanese, English, Sinhala" />
              </Field>
              <Field label="Time Zone">
                <input value={timezone} onChange={(e) => setTimezone(e.target.value)} className={inputClass} placeholder="Asia/Tokyo" />
              </Field>
            </div>

            <details className="mt-4 rounded-2xl bg-slate-50 px-4 py-3 dark:bg-slate-800">
              <summary className="cursor-pointer text-xs font-extrabold text-slate-500">
                Or paste image links
              </summary>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <Field label="Profile picture link">
                  <input value={avatarUrl.startsWith('data:') ? '' : avatarUrl} onChange={(e) => setAvatarUrl(e.target.value)} className={inputClass} placeholder="https://" />
                </Field>
                <Field label="Cover image link">
                  <input value={coverImageUrl.startsWith('data:') ? '' : coverImageUrl} onChange={(e) => setCoverImageUrl(e.target.value)} className={inputClass} placeholder="https://" />
                </Field>
              </div>
            </details>
          </div>
        </div>
      </section>

      <section className="ts-tactile-card space-y-4 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-lg font-black">02. About Me</h2>
        <Field label="Short Introduction">
          <textarea value={shortIntroduction} onChange={(e) => setShortIntroduction(e.target.value)} rows={3} maxLength={400} className={areaClass} />
        </Field>
        <Field label="About Teacher / Biography">
          <textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={6} maxLength={4000} className={areaClass} />
        </Field>
        <Field label="Teaching Philosophy">
          <textarea value={teachingPhilosophy} onChange={(e) => setTeachingPhilosophy(e.target.value)} rows={4} className={areaClass} />
        </Field>
        <Field label="Teaching Style">
          <textarea value={teachingStyle} onChange={(e) => setTeachingStyle(e.target.value)} rows={4} className={areaClass} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Introduction Video">
            <input value={introVideoUrl} onChange={(e) => setIntroVideoUrl(e.target.value)} className={inputClass} placeholder="https://" />
          </Field>
          <Field label="Years of Teaching Experience">
            <input type="number" min={0} max={60} value={yearsOfExperience} onChange={(e) => setYearsOfExperience(e.target.value)} className={inputClass} />
          </Field>
        </div>
      </section>

      <section className="ts-tactile-card space-y-4 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-lg font-black">03. Teaching Information</h2>
        <Field label="Teaching Subjects">
          <input value={teachingSubjects} onChange={(e) => setTeachingSubjects(e.target.value)} className={inputClass} placeholder="Japanese Language N5, Logistics Warehouse" />
        </Field>
        <Field label="Specializations">
          <input value={specializations} onChange={(e) => setSpecializations(e.target.value)} className={inputClass} placeholder="Conversation, exam preparation" />
        </Field>
        <div>
          <p className="text-xs font-extrabold text-slate-500">Supported Exam Types</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {EXAM_TYPES.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => toggleValue(supportedExamTypes, item, setSupportedExamTypes)}
                className={`rounded-full px-3 py-1.5 text-xs font-extrabold ${supportedExamTypes.includes(item) ? 'bg-black text-[#ADFF2F]' : 'bg-slate-100 text-slate-700'}`}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="text-xs font-extrabold text-slate-500">Teaching Levels</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {TEACHING_LEVELS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => toggleValue(teachingLevels, item, setTeachingLevels)}
                className={`rounded-full px-3 py-1.5 text-xs font-extrabold ${teachingLevels.includes(item) ? 'bg-black text-[#ADFF2F]' : 'bg-slate-100 text-slate-700'}`}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="text-xs font-extrabold text-slate-500">Student Levels</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {STUDENT_LEVELS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => toggleValue(studentLevels, item, setStudentLevels)}
                className={`rounded-full px-3 py-1.5 text-xs font-extrabold ${studentLevels.includes(item) ? 'bg-black text-[#ADFF2F]' : 'bg-slate-100 text-slate-700'}`}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
        <Field label="Teaching Languages">
          <input value={teachingLanguages} onChange={(e) => setTeachingLanguages(e.target.value)} className={inputClass} />
        </Field>
        <Field label="Teaching Methods">
          <input value={teachingMethods} onChange={(e) => setTeachingMethods(e.target.value)} className={inputClass} placeholder="Live class, conversation practice, exam drills" />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex items-center gap-2 text-xs font-bold">
            <input type="checkbox" checked={offersIndividualClasses} onChange={(e) => setOffersIndividualClasses(e.target.checked)} />
            Individual Classes
          </label>
          <label className="flex items-center gap-2 text-xs font-bold">
            <input type="checkbox" checked={offersGroupClasses} onChange={(e) => setOffersGroupClasses(e.target.checked)} />
            Group Classes
          </label>
          <label className="flex items-center gap-2 text-xs font-bold">
            <input type="checkbox" checked={offersOnlineClasses} onChange={(e) => setOffersOnlineClasses(e.target.checked)} />
            Online Classes
          </label>
          <label className="flex items-center gap-2 text-xs font-bold">
            <input type="checkbox" checked={offersPhysicalClasses} onChange={(e) => setOffersPhysicalClasses(e.target.checked)} />
            Physical Classes
          </label>
        </div>
      </section>

      <section className="ts-tactile-card space-y-4 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-black">04. Education & Qualifications</h2>
          <button type="button" onClick={() => setQualifications((current) => [...current, emptyQualification()])} className="rounded-full bg-black px-3 py-1.5 text-[11px] font-extrabold text-[#ADFF2F]">
            Add qualification
          </button>
        </div>
        {qualifications.map((item, index) => (
          <div key={`qual-${index}`} className="grid gap-3 rounded-2xl border border-slate-100 p-4 sm:grid-cols-2">
            <Field label="University / Institute Name">
              <input value={item.institution} onChange={(e) => setQualifications((current) => current.map((row, i) => i === index ? { ...row, institution: e.target.value } : row))} className={inputClass} />
            </Field>
            <Field label="Degree / Qualification">
              <input value={item.degree} onChange={(e) => setQualifications((current) => current.map((row, i) => i === index ? { ...row, degree: e.target.value } : row))} className={inputClass} />
            </Field>
            <Field label="Field of Study">
              <input value={item.fieldOfStudy} onChange={(e) => setQualifications((current) => current.map((row, i) => i === index ? { ...row, fieldOfStudy: e.target.value } : row))} className={inputClass} />
            </Field>
            <Field label="Start Year">
              <input value={item.startYear} onChange={(e) => setQualifications((current) => current.map((row, i) => i === index ? { ...row, startYear: e.target.value } : row))} className={inputClass} />
            </Field>
            <Field label="Graduation Year">
              <input value={item.graduationYear} onChange={(e) => setQualifications((current) => current.map((row, i) => i === index ? { ...row, graduationYear: e.target.value } : row))} className={inputClass} />
            </Field>
            <Field label="Certificate Upload">
              <input value={item.certificateUrl} onChange={(e) => setQualifications((current) => current.map((row, i) => i === index ? { ...row, certificateUrl: e.target.value } : row))} className={inputClass} placeholder="File link or upload" />
              <input
                type="file"
                accept="image/*,application/pdf"
                className="mt-2 text-xs"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  void fileToStoredUrl(file)
                    .then((url) => setQualifications((current) => current.map((row, i) => i === index ? { ...row, certificateUrl: url } : row)))
                    .catch((error: Error) => pushToast({ title: error.message, tone: 'error' }));
                }}
              />
            </Field>
            {qualifications.length > 1 && (
              <button type="button" onClick={() => setQualifications((current) => current.filter((_, i) => i !== index))} className="text-left text-xs font-extrabold text-rose-600">
                Remove qualification
              </button>
            )}
          </div>
        ))}

        <div className="flex items-center justify-between gap-3 pt-2">
          <h3 className="text-sm font-black">Professional Certifications</h3>
          <button type="button" onClick={() => setProfessionalCertifications((current) => [...current, emptyCertification()])} className="rounded-full border border-slate-200 px-3 py-1.5 text-[11px] font-extrabold">
            Add certification
          </button>
        </div>
        {professionalCertifications.map((item, index) => (
          <div key={`cert-${index}`} className="grid gap-3 rounded-2xl border border-slate-100 p-4 sm:grid-cols-2">
            <Field label="Certification name">
              <input value={item.name} onChange={(e) => setProfessionalCertifications((current) => current.map((row, i) => i === index ? { ...row, name: e.target.value } : row))} className={inputClass} />
            </Field>
            <Field label="Issuer">
              <input value={item.issuer} onChange={(e) => setProfessionalCertifications((current) => current.map((row, i) => i === index ? { ...row, issuer: e.target.value } : row))} className={inputClass} />
            </Field>
            <Field label="Year">
              <input value={item.year} onChange={(e) => setProfessionalCertifications((current) => current.map((row, i) => i === index ? { ...row, year: e.target.value } : row))} className={inputClass} />
            </Field>
            <Field label="Certificate file">
              <input value={item.fileUrl} onChange={(e) => setProfessionalCertifications((current) => current.map((row, i) => i === index ? { ...row, fileUrl: e.target.value } : row))} className={inputClass} />
            </Field>
          </div>
        ))}

        <div className="flex items-center justify-between gap-3 pt-2">
          <h3 className="text-sm font-black">Japanese Language Qualifications</h3>
          <button type="button" onClick={() => setJapaneseLanguageQualifications((current) => [...current, emptyCertification()])} className="rounded-full border border-slate-200 px-3 py-1.5 text-[11px] font-extrabold">
            Add Japanese qualification
          </button>
        </div>
        {japaneseLanguageQualifications.map((item, index) => (
          <div key={`jp-${index}`} className="grid gap-3 rounded-2xl border border-slate-100 p-4 sm:grid-cols-2">
            <Field label="Qualification">
              <input value={item.name} onChange={(e) => setJapaneseLanguageQualifications((current) => current.map((row, i) => i === index ? { ...row, name: e.target.value } : row))} className={inputClass} placeholder="JLPT N1, BJT" />
            </Field>
            <Field label="Issuer">
              <input value={item.issuer} onChange={(e) => setJapaneseLanguageQualifications((current) => current.map((row, i) => i === index ? { ...row, issuer: e.target.value } : row))} className={inputClass} />
            </Field>
            <Field label="Year">
              <input value={item.year} onChange={(e) => setJapaneseLanguageQualifications((current) => current.map((row, i) => i === index ? { ...row, year: e.target.value } : row))} className={inputClass} />
            </Field>
            <Field label="Certificate file">
              <input value={item.fileUrl} onChange={(e) => setJapaneseLanguageQualifications((current) => current.map((row, i) => i === index ? { ...row, fileUrl: e.target.value } : row))} className={inputClass} />
            </Field>
          </div>
        ))}
      </section>

      <section className="ts-tactile-card space-y-4 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-black">05. Work Experience</h2>
          <button type="button" onClick={() => setWorkExperience((current) => [...current, emptyWork()])} className="rounded-full bg-black px-3 py-1.5 text-[11px] font-extrabold text-[#ADFF2F]">
            Add experience
          </button>
        </div>
        {workExperience.map((item, index) => (
          <div key={`work-${index}`} className="grid gap-3 rounded-2xl border border-slate-100 p-4 sm:grid-cols-2">
            <Field label="Company / Institute Name">
              <input value={item.company} onChange={(e) => setWorkExperience((current) => current.map((row, i) => i === index ? { ...row, company: e.target.value } : row))} className={inputClass} />
            </Field>
            <Field label="Job Title">
              <input value={item.jobTitle} onChange={(e) => setWorkExperience((current) => current.map((row, i) => i === index ? { ...row, jobTitle: e.target.value } : row))} className={inputClass} />
            </Field>
            <Field label="Employment Type">
              <select value={item.employmentType} onChange={(e) => setWorkExperience((current) => current.map((row, i) => i === index ? { ...row, employmentType: e.target.value } : row))} className={inputClass}>
                {EMPLOYMENT_TYPES.map((type) => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
            </Field>
            <Field label="Start Date">
              <input type="date" value={item.startDate} onChange={(e) => setWorkExperience((current) => current.map((row, i) => i === index ? { ...row, startDate: e.target.value } : row))} className={inputClass} />
            </Field>
            <Field label="End Date">
              <input type="date" value={item.endDate} disabled={item.currentlyWorking} onChange={(e) => setWorkExperience((current) => current.map((row, i) => i === index ? { ...row, endDate: e.target.value } : row))} className={inputClass} />
            </Field>
            <label className="flex items-center gap-2 text-xs font-bold">
              <input type="checkbox" checked={item.currentlyWorking} onChange={(e) => setWorkExperience((current) => current.map((row, i) => i === index ? { ...row, currentlyWorking: e.target.checked, endDate: e.target.checked ? '' : row.endDate } : row))} />
              Currently Working
            </label>
            <div className="sm:col-span-2">
              <Field label="Description">
                <textarea value={item.description} onChange={(e) => setWorkExperience((current) => current.map((row, i) => i === index ? { ...row, description: e.target.value } : row))} rows={3} className={areaClass} />
              </Field>
            </div>
          </div>
        ))}
      </section>

      <section className="ts-tactile-card space-y-4 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-lg font-black">06. Availability & Pricing</h2>
        <div className="space-y-2">
          <p className="text-xs font-extrabold text-slate-500">Available Days and Time Slots</p>
          {DAY_NAMES.map((dayName, index) => {
            const entry = weekdays.find((item) => item.dayOfWeek === index) ?? {
              dayOfWeek: index,
              enabled: false,
              windows: [{ startTime: '09:00', endTime: '17:00' }],
            };
            return (
              <div key={dayName} className="grid gap-2 rounded-2xl border border-slate-100 p-3 sm:grid-cols-[140px_1fr_1fr]">
                <label className="flex items-center gap-2 text-xs font-bold">
                  <input
                    type="checkbox"
                    checked={entry.enabled}
                    onChange={(e) =>
                      setWeekdays((current) =>
                        DAY_NAMES.map((_, dayOfWeek) => {
                          const existing = current.find((item) => item.dayOfWeek === dayOfWeek) ?? {
                            dayOfWeek,
                            enabled: false,
                            windows: [{ startTime: '09:00', endTime: '17:00' }],
                          };
                          return dayOfWeek === index ? { ...existing, enabled: e.target.checked } : existing;
                        }),
                      )
                    }
                  />
                  {dayName}
                </label>
                <input
                  type="time"
                  value={entry.windows[0]?.startTime ?? '09:00'}
                  onChange={(e) =>
                    setWeekdays((current) =>
                      current.map((item) =>
                        item.dayOfWeek === index
                          ? { ...item, windows: [{ startTime: e.target.value, endTime: item.windows[0]?.endTime ?? '17:00' }] }
                          : item,
                      ),
                    )
                  }
                  className={inputClass}
                />
                <input
                  type="time"
                  value={entry.windows[0]?.endTime ?? '17:00'}
                  onChange={(e) =>
                    setWeekdays((current) =>
                      current.map((item) =>
                        item.dayOfWeek === index
                          ? { ...item, windows: [{ startTime: item.windows[0]?.startTime ?? '09:00', endTime: e.target.value }] }
                          : item,
                      ),
                    )
                  }
                  className={inputClass}
                />
              </div>
            );
          })}
        </div>
        <label className="flex items-center gap-2 text-xs font-bold">
          <input type="checkbox" checked={freeTrialLesson} onChange={(e) => setFreeTrialLesson(e.target.checked)} />
          Free Trial Lesson
        </label>
        <label className="flex items-center gap-2 text-xs font-bold">
          <input type="checkbox" checked={acceptingNewStudents} onChange={(e) => setAcceptingNewStudents(e.target.checked)} />
          Accepting New Students
        </label>
      </section>

      <section className="space-y-4 rounded-3xl border border-amber-200 bg-amber-50/60 p-6 dark:border-amber-900 dark:bg-amber-950/20">
        <h2 className="text-lg font-black">07. Teacher Verification (Private)</h2>
        <p className="text-xs font-semibold text-slate-600">
          These details stay private and are not shown on the public teacher profile.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Legal Full Name">
            <input value={legalFullName} onChange={(e) => setLegalFullName(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Email Address">
            <input value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Phone Number">
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Identity Verification Document">
            <input value={identityDocumentUrl} onChange={(e) => setIdentityDocumentUrl(e.target.value)} className={inputClass} placeholder="File link or upload" />
            <input
              type="file"
              accept="image/*,application/pdf"
              className="mt-2 text-xs"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                void fileToStoredUrl(file).then(setIdentityDocumentUrl).catch((error: Error) => pushToast({ title: error.message, tone: 'error' }));
              }}
            />
          </Field>
          <Field label="Qualification Documents">
            <input value={qualificationDocumentUrl} onChange={(e) => setQualificationDocumentUrl(e.target.value)} className={inputClass} placeholder="File link or upload" />
            <input
              type="file"
              accept="image/*,application/pdf"
              className="mt-2 text-xs"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                void fileToStoredUrl(file).then(setQualificationDocumentUrl).catch((error: Error) => pushToast({ title: error.message, tone: 'error' }));
              }}
            />
          </Field>
          <Field label="Account Holder Name">
            <input value={accountHolderName} onChange={(e) => setAccountHolderName(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Bank Name">
            <input value={bankName} onChange={(e) => setBankName(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Bank / Payout Details">
            <input value={maskedAccountLast4} onChange={(e) => setMaskedAccountLast4(e.target.value)} className={inputClass} placeholder="Last 4 digits" />
          </Field>
          <Field label="Payout Currency">
            <select
              value={payoutCurrencyOptions.includes(payoutCurrency) ? payoutCurrency : payoutCurrencyOptions[0]}
              onChange={(e) => setPayoutCurrency(e.target.value)}
              className={inputClass}
            >
              {payoutCurrencyOptions.map((currency) => (
                <option key={currency} value={currency}>
                  {PAYOUT_CURRENCY_LABELS[currency] ?? currency}
                </option>
              ))}
            </select>
            <p className="mt-1 text-[11px] font-semibold text-slate-500">
              {selectedCountryCodes.length > 0
                ? `Based on your teaching ${selectedCountryCodes.length === 1 ? 'country' : 'countries'}: ${selectedCountryCodes.join(', ')}. USD is always available.`
                : 'Select a teaching country in My Courses to show that country’s rate currency. USD is always available.'}
            </p>
          </Field>
        </div>
        <p className="text-xs font-bold text-slate-500">
          Verification status: {String(bundle?.profile.verificationStatus ?? 'NOT_SUBMITTED')}
        </p>
        <button
          type="button"
          disabled={verificationMutation.isPending}
          onClick={() => verificationMutation.mutate()}
          className="rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-extrabold"
        >
          {verificationMutation.isPending ? 'Submitting…' : 'Submit verification documents'}
        </button>
      </section>

      <button
        type="submit"
        disabled={saveMutation.isPending}
        className="h-11 rounded-full bg-black px-6 text-sm font-extrabold text-[#ADFF2F] disabled:opacity-50"
      >
        {saveMutation.isPending ? 'Saving…' : 'Save About me'}
      </button>
    </form>
  );
}
