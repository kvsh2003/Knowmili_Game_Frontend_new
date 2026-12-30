import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarCheck2, Check, ExternalLink, FileText, Lock, Video, X } from 'lucide-react';
import { useAuthStore } from '@/stores/auth.store';
import { ecoFetch } from '../api/ecosystemClient';
import { formatMoney } from '../components/EcosystemUiPrimitives';
import {
  CONDUCTING_MODE_META,
  TeacherPublicBookingCalendar,
  buildHireBookingSearchParams,
  formatReadableDateKey,
  parseSlotsFromSearchParams,
  sanitizeSlotsForLevelHire,
  type BookableTeacherSlot,
  type LegacyWeeklySchedule,
  type PublicAvailabilitySchedule,
  type PublicUpcomingSession,
} from '../components/TeacherPublicBookingSlots';
import {
  calculateMultiSlotPackagePricing,
  discountLabel,
  formatPackageHoursSummary,
  getWeekBoundsForDateKey,
  isCustomSlotBookingAllowed,
  teachingPackageQuote,
} from '../teachingPackagePrice';

type HirePackage = {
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
  discountType?: string;
  discountValue?: number;
  currency: string;
  durationDays: number;
  liveClassesCount?: number;
  classDurationMinutes?: number;
  hourlyRate?: number;
  hoursPerDay?: number;
  daysPerWeek?: number;
  weeksPerMonth?: number;
  teachingDaysCount?: number;
  totalHours?: number;
  assignmentsCount?: number;
  features: string[];
};

type TeacherProfileResponse = {
  teacher: {
    userId: string;
    fullName: string;
    displayName?: string;
    avatarUrl: string;
    professionalTitle: string;
    timezone?: string;
    offersGroupClasses?: boolean;
    supportedCourseDetails?: Array<{ courseId: string; title: string }>;
  };
  schedule?: LegacyWeeklySchedule | null;
  availabilitySchedules?: PublicAvailabilitySchedule[];
  upcomingSessions?: PublicUpcomingSession[];
  packages: HirePackage[];
};

type BookedClassSummary = {
  id: string;
  title: string;
  classType: string;
  bookingMode: 'INDIVIDUAL' | 'GROUP' | 'SPECIAL';
  bookedDate: string;
  bookedStartTime: string;
  bookedEndTime: string;
  timezone: string;
  meetingLink?: string;
  presentationDriveUrl?: string;
  presentationTitle?: string;
  tuteLinks?: Array<{ id?: string; title: string; driveUrl: string }>;
};

type CheckoutResult = {
  paymentId?: string;
  status: string;
  failureReason?: string;
  contractId?: string | null;
  receiptNumber?: string;
  bookedClass?: BookedClassSummary | null;
  bookedClasses?: BookedClassSummary[];
};

type PayMethod = 'CARD' | 'APPLE_PAY' | 'GOOGLE_PAY';

const COUNTRIES = [
  'Sri Lanka',
  'Japan',
  'Germany',
  'Australia',
  'United Kingdom',
  'Canada',
  'United States',
  'South Korea',
];

async function loadTeacherProfile(teacherId: string): Promise<TeacherProfileResponse> {
  try {
    return await ecoFetch<TeacherProfileResponse>(`/teacher-ecosystem/lecturers/${teacherId}`);
  } catch {
    return ecoFetch<TeacherProfileResponse>(`/teacher-ecosystem/marketplace/teachers/${teacherId}`);
  }
}

function packageLabel(pkg: HirePackage) {
  if (pkg.packageType === 'HOUR_HIRE') return '1 Hour';
  if (pkg.packageType === 'DAY_HIRE') return 'One day';
  if (pkg.packageType === 'LEVEL_HIRE') {
    return `${pkg.levelTitle || `Level ${pkg.levelNumber || 1}`} · ${pkg.durationDays} day${pkg.durationDays === 1 ? '' : 's'}`;
  }
  if (pkg.packageType === 'MONTH_HIRE') return 'One month';
  if (pkg.packageType === 'FULL_COURSE_HIRE') return 'Full course';
  return pkg.name;
}

function packageHint(pkg: HirePackage) {
  return formatPackageHoursSummary(pkg);
}

export function TeacherHireCheckoutPage() {
  const { teacherId = '', userId } = useParams();
  const [searchParams] = useSearchParams();
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const profilePath = userId ? `/${userId}/teachers/${teacherId}` : `/teachers/${teacherId}`;

  const [selectedPkgId, setSelectedPkgId] = useState(searchParams.get('packageId') ?? '');
  const [selectedSlots, setSelectedSlots] = useState<BookableTeacherSlot[]>(() =>
    parseSlotsFromSearchParams(searchParams),
  );
  const [pickerExpanded, setPickerExpanded] = useState(
    () => parseSlotsFromSearchParams(searchParams).length === 0,
  );
  const [country, setCountry] = useState('Sri Lanka');
  const [method, setMethod] = useState<PayMethod>('CARD');
  const [cardName, setCardName] = useState(user?.displayName ?? '');
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');
  const [coupon, setCoupon] = useState('');
  const [couponNote, setCouponNote] = useState('');
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [checkoutReceipt, setCheckoutReceipt] = useState<CheckoutResult | null>(null);

  const {
    data,
    isLoading,
    isError,
    error: loadError,
  } = useQuery({
    queryKey: ['eco-public-teacher', teacherId],
    queryFn: () => loadTeacherProfile(teacherId),
    enabled: Boolean(teacherId),
  });

  const teacher = data?.teacher;
  const packages = useMemo(() => data?.packages ?? [], [data?.packages]);
  const firstUnlockedPkg = useMemo(
    () =>
      packages.find((pkg) => pkg.packageType === 'DAY_HIRE') ??
      packages.find((pkg) => pkg.packageType === 'LEVEL_HIRE'),
    [packages],
  );
  const selected = useMemo(() => {
    if (selectedPkgId) {
      const explicit = packages.find((pkg) => pkg.id === selectedPkgId);
      if (explicit) return explicit;
    }
    if (selectedSlots.length > 0) {
      const firstCourseId = selectedSlots[0]?.courseIds[0];
      if (firstCourseId) {
        const unlockedByCourse = packages.find(
          (pkg) => pkg.courseId === firstCourseId && isCustomSlotBookingAllowed(pkg.packageType),
        );
        if (unlockedByCourse) return unlockedByCourse;
      }
      if (firstUnlockedPkg) return firstUnlockedPkg;
    }
    return packages[0] ?? null;
  }, [packages, selectedPkgId, selectedSlots, firstUnlockedPkg]);

  const canPickDates = selected ? isCustomSlotBookingAllowed(selected.packageType) : false;
  const isLevelHire = selected?.packageType === 'LEVEL_HIRE';
  const requiredLevelDays = isLevelHire && selected ? Math.max(1, selected.durationDays) : 0;

  const effectiveSlots = useMemo(() => {
    if (!canPickDates) return [];
    if (isLevelHire) return sanitizeSlotsForLevelHire(selectedSlots, requiredLevelDays);
    return selectedSlots;
  }, [canPickDates, isLevelHire, requiredLevelDays, selectedSlots]);

  const handleSelectPackage = (pkg: HirePackage) => {
    setSelectedPkgId(pkg.id);
    setError('');
    if (!isCustomSlotBookingAllowed(pkg.packageType)) {
      setSelectedSlots([]);
      return;
    }
    if (pkg.packageType === 'LEVEL_HIRE') {
      const reqDays = Math.max(1, pkg.durationDays);
      const cleaned = sanitizeSlotsForLevelHire(selectedSlots, reqDays);
      setSelectedSlots(cleaned);
      if (cleaned.length < reqDays) setPickerExpanded(true);
    }
  };

  const multiPricing = useMemo(
    () => (selected ? calculateMultiSlotPackagePricing(selected, effectiveSlots) : null),
    [selected, effectiveSlots],
  );
  const publicName = teacher ? teacher.displayName || teacher.fullName : '';

  const pay = async () => {
    if (!user) {
      const query = buildHireBookingSearchParams(effectiveSlots, selected?.id);
      void navigate(`/login?redirect=${encodeURIComponent(`${profilePath}/hire${query}`)}`);
      return;
    }
    if (!selected || !multiPricing) {
      setError('This teacher has not published a hire price yet.');
      return;
    }
    if (isLevelHire) {
      if (effectiveSlots.length !== requiredLevelDays) {
        setError(
          `Select exactly ${requiredLevelDays} Individual (1-on-1) class date${requiredLevelDays === 1 ? '' : 's'} within the same week before paying.`,
        );
        setPickerExpanded(true);
        return;
      }
      const weekStarts = new Set(
        effectiveSlots.map((s) => getWeekBoundsForDateKey(s.dateKey).weekStartKey),
      );
      if (weekStarts.size > 1 || effectiveSlots.some((s) => s.mode !== 'INDIVIDUAL')) {
        setError(
          'All selected class dates for a Course Level hire must be Individual (1-on-1) slots within the same week.',
        );
        setPickerExpanded(true);
        return;
      }
    }
    if (method === 'CARD') {
      const digits = cardNumber.replace(/\D/g, '');
      if (
        digits.length < 12 ||
        !cardName.trim() ||
        expiry.replace(/\D/g, '').length < 4 ||
        cvc.replace(/\D/g, '').length < 3
      ) {
        setError('Enter the card name, number, expiry, and security code.');
        return;
      }
    }
    setPaying(true);
    setError('');
    try {
      const firstSlot = canPickDates ? effectiveSlots[0] : undefined;
      const slotDescriptions = effectiveSlots.map(
        (s) =>
          `${CONDUCTING_MODE_META[s.mode].shortLabel} on ${s.dateKey} (${s.startTime}–${s.endTime} ${s.timezone})`,
      );
      const scheduleNoteParts = [`Billing country: ${country}`];
      if (slotDescriptions.length > 0) {
        scheduleNoteParts.unshift(
          `Booked ${effectiveSlots.length} slot(s): ${slotDescriptions.join('; ')}`,
        );
      }

      const bookingSlotsPayload = effectiveSlots.map((s) => ({
        bookingMode: s.mode,
        bookedDate: s.dateKey,
        bookedStartTime: s.startTime,
        bookedEndTime: s.endTime,
        bookedTimezone: s.timezone,
        bookedStartTimeUtc: s.startTimeUtc,
        bookedEndTimeUtc: s.endTimeUtc,
        ...(s.availabilityScheduleId ? { availabilityScheduleId: s.availabilityScheduleId } : {}),
        ...(s.targetLiveClassId ? { targetLiveClassId: s.targetLiveClassId } : {}),
        sessionTitle: s.title,
      }));

      const hire = await ecoFetch<{ id: string }>('/teacher-ecosystem/student/hire-requests', {
        method: 'POST',
        body: JSON.stringify({
          teacherId,
          courseId: selected.courseId,
          packageId: selected.id,
          learningGoals:
            effectiveSlots.length > 0
              ? `Hire ${publicName} for ${packageLabel(selected)} on ${selected.courseTitle} and book ${effectiveSlots.length} class slot(s): ${slotDescriptions.slice(0, 6).join(', ')}.`
              : `Hire this teacher for ${packageLabel(selected)} on ${selected.courseTitle}.`,
          preferredScheduleNotes: scheduleNoteParts.join(' · ').slice(0, 990),
          payNow: true,
          ...(firstSlot
            ? {
                bookingMode: firstSlot.mode,
                bookedDate: firstSlot.dateKey,
                bookedStartTime: firstSlot.startTime,
                bookedEndTime: firstSlot.endTime,
                bookedTimezone: firstSlot.timezone,
                bookedStartTimeUtc: firstSlot.startTimeUtc,
                bookedEndTimeUtc: firstSlot.endTimeUtc,
                ...(firstSlot.availabilityScheduleId
                  ? { availabilityScheduleId: firstSlot.availabilityScheduleId }
                  : {}),
                ...(firstSlot.targetLiveClassId
                  ? { targetLiveClassId: firstSlot.targetLiveClassId }
                  : {}),
                sessionTitle: firstSlot.title,
                bookingSlots: bookingSlotsPayload,
              }
            : {}),
          idempotencyKey: `hirepay_${user.id}_${selected.id}_${Date.now()}`,
        }),
      });
      const digits = cardNumber.replace(/\D/g, '');
      const paymentRes = await ecoFetch<CheckoutResult>(
        '/teacher-ecosystem/student/payments/checkout',
        {
          method: 'POST',
          body: JSON.stringify({
            hireRequestId: hire.id,
            paymentKind: 'INITIAL_HIRE',
            paymentMethod: method,
            cardBrand: method === 'CARD' ? 'VISA' : method,
            cardLast4: method === 'CARD' ? digits.slice(-4) : '0000',
            idempotencyKey: `pay_${hire.id}_${method}_${Date.now()}`,
          }),
        },
      );
      if (paymentRes.status === 'FAILED') {
        setError(paymentRes.failureReason || 'Payment authorization was declined.');
        return;
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['eco-public-teacher', teacherId] }),
        queryClient.invalidateQueries({ queryKey: ['eco-my-teachers'] }),
        queryClient.invalidateQueries({ queryKey: ['eco-student-feed'] }),
        queryClient.invalidateQueries({ queryKey: ['eco-teacher-students'] }),
      ]);
      setCheckoutReceipt(paymentRes);
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment could not be completed.');
    } finally {
      setPaying(false);
    }
  };

  if (isLoading) {
    return <div className="mx-auto my-10 h-96 max-w-5xl animate-pulse rounded-sm bg-slate-100" />;
  }

  if (isError || !teacher) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <p className="text-sm font-bold text-slate-600">
          {loadError instanceof Error ? loadError.message : 'This teacher is not available.'}
        </p>
        <Link to={profilePath} className="mt-4 inline-flex text-sm font-bold text-[#5624d0]">
          Back to teacher
        </Link>
      </div>
    );
  }

  const confirmedBookings: BookedClassSummary[] =
    checkoutReceipt?.bookedClasses && checkoutReceipt.bookedClasses.length > 0
      ? checkoutReceipt.bookedClasses
      : checkoutReceipt?.bookedClass
        ? [checkoutReceipt.bookedClass]
        : effectiveSlots.map((s) => ({
            id: s.slotKey,
            title: s.title,
            classType: s.mode,
            bookingMode: s.mode,
            bookedDate: s.dateKey,
            bookedStartTime: s.startTime,
            bookedEndTime: s.endTime,
            timezone: s.timezone,
          }));

  return (
    <div className="min-h-screen bg-[#f7f9fa] text-[#1c1d1f]">
      <header className="border-b border-[#d1d7dc] bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Link to="/" className="flex items-center gap-2">
            <img
              src="/images/knowmili-logo.jpg.png"
              alt="Knowmili"
              className="h-8 w-8 rounded-full object-cover"
            />
            <span className="text-xl font-black">Knowmili</span>
          </Link>
          <Link to={profilePath} className="text-sm font-bold text-[#5624d0] hover:underline">
            Cancel
          </Link>
        </div>
      </header>

      {done ? (
        <div className="mx-auto max-w-2xl px-4 py-14 text-center">
          <Check className="mx-auto h-10 w-10 text-emerald-600" />
          <h1 className="mt-4 text-2xl font-black">You hired {publicName}</h1>
          <p className="mt-2 text-sm text-slate-600">
            Payment is complete. Your teacher workspace, join links, and class bookings are now live
            under My Teachers (and visible to {publicName} in My Students).
          </p>

          {confirmedBookings.length > 0 && (
            <div className="mt-6 rounded-sm border border-emerald-200 bg-white p-5 text-left shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-black text-emerald-800 uppercase">
                  Confirmed Class Booking{confirmedBookings.length === 1 ? '' : 's'} (
                  {confirmedBookings.length})
                </span>
                {checkoutReceipt?.receiptNumber && (
                  <span className="text-[11px] font-bold text-slate-500">
                    Receipt: {checkoutReceipt.receiptNumber}
                  </span>
                )}
              </div>

              <div className="mt-3 space-y-2.5">
                {confirmedBookings.map((b) => (
                  <div
                    key={b.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-slate-200 bg-slate-50/70 p-3 text-xs"
                  >
                    <div>
                      <p className="text-sm font-black text-slate-900">{b.title}</p>
                      <p className="mt-0.5 font-bold text-slate-700">
                        {formatReadableDateKey(b.bookedDate)} · {b.bookedStartTime}–
                        {b.bookedEndTime} ({b.timezone})
                      </p>
                      <p className="mt-0.5 font-semibold text-[#5624d0]">
                        Mode: {CONDUCTING_MODE_META[b.bookingMode ?? 'INDIVIDUAL'].label}
                      </p>
                      {(b.tuteLinks ?? []).map((t) => (
                        <a
                          key={t.driveUrl}
                          href={t.driveUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1 inline-flex items-center gap-1 font-bold text-emerald-700 hover:underline"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          Tute: {t.title}
                        </a>
                      ))}
                    </div>
                    {b.meetingLink && (
                      <a
                        href={b.meetingLink}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-sm bg-[#1c1d1f] px-3 py-1.5 text-xs font-black text-white"
                      >
                        <Video className="h-3.5 w-3.5" />
                        Join Class
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              to={`/${user?.id}/dashboard/my-teachers`}
              className="inline-flex rounded-sm bg-[#a435f0] px-5 py-3 text-sm font-black text-white"
            >
              Open My Teachers
            </Link>
            {checkoutReceipt?.contractId && (
              <Link
                to={`/${user?.id}/dashboard/my-teachers/${checkoutReceipt.contractId}`}
                className="inline-flex rounded-sm border border-slate-300 bg-white px-5 py-3 text-sm font-black text-slate-800"
              >
                Open Learning Workspace
              </Link>
            )}
          </div>
        </div>
      ) : (
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 lg:grid-cols-[minmax(0,1fr)_350px]">
          <section>
            <h1 className="text-3xl font-black">Checkout and start learning</h1>

            <div className="mt-6 flex gap-4">
              <img
                src={teacher.avatarUrl || '/images/knowmili-logo.jpg.png'}
                alt={publicName}
                className="h-16 w-28 rounded-sm object-cover"
              />
              <div>
                <p className="text-sm font-black">{publicName}</p>
                <p className="mt-1 text-sm text-slate-600">{teacher.professionalTitle}</p>
                {selected && (
                  <p className="mt-1 text-xs font-bold text-slate-500">{selected.courseTitle}</p>
                )}
              </div>
            </div>

            <h2 className="mt-8 text-lg font-black">Hire options</h2>
            {packages.length === 0 ? (
              <p className="mt-3 rounded-sm border border-slate-200 bg-white p-4 text-sm text-slate-600">
                This teacher has not published hire prices yet.
              </p>
            ) : (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {packages.map((pkg) => {
                  const baseQuote = teachingPackageQuote(pkg);
                  const pkgAllowsCustomSlots = isCustomSlotBookingAllowed(pkg.packageType);
                  const pkgSlotsForCalc = !pkgAllowsCustomSlots
                    ? []
                    : pkg.packageType === 'LEVEL_HIRE'
                      ? sanitizeSlotsForLevelHire(effectiveSlots, Math.max(1, pkg.durationDays))
                      : effectiveSlots;
                  const pkgMulti = calculateMultiSlotPackagePricing(pkg, pkgSlotsForCalc);
                  const active = selected?.id === pkg.id;
                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() => handleSelectPackage(pkg)}
                      className={`rounded-sm border p-4 text-left ${
                        active ? 'border-[#1c1d1f] bg-white shadow-sm' : 'border-slate-300 bg-white'
                      }`}
                    >
                      <span className="flex items-start gap-2">
                        <span
                          className={`mt-0.5 flex h-4 w-4 items-center justify-center rounded-full border ${
                            active ? 'border-[#5624d0]' : 'border-slate-400'
                          }`}
                        >
                          {active && <span className="h-2 w-2 rounded-full bg-[#5624d0]" />}
                        </span>
                        <span>
                          <span className="flex flex-wrap items-center gap-1.5 text-sm font-black">
                            <span>{packageLabel(pkg)}</span>
                            {pkgAllowsCustomSlots ? (
                              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800">
                                {pkg.packageType === 'LEVEL_HIRE'
                                  ? `${pkg.durationDays} Individual day${pkg.durationDays === 1 ? '' : 's'} (same week)`
                                  : 'Custom dates'}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-extrabold text-slate-700">
                                <Lock className="h-2.5 w-2.5" />
                                Fixed dates & price
                              </span>
                            )}
                          </span>
                          <span className="mt-1 block text-sm font-black">
                            {pkgMulti.hasDiscount && (
                              <span className="mr-2 text-xs font-bold text-slate-400 line-through">
                                {formatMoney(pkgMulti.totalListPrice, pkg.currency)}
                              </span>
                            )}
                            {formatMoney(pkgMulti.totalSalePrice, pkg.currency)}
                          </span>
                          {pkgSlotsForCalc.length > 0 && pkgMulti.billingUnits !== 1 && (
                            <span className="mt-0.5 block text-[11px] font-bold text-[#5624d0]">
                              Unit {formatMoney(baseQuote.salePrice, pkg.currency)} ×{' '}
                              {pkgMulti.billingUnits} ({pkgSlotsForCalc.length} slots)
                            </span>
                          )}
                          {baseQuote.hasDiscount && (
                            <span className="mt-1 inline-flex rounded-sm bg-emerald-100 px-1.5 py-0.5 text-[10px] font-black text-emerald-800">
                              {discountLabel(baseQuote, pkg.currency, formatMoney)}
                            </span>
                          )}
                          <span className="mt-2 block text-xs text-slate-500">
                            {packageHint(pkg)}
                          </span>
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {selected && (
              <div className="mt-6">
                <h2 className="text-lg font-black">Included</h2>
                <ul className="mt-3 space-y-2 text-sm text-slate-700">
                  {(selected.features.length > 0
                    ? selected.features
                    : ['Teacher support for the selected hire option', 'Course messaging support']
                  ).map((feature) => (
                    <li key={feature} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0" />
                      {feature}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Multi-Slot Booking Dates & Session Times Selector */}
            <div className="mt-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-black">Class booking dates & session times</h2>
                  <p className="text-xs text-slate-600">
                    {!canPickDates
                      ? 'Locked for fixed packages — fixed price and teacher-arranged class dates apply.'
                      : isLevelHire
                        ? `Select ${requiredLevelDays} Individual (1-on-1) class date${requiredLevelDays === 1 ? '' : 's'} within the same week.`
                        : 'Book one or multiple slots on the same day or across several days in a single payment.'}
                  </p>
                </div>
                {canPickDates && effectiveSlots.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPickerExpanded((prev) => !prev)}
                    className="text-xs font-black text-[#5624d0] hover:underline"
                  >
                    {pickerExpanded ? 'Done selecting dates' : '+ Add / change dates'}
                  </button>
                )}
              </div>

              {!canPickDates ? (
                <div className="mt-3">
                  <TeacherPublicBookingCalendar
                    selectedSlots={[]}
                    onChangeSlots={() => {}}
                    locked
                    lockedPackageLabel={selected ? packageLabel(selected) : undefined}
                    onUnlockSwitch={
                      firstUnlockedPkg ? () => handleSelectPackage(firstUnlockedPkg) : undefined
                    }
                    unlockSwitchLabel={
                      firstUnlockedPkg
                        ? `Switch to ${packageLabel(firstUnlockedPkg)} to pick dates`
                        : undefined
                    }
                    compact
                  />
                </div>
              ) : effectiveSlots.length > 0 &&
                !pickerExpanded &&
                (!isLevelHire || effectiveSlots.length === requiredLevelDays) ? (
                <div className="mt-3 rounded-sm border-2 border-[#a435f0] bg-white p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <CalendarCheck2 className="h-5 w-5 text-[#a435f0]" />
                      <span className="text-xs font-black text-[#5624d0] uppercase">
                        {effectiveSlots.length} Selected Slot
                        {effectiveSlots.length === 1 ? '' : 's'}
                      </span>
                      {multiPricing && (
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                          {multiPricing.totalBookedHours} hr
                          {multiPricing.totalBookedHours === 1 ? '' : 's'} total
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setPickerExpanded(true)}
                      className="rounded-sm border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                    >
                      + Add / change slots
                    </button>
                  </div>

                  <div className="mt-3 space-y-2">
                    {effectiveSlots.map((slot) => (
                      <div
                        key={slot.slotKey}
                        className="flex items-center justify-between gap-2 rounded-sm border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs"
                      >
                        <div>
                          <span
                            className={`mr-2 inline-block rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${
                              CONDUCTING_MODE_META[slot.mode].badgeClass
                            }`}
                          >
                            {CONDUCTING_MODE_META[slot.mode].shortLabel}
                          </span>
                          <span className="font-black text-slate-900">
                            {formatReadableDateKey(slot.dateKey)} · {slot.startTime}–{slot.endTime}{' '}
                            ({slot.timezone})
                          </span>
                          {slot.title && (
                            <p className="mt-0.5 text-[11px] font-semibold text-slate-600">
                              {slot.title}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedSlots((prev) =>
                              prev.filter((item) => item.slotKey !== slot.slotKey),
                            )
                          }
                          aria-label={`Remove ${slot.dateKey} ${slot.startTime}`}
                          className="rounded-full p-1 text-slate-500 hover:bg-slate-200 hover:text-rose-600"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="mt-3">
                  <TeacherPublicBookingCalendar
                    availabilitySchedules={data?.availabilitySchedules}
                    upcomingSessions={data?.upcomingSessions}
                    legacySchedule={data?.schedule}
                    defaultTimezone={teacher.timezone || data?.schedule?.timezone}
                    offersGroupClasses={teacher.offersGroupClasses}
                    supportedCourses={teacher.supportedCourseDetails}
                    selectedSlots={effectiveSlots}
                    onChangeSlots={setSelectedSlots}
                    bookingRule={
                      isLevelHire && selected
                        ? {
                            kind: 'LEVEL_HIRE',
                            requiredDays: requiredLevelDays,
                            levelTitle: selected.levelTitle || `Level ${selected.levelNumber || 1}`,
                          }
                        : { kind: 'DAY_HIRE' }
                    }
                    estimatedTotalLabel={
                      multiPricing && selected
                        ? formatMoney(multiPricing.totalSalePrice, selected.currency)
                        : undefined
                    }
                    compact
                  />
                </div>
              )}
            </div>

            <div className="mt-8">
              <h2 className="text-lg font-black">Billing country</h2>
              <select
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="mt-3 h-12 w-full max-w-md rounded-sm border border-[#1c1d1f] bg-white px-3 text-sm"
              >
                {COUNTRIES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-8">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-black">Payment method</h2>
                <p className="flex items-center gap-1 text-xs text-slate-500">
                  <Lock className="h-3.5 w-3.5" />
                  Secure checkout
                </p>
              </div>

              <div className="mt-3 overflow-hidden rounded-sm border border-slate-300 bg-white">
                {(
                  [
                    ['CARD', 'Card'],
                    ['APPLE_PAY', 'Apple Pay'],
                    ['GOOGLE_PAY', 'Google Pay'],
                  ] as const
                ).map(([id, label]) => (
                  <label
                    key={id}
                    className="flex cursor-pointer items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 last:border-b-0"
                  >
                    <span className="flex items-center gap-3 text-sm font-bold">
                      <input
                        type="radio"
                        name="pay-method"
                        checked={method === id}
                        onChange={() => setMethod(id)}
                      />
                      {label}
                    </span>
                    {id === 'CARD' && (
                      <span className="text-[10px] font-black tracking-wide text-slate-500">
                        VISA · MC · AMEX · JCB
                      </span>
                    )}
                  </label>
                ))}
              </div>

              {method === 'CARD' && (
                <div className="mt-4 max-w-md space-y-3">
                  <label className="block text-xs font-bold">
                    Name on card
                    <input
                      value={cardName}
                      onChange={(e) => setCardName(e.target.value)}
                      className="mt-1 h-11 w-full rounded-sm border border-slate-400 px-3 text-sm"
                    />
                  </label>
                  <label className="block text-xs font-bold">
                    Card number
                    <input
                      inputMode="numeric"
                      value={cardNumber}
                      onChange={(e) =>
                        setCardNumber(
                          e.target.value
                            .replace(/\D/g, '')
                            .slice(0, 16)
                            .replace(/(\d{4})(?=\d)/g, '$1 ')
                            .trim(),
                        )
                      }
                      placeholder="1234 5678 9012 3456"
                      className="mt-1 h-11 w-full rounded-sm border border-slate-400 px-3 text-sm"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block text-xs font-bold">
                      Expiry
                      <input
                        value={expiry}
                        onChange={(e) => {
                          const raw = e.target.value.replace(/\D/g, '').slice(0, 4);
                          setExpiry(raw.length > 2 ? `${raw.slice(0, 2)}/${raw.slice(2)}` : raw);
                        }}
                        placeholder="MM/YY"
                        className="mt-1 h-11 w-full rounded-sm border border-slate-400 px-3 text-sm"
                      />
                    </label>
                    <label className="block text-xs font-bold">
                      Security code
                      <input
                        inputMode="numeric"
                        value={cvc}
                        onChange={(e) => setCvc(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        placeholder="CVC"
                        className="mt-1 h-11 w-full rounded-sm border border-slate-400 px-3 text-sm"
                      />
                    </label>
                  </div>
                </div>
              )}

              {method !== 'CARD' && (
                <p className="mt-4 text-sm text-slate-600">
                  {method === 'APPLE_PAY' ? 'Apple Pay' : 'Google Pay'} will charge the total amount
                  shown in the summary.
                </p>
              )}
            </div>
          </section>

          <aside className="lg:sticky lg:top-6 lg:self-start">
            <div className="rounded-sm border border-slate-200 bg-white p-5">
              <h2 className="text-lg font-black">Summary</h2>

              {effectiveSlots.length > 0 && (
                <div className="mt-3 rounded-sm border border-[#a435f0]/30 bg-[#faf5ff] p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <p className="font-black text-[#5624d0]">
                      {effectiveSlots.length} Booked Slot{effectiveSlots.length === 1 ? '' : 's'}
                    </p>
                    {multiPricing && (
                      <span className="font-bold text-slate-700">
                        {multiPricing.totalBookedHours} hr
                        {multiPricing.totalBookedHours === 1 ? '' : 's'}
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 max-h-36 space-y-1 overflow-y-auto">
                    {effectiveSlots.map((slot) => (
                      <p key={`sum-${slot.slotKey}`} className="font-semibold text-slate-800">
                        <span className="font-bold text-slate-900">
                          {formatReadableDateKey(slot.dateKey)}
                        </span>{' '}
                        · {slot.startTime}–{slot.endTime}
                      </p>
                    ))}
                  </div>
                </div>
              )}

              {multiPricing && selected && (
                <div className="mt-4 space-y-2 text-sm">
                  <div className="flex items-start justify-between gap-3 text-xs text-slate-600">
                    <span>Unit price ({packageLabel(selected)}):</span>
                    <span>{formatMoney(multiPricing.unitSalePrice, selected.currency)}</span>
                  </div>
                  {(effectiveSlots.length > 0 || !canPickDates) && (
                    <div className="flex items-start justify-between gap-3 text-xs text-slate-600">
                      <span>Booking breakdown:</span>
                      <span className="text-right font-semibold">
                        {multiPricing.breakdownLabel}
                      </span>
                    </div>
                  )}
                  <div className="flex items-start justify-between gap-3">
                    <span>Original total:</span>
                    <span>{formatMoney(multiPricing.totalListPrice, selected.currency)}</span>
                  </div>
                  {multiPricing.hasDiscount && (
                    <div className="flex items-start justify-between gap-3 text-emerald-700">
                      <span>Discount:</span>
                      <span>
                        -
                        {formatMoney(
                          multiPricing.totalListPrice - multiPricing.totalSalePrice,
                          selected.currency,
                        )}
                      </span>
                    </div>
                  )}
                </div>
              )}

              <div className="mt-3 flex items-start justify-between gap-3 border-t border-slate-200 pt-3 text-base font-black">
                <span>Total payment:</span>
                <span>
                  {multiPricing && selected
                    ? formatMoney(multiPricing.totalSalePrice, selected.currency)
                    : '—'}
                </span>
              </div>

              <div className="mt-5 rounded-sm bg-[#f3e8ff] p-3">
                <p className="text-sm font-black text-[#5624d0]">Coupon</p>
                <div className="mt-2 flex gap-2">
                  <input
                    value={coupon}
                    onChange={(e) => setCoupon(e.target.value)}
                    placeholder="Enter coupon"
                    className="h-10 flex-1 rounded-sm border border-slate-300 px-3 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setCouponNote(
                        coupon.trim()
                          ? 'This coupon is not valid for this hire.'
                          : 'Enter a coupon code.',
                      )
                    }
                    className="rounded-sm bg-[#5624d0] px-3 text-xs font-black text-white"
                  >
                    Apply
                  </button>
                </div>
                {couponNote && <p className="mt-2 text-xs text-slate-600">{couponNote}</p>}
              </div>

              <p className="mt-4 text-[11px] leading-5 text-slate-500">
                By completing this hire you pay the total calculated from the teacher’s published
                package rate and your selected booking slots.
              </p>

              {error && <p className="mt-3 text-xs font-bold text-rose-600">{error}</p>}

              <button
                type="button"
                disabled={paying || !selected}
                onClick={() => void pay()}
                className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-sm bg-[#a435f0] text-sm font-black text-white disabled:opacity-50"
              >
                <Lock className="h-4 w-4" />
                {paying
                  ? 'Processing...'
                  : method === 'APPLE_PAY'
                    ? 'Pay with Apple Pay'
                    : method === 'GOOGLE_PAY'
                      ? 'Pay with Google Pay'
                      : effectiveSlots.length > 0
                        ? `Pay ${multiPricing && selected ? formatMoney(multiPricing.totalSalePrice, selected.currency) : ''} & book ${effectiveSlots.length} slot${effectiveSlots.length === 1 ? '' : 's'}`
                        : 'Complete hire'}
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
