export type TeachingPackageDiscountType = 'PERCENT' | 'AMOUNT';

export type TeachingPackageQuote = {
  listPrice: number;
  salePrice: number;
  hasDiscount: boolean;
  discountEnabled: boolean;
  discountType: TeachingPackageDiscountType;
  discountValue: number;
};

function roundMoney(amount: number, currency?: string) {
  const code = String(currency ?? '').toUpperCase();
  if (code === 'JPY' || code === 'KRW') return Math.round(amount);
  return Math.round(amount * 100) / 100;
}

export function teachingPackageQuote(pkg: {
  price?: number;
  listPrice?: number;
  salePrice?: number;
  currency?: string;
  discountEnabled?: boolean;
  discountType?: string;
  discountValue?: number;
}): TeachingPackageQuote {
  const listPrice = Math.max(0, Number(pkg.listPrice ?? pkg.price ?? 0));
  const discountType: TeachingPackageDiscountType =
    String(pkg.discountType ?? 'PERCENT').toUpperCase() === 'AMOUNT' ? 'AMOUNT' : 'PERCENT';
  const rawValue = Math.max(0, Number(pkg.discountValue ?? 0));
  const discountValue = discountType === 'PERCENT' ? Math.min(100, rawValue) : rawValue;
  const wantsDiscount = pkg.discountEnabled === true && discountValue > 0 && listPrice > 0;

  let salePrice = listPrice;
  if (wantsDiscount) {
    salePrice =
      discountType === 'PERCENT'
        ? listPrice * (1 - discountValue / 100)
        : Math.max(0, listPrice - discountValue);
  }
  salePrice = roundMoney(salePrice, pkg.currency);
  const hasDiscount = wantsDiscount && salePrice < listPrice;

  return {
    listPrice,
    salePrice: hasDiscount ? salePrice : Number(pkg.salePrice ?? listPrice),
    hasDiscount,
    discountEnabled: hasDiscount,
    discountType,
    discountValue: hasDiscount ? discountValue : 0,
  };
}

export function discountLabel(
  quote: TeachingPackageQuote,
  currency: string,
  formatMoney: (amount: number, currency?: string) => string,
) {
  if (!quote.hasDiscount) return '';
  if (quote.discountType === 'PERCENT') return `${quote.discountValue}% off`;
  return `${formatMoney(quote.discountValue, currency)} off`;
}

export function isCustomSlotBookingAllowed(packageType?: string): boolean {
  return packageType === 'DAY_HIRE' || packageType === 'LEVEL_HIRE';
}

export function getWeekBoundsForDateKey(dateKey: string): {
  weekStartKey: string;
  weekEndKey: string;
} {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1));
  const dow = dt.getUTCDay();
  const start = new Date(dt.getTime() - dow * 86400000);
  const end = new Date(start.getTime() + 6 * 86400000);
  return {
    weekStartKey: start.toISOString().slice(0, 10),
    weekEndKey: end.toISOString().slice(0, 10),
  };
}

export interface PackageHoursDescriptor {
  packageType?: string;
  durationDays?: number;
  liveClassesCount?: number;
  classDurationMinutes?: number;
  assignmentsCount?: number;
  levelNumber?: number;
  levelTitle?: string;
  hourlyRate?: number;
  hoursPerDay?: number;
  daysPerWeek?: number;
  weeksPerMonth?: number;
  teachingDaysCount?: number;
  totalHours?: number;
}

function fmtHrs(n: number): string {
  const clean = Math.round(n * 100) / 100;
  return `${clean} hr${clean === 1 ? '' : 's'}`;
}

export function formatPackageHoursSummary(pkg: PackageHoursDescriptor): string {
  const type = String(pkg.packageType ?? '');
  const hoursPerDay = Number(pkg.hoursPerDay ?? 0);
  const totalHours = Number(pkg.totalHours ?? 0);
  const teachingDays = Number(pkg.teachingDaysCount ?? 0);
  const daysPerWeek = Number(pkg.daysPerWeek ?? 0);
  const weeksPerMonth = Number(pkg.weeksPerMonth ?? 0);
  const durationDays = Number(pkg.durationDays ?? 0);

  if (type === 'HOUR_HIRE') {
    return '1 hour teaching session';
  }

  if (type === 'DAY_HIRE') {
    const hrs = totalHours > 0 ? totalHours : hoursPerDay > 0 ? hoursPerDay : 1;
    return `One day · ${fmtHrs(hrs)} teaching`;
  }

  if (type === 'MONTH_HIRE') {
    if (teachingDays > 0 || totalHours > 0 || hoursPerDay > 0) {
      const daysPart =
        weeksPerMonth > 0 && daysPerWeek > 0 && weeksPerMonth * daysPerWeek === teachingDays
          ? `${teachingDays} teaching days/mo (${daysPerWeek}d/wk × ${weeksPerMonth} wks)`
          : teachingDays > 0
            ? `${teachingDays} teaching days/mo${weeksPerMonth > 0 ? ` (${weeksPerMonth} wks)` : ''}`
            : 'One month';
      const perDayPart = hoursPerDay > 0 ? ` · ${fmtHrs(hoursPerDay)}/day` : '';
      const totalPart = totalHours > 0 ? ` · ${fmtHrs(totalHours)} total` : '';
      return `${daysPart}${perDayPart}${totalPart}`;
    }
    return 'One month hire';
  }

  if (type === 'LEVEL_HIRE') {
    const levelLabel = pkg.levelTitle || (pkg.levelNumber ? `Level ${pkg.levelNumber}` : 'Level');
    const days = durationDays > 0 ? durationDays : teachingDays > 0 ? teachingDays : 1;
    if (days === 1) {
      const hrs = totalHours > 0 ? totalHours : hoursPerDay > 0 ? hoursPerDay : 1;
      return `${levelLabel} · 1 Individual day · ${fmtHrs(hrs)} teaching`;
    }
    if (hoursPerDay > 0 || totalHours > 0) {
      const effDays = teachingDays > 0 ? teachingDays : days;
      const effTotal =
        totalHours > 0 ? totalHours : Math.round(effDays * (hoursPerDay || 1) * 100) / 100;
      const perDay = hoursPerDay > 0 ? ` · ${fmtHrs(hoursPerDay)}/day` : '';
      return `${levelLabel} · ${effDays} Individual days (same week)${perDay} · ${fmtHrs(effTotal)} total`;
    }
    return `${levelLabel} · ${days} Individual days (same week)`;
  }

  if (type === 'FULL_COURSE_HIRE') {
    return totalHours > 0
      ? `Until the course is finished · ${fmtHrs(totalHours)} total`
      : 'Until the course is finished';
  }

  if (totalHours > 0) {
    return `${fmtHrs(totalHours)} total · ${durationDays} days`;
  }

  const liveCount = Number(pkg.liveClassesCount ?? 0);
  const assignCount = Number(pkg.assignmentsCount ?? 0);
  return `${liveCount} live classes · ${assignCount} assignments · ${durationDays} days`;
}

export interface PricingSlotItem {
  dateKey?: string;
  bookedDate?: string;
  startTime?: string;
  bookedStartTime?: string;
  endTime?: string;
  bookedEndTime?: string;
  startTimeUtc?: string;
  endTimeUtc?: string;
}

export function getSlotDurationHours(slot: PricingSlotItem): number {
  if (slot.startTimeUtc && slot.endTimeUtc) {
    const s = new Date(slot.startTimeUtc).getTime();
    const e = new Date(slot.endTimeUtc).getTime();
    if (!Number.isNaN(s) && !Number.isNaN(e) && e > s) {
      return Math.max(0.25, Math.round(((e - s) / 3600000) * 100) / 100);
    }
  }
  const st = slot.startTime ?? slot.bookedStartTime ?? '';
  const et = slot.endTime ?? slot.bookedEndTime ?? '';
  if (/^\d{2}:\d{2}$/.test(st) && /^\d{2}:\d{2}$/.test(et)) {
    const [sh, sm] = st.split(':').map(Number);
    const [eh, em] = et.split(':').map(Number);
    const mins = (eh || 0) * 60 + (em || 0) - ((sh || 0) * 60 + (sm || 0));
    if (mins > 0) return Math.max(0.25, Math.round((mins / 60) * 100) / 100);
  }
  return 1;
}

export function calculateMultiSlotPackagePricing(
  pkg: PackageHoursDescriptor & {
    price?: number;
    listPrice?: number;
    salePrice?: number;
    currency?: string;
    discountEnabled?: boolean;
    discountType?: string;
    discountValue?: number;
  },
  slots: PricingSlotItem[],
) {
  const quote = teachingPackageQuote(pkg);
  const currency = pkg.currency ?? 'JPY';
  const packageType = String(pkg.packageType ?? '');
  const customSlotsAllowed = isCustomSlotBookingAllowed(packageType);
  const slotCount = customSlotsAllowed ? slots.length : 0;

  if (slotCount === 0) {
    return {
      slotCount: 0,
      uniqueDaysCount: 0,
      totalBookedHours: 0,
      billingUnits: 1,
      unitListPrice: quote.listPrice,
      unitSalePrice: quote.salePrice,
      totalListPrice: quote.listPrice,
      totalSalePrice: quote.salePrice,
      hasDiscount: quote.hasDiscount,
      breakdownLabel: customSlotsAllowed ? '1 package' : 'Fixed schedule & price',
    };
  }

  const hoursByDate = new Map<string, number>();
  let totalBookedHours = 0;
  slots.forEach((slot, idx) => {
    const hrs = getSlotDurationHours(slot);
    totalBookedHours += hrs;
    const dk =
      (slot.dateKey ?? slot.bookedDate ?? '').trim() ||
      (slot.startTimeUtc ? slot.startTimeUtc.slice(0, 10) : `day-${idx}`);
    hoursByDate.set(dk, (hoursByDate.get(dk) ?? 0) + hrs);
  });
  totalBookedHours = Math.round(totalBookedHours * 100) / 100;
  const uniqueDaysCount = hoursByDate.size;

  let billingUnits = 1;
  let breakdownLabel = `${slotCount} slot${slotCount === 1 ? '' : 's'} (${fmtHrs(totalBookedHours)})`;

  if (packageType === 'DAY_HIRE') {
    const includedPerDay = Math.max(
      0.25,
      Number(pkg.totalHours ?? pkg.hoursPerDay ?? 0) ||
        Math.max(0.25, Number(pkg.classDurationMinutes ?? 60) / 60),
    );
    let sumUnits = 0;
    for (const dayHrs of hoursByDate.values()) {
      sumUnits += dayHrs <= includedPerDay ? 1 : Math.round((dayHrs / includedPerDay) * 100) / 100;
    }
    billingUnits = Math.max(1, Math.round(sumUnits * 100) / 100);
    breakdownLabel = `${slotCount} slot${slotCount === 1 ? '' : 's'} across ${uniqueDaysCount} day${uniqueDaysCount === 1 ? '' : 's'} (${fmtHrs(totalBookedHours)})`;
  } else if (packageType === 'LEVEL_HIRE') {
    const requiredDays = Math.max(1, Number(pkg.durationDays ?? 1));
    billingUnits = 1;
    breakdownLabel = `${uniqueDaysCount} of ${requiredDays} level day${requiredDays === 1 ? '' : 's'} selected (${fmtHrs(totalBookedHours)})`;
  }

  const totalListPrice = roundMoney(quote.listPrice * billingUnits, currency);
  const totalSalePrice = roundMoney(quote.salePrice * billingUnits, currency);

  return {
    slotCount,
    uniqueDaysCount,
    totalBookedHours,
    billingUnits,
    unitListPrice: quote.listPrice,
    unitSalePrice: quote.salePrice,
    totalListPrice,
    totalSalePrice,
    hasDiscount: totalSalePrice < totalListPrice,
    breakdownLabel,
  };
}
