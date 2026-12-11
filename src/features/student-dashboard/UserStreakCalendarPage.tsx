import { StreakCalendarModal } from '@/features/economy/StreakCalendarModal';
import { useEconomyWallet } from '@/features/economy/economyShared';
import { useAuthStore } from '@/stores/auth.store';

export function UserStreakCalendarPage() {
  const user = useAuthStore((state) => state.user);
  const { wallet, applyWallet } = useEconomyWallet(user?.id);

  return (
    <div className="mx-auto max-w-3xl">
      <StreakCalendarModal
        open
        embedded
        wallet={wallet}
        uid={user?.id ?? ''}
        onWalletUpdated={applyWallet}
        onClose={() => undefined}
      />
    </div>
  );
}
