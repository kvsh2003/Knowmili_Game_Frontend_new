import { useEffect, useState } from 'react';
import { env } from '@/config/env';

export type DirectMarketingPageKey =
  | 'course_subcategory'
  | 'user_dashboard'
  | 'games_store'
  | 'kanji_bank'
  | 'vocabulary_bank';

export type DirectMarketingPosition = 'top' | 'middle' | 'bottom';

export interface DirectMarketingPropertyItem {
  id: string;
  title: string;
  price: string;
  location: string;
  imageUrl: string;
  linkUrl: string;
}

export interface DirectMarketingCampaign {
  id: string;
  countryId?: string;
  companyName: string;
  companyLogoUrl: string;
  propertiesPageUrl: string;
  tagline: string;
  properties: DirectMarketingPropertyItem[];
  targetPages: string[];
  pagePositions?: Record<string, DirectMarketingPosition>;
  position: DirectMarketingPosition;
  active: boolean;
}

export const DIRECT_MARKETING_PAGE_OPTIONS: Array<{
  key: DirectMarketingPageKey;
  label: string;
}> = [
  { key: 'course_subcategory', label: 'Course Sub-Category Page' },
  { key: 'user_dashboard', label: 'User Dashboard' },
  { key: 'games_store', label: 'Games Store' },
  { key: 'kanji_bank', label: 'Kanji Bank' },
  { key: 'vocabulary_bank', label: 'Vocabulary Bank' },
];

const UPDATE_EVENT = 'knowmili:direct-marketing-updated';

export async function fetchDirectMarketingCampaigns(): Promise<DirectMarketingCampaign[]> {
  try {
    const res = await fetch(`${env.VITE_API_BASE_URL}/admin/direct-marketing`);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function saveDirectMarketingCampaign(
  payload: Omit<DirectMarketingCampaign, 'id'> & { id?: string },
): Promise<DirectMarketingCampaign | null> {
  const res = await fetch(`${env.VITE_API_BASE_URL}/admin/direct-marketing`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) return null;
  const saved = (await res.json()) as DirectMarketingCampaign;
  window.dispatchEvent(new Event(UPDATE_EVENT));
  return saved;
}

export async function deleteDirectMarketingCampaign(id: string): Promise<void> {
  await fetch(`${env.VITE_API_BASE_URL}/admin/direct-marketing/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  window.dispatchEvent(new Event(UPDATE_EVENT));
}

export function useDirectMarketingAds(
  pageKey: string,
  position?: DirectMarketingPosition,
): DirectMarketingCampaign[] {
  const [campaigns, setCampaigns] = useState<DirectMarketingCampaign[]>([]);

  useEffect(() => {
    let active = true;
    const load = () => {
      void fetchDirectMarketingCampaigns().then((list) => {
        if (active) setCampaigns(list);
      });
    };
    load();
    window.addEventListener(UPDATE_EVENT, load);
    return () => {
      active = false;
      window.removeEventListener(UPDATE_EVENT, load);
    };
  }, []);

  return campaigns.filter((c) => {
    if (!c.active || !c.targetPages.includes(pageKey)) return false;
    if (!position) return true;
    const perPagePos = c.pagePositions?.[pageKey] ?? c.position;
    return perPagePos === position;
  });
}
