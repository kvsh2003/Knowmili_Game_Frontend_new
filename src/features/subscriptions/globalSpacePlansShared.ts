import { useEffect, useState } from 'react';
import { env } from '@/config/env';

export interface GlobalSpacePlan {
  id: string;
  name: string;
  tagline: string;
  monthlyPriceUsd: number;
  annualPriceUsd: number;
  seatsLabel: string;
  features: string[];
  ctaText: string;
  active: boolean;
}

export const DEFAULT_GLOBAL_SPACE_PLANS: GlobalSpacePlan[] = [
  {
    id: 'knowmili-student',
    name: 'Knowmili Student',
    tagline: 'For individual learners & exam candidates',
    monthlyPriceUsd: 9.99,
    annualPriceUsd: 89,
    seatsLabel: '1 Student Seat',
    features: [
      'Full access to all Japanese & SSW courses',
      'Unlimited Hearts & Daily Study Rewards',
      'All Games Store titles unlocked',
      'Kanji Stroke Order & Vocabulary Banks',
      'Knowmili AI Study Assistant',
    ],
    ctaText: 'Start Student Plan',
    active: true,
  },
  {
    id: 'knowmili-teams',
    name: 'Knowmili Teams',
    tagline: 'For study groups & small training teams',
    monthlyPriceUsd: 49,
    annualPriceUsd: 470,
    seatsLabel: 'Up to 10 Seats',
    features: [
      'Shared team progress & leaderboards',
      'Centralized billing & seat management',
      'Priority teacher booking discounts',
      'Team mock exam challenges',
      'Exportable progress reports',
    ],
    ctaText: 'Choose Teams',
    active: true,
  },
  {
    id: 'knowmili-enterprise',
    name: 'Knowmili Enterprise',
    tagline: 'For companies & global workforce training',
    monthlyPriceUsd: 199,
    annualPriceUsd: 1990,
    seatsLabel: '50+ Seats · Custom',
    features: [
      'Dedicated SSW & JLPT corporate tracks',
      'Custom mock exams & analytics reports',
      'Dedicated account manager',
      'SSO & enterprise security controls',
      'Bulk onboarding & HR dashboard',
    ],
    ctaText: 'Contact Enterprise',
    active: true,
  },
  {
    id: 'knowmili-schools',
    name: 'Knowmili Schools',
    tagline: 'For schools, academies & language institutes',
    monthlyPriceUsd: 149,
    annualPriceUsd: 1490,
    seatsLabel: 'Up to 100 Students',
    features: [
      'Teacher & classroom management tools',
      'Custom Kanji, Vocab & Exam banks',
      'Student attendance & progress tracking',
      'Live class scheduling & homework',
      'School-branded certificates',
    ],
    ctaText: 'Get Schools Plan',
    active: true,
  },
];

const UPDATE_EVENT = 'knowmili:global-space-plans-updated';

export async function fetchGlobalSpacePlans(): Promise<GlobalSpacePlan[]> {
  try {
    const res = await fetch(`${env.VITE_API_BASE_URL}/admin/global-space-plans`);
    if (!res.ok) return DEFAULT_GLOBAL_SPACE_PLANS;
    const data = (await res.json()) as { plans?: GlobalSpacePlan[] | null };
    return Array.isArray(data?.plans) && data.plans.length > 0
      ? data.plans
      : DEFAULT_GLOBAL_SPACE_PLANS;
  } catch {
    return DEFAULT_GLOBAL_SPACE_PLANS;
  }
}

export async function saveGlobalSpacePlans(plans: GlobalSpacePlan[]): Promise<void> {
  await fetch(`${env.VITE_API_BASE_URL}/admin/global-space-plans`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ plans }),
  });
  window.dispatchEvent(new Event(UPDATE_EVENT));
}

export function useGlobalSpacePlans(): GlobalSpacePlan[] {
  const [plans, setPlans] = useState<GlobalSpacePlan[]>(DEFAULT_GLOBAL_SPACE_PLANS);

  useEffect(() => {
    let mounted = true;
    const load = () => {
      void fetchGlobalSpacePlans().then((list) => {
        if (mounted) setPlans(list);
      });
    };
    load();
    window.addEventListener(UPDATE_EVENT, load);
    return () => {
      mounted = false;
      window.removeEventListener(UPDATE_EVENT, load);
    };
  }, []);

  return plans;
}
