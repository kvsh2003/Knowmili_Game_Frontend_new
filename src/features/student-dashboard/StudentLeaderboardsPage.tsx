import { Fragment, useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Clock,
  Eye,
  EyeOff,
  Flame,
  Gem,
  Lock,
  Shield,
  Trophy,
} from 'lucide-react';
import { GeminiIcon as Sparkles } from '@/components/ui/GeminiIcon';
import { env } from '@/config/env';
import { subscribeEconomyUpdates } from '@/features/economy/economyShared';
import {
  LEAGUE_TIERS,
  formatWeekTimeRemaining,
  getLeagueMeta,
  getNextLeagueMeta,
  getPrevLeagueMeta,
  subscribeLeaderboardUpdates,
  type LeagueTierKey,
  type StudentLeaderboardResponse,
} from '@/features/leaderboards/leaderboardsShared';
import { useAuthStore } from '@/stores/auth.store';

export function StudentLeaderboardsPage() {
  const params = useParams();
  const authUser = useAuthStore((s) => s.user);
  const uid = params.userId ?? authUser?.id ?? 'guest';

  const [data, setData] = useState<StudentLeaderboardResponse | null>(null);
  const [selectedTier, setSelectedTier] = useState<LeagueTierKey | ''>('');
  const [isLoading, setIsLoading] = useState(true);
  const [togglingOptIn, setTogglingOptIn] = useState(false);

  const loadLeaderboard = useCallback(
    async (tierOverride?: LeagueTierKey | '') => {
      if (typeof fetch !== 'function') {
        setIsLoading(false);
        return;
      }
      const targetTier = tierOverride ?? selectedTier;
      const tierParam = targetTier ? `&tier=${encodeURIComponent(targetTier)}` : '';
      try {
        const res = await fetch(
          `${env.VITE_API_BASE_URL}/catalog/leaderboards?userId=${encodeURIComponent(uid)}${tierParam}`,
          { cache: 'no-store' },
        );
        if (res.ok) {
          const parsed = (await res.json()) as StudentLeaderboardResponse;
          setData(parsed);
        }
      } finally {
        setIsLoading(false);
      }
    },
    [selectedTier, uid],
  );

  useEffect(() => {
    void loadLeaderboard();
    const unsubLb = subscribeLeaderboardUpdates(() => {
      void loadLeaderboard();
    });
    const unsubEco = subscribeEconomyUpdates(() => {
      void loadLeaderboard();
    });
    return () => {
      unsubLb();
      unsubEco();
    };
  }, [loadLeaderboard]);

  const handleToggleOptIn = async () => {
    if (!data) return;
    setTogglingOptIn(true);
    try {
      const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/leaderboards/opt-in`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: uid,
          optIn: !data.leaderboardOptIn,
        }),
      });
      if (res.ok) {
        setData((await res.json()) as StudentLeaderboardResponse);
      }
    } finally {
      setTogglingOptIn(false);
    }
  };

  if (isLoading && !data) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 text-center">
        <div className="rounded-3xl bg-[#F6FDE8] p-10 text-sm font-bold text-neutral-600">
          Loading Weekly Leagues &amp; Live Standings...
        </div>
      </div>
    );
  }

  const userTier = data?.userLeagueTier ?? 'BRONZE';
  const activeTier = data?.activeViewTier ?? userTier;
  const activeMeta = getLeagueMeta(activeTier);
  const userMeta = getLeagueMeta(userTier);
  const nextLeague = getNextLeagueMeta(activeTier);
  const prevLeague = getPrevLeagueMeta(activeTier);
  const standings = data?.standings ?? [];
  const promoCount = data?.config.promotionZoneCount ?? 10;
  const demoCount = data?.config.demotionZoneCount ?? 5;
  const podiumTop3 = standings.slice(0, 3);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-2 py-2 sm:px-4">
      {/* 5-League Progression Bar (Bronze -> Silver -> Gold -> Sapphire -> Diamond) */}
      <section className="rounded-3xl border border-neutral-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-500">
            5 Weekly Competitive Divisions • Top {promoCount} Advance Every Week
          </span>
          <span className="text-xs font-extrabold text-neutral-700">
            Your Current Division:{' '}
            <strong className="text-black">
              {userMeta.badgeEmoji} {userMeta.name}
            </strong>
          </span>
        </div>

        <div className="grid grid-cols-5 gap-2">
          {LEAGUE_TIERS.map((tier) => {
            const isViewing = tier.key === activeTier;
            const isUserOwn = tier.key === userTier;
            const unlocked = tier.order <= userMeta.order;

            return (
              <button
                key={tier.key}
                type="button"
                onClick={() => {
                  setSelectedTier(tier.key);
                  void loadLeaderboard(tier.key);
                }}
                className={`relative flex flex-col items-center justify-center rounded-2xl border-2 p-2.5 text-center transition sm:p-3.5 ${
                  isViewing
                    ? 'border-black bg-[#F6FDE8] shadow-sm'
                    : isUserOwn
                      ? 'border-[#58CC02] bg-emerald-50/40 hover:bg-emerald-50'
                      : 'border-neutral-200 bg-neutral-50/60 hover:bg-neutral-100'
                }`}
              >
                <span className="text-2xl sm:text-3xl">{tier.badgeEmoji}</span>
                <span className="mt-1 text-[11px] font-black text-neutral-900 sm:text-xs">
                  {tier.shortName}
                </span>
                {isUserOwn ? (
                  <span className="mt-1 rounded-full bg-[#58CC02] px-2 py-0.5 text-[9px] font-black text-white">
                    YOUR LEAGUE
                  </span>
                ) : !unlocked ? (
                  <span className="mt-1 inline-flex items-center gap-0.5 text-[9px] font-bold text-neutral-400">
                    <Lock className="h-2.5 w-2.5" />
                    Tier {tier.order}
                  </span>
                ) : (
                  <span className="mt-1 text-[9px] font-bold text-emerald-700">Conquered</span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Last Week Settlement Outcome Celebration Banner (if promoted/rewarded) */}
      {data?.lastWeekOutcome && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border-2 border-[#ADFF2F] bg-black px-6 py-4 text-white shadow-md">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#ADFF2F] text-black">
              <Trophy className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-black uppercase tracking-wider text-[#ADFF2F]">
                Last Week&apos;s League Result • Ranked #{data.lastWeekOutcome.rank}
              </p>
              <p className="text-sm font-extrabold">
                {data.lastWeekOutcome.outcome === 'PROMOTED'
                  ? `Promoted from ${data.lastWeekOutcome.previousTier} to ${data.lastWeekOutcome.newTier} League!`
                  : data.lastWeekOutcome.outcome === 'DEMOTED'
                    ? `Moved to ${data.lastWeekOutcome.newTier} League — climb back into the Top ${promoCount} this week!`
                    : `Held your spot in ${data.lastWeekOutcome.newTier} League!`}
              </p>
            </div>
          </div>
          {data.lastWeekOutcome.gemPrize > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-2xl bg-white/15 px-4 py-2 text-xs font-black text-[#ADFF2F]">
              <Gem className="h-4 w-4 text-sky-300" />+{data.lastWeekOutcome.gemPrize} Gems Won
            </span>
          )}
        </section>
      )}

      {/* Active League Hero Banner */}
      <section
        className={`rounded-3xl bg-gradient-to-br ${activeMeta.gradientClass} p-6 text-white shadow-lg sm:p-8`}
      >
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-3xl bg-white/15 text-4xl shadow-inner">
              {activeMeta.badgeEmoji}
            </div>
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-extrabold text-[#ADFF2F]">
                <Sparkles className="h-3.5 w-3.5" />
                <span>DIVISION {activeMeta.order} OF 5</span>
              </div>
              <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
                {activeMeta.name}
              </h1>
              <p className="text-xs font-semibold text-white/85 sm:text-sm">
                {activeMeta.tagline}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1 text-xs font-bold">
                {data?.weekWindow && (
                  <span className="inline-flex items-center gap-1.5 rounded-xl bg-black/25 px-3 py-1.5">
                    <Clock className="h-3.5 w-3.5 text-[#ADFF2F]" />
                    Ends in {formatWeekTimeRemaining(data.weekWindow.secondsRemaining)}
                  </span>
                )}
                {activeTier === userTier && data?.currentUserRank && (
                  <span className="rounded-xl bg-[#ADFF2F] px-3 py-1.5 font-black text-black">
                    Your Rank: #{data.currentUserRank} ({data.currentUserWeeklyXp} XP this week)
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-center">
            <button
              type="button"
              disabled={togglingOptIn}
              onClick={() => void handleToggleOptIn()}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-white/15 px-3.5 py-2.5 text-xs font-extrabold text-white transition hover:bg-white/25"
              title="Toggle public leaderboard visibility"
            >
              {data?.leaderboardOptIn ? (
                <>
                  <Eye className="h-3.5 w-3.5 text-[#ADFF2F]" />
                  <span>Public Profile</span>
                </>
              ) : (
                <>
                  <EyeOff className="h-3.5 w-3.5" />
                  <span>Private Mode</span>
                </>
              )}
            </button>

            <Link
              to={`/${uid}/dashboard/guide`}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-[#ADFF2F] px-4 py-2.5 text-xs font-black text-black shadow-md transition hover:bg-[#9ef01a]"
            >
              <span>Study to Climb Rank</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* Top Podium Showcase (Real Students Only) */}
      {podiumTop3.length > 0 && (
        <section
          className={`grid gap-3 ${
            podiumTop3.length === 1
              ? 'sm:grid-cols-1'
              : podiumTop3.length === 2
                ? 'sm:grid-cols-2'
                : 'sm:grid-cols-3'
          }`}
        >
          {podiumTop3.map((p) => {
            const medal = p.rank === 1 ? '🥇' : p.rank === 2 ? '🥈' : '🥉';
            return (
              <div
                key={p.userId}
                className={`flex items-center justify-between rounded-3xl border p-4 shadow-xs ${
                  p.isCurrentUser
                    ? 'border-2 border-[#58CC02] bg-[#F6FDE8]'
                    : p.rank === 1
                      ? 'border-amber-300 bg-gradient-to-br from-amber-50 to-white'
                      : 'border-neutral-200 bg-white'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-black text-sm font-black text-[#ADFF2F]">
                    {p.initials}
                    <span className="absolute -right-1.5 -top-1.5 text-base">{medal}</span>
                  </div>
                  <div>
                    <p className="text-sm font-black text-neutral-900">
                      {p.displayName} {p.isCurrentUser ? '(You)' : ''}
                    </p>
                    <p className="text-[11px] font-bold text-neutral-500">
                      {p.weeklyXp} XP • {p.currentStreak}d 🔥
                    </p>
                  </div>
                </div>
                {p.gemPrizePreview > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-xl bg-sky-100 px-2.5 py-1 text-xs font-black text-sky-900">
                    <Gem className="h-3.5 w-3.5 text-sky-600" />+{p.gemPrizePreview}
                  </span>
                )}
              </div>
            );
          })}
        </section>
      )}

      {/* Full Zoned Standings List (with Top-10 Promotion Zone & Demotion Zone Dividers!) */}
      <section className="overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 bg-neutral-50/80 px-5 py-3.5">
          <div className="flex items-center gap-2 text-xs font-black text-neutral-800">
            <Shield className="h-4 w-4 text-[#7C3AED]" />
            <span>{activeMeta.name} Live Standings</span>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-extrabold">
            {nextLeague && (
              <span className="inline-flex items-center gap-1 text-[#2E7D1B]">
                <ArrowUp className="h-3.5 w-3.5" />
                Top {promoCount} promote to {nextLeague.shortName}
              </span>
            )}
            {prevLeague && demoCount > 0 && (
              <span className="inline-flex items-center gap-1 text-rose-600">
                <ArrowDown className="h-3.5 w-3.5" />
                Bottom {demoCount} drop to {prevLeague.shortName}
              </span>
            )}
          </div>
        </div>

        <div className="divide-y divide-neutral-100">
          {standings.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-black text-neutral-800">
                No students have reached {activeMeta.name} yet
              </p>
              <p className="mt-1 text-xs font-semibold text-neutral-500">
                Finish in the Top {promoCount} of your division to promote into higher leagues!
              </p>
            </div>
          ) : (
          standings.map((row, idx) => {
            const prevRow = idx > 0 ? standings[idx - 1] : null;
            const nextRow = idx + 1 < standings.length ? standings[idx + 1] : null;

            const showPromotionDividerAfter =
              row.zone === 'PROMOTION' &&
              (!nextRow || nextRow.zone !== 'PROMOTION');
            const showDemotionDividerBefore =
              row.zone === 'DEMOTION' && (!prevRow || prevRow.zone !== 'DEMOTION');

            return (
              <Fragment key={row.userId}>
                {showDemotionDividerBefore && prevLeague && (
                  <div className="flex items-center justify-center gap-2 bg-rose-50 px-4 py-2.5 text-center text-xs font-black uppercase tracking-wider text-rose-700">
                    <ArrowDown className="h-4 w-4" />
                    <span>
                      Demotion Zone — Bottom {demoCount} drop to {prevLeague.name}
                    </span>
                    <ArrowDown className="h-4 w-4" />
                  </div>
                )}

                <div
                  className={`flex items-center justify-between gap-3 px-5 py-3.5 transition ${
                    row.isCurrentUser
                      ? 'bg-[#F6FDE8] ring-2 ring-inset ring-[#58CC02]'
                      : row.zone === 'PROMOTION' || row.zone === 'CHAMPION'
                        ? 'hover:bg-emerald-50/40'
                        : row.zone === 'DEMOTION'
                          ? 'bg-rose-50/20 hover:bg-rose-50/40'
                          : 'hover:bg-neutral-50'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    {/* Rank Badge */}
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-black ${
                        row.rank === 1
                          ? 'bg-amber-400 text-black'
                          : row.rank === 2
                            ? 'bg-slate-300 text-slate-900'
                            : row.rank === 3
                              ? 'bg-amber-700 text-white'
                              : row.zone === 'PROMOTION'
                                ? 'bg-emerald-100 text-[#2E7D1B]'
                                : row.zone === 'DEMOTION'
                                  ? 'bg-rose-100 text-rose-700'
                                  : 'bg-neutral-100 text-neutral-600'
                      }`}
                    >
                      {row.rank}
                    </div>

                    {/* Initials Avatar */}
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-xs font-black ${
                        row.isCurrentUser
                          ? 'bg-black text-[#ADFF2F]'
                          : 'bg-neutral-900 text-white'
                      }`}
                    >
                      {row.initials}
                    </div>

                    {/* Name & Track */}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-sm font-black text-neutral-900">
                          {row.displayName}
                        </p>
                        {row.isCurrentUser && (
                          <span className="rounded-md bg-[#58CC02] px-2 py-0.5 text-[10px] font-black text-white">
                            YOU
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-[11px] font-semibold text-neutral-500">
                        <span>{row.targetTrack}</span>
                        {row.currentStreak > 0 && (
                          <span className="inline-flex items-center gap-0.5 font-extrabold text-[#FF7A00]">
                            <Flame className="h-3 w-3 fill-[#FF7A00]" />
                            {row.currentStreak}d
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right: Gem Prize Preview + Weekly XP */}
                  <div className="flex shrink-0 items-center gap-3">
                    {row.gemPrizePreview > 0 && (
                      <span className="hidden items-center gap-1 rounded-xl bg-sky-50 px-2.5 py-1 text-[11px] font-black text-sky-800 ring-1 ring-sky-200 sm:inline-flex">
                        <Gem className="h-3 w-3 text-sky-600" />+{row.gemPrizePreview}
                      </span>
                    )}
                    <span className="min-w-[68px] text-right text-sm font-black text-neutral-900">
                      {row.weeklyXp} XP
                    </span>
                  </div>
                </div>

                {showPromotionDividerAfter && nextLeague && (
                  <div className="flex items-center justify-center gap-2 bg-emerald-50 px-4 py-2.5 text-center text-xs font-black uppercase tracking-wider text-[#2E7D1B]">
                    <ArrowUp className="h-4 w-4" />
                    <span>
                      Promotion Zone — Top {promoCount} advance to {nextLeague.name}!
                    </span>
                    <ArrowUp className="h-4 w-4" />
                  </div>
                )}
              </Fragment>
            );
          })
          )}
        </div>
      </section>
    </div>
  );
}
