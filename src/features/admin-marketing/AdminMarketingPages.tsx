import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { env } from '@/config/env';
import type { MarketingAd, SocialPost, SocialProfile } from '@/features/marketing/marketingShared';

const PLACEMENTS = [
  ['exam', 'Free exam'],
  ['home', 'Homepage'],
  ['courses', 'Courses'],
  ['dashboard', 'User dashboard'],
  ['learning-guide', 'Learning guide'],
] as const;

function blankAd(): MarketingAd {
  return {
    id: `ad-${Date.now()}`,
    name: 'New ad',
    mediaType: 'image',
    mediaUrl: '',
    clickUrl: '',
    placement: 'exam',
    audience: 'free',
    active: true,
    durationSeconds: 8,
    everyNQuestions: 0,
    sortOrder: 0,
  };
}

export function AdminAdsManagerPage() {
  const queryClient = useQueryClient();
  const [ads, setAds] = useState<MarketingAd[]>([]);
  const [note, setNote] = useState('');
  const query = useQuery({
    queryKey: ['admin-marketing-ads'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/marketing/ads?all=1`, { cache: 'no-store' });
      if (!res.ok) throw new Error('Could not load ads.');
      return (await res.json()) as { ads: MarketingAd[] };
    },
  });
  useEffect(() => {
    if (query.data) setAds(query.data.ads);
  }, [query.data]);

  const save = useMutation({
    mutationFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/marketing/ads`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ads: ads
            .filter((ad) => ad.mediaUrl.trim())
            .map((ad, index) => ({ ...ad, sortOrder: index, mediaUrl: ad.mediaUrl.trim(), clickUrl: ad.clickUrl.trim() })),
        }),
      });
      if (!res.ok) throw new Error('Could not save ads.');
      return (await res.json()) as { ads: MarketingAd[] };
    },
    onSuccess: async (saved) => {
      setAds(saved.ads);
      setNote('Ads saved. Free-plan exams and the matching site sections use them now.');
      await queryClient.invalidateQueries({ queryKey: ['admin-marketing-ads'] });
      await queryClient.invalidateQueries({ queryKey: ['marketing-ads'] });
    },
    onError: (error: Error) => setNote(error.message),
  });

  const update = (id: string, patch: Partial<MarketingAd>) => {
    setAds((current) => current.map((ad) => (ad.id === id ? { ...ad, ...patch } : ad)));
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black">Ads Manager</h1>
          <p className="text-sm text-slate-500">
            Place image or video ads on the site. Exam ads play over the question for free-plan learners.
          </p>
        </div>
        <button type="button" onClick={() => setAds((current) => [...current, blankAd()])} className="h-10 rounded-full bg-[#11183C] px-4 text-xs font-extrabold text-white">
          Add ad
        </button>
      </div>
      {note && <p className="rounded-2xl bg-[#ADFF2F]/30 px-4 py-3 text-sm font-bold">{note}</p>}
      {query.isLoading && <p className="text-sm text-slate-500">Loading ads…</p>}
      <div className="space-y-3">
        {ads.map((ad) => (
          <article key={ad.id} className="rounded-[28px] bg-white p-4 shadow-md shadow-black/5">
            <div className="grid gap-3 md:grid-cols-2">
              <label className="text-xs font-extrabold text-slate-500">Name
                <input value={ad.name} onChange={(event) => update(ad.id, { name: event.target.value })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold text-black" />
              </label>
              <label className="text-xs font-extrabold text-slate-500">Media URL
                <input value={ad.mediaUrl} onChange={(event) => update(ad.id, { mediaUrl: event.target.value })} placeholder="https://… image or video" className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold text-black" />
              </label>
              <label className="text-xs font-extrabold text-slate-500">Click URL
                <input value={ad.clickUrl} onChange={(event) => update(ad.id, { clickUrl: event.target.value })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold text-black" />
              </label>
              <label className="text-xs font-extrabold text-slate-500">Type
                <select value={ad.mediaType} onChange={(event) => update(ad.id, { mediaType: event.target.value as MarketingAd['mediaType'] })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold text-black">
                  <option value="image">Image</option>
                  <option value="video">Video</option>
                </select>
              </label>
              <label className="text-xs font-extrabold text-slate-500">Placement
                <select value={ad.placement} onChange={(event) => update(ad.id, { placement: event.target.value as MarketingAd['placement'] })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold text-black">
                  {PLACEMENTS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <label className="text-xs font-extrabold text-slate-500">Audience
                <select value={ad.audience} onChange={(event) => update(ad.id, { audience: event.target.value as MarketingAd['audience'] })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold text-black">
                  <option value="free">Free plan</option>
                  <option value="all">Everyone</option>
                </select>
              </label>
              <label className="text-xs font-extrabold text-slate-500">Seconds before continue
                <input type="number" min={3} max={90} value={ad.durationSeconds} onChange={(event) => update(ad.id, { durationSeconds: Number(event.target.value) || 8 })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold text-black" />
              </label>
              <label className="text-xs font-extrabold text-slate-500">Exam: repeat every N questions (0 = start only)
                <input type="number" min={0} max={30} value={ad.everyNQuestions} onChange={(event) => update(ad.id, { everyNQuestions: Number(event.target.value) || 0 })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold text-black" />
              </label>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => update(ad.id, { active: !ad.active })} className="h-9 rounded-full bg-slate-100 px-4 text-xs font-extrabold">
                {ad.active ? 'Active' : 'Paused'}
              </button>
              <button type="button" onClick={() => setAds((current) => current.filter((item) => item.id !== ad.id))} className="h-9 rounded-full bg-rose-50 px-4 text-xs font-extrabold text-rose-700">
                Remove
              </button>
            </div>
          </article>
        ))}
        {ads.length === 0 && !query.isLoading && <p className="text-sm text-slate-500">No ads yet. Add one for the exam or a page section.</p>}
      </div>
      <button type="button" disabled={save.isPending} onClick={() => save.mutate()} className="h-10 rounded-full bg-[#ADFF2F] px-5 text-xs font-extrabold text-black disabled:opacity-50">
        {save.isPending ? 'Saving…' : 'Save ads'}
      </button>
    </section>
  );
}

interface Campaign {
  id: string;
  name: string;
  subject: string;
  body: string;
  audience: 'all' | 'students' | 'free' | 'teachers';
  status: string;
  sentCount: number;
  createdAt: string;
}

type CampaignForm = Pick<Campaign, 'id' | 'name' | 'subject' | 'body' | 'audience'>;

const emptyCampaign: CampaignForm = { id: '', name: '', subject: '', body: '', audience: 'free' };

export function AdminEmailMarketingPage() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(emptyCampaign);
  const [testTo, setTestTo] = useState('');
  const [confirmSend, setConfirmSend] = useState(false);
  const [note, setNote] = useState('');
  const query = useQuery({
    queryKey: ['admin-email-campaigns'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/marketing/campaigns`, { cache: 'no-store' });
      if (!res.ok) throw new Error('Could not load campaigns.');
      return (await res.json()) as { campaigns: Campaign[] };
    },
  });

  const save = useMutation({
    mutationFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/marketing/campaigns`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form.id ? form : { name: form.name, subject: form.subject, body: form.body, audience: form.audience }),
      });
      if (!res.ok) throw new Error('Could not save the campaign.');
      return (await res.json()) as { id: string };
    },
    onSuccess: async (saved) => {
      setForm((current) => ({ ...current, id: saved.id }));
      setNote('Campaign saved as a draft. Use {{name}} in the message for the person’s name.');
      await queryClient.invalidateQueries({ queryKey: ['admin-email-campaigns'] });
    },
    onError: (error: Error) => setNote(error.message),
  });

  const send = useMutation({
    mutationFn: async (test: boolean) => {
      if (!form.id) throw new Error('Save the draft before sending.');
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/marketing/campaigns/${form.id}/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(test ? { testTo } : {}),
      });
      const body = (await res.json().catch(() => null)) as { message?: string; sent?: number; recipients?: number; configured?: boolean } | null;
      if (!res.ok) throw new Error(body?.message || 'Could not send.');
      return body;
    },
    onSuccess: async (body, test) => {
      if (body && body.configured === false) {
        setNote('The mail server is not configured, so the message was not delivered. The draft is still saved.');
      } else {
        setNote(test ? `Test sent to ${body?.sent ?? 0} address.` : `Sent to ${body?.sent ?? 0} of ${body?.recipients ?? 0} people.`);
      }
      setConfirmSend(false);
      await queryClient.invalidateQueries({ queryKey: ['admin-email-campaigns'] });
    },
    onError: (error: Error) => setNote(error.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/marketing/campaigns/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Could not delete the campaign.');
    },
    onSuccess: async () => {
      setForm(emptyCampaign);
      setNote('Campaign deleted.');
      await queryClient.invalidateQueries({ queryKey: ['admin-email-campaigns'] });
    },
  });

  return (
    <section className="space-y-4">
      <div>
        <h1 className="text-2xl font-black">Email Marketing</h1>
        <p className="text-sm text-slate-500">Write a message, choose who receives it, send a test, then send to that audience.</p>
      </div>
      {note && <p className="rounded-2xl bg-[#ADFF2F]/30 px-4 py-3 text-sm font-bold">{note}</p>}
      <div className="grid gap-4 lg:grid-cols-2">
        <form className="space-y-3 rounded-[28px] bg-white p-4 shadow-md shadow-black/5" onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
          <label className="block text-xs font-extrabold text-slate-500">Campaign name
            <input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold text-black" />
          </label>
          <label className="block text-xs font-extrabold text-slate-500">Subject
            <input value={form.subject} onChange={(event) => setForm({ ...form, subject: event.target.value })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold text-black" />
          </label>
          <label className="block text-xs font-extrabold text-slate-500">Message
            <textarea value={form.body} onChange={(event) => setForm({ ...form, body: event.target.value })} rows={6} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold text-black" />
          </label>
          <label className="block text-xs font-extrabold text-slate-500">Audience
            <select value={form.audience} onChange={(event) => setForm({ ...form, audience: event.target.value as Campaign['audience'] })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold text-black">
              <option value="free">Free plan</option>
              <option value="students">Students</option>
              <option value="teachers">Teachers</option>
              <option value="all">Everyone active</option>
            </select>
          </label>
          <button type="submit" className="h-10 rounded-full bg-[#ADFF2F] px-5 text-xs font-extrabold text-black">Save draft</button>
          <label className="block text-xs font-extrabold text-slate-500">Test address
            <input value={testTo} onChange={(event) => setTestTo(event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold text-black" />
          </label>
          <button type="button" disabled={!testTo.trim() || send.isPending} onClick={() => send.mutate(true)} className="h-10 rounded-full bg-slate-100 px-4 text-xs font-extrabold disabled:opacity-40">Send test</button>
          <label className="flex items-center gap-2 text-xs font-bold text-slate-600">
            <input type="checkbox" checked={confirmSend} onChange={(event) => setConfirmSend(event.target.checked)} />
            Send this draft to the selected audience
          </label>
          <button type="button" disabled={!confirmSend || send.isPending} onClick={() => send.mutate(false)} className="h-10 rounded-full bg-[#11183C] px-4 text-xs font-extrabold text-white disabled:opacity-40">Send campaign</button>
        </form>
        <div className="space-y-2">
          {(query.data?.campaigns ?? []).map((campaign) => (
            <button key={campaign.id} type="button" onClick={() => setForm({ id: campaign.id, name: campaign.name, subject: campaign.subject, body: campaign.body, audience: campaign.audience })} className="block w-full rounded-2xl bg-white p-4 text-left shadow-sm">
              <p className="text-sm font-black">{campaign.name}</p>
              <p className="text-xs text-slate-500">{campaign.subject}</p>
              <p className="mt-1 text-[11px] font-bold text-slate-400">{campaign.audience} · {campaign.status} · sent {campaign.sentCount}</p>
              <span role="button" tabIndex={0} onClick={(event) => { event.stopPropagation(); remove.mutate(campaign.id); }} className="mt-2 inline-flex text-[11px] font-extrabold text-rose-700">Delete</span>
            </button>
          ))}
          {(query.data?.campaigns.length ?? 0) === 0 && <p className="text-sm text-slate-500">No campaigns yet.</p>}
        </div>
      </div>
    </section>
  );
}

export function AdminSocialMediaPage() {
  const queryClient = useQueryClient();
  const [profiles, setProfiles] = useState<SocialProfile[]>([]);
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [note, setNote] = useState('');
  const query = useQuery({
    queryKey: ['admin-social-config'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/marketing/social`, { cache: 'no-store' });
      if (!res.ok) throw new Error('Could not load social settings.');
      return (await res.json()) as { profiles: SocialProfile[]; posts: SocialPost[] };
    },
  });
  useEffect(() => {
    if (!query.data) return;
    setProfiles(query.data.profiles);
    setPosts(query.data.posts);
  }, [query.data]);

  const save = useMutation({
    mutationFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/marketing/social`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profiles: profiles.filter((profile) => profile.url.trim()),
          posts: posts.filter((post) => post.caption.trim()),
        }),
      });
      if (!res.ok) throw new Error('Could not save social settings.');
      return (await res.json()) as { profiles: SocialProfile[]; posts: SocialPost[] };
    },
    onSuccess: async (saved) => {
      setProfiles(saved.profiles);
      setPosts(saved.posts);
      setNote('Social profiles and posts saved. Published posts show on the homepage.');
      await queryClient.invalidateQueries({ queryKey: ['admin-social-config'] });
      await queryClient.invalidateQueries({ queryKey: ['marketing-social'] });
    },
    onError: (error: Error) => setNote(error.message),
  });

  return (
    <section className="space-y-4">
      <div>
        <h1 className="text-2xl font-black">Social Media</h1>
        <p className="text-sm text-slate-500">Keep the public profiles and the post that appears on the homepage.</p>
      </div>
      {note && <p className="rounded-2xl bg-[#ADFF2F]/30 px-4 py-3 text-sm font-bold">{note}</p>}
      <div className="rounded-[28px] bg-white p-4 shadow-md shadow-black/5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-black">Profiles</h2>
          <button type="button" onClick={() => setProfiles((current) => [...current, { id: `social-${Date.now()}`, platform: 'Instagram', name: 'Knowmili', url: '', active: true }])} className="text-xs font-extrabold">Add profile</button>
        </div>
        <div className="space-y-2">
          {profiles.map((profile) => (
            <div key={profile.id} className="grid gap-2 md:grid-cols-4">
              <input value={profile.platform} onChange={(event) => setProfiles((current) => current.map((item) => item.id === profile.id ? { ...item, platform: event.target.value } : item))} className="h-10 rounded-xl border border-slate-200 px-3 text-sm font-bold" />
              <input value={profile.name} onChange={(event) => setProfiles((current) => current.map((item) => item.id === profile.id ? { ...item, name: event.target.value } : item))} className="h-10 rounded-xl border border-slate-200 px-3 text-sm font-bold" />
              <input value={profile.url} onChange={(event) => setProfiles((current) => current.map((item) => item.id === profile.id ? { ...item, url: event.target.value } : item))} placeholder="https://" className="h-10 rounded-xl border border-slate-200 px-3 text-sm font-bold" />
              <button type="button" onClick={() => setProfiles((current) => current.filter((item) => item.id !== profile.id))} className="h-10 rounded-xl bg-rose-50 text-xs font-extrabold text-rose-700">Remove</button>
            </div>
          ))}
        </div>
      </div>
      <div className="rounded-[28px] bg-white p-4 shadow-md shadow-black/5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-black">Posts</h2>
          <button type="button" onClick={() => setPosts((current) => [{ id: `post-${Date.now()}`, caption: '', mediaUrl: '', status: 'draft', createdAt: new Date().toISOString() }, ...current])} className="text-xs font-extrabold">Add post</button>
        </div>
        <div className="space-y-3">
          {posts.map((post) => (
            <div key={post.id} className="space-y-2 rounded-2xl bg-slate-50 p-3">
              <textarea value={post.caption} onChange={(event) => setPosts((current) => current.map((item) => item.id === post.id ? { ...item, caption: event.target.value } : item))} rows={3} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold" />
              <input value={post.mediaUrl} onChange={(event) => setPosts((current) => current.map((item) => item.id === post.id ? { ...item, mediaUrl: event.target.value } : item))} placeholder="Image URL" className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold" />
              <div className="flex gap-2">
                <select value={post.status} onChange={(event) => setPosts((current) => current.map((item) => item.id === post.id ? { ...item, status: event.target.value as SocialPost['status'] } : item))} className="h-10 rounded-xl border border-slate-200 px-3 text-sm font-bold">
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                </select>
                <button type="button" onClick={() => setPosts((current) => current.filter((item) => item.id !== post.id))} className="h-10 rounded-xl bg-rose-50 px-3 text-xs font-extrabold text-rose-700">Remove</button>
              </div>
            </div>
          ))}
        </div>
      </div>
      <button type="button" disabled={save.isPending} onClick={() => save.mutate()} className="h-10 rounded-full bg-[#ADFF2F] px-5 text-xs font-extrabold text-black disabled:opacity-50">
        {save.isPending ? 'Saving…' : 'Save social'}
      </button>
    </section>
  );
}
