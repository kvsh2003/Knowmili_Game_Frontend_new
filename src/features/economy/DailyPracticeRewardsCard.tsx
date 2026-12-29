import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Clock, Gift, Lock } from 'lucide-react';
import { env } from '@/config/env';

interface DailyPracticeRewardState {
  enabled: boolean;
  monthKey: string;
  days: Array<{
    day: number;
    rewardType: 'GEMS' | 'DIAMONDS' | 'XP' | 'HEARTS';
    amount: number;
    status: 'CLAIMED' | 'AVAILABLE' | 'COOLDOWN' | 'LOCKED';
    claimedAt: string | null;
  }>;
  nextDay: number | null;
  canClaimNow: boolean;
  cooldownRemainingSeconds: number;
  claimedCount: number;
  totalDays: number;
}

export function DailyPracticeRewardsCard({ userId }: { userId: string }) {
  const { data } = useQuery<DailyPracticeRewardState>({
    queryKey: ['daily-practice-rewards', userId],
    enabled: Boolean(userId && userId !== 'guest'),
    queryFn: async () => {
      const res = await fetch(
        `${env.VITE_API_BASE_URL}/catalog/daily-practice-rewards?userId=${encodeURIComponent(userId)}`,
        { cache: 'no-store' },
      );
      if (!res.ok) throw new Error('Could not load practice rewards');
      return (await res.json()) as DailyPracticeRewardState;
    },
  });

  if (!data || !data.enabled) return null;

  return (
    <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#ADFF2F] text-black">
            <Gift className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-black text-[#11183C]">
              10-Day Monthly Practice Rewards ({data.monthKey})
            </h2>
            <p className="text-[11px] font-semibold text-slate-500">
              {data.claimedCount} of {data.totalDays} days claimed this month
            </p>
          </div>
        </div>
        {data.canClaimNow && data.nextDay !== null ? (
          <span className="rounded-full bg-[#F6FDE8] px-3 py-1 text-[11px] font-extrabold text-[#2E7D1B]">
            Day {data.nextDay} ready in any course level
          </span>
        ) : data.cooldownRemainingSeconds > 0 ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-[11px] font-extrabold text-amber-800">
            <Clock className="h-3 w-3" />
            24h cooldown active
          </span>
        ) : null}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5 lg:grid-cols-10">
        {data.days.map((d) => {
          const isClaimed = d.status === 'CLAIMED';
          const isAvail = d.status === 'AVAILABLE';
          const isCooldown = d.status === 'COOLDOWN';
          const label =
            d.rewardType === 'DIAMONDS'
              ? 'Diamonds'
              : d.rewardType === 'XP'
                ? 'XP'
                : d.rewardType === 'HEARTS'
                  ? 'Hearts'
                  : 'Gems';
          return (
            <div
              key={d.day}
              className={`flex flex-col items-center justify-center rounded-2xl border p-2 text-center ${
                isClaimed
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : isAvail
                    ? 'border-black bg-[#ADFF2F]/35 text-black'
                    : isCooldown
                      ? 'border-amber-200 bg-amber-50 text-amber-900'
                      : 'border-slate-200 bg-slate-50 text-slate-400'
              }`}
            >
              <span className="text-[10px] font-black uppercase">Day {d.day}</span>
              <span className="mt-0.5 text-xs font-black">+{d.amount}</span>
              <span className="text-[10px] font-bold">{label}</span>
              <span className="mt-1 inline-flex items-center gap-0.5 text-[9px] font-extrabold">
                {isClaimed ? (
                  <>
                    <CheckCircle2 className="h-2.5 w-2.5" />
                    Done
                  </>
                ) : isAvail ? (
                  'Ready'
                ) : isCooldown ? (
                  '24h'
                ) : (
                  <>
                    <Lock className="h-2.5 w-2.5" />
                    Lock
                  </>
                )}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
