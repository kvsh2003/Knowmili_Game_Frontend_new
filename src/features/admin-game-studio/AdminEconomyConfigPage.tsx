import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Clock,
  Flame,
  Gem,
  Heart,
  RotateCcw,
  Save,
  ShieldCheck,
  Snowflake,
  Target,
} from 'lucide-react';
import { GeminiIcon as Sparkles } from '@/components/ui/GeminiIcon';
import { Button } from '@/components/ui/button';
import { env } from '@/config/env';
import {
  DEFAULT_DAILY_PRACTICE_REWARDS,
  DEFAULT_ECONOMY_CONFIG,
  broadcastEconomyUpdate,
  type DailyPracticeRewardType,
  type EconomyConfigRecord,
} from '@/features/economy/economyShared';

export function AdminEconomyConfigPage() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<EconomyConfigRecord>(DEFAULT_ECONOMY_CONFIG);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const { data: savedConfig, isFetched } = useQuery<EconomyConfigRecord>({
    queryKey: ['admin-economy-config'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/economy-config`, {
        cache: 'no-store',
      });
      if (!res.ok) return DEFAULT_ECONOMY_CONFIG;
      return (await res.json()) as EconomyConfigRecord;
    },
  });

  useEffect(() => {
    if (isFetched && savedConfig) {
      setForm({ ...DEFAULT_ECONOMY_CONFIG, ...savedConfig });
    }
  }, [isFetched, savedConfig]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/economy-config`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          maxHearts: form.maxHearts,
          refillMinutesPerHeart: form.refillMinutesPerHeart,
          welcomeGems: form.welcomeGems,
          gemCostOneHeart: form.gemCostOneHeart,
          gemCostFullRefill: form.gemCostFullRefill,
          gemCostUnlimited24h: form.gemCostUnlimited24h,
          gemRewardLessonComplete: form.gemRewardLessonComplete,
          gemRewardPerfectBonus: form.gemRewardPerfectBonus,
          gemRewardChest: form.gemRewardChest,
          practiceQuestionsPerHeart: form.practiceQuestionsPerHeart,
          gemCostStreakFreeze: form.gemCostStreakFreeze,
          maxStreakFreezes: form.maxStreakFreezes,
          gemRewardDailyGoalMet: form.gemRewardDailyGoalMet,
          gemRewardStreakMilestone7: form.gemRewardStreakMilestone7,
          dailyGemGiftEnabled: form.dailyGemGiftEnabled,
          dailyGemGiftAmount: form.dailyGemGiftAmount,
          heartsOnLevelComplete: form.heartsOnLevelComplete,
          dailyPracticeRewards: form.dailyPracticeRewards ?? DEFAULT_DAILY_PRACTICE_REWARDS,
        }),
      });
      if (!res.ok) throw new Error('Failed to save Hearts & Gems Economy configuration.');
      return (await res.json()) as EconomyConfigRecord;
    },
    onSuccess: async (saved) => {
      setForm(saved);
      broadcastEconomyUpdate();
      await queryClient.invalidateQueries({ queryKey: ['admin-economy-config'] });
      setFeedback({
        type: 'success',
        text: 'Saved live Hearts, Auto-Refill & Gems Economy rules across all student dashboards and exams.',
      });
    },
    onError: (err: Error) => {
      setFeedback({ type: 'error', text: err.message });
    },
  });

  const updateNum = (key: keyof EconomyConfigRecord, value: number, min = 0) => {
    setForm((prev) => ({
      ...prev,
      [key]: Math.max(min, Math.floor(Number(value) || 0)),
    }));
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Top Studio Header */}
      <section className="rounded-3xl border border-slate-200 bg-gradient-to-br from-[#11183C] via-[#1E1B4B] to-[#EA596F] p-6 text-white shadow-lg sm:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-xs font-extrabold tracking-wide text-[#ADFF2F]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>GAME CONFIGURATION • HEARTS &amp; GEMS ECONOMY</span>
            </div>
            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
              Real Hearts (Lives), Auto-Refill &amp; Gems Economy Studio
            </h1>
            <p className="max-w-2xl text-sm font-medium text-white/85">
              Control maximum student Hearts, automatic timestamp refill timers, Practice-for-Hearts
              question counts, Gem rewards, and Gem Shop refill pricing in real time.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              onClick={() => setForm(DEFAULT_ECONOMY_CONFIG)}
              className="rounded-2xl border-white/25 bg-white/10 text-xs font-extrabold text-white hover:bg-white/20"
            >
              <RotateCcw className="mr-1.5 h-4 w-4" />
              Reset Defaults
            </Button>
            <Button
              type="button"
              disabled={saveMutation.isPending}
              onClick={() => saveMutation.mutate()}
              className="rounded-2xl bg-[#ADFF2F] px-5 text-xs font-black text-black shadow-md hover:bg-[#9ef01a]"
            >
              <Save className="mr-1.5 h-4 w-4" />
              {saveMutation.isPending ? 'Saving...' : 'Save Economy Rules'}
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

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Panel 1: Hearts & Auto-Refill */}
        <section className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
              <Heart className="h-5 w-5 fill-rose-500" />
            </div>
            <div>
              <h2 className="text-base font-black text-slate-900">Hearts &amp; Auto-Refill</h2>
              <p className="text-xs font-medium text-slate-500">
                Lives capacity, timer regeneration &amp; practice recovery
              </p>
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <div>
              <label className="mb-1 block text-xs font-extrabold text-slate-700">
                Maximum Hearts Capacity
              </label>
              <input
                type="number"
                min={1}
                max={15}
                value={form.maxHearts}
                onChange={(e) => updateNum('maxHearts', Number(e.target.value), 1)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-black text-slate-900 outline-none focus:border-black focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-extrabold text-slate-700">
                <Clock className="h-3.5 w-3.5 text-[#0B5FFF]" />
                Auto-Refill Minutes per +1 Heart
              </label>
              <input
                type="number"
                min={1}
                max={240}
                value={form.refillMinutesPerHeart}
                onChange={(e) => updateNum('refillMinutesPerHeart', Number(e.target.value), 1)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-black text-slate-900 outline-none focus:border-black focus:bg-white"
              />
              <p className="mt-1 text-[11px] font-medium text-slate-500">
                0 → {form.maxHearts} full recovery takes{' '}
                {form.maxHearts * form.refillMinutesPerHeart} minutes.
              </p>
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-extrabold text-slate-700">
                <Target className="h-3.5 w-3.5 text-[#58CC02]" />
                Practice Questions Required to Earn +1 Heart
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={form.practiceQuestionsPerHeart}
                onChange={(e) => updateNum('practiceQuestionsPerHeart', Number(e.target.value), 1)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-black text-slate-900 outline-none focus:border-black focus:bg-white"
              />
            </div>
          </div>
        </section>

        {/* Panel 2: Gem Shop Pricing */}
        <section className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-100 text-sky-700">
              <Gem className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-black text-slate-900">Gem Shop Refill Pricing</h2>
              <p className="text-xs font-medium text-slate-500">
                Gem costs for refilling Hearts &amp; Unlimited Shield
              </p>
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <div>
              <label className="mb-1 block text-xs font-extrabold text-slate-700">
                Cost for +1 Heart (Gems)
              </label>
              <input
                type="number"
                min={1}
                value={form.gemCostOneHeart}
                onChange={(e) => updateNum('gemCostOneHeart', Number(e.target.value), 1)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-black text-slate-900 outline-none focus:border-black focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-extrabold text-slate-700">
                Cost for Full Hearts Refill (Gems)
              </label>
              <input
                type="number"
                min={1}
                value={form.gemCostFullRefill}
                onChange={(e) => updateNum('gemCostFullRefill', Number(e.target.value), 1)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-black text-slate-900 outline-none focus:border-black focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-extrabold text-slate-700">
                <ShieldCheck className="h-3.5 w-3.5 text-[#7C3AED]" />
                Cost for 24-Hour Unlimited Hearts Shield (Gems)
              </label>
              <input
                type="number"
                min={1}
                value={form.gemCostUnlimited24h}
                onChange={(e) => updateNum('gemCostUnlimited24h', Number(e.target.value), 1)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-black text-slate-900 outline-none focus:border-black focus:bg-white"
              />
            </div>
          </div>
        </section>

        {/* Panel 3: Gem Earnings & Welcome Balance */}
        <section className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100 text-[#2E7D1B]">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-black text-slate-900">Gem Rewards &amp; Starting Balance</h2>
              <p className="text-xs font-medium text-slate-500">
                How students earn Gems through active study
              </p>
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <div>
              <label className="mb-1 block text-xs font-extrabold text-slate-700">
                New Student Welcome Gems
              </label>
              <input
                type="number"
                min={0}
                value={form.welcomeGems}
                onChange={(e) => updateNum('welcomeGems', Number(e.target.value), 0)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-black text-slate-900 outline-none focus:border-black focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-extrabold text-slate-700">
                Lesson / Exam Level Completion Reward (Gems)
              </label>
              <input
                type="number"
                min={0}
                value={form.gemRewardLessonComplete}
                onChange={(e) => updateNum('gemRewardLessonComplete', Number(e.target.value), 0)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-black text-slate-900 outline-none focus:border-black focus:bg-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-extrabold text-slate-700">
                  100% Perfect Bonus
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.gemRewardPerfectBonus}
                  onChange={(e) => updateNum('gemRewardPerfectBonus', Number(e.target.value), 0)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-black text-slate-900 outline-none focus:border-black focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-extrabold text-slate-700">
                  Path Chest Reward
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.gemRewardChest}
                  onChange={(e) => updateNum('gemRewardChest', Number(e.target.value), 0)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-black text-slate-900 outline-none focus:border-black focus:bg-white"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Panel 4: Daily Streak Freeze & Daily XP Goal Rewards */}
        <section className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-orange-100 text-[#FF7A00]">
              <Flame className="h-5 w-5 fill-[#FF7A00]" />
            </div>
            <div>
              <h2 className="text-base font-black text-slate-900">
                Daily Streak Freeze &amp; Daily Goal Rewards
              </h2>
              <p className="text-xs font-medium text-slate-500">
                Streak Freeze shield pricing, inventory cap &amp; daily goal Gem bonuses
              </p>
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 flex items-center gap-1 text-xs font-extrabold text-slate-700">
                  <Snowflake className="h-3.5 w-3.5 text-sky-500" />
                  Streak Freeze Cost (Gems)
                </label>
                <input
                  type="number"
                  min={1}
                  value={form.gemCostStreakFreeze}
                  onChange={(e) => updateNum('gemCostStreakFreeze', Number(e.target.value), 1)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-black text-slate-900 outline-none focus:border-black focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-extrabold text-slate-700">
                  Max Equipped Freezes
                </label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={form.maxStreakFreezes}
                  onChange={(e) => updateNum('maxStreakFreezes', Number(e.target.value), 1)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-black text-slate-900 outline-none focus:border-black focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1 text-xs font-extrabold text-slate-700">
                <Heart className="h-3.5 w-3.5 text-[#EA596F]" />
                Hearts for a finished level
              </label>
              <input
                type="number"
                min={0}
                value={form.heartsOnLevelComplete}
                onChange={(e) => updateNum('heartsOnLevelComplete', Number(e.target.value), 0)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-black text-slate-900 outline-none focus:border-black focus:bg-white"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Free and paid students receive this many hearts when a level is completed. Hearts stop at the maximum.
              </p>
            </div>

            <div className="rounded-2xl border border-[#ADFF2F] bg-[#F6FDE8] p-4">
              <p className="text-xs font-extrabold tracking-wide text-slate-700">
                10-DAY MONTHLY PRACTICE REWARDS (DAYS 1–10)
              </p>
              <p className="mt-1 text-xs text-slate-600">
                Students see Days 1–10 when opening a Learning Guide level. Each claim or dismiss
                starts a 24-hour cooldown before the next day unlocks. Resets every month.
              </p>
              <label className="mt-3 flex items-center gap-2 text-sm font-extrabold text-slate-800">
                <input
                  type="checkbox"
                  checked={form.dailyGemGiftEnabled}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, dailyGemGiftEnabled: e.target.checked }))
                  }
                />
                10-Day Practice Rewards enabled
              </label>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {(form.dailyPracticeRewards?.length
                  ? form.dailyPracticeRewards
                  : DEFAULT_DAILY_PRACTICE_REWARDS
                ).map((item) => (
                  <div
                    key={item.day}
                    className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-2"
                  >
                    <span className="w-12 shrink-0 text-xs font-black text-slate-800">
                      Day {item.day}
                    </span>
                    <select
                      value={item.rewardType}
                      onChange={(e) => {
                        const nextType = e.target.value as DailyPracticeRewardType;
                        setForm((prev) => {
                          const base = prev.dailyPracticeRewards?.length
                            ? prev.dailyPracticeRewards
                            : DEFAULT_DAILY_PRACTICE_REWARDS;
                          return {
                            ...prev,
                            dailyPracticeRewards: base.map((row) =>
                              row.day === item.day ? { ...row, rewardType: nextType } : row,
                            ),
                          };
                        });
                      }}
                      className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs font-bold text-slate-800"
                    >
                      <option value="GEMS">Gems</option>
                      <option value="DIAMONDS">Diamonds</option>
                      <option value="XP">XP</option>
                      <option value="HEARTS">Hearts</option>
                    </select>
                    <input
                      type="number"
                      min={0}
                      value={item.amount}
                      onChange={(e) => {
                        const nextAmt = Math.max(0, Math.floor(Number(e.target.value) || 0));
                        setForm((prev) => {
                          const base = prev.dailyPracticeRewards?.length
                            ? prev.dailyPracticeRewards
                            : DEFAULT_DAILY_PRACTICE_REWARDS;
                          return {
                            ...prev,
                            dailyPracticeRewards: base.map((row) =>
                              row.day === item.day ? { ...row, amount: nextAmt } : row,
                            ),
                          };
                        });
                      }}
                      className="h-8 w-20 rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs font-black text-slate-900"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-extrabold text-slate-700">
                  Daily XP Goal Met Bonus (Gems)
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.gemRewardDailyGoalMet}
                  onChange={(e) => updateNum('gemRewardDailyGoalMet', Number(e.target.value), 0)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-black text-slate-900 outline-none focus:border-black focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-extrabold text-slate-700">
                  Every 7-Day Streak Bonus (Gems)
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.gemRewardStreakMilestone7}
                  onChange={(e) =>
                    updateNum('gemRewardStreakMilestone7', Number(e.target.value), 0)
                  }
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-black text-slate-900 outline-none focus:border-black focus:bg-white"
                />
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
