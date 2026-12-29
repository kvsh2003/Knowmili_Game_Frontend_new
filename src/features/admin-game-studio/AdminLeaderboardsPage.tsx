import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowUp,
  Award,
  CheckCircle2,
  Clock,
  Flame,
  Gem,
  Save,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { GeminiIcon as Sparkles } from '@/components/ui/GeminiIcon';
import { Button } from '@/components/ui/button';
import { env } from '@/config/env';
import { broadcastEconomyUpdate } from '@/features/economy/economyShared';
import {
  LEAGUE_TIERS,
  broadcastLeaderboardUpdate,
  formatWeekTimeRemaining,
  getLeagueMeta,
  type LeaderboardConfigRecord,
  type LeagueTierKey,
} from '@/features/leaderboards/leaderboardsShared';

interface AdminLeaderboardsOverview {
  config: LeaderboardConfigRecord;
  weekWindow: {
    weekKey: string;
    weekStartsAt: string;
    weekEndsAt: string;
    secondsRemaining: number;
  };
  tierStats: Array<{
    tier: LeagueTierKey;
    realStudentCount: number;
  }>;
  participants: Array<{
    userId: string;
    displayName: string;
    email: string;
    targetTrack: string;
    leagueTier: LeagueTierKey;
    weeklyXp: number;
    currentStreak: number;
    gems: number;
    optIn: boolean;
  }>;
}

const DEFAULT_CFG: LeaderboardConfigRecord = {
  promotionZoneCount: 10,
  demotionZoneCount: 5,
  gemPrizeRank1: 150,
  gemPrizeRank2: 100,
  gemPrizeRank3: 60,
  gemPrizePromotion: 25,
};

export function AdminLeaderboardsPage() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<LeaderboardConfigRecord>(DEFAULT_CFG);
  const [selectedTierFilter, setSelectedTierFilter] = useState<'ALL' | LeagueTierKey>('ALL');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const { data, isFetched } = useQuery<AdminLeaderboardsOverview>({
    queryKey: ['admin-leaderboards-overview'],
    staleTime: 0,
    refetchOnMount: 'always',
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/leaderboards`, {
        cache: 'no-store',
      });
      if (!res.ok) throw new Error('Failed to load leaderboards overview');
      return (await res.json()) as AdminLeaderboardsOverview;
    },
  });

  useEffect(() => {
    if (isFetched && data?.config) {
      setForm(data.config);
    }
  }, [data?.config, isFetched]);

  const saveConfigMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/leaderboards/config`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          promotionZoneCount: form.promotionZoneCount,
          demotionZoneCount: form.demotionZoneCount,
          gemPrizeRank1: form.gemPrizeRank1,
          gemPrizeRank2: form.gemPrizeRank2,
          gemPrizeRank3: form.gemPrizeRank3,
          gemPrizePromotion: form.gemPrizePromotion,
        }),
      });
      if (!res.ok) throw new Error('Failed to save Weekly Leagues configuration.');
      return (await res.json()) as LeaderboardConfigRecord;
    },
    onSuccess: async (saved) => {
      setForm(saved);
      broadcastLeaderboardUpdate();
      await queryClient.invalidateQueries({ queryKey: ['admin-leaderboards-overview'] });
      setFeedback({
        type: 'success',
        text: 'Saved Weekly Leagues rules, Top-10 Promotion Zone & Gem Prize structure!',
      });
    },
    onError: (err: Error) => {
      setFeedback({ type: 'error', text: err.message });
    },
  });

  const settleWeekMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/leaderboards/settle-week`, {
        method: 'POST',
      });
      if (!res.ok) throw new Error('Failed to settle weekly leagues.');
      return (await res.json()) as {
        settledAt: string;
        promotedCount: number;
        demotedCount: number;
        gemsAwardedTotal: number;
      };
    },
    onSuccess: async (result) => {
      broadcastLeaderboardUpdate();
      broadcastEconomyUpdate();
      await queryClient.invalidateQueries({ queryKey: ['admin-leaderboards-overview'] });
      setFeedback({
        type: 'success',
        text: `Weekly Settlement Completed! Promoted ${result.promotedCount} learner(s), Demoted ${result.demotedCount}, and awarded ${result.gemsAwardedTotal} Gems.`,
      });
    },
    onError: (err: Error) => {
      setFeedback({ type: 'error', text: err.message });
    },
  });

  const changeUserTierMutation = useMutation({
    mutationFn: async (payload: { userId: string; leagueTier: LeagueTierKey }) => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/leaderboards/user-tier`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('Failed to update user league tier.');
      return res.json();
    },
    onSuccess: async () => {
      broadcastLeaderboardUpdate();
      await queryClient.invalidateQueries({ queryKey: ['admin-leaderboards-overview'] });
    },
  });

  const updateNum = (key: keyof LeaderboardConfigRecord, val: number, min = 0) => {
    setForm((prev) => ({
      ...prev,
      [key]: Math.max(min, Math.floor(Number(val) || 0)),
    }));
  };

  const filteredParticipants = (data?.participants ?? []).filter(
    (p) => selectedTierFilter === 'ALL' || p.leagueTier === selectedTierFilter,
  );

  return (
    <div className="space-y-6 pb-12">
      {/* Top Studio Header */}
      <section className="rounded-3xl border border-slate-200 bg-gradient-to-br from-[#11183C] via-[#1E1B4B] to-[#7C3AED] p-6 text-white shadow-lg sm:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-xs font-extrabold tracking-wide text-[#ADFF2F]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>CHALLENGES &amp; REWARDS • 5-TIER WEEKLY LEAGUES</span>
            </div>
            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
              Weekly Leagues &amp; Live Leaderboards Studio
            </h1>
            <p className="max-w-2xl text-sm font-medium text-white/85">
              Manage the 5 competitive divisions (Bronze → Silver → Gold → Sapphire → Diamond),
              configure Top-10 Promotion &amp; Demotion zones, set weekly Gem podium prizes, and
              execute weekly promotions.
            </p>
            {data?.weekWindow && (
              <div className="flex flex-wrap items-center gap-2 pt-1 text-xs font-bold">
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-1.5">
                  <Clock className="h-3.5 w-3.5 text-[#ADFF2F]" />
                  Week {data.weekWindow.weekKey} •{' '}
                  {formatWeekTimeRemaining(data.weekWindow.secondsRemaining)} remaining
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-1.5">
                  <Users className="h-3.5 w-3.5" />
                  {data.participants.length} Registered Students
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              disabled={settleWeekMutation.isPending}
              onClick={() => settleWeekMutation.mutate()}
              className="rounded-2xl border-white/25 bg-white/10 text-xs font-extrabold text-white hover:bg-white/20"
            >
              <Zap className="mr-1.5 h-4 w-4 text-[#ADFF2F]" />
              {settleWeekMutation.isPending
                ? 'Settling...'
                : 'Settle Week & Promote Top 10 Now'}
            </Button>
            <Button
              type="button"
              disabled={saveConfigMutation.isPending}
              onClick={() => saveConfigMutation.mutate()}
              className="rounded-2xl bg-[#ADFF2F] px-5 text-xs font-black text-black shadow-md hover:bg-[#9ef01a]"
            >
              <Save className="mr-1.5 h-4 w-4" />
              {saveConfigMutation.isPending ? 'Saving...' : 'Save League Rules'}
            </Button>
          </div>
        </div>
      </section>

      {feedback && (
        <div
          className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-xs font-bold ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-extrabold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 5 League Tiers Overview Strip */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {LEAGUE_TIERS.map((meta) => {
          const stat = data?.tierStats.find((t) => t.tier === meta.key);
          const isSelected = selectedTierFilter === meta.key;
          return (
            <button
              key={meta.key}
              type="button"
              onClick={() =>
                setSelectedTierFilter((prev) => (prev === meta.key ? 'ALL' : meta.key))
              }
              className={`flex flex-col justify-between rounded-3xl border p-4 text-left transition ${
                isSelected
                  ? 'border-black bg-[#F6FDE8] ring-2 ring-black/10'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-2xl">{meta.badgeEmoji}</span>
                <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-black ${meta.pillClass}`}>
                  Tier {meta.order}
                </span>
              </div>
              <div className="mt-3">
                <h2 className="text-sm font-black text-slate-900">{meta.name}</h2>
                <p className="mt-0.5 text-xs font-bold text-slate-500">
                  {stat?.realStudentCount ?? 0} real learner
                  {(stat?.realStudentCount ?? 0) === 1 ? '' : 's'}
                </p>
              </div>
            </button>
          );
        })}
      </section>

      {/* Configuration Panels */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Panel 1: Promotion, Demotion & Cohort Rules */}
        <section className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100 text-[#2E7D1B]">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-black text-slate-900">
                Promotion &amp; Demotion Zone Rules
              </h2>
              <p className="text-xs font-medium text-slate-500">
                Control how learners advance from Bronze to Diamond each week
              </p>
            </div>
          </div>

          <div className="grid gap-3 pt-2 sm:grid-cols-2">
            <div>
              <label className="mb-1 flex items-center gap-1 text-xs font-extrabold text-slate-700">
                <ArrowUp className="h-3.5 w-3.5 text-[#58CC02]" />
                Promotion Zone (Top N)
              </label>
              <input
                type="number"
                min={1}
                max={30}
                value={form.promotionZoneCount}
                onChange={(e) => updateNum('promotionZoneCount', Number(e.target.value), 1)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-black text-slate-900 outline-none focus:border-black focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1 text-xs font-extrabold text-slate-700">
                <ArrowDown className="h-3.5 w-3.5 text-rose-500" />
                Demotion Zone (Bottom N)
              </label>
              <input
                type="number"
                min={0}
                max={20}
                value={form.demotionZoneCount}
                onChange={(e) => updateNum('demotionZoneCount', Number(e.target.value), 0)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-black text-slate-900 outline-none focus:border-black focus:bg-white"
              />
            </div>
          </div>

          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 text-xs font-semibold text-emerald-900">
            100% Real Student Rankings: Standings display only registered students and their
            verified Weekly XP earned from courses, alphabet lessons, reading practice, and
            reviews.
          </div>
        </section>

        {/* Panel 2: Weekly Gem Prizes */}
        <section className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-100 text-sky-700">
              <Award className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-black text-slate-900">Weekly League Gem Prizes</h2>
              <p className="text-xs font-medium text-slate-500">
                Gems awarded to podium finishers and Top-{form.promotionZoneCount} qualifiers
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <div>
              <label className="mb-1 flex items-center gap-1 text-xs font-extrabold text-slate-700">
                <Gem className="h-3.5 w-3.5 text-amber-500" />
                #1 Champion Prize (Gems)
              </label>
              <input
                type="number"
                min={0}
                value={form.gemPrizeRank1}
                onChange={(e) => updateNum('gemPrizeRank1', Number(e.target.value), 0)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-black text-slate-900 outline-none focus:border-black focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1 text-xs font-extrabold text-slate-700">
                <Gem className="h-3.5 w-3.5 text-slate-500" />
                #2 Runner-Up Prize (Gems)
              </label>
              <input
                type="number"
                min={0}
                value={form.gemPrizeRank2}
                onChange={(e) => updateNum('gemPrizeRank2', Number(e.target.value), 0)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-black text-slate-900 outline-none focus:border-black focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1 text-xs font-extrabold text-slate-700">
                <Gem className="h-3.5 w-3.5 text-amber-700" />
                #3 Podium Prize (Gems)
              </label>
              <input
                type="number"
                min={0}
                value={form.gemPrizeRank3}
                onChange={(e) => updateNum('gemPrizeRank3', Number(e.target.value), 0)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-black text-slate-900 outline-none focus:border-black focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1 text-xs font-extrabold text-slate-700">
                <Gem className="h-3.5 w-3.5 text-[#58CC02]" />
                Ranks 4–{form.promotionZoneCount} Promotion Bonus
              </label>
              <input
                type="number"
                min={0}
                value={form.gemPrizePromotion}
                onChange={(e) => updateNum('gemPrizePromotion', Number(e.target.value), 0)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-black text-slate-900 outline-none focus:border-black focus:bg-white"
              />
            </div>
          </div>
        </section>
      </div>

      {/* Live Student League Roster & Tier Override Table */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-black text-slate-900">
              Live Student League Standings &amp; Division Assignments
            </h2>
            <p className="text-xs font-medium text-slate-500">
              View weekly XP earned by registered students and promote or move learners between
              Bronze, Silver, Gold, Sapphire, and Diamond.
            </p>
          </div>
          {selectedTierFilter !== 'ALL' && (
            <button
              type="button"
              onClick={() => setSelectedTierFilter('ALL')}
              className="rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-extrabold text-slate-700 hover:bg-slate-200"
            >
              Show All Leagues ({data?.participants.length ?? 0})
            </button>
          )}
        </div>

        <div className="overflow-x-auto rounded-2xl border border-slate-200">
          <table className="w-full min-w-[760px] border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3">#</th>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Track</th>
                <th className="px-4 py-3">Weekly XP</th>
                <th className="px-4 py-3">Streak</th>
                <th className="px-4 py-3">Privacy</th>
                <th className="px-4 py-3">Assigned League Division</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredParticipants.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-xs font-bold text-slate-400">
                    No students in this division yet.
                  </td>
                </tr>
              ) : (
                filteredParticipants.map((p, idx) => {
                  const meta = getLeagueMeta(p.leagueTier);
                  return (
                    <tr key={p.userId} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 text-xs font-black text-slate-400">{idx + 1}</td>
                      <td className="px-4 py-3">
                        <p className="text-xs font-black text-slate-900">{p.displayName}</p>
                        <p className="text-[11px] font-medium text-slate-500">{p.email}</p>
                      </td>
                      <td className="px-4 py-3 text-xs font-bold text-slate-700">
                        {p.targetTrack.replace(/_/g, ' ')}
                      </td>
                      <td className="px-4 py-3 text-xs font-black text-[#0B5FFF]">
                        {p.weeklyXp} XP
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#FF7A00]">
                          <Flame className="h-3.5 w-3.5 fill-[#FF7A00]" />
                          {p.currentStreak}d
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-lg px-2 py-0.5 text-[10px] font-extrabold ${
                            p.optIn
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {p.optIn ? 'Public' : 'Private'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={p.leagueTier}
                          onChange={(e) =>
                            changeUserTierMutation.mutate({
                              userId: p.userId,
                              leagueTier: e.target.value as LeagueTierKey,
                            })
                          }
                          className={`rounded-xl px-3 py-1.5 text-xs font-black outline-none ${meta.pillClass}`}
                        >
                          {LEAGUE_TIERS.map((t) => (
                            <option key={t.key} value={t.key}>
                              {t.badgeEmoji} {t.name}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
