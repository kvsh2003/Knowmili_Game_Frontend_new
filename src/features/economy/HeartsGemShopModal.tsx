import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, Gem, Heart, ShieldCheck, Snowflake, Target, X } from 'lucide-react';
import { GeminiIcon as Sparkles } from '@/components/ui/GeminiIcon';
import {
  buyEconomyHearts,
  formatCountdownMmSs,
  type UserEconomyWallet,
} from './economyShared';

interface HeartsGemShopModalProps {
  open: boolean;
  mode: 'shop' | 'out_of_hearts';
  wallet: UserEconomyWallet;
  countdownSeconds: number;
  uid: string;
  returnToPath?: string;
  onWalletUpdated: (next: UserEconomyWallet) => void;
  onClose?: () => void;
  quitHref?: string;
  quitLabel?: string;
}

export function HeartsGemShopModal({
  open,
  mode,
  wallet,
  countdownSeconds,
  uid,
  returnToPath,
  onWalletUpdated,
  onClose,
  quitHref,
  quitLabel = 'Back to Courses',
}: HeartsGemShopModalProps) {
  const [busyItem, setBusyItem] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [successText, setSuccessText] = useState<string | null>(null);

  if (!open) return null;

  const { config } = wallet;
  const isFull = wallet.rawHearts >= wallet.maxHearts;
  const practiceUrl = `/${uid}/dashboard/practice?mode=earn-heart${
    returnToPath ? `&returnTo=${encodeURIComponent(returnToPath)}` : ''
  }`;

  const handlePurchase = async (
    item: 'ONE_HEART' | 'FULL_REFILL' | 'UNLIMITED_24H' | 'STREAK_FREEZE',
  ) => {
    setBusyItem(item);
    setErrorText(null);
    setSuccessText(null);
    try {
      const updated = await buyEconomyHearts(uid, item);
      onWalletUpdated(updated);
      if (mode === 'out_of_hearts' && updated.hearts > 0 && onClose) {
        onClose();
      } else {
        setSuccessText(
          item === 'STREAK_FREEZE'
            ? `Equipped Streak Freeze (${updated.streak.streakFreezes}/${updated.streak.maxStreakFreezes})!`
            : item === 'UNLIMITED_24H'
              ? 'Activated 24-Hour Unlimited Hearts Shield!'
              : item === 'FULL_REFILL'
                ? 'Refilled all Hearts!'
                : 'Added +1 Heart!',
        );
      }
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Purchase failed.');
    } finally {
      setBusyItem(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
      onClick={() => {
        if (mode === 'shop' && onClose) onClose();
      }}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Banner */}
        <div
          className={`relative px-6 py-5 text-white ${
            mode === 'out_of_hearts'
              ? 'bg-gradient-to-br from-rose-600 via-rose-500 to-[#EA596F]'
              : 'bg-gradient-to-br from-[#11183C] via-[#1E1B4B] to-[#0B5FFF]'
          }`}
        >
          {onClose && mode === 'shop' && (
            <button
              type="button"
              onClick={onClose}
              className="absolute right-4 top-4 rounded-xl bg-white/15 p-1.5 text-white/85 hover:bg-white/25"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          )}

          <div className="flex items-center justify-between pr-8">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-extrabold">
              <Gem className="h-3.5 w-3.5 text-sky-300" />
              <span>{wallet.gems} Gems</span>
            </div>

            {wallet.hasUnlimitedHearts && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#ADFF2F] px-3 py-1 text-[11px] font-black text-black">
                <ShieldCheck className="h-3.5 w-3.5" />
                Unlimited Active
              </span>
            )}
          </div>

          <h2 className="mt-3 text-xl font-black tracking-tight">
            {mode === 'out_of_hearts'
              ? 'You ran out of Hearts!'
              : 'Hearts & Gems Refill Center'}
          </h2>
          <p className="mt-1 text-xs font-medium text-white/85">
            {wallet.subscription?.planId === 'FREE' && !wallet.hasUnlimitedHearts
              ? wallet.heartRegen === 'wait_1_day'
                ? 'Hearts ran out twice today. The next heart arrives after 24 hours, then one heart every 3 hours until you have 5.'
                : 'When every heart is gone, 1 heart returns every 3 hours until you have 5. If they run out twice in the same day, the next heart waits 24 hours.'
              : mode === 'out_of_hearts'
                ? 'Refill with your earned Gems to continue this lesson right away, or practice to earn a free Heart!'
                : `Each wrong answer costs 1 Heart. Free Hearts auto-refill every ${config.refillMinutesPerHeart} minutes.`}
          </p>

          {/* Visual Hearts Row */}
          <div className="mt-4 flex items-center justify-between rounded-2xl bg-black/20 px-4 py-3">
            <div className="flex items-center gap-1.5">
              {Array.from({ length: wallet.maxHearts }).map((_, idx) => {
                const filled = wallet.hasUnlimitedHearts || idx < wallet.rawHearts;
                return (
                  <Heart
                    key={idx}
                    className={`h-6 w-6 transition ${
                      filled
                        ? 'fill-[#ADFF2F] text-[#ADFF2F] drop-shadow-xs'
                        : 'fill-white/15 text-white/35'
                    }`}
                  />
                );
              })}
            </div>

            <div className="text-right text-xs font-extrabold">
              {wallet.hasUnlimitedHearts ? (
                <span className="text-[#ADFF2F]">∞ Unlimited</span>
              ) : isFull ? (
                <span className="text-[#ADFF2F]">Full ({wallet.maxHearts}/{wallet.maxHearts})</span>
              ) : countdownSeconds > 0 ? (
                <span className="inline-flex items-center gap-1 text-white">
                  <Clock className="h-3.5 w-3.5 text-[#ADFF2F]" />
                  +1 in {formatCountdownMmSs(countdownSeconds)}
                </span>
              ) : (
                <span className="text-white/80">
                  {wallet.rawHearts}/{wallet.maxHearts}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Actions Body */}
        <div className="space-y-3 p-6">
          {errorText && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-700">
              {errorText}
            </div>
          )}
          {successText && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-800">
              {successText}
            </div>
          )}

          {/* Option 1: Practice to Earn +1 Heart (FREE) */}
          <Link
            to={practiceUrl}
            onClick={() => {
              if (onClose) onClose();
            }}
            className="flex w-full items-center justify-between rounded-2xl border-2 border-[#58CC02] bg-[#F6FDE8] p-4 text-left transition hover:bg-[#ebfad0]"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#58CC02] text-white">
                <Target className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-black text-neutral-900">Practice to Earn +1 Heart</p>
                <p className="text-[11px] font-semibold text-neutral-600">
                  {wallet.mistakesCount > 0
                    ? `Fix ${Math.min(wallet.mistakesCount, config.practiceQuestionsPerHeart)} past mistakes (${wallet.mistakesCount} in queue)`
                    : `Complete ${config.practiceQuestionsPerHeart} quick review questions`}
                </p>
              </div>
            </div>
            <span className="rounded-xl bg-[#58CC02] px-3 py-1 text-xs font-black text-white">
              FREE +1 ❤️
            </span>
          </Link>

          {/* Option 2: Buy +1 Heart with Gems */}
          <button
            type="button"
            disabled={isFull || busyItem !== null}
            onClick={() => void handlePurchase('ONE_HEART')}
            className="flex w-full items-center justify-between rounded-2xl border border-neutral-200 bg-white p-4 text-left transition hover:border-black hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
                <Heart className="h-5 w-5 fill-rose-500" />
              </div>
              <div>
                <p className="text-sm font-black text-neutral-900">Buy +1 Heart</p>
                <p className="text-[11px] font-semibold text-neutral-500">
                  {isFull ? 'Hearts are already full' : 'Instant single Heart top-up'}
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-xl bg-sky-100 px-3 py-1.5 text-xs font-black text-sky-900">
              <Gem className="h-3.5 w-3.5 text-sky-600" />
              {config.gemCostOneHeart}
            </span>
          </button>

          {/* Option 3: Full Refill with Gems */}
          <button
            type="button"
            disabled={isFull || busyItem !== null}
            onClick={() => void handlePurchase('FULL_REFILL')}
            className="flex w-full items-center justify-between rounded-2xl border border-neutral-200 bg-white p-4 text-left transition hover:border-black hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-black text-neutral-900">
                  Full Refill ({config.maxHearts} Hearts)
                </p>
                <p className="text-[11px] font-semibold text-neutral-500">
                  Restore all Hearts immediately
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-xl bg-sky-100 px-3 py-1.5 text-xs font-black text-sky-900">
              <Gem className="h-3.5 w-3.5 text-sky-600" />
              {config.gemCostFullRefill}
            </span>
          </button>

          {/* Option 4: 24-Hour Unlimited Hearts Shield */}
          <button
            type="button"
            disabled={busyItem !== null}
            onClick={() => void handlePurchase('UNLIMITED_24H')}
            className="flex w-full items-center justify-between rounded-2xl border border-purple-200 bg-purple-50/50 p-4 text-left transition hover:border-purple-500 hover:bg-purple-50 disabled:opacity-50"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#7C3AED] text-white">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-black text-neutral-900">Unlimited Hearts (24h)</p>
                <p className="text-[11px] font-semibold text-neutral-600">
                  Zero Heart loss on wrong answers for 24 hours
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-xl bg-[#7C3AED] px-3 py-1.5 text-xs font-black text-white">
              <Gem className="h-3.5 w-3.5 text-[#ADFF2F]" />
              {config.gemCostUnlimited24h}
            </span>
          </button>

          {/* Option 5: Streak Freeze Shield (in shop mode) */}
          {mode === 'shop' && (
            <button
              type="button"
              disabled={
                busyItem !== null ||
                wallet.streak.streakFreezes >= wallet.streak.maxStreakFreezes
              }
              onClick={() => void handlePurchase('STREAK_FREEZE')}
              className="flex w-full items-center justify-between rounded-2xl border border-sky-200 bg-sky-50/60 p-4 text-left transition hover:border-sky-500 hover:bg-sky-50 disabled:cursor-not-allowed disabled:opacity-55"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-500 text-white">
                  <Snowflake className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-black text-neutral-900">
                    Streak Freeze ({wallet.streak.streakFreezes}/{wallet.streak.maxStreakFreezes}{' '}
                    Equipped)
                  </p>
                  <p className="text-[11px] font-semibold text-neutral-600">
                    Protects your Daily Flame Streak automatically if you miss a day
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-black text-white">
                <Gem className="h-3.5 w-3.5 text-[#ADFF2F]" />
                {config.gemCostStreakFreeze}
              </span>
            </button>
          )}

          {mode === 'out_of_hearts' && quitHref && (
            <div className="pt-2 text-center">
              <Link
                to={quitHref}
                className="inline-block text-xs font-extrabold text-neutral-500 underline hover:text-neutral-900"
              >
                {quitLabel}
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
