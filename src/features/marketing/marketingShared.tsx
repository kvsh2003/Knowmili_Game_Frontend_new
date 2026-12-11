import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { env } from '@/config/env';
import { useAuthStore } from '@/stores/auth.store';

export type AdPlacement = 'exam' | 'home' | 'courses' | 'dashboard' | 'learning-guide';

export interface MarketingAd {
  id: string;
  name: string;
  mediaType: 'image' | 'video';
  mediaUrl: string;
  clickUrl: string;
  placement: AdPlacement;
  audience: 'free' | 'all';
  active: boolean;
  durationSeconds: number;
  everyNQuestions: number;
  sortOrder: number;
}

export interface SocialProfile {
  id: string;
  platform: string;
  name: string;
  url: string;
  active: boolean;
}

export interface SocialPost {
  id: string;
  caption: string;
  mediaUrl: string;
  status: 'draft' | 'published';
  createdAt: string;
}

function useViewerPlan() {
  const userId = useAuthStore((state) => state.user?.id ?? '');
  const query = useQuery({
    queryKey: ['marketing-plan', userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const res = await fetch(
        `${env.VITE_API_BASE_URL}/catalog/course-access?userId=${encodeURIComponent(userId)}`,
        { cache: 'no-store' },
      );
      if (!res.ok) return 'free';
      const body = (await res.json()) as { planId?: string };
      return String(body.planId || 'FREE').toUpperCase() === 'FREE' ? 'free' : 'paid';
    },
  });
  if (!userId) return 'free';
  return query.data ?? 'free';
}

function usePlacementAds(placement: AdPlacement, plan: string) {
  return useQuery({
    queryKey: ['marketing-ads', placement, plan],
    queryFn: async () => {
      const params = new URLSearchParams({ placement, plan });
      const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/marketing/ads?${params}`, { cache: 'no-store' });
      if (!res.ok) return [] as MarketingAd[];
      const body = (await res.json()) as { ads?: MarketingAd[] };
      return body.ads ?? [];
    },
  });
}

function AdMedia({ ad }: { ad: MarketingAd }) {
  if (ad.mediaType === 'video') {
    return (
      <video src={ad.mediaUrl} className="aspect-video w-full bg-black object-contain" autoPlay muted playsInline controls />
    );
  }
  return <img src={ad.mediaUrl} alt={ad.name} className="aspect-video w-full object-cover" />;
}

export function PlacementAd({ placement }: { placement: Exclude<AdPlacement, 'exam'> }) {
  const plan = useViewerPlan();
  const { data: ads = [] } = usePlacementAds(placement, plan);
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (ads.length < 2) return;
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % ads.length), 8000);
    return () => window.clearInterval(timer);
  }, [ads.length]);
  const ad = ads[index];
  if (!ad) return null;
  return (
    <article className="overflow-hidden rounded-[28px] bg-white shadow-md shadow-black/5">
      <div className="flex items-center justify-between px-4 pt-3">
        <p className="text-[10px] font-extrabold tracking-[0.16em] text-slate-400">SPONSORED</p>
        <p className="text-xs font-bold text-slate-500">{ad.name}</p>
      </div>
      <div className="p-3">
        <AdMedia ad={ad} />
      </div>
      {ad.clickUrl && (
        <div className="px-4 pb-4">
          <a href={ad.clickUrl} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center rounded-full bg-[#11183C] px-4 text-xs font-extrabold text-white">
            Learn more
          </a>
        </div>
      )}
    </article>
  );
}

export function SocialStrip() {
  const { data } = useQuery({
    queryKey: ['marketing-social'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/marketing/social`, { cache: 'no-store' });
      if (!res.ok) return { profiles: [] as SocialProfile[], posts: [] as SocialPost[] };
      return (await res.json()) as { profiles: SocialProfile[]; posts: SocialPost[] };
    },
  });
  const profiles = data?.profiles ?? [];
  const post = data?.posts?.[0];
  if (profiles.length === 0 && !post) return null;
  return (
    <section className="overflow-hidden rounded-[28px] bg-[#11183C] p-4 text-white shadow-md shadow-black/10">
      <p className="text-[10px] font-extrabold tracking-[0.16em] text-[#ADFF2F]">KNOWMILI SOCIAL</p>
      {post && <p className="mt-2 text-sm font-bold leading-relaxed">{post.caption}</p>}
      {post?.mediaUrl && (
        <img src={post.mediaUrl} alt="" className="mt-3 max-h-56 w-full rounded-2xl object-cover" />
      )}
      {profiles.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {profiles.map((profile) => (
            <a key={profile.id} href={profile.url} target="_blank" rel="noreferrer" className="rounded-full bg-white/10 px-3 py-1 text-xs font-extrabold">
              {profile.platform} · {profile.name}
            </a>
          ))}
        </div>
      )}
    </section>
  );
}

export function ExamAdGate({
  enabled,
  levelNumber,
  questionIdx,
}: {
  enabled: boolean;
  levelNumber: number;
  questionIdx: number;
}) {
  const { data: ads = [] } = usePlacementAds('exam', 'free');
  const [watched, setWatched] = useState<Record<string, boolean>>({});
  const [remaining, setRemaining] = useState(0);
  const due = enabled
    ? ads.find((ad) => {
        const every = ad.everyNQuestions;
        const show = questionIdx === 0 || (every > 0 && questionIdx % every === 0);
        return show && !watched[`${ad.id}:${levelNumber}:${questionIdx}`];
      })
    : undefined;

  const dueKey = due ? `${due.id}:${levelNumber}:${questionIdx}` : '';
  const dueSeconds = due?.durationSeconds ?? 0;
  useEffect(() => {
    if (!dueKey) return;
    setRemaining(dueSeconds);
    const timer = window.setInterval(() => {
      setRemaining((current) => (current > 0 ? current - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [dueKey, dueSeconds]);

  if (!due) return null;
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#11183C]/80 p-4">
      <div className="w-full max-w-xl overflow-hidden rounded-[28px] bg-white shadow-2xl">
        <div className="flex items-center justify-between px-5 pt-4">
          <p className="text-[10px] font-extrabold tracking-[0.16em] text-slate-400">FREE PLAN · AD</p>
          <p className="text-xs font-bold text-slate-500">{due.name}</p>
        </div>
        <div className="p-4">
          <AdMedia ad={due} />
        </div>
        <div className="flex items-center justify-between gap-3 px-5 pb-5">
          {due.clickUrl ? (
            <a href={due.clickUrl} target="_blank" rel="noreferrer" className="text-xs font-extrabold text-[#11183C] underline">
              Learn more
            </a>
          ) : (
            <span />
          )}
          <button
            type="button"
            disabled={remaining > 0}
            onClick={() => setWatched((current) => ({ ...current, [`${due.id}:${levelNumber}:${questionIdx}`]: true }))}
            className="h-10 rounded-full bg-[#ADFF2F] px-5 text-xs font-extrabold text-black disabled:opacity-40"
          >
            {remaining > 0 ? `Continue in ${remaining}s` : 'Continue exam'}
          </button>
        </div>
      </div>
    </div>
  );
}
