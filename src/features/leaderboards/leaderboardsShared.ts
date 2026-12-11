export type LeagueTierKey = 'BRONZE' | 'SILVER' | 'GOLD' | 'SAPPHIRE' | 'DIAMOND';

export interface LeagueTierMeta {
  key: LeagueTierKey;
  order: number;
  name: string;
  shortName: string;
  badgeEmoji: string;
  accentHex: string;
  gradientClass: string;
  pillClass: string;
  tagline: string;
}

export const LEAGUE_TIERS: ReadonlyArray<LeagueTierMeta> = [
  {
    key: 'BRONZE',
    order: 1,
    name: 'Bronze League',
    shortName: 'Bronze',
    badgeEmoji: '🥉',
    accentHex: '#CD7F32',
    gradientClass: 'from-[#78350F] via-[#B45309] to-[#D97706]',
    pillClass: 'bg-amber-100 text-amber-900 ring-1 ring-amber-300',
    tagline: 'Starting Division • Top 10 promote to Silver League (No Demotion!)',
  },
  {
    key: 'SILVER',
    order: 2,
    name: 'Silver League',
    shortName: 'Silver',
    badgeEmoji: '🥈',
    accentHex: '#64748B',
    gradientClass: 'from-[#1E293B] via-[#475569] to-[#64748B]',
    pillClass: 'bg-slate-200 text-slate-900 ring-1 ring-slate-300',
    tagline: 'Division II • Top 10 promote to Gold League',
  },
  {
    key: 'GOLD',
    order: 3,
    name: 'Gold League',
    shortName: 'Gold',
    badgeEmoji: '🥇',
    accentHex: '#F59E0B',
    gradientClass: 'from-[#92400E] via-[#D97706] to-[#F59E0B]',
    pillClass: 'bg-yellow-100 text-yellow-900 ring-1 ring-yellow-300',
    tagline: 'Division III • Top 10 promote to Sapphire League',
  },
  {
    key: 'SAPPHIRE',
    order: 4,
    name: 'Sapphire League',
    shortName: 'Sapphire',
    badgeEmoji: '💎',
    accentHex: '#0B5FFF',
    gradientClass: 'from-[#11183C] via-[#1D4ED8] to-[#0B5FFF]',
    pillClass: 'bg-blue-100 text-blue-900 ring-1 ring-blue-300',
    tagline: 'Elite Division IV • Top 10 promote to Diamond League!',
  },
  {
    key: 'DIAMOND',
    order: 5,
    name: 'Diamond League',
    shortName: 'Diamond',
    badgeEmoji: '👑',
    accentHex: '#7C3AED',
    gradientClass: 'from-[#1E1B4B] via-[#5B21B6] to-[#7C3AED]',
    pillClass: 'bg-purple-100 text-purple-900 ring-1 ring-purple-300',
    tagline: 'Grandmaster Division V • Compete for the Weekly Championship Podium!',
  },
];

export function getLeagueMeta(tier?: string): LeagueTierMeta {
  const upper = (tier ?? 'BRONZE').toUpperCase();
  return LEAGUE_TIERS.find((t) => t.key === upper) ?? LEAGUE_TIERS[0]!;
}

export function getNextLeagueMeta(tier: LeagueTierKey): LeagueTierMeta | null {
  const idx = LEAGUE_TIERS.findIndex((t) => t.key === tier);
  return idx >= 0 && idx + 1 < LEAGUE_TIERS.length ? (LEAGUE_TIERS[idx + 1] ?? null) : null;
}

export function getPrevLeagueMeta(tier: LeagueTierKey): LeagueTierMeta | null {
  const idx = LEAGUE_TIERS.findIndex((t) => t.key === tier);
  return idx > 0 ? (LEAGUE_TIERS[idx - 1] ?? null) : null;
}

export function formatWeekTimeRemaining(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const days = Math.floor(safe / 86400);
  const hours = Math.floor((safe % 86400) / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

export interface LeaderboardConfigRecord {
  promotionZoneCount: number;
  demotionZoneCount: number;
  gemPrizeRank1: number;
  gemPrizeRank2: number;
  gemPrizeRank3: number;
  gemPrizePromotion: number;
  lastSettledAt?: string;
  updatedAt?: string;
}

export interface LeaderboardStandingRow {
  rank: number;
  userId: string;
  displayName: string;
  initials: string;
  targetTrack: string;
  weeklyXp: number;
  currentStreak: number;
  zone: 'PROMOTION' | 'CHAMPION' | 'SAFE' | 'DEMOTION';
  gemPrizePreview: number;
  isCurrentUser: boolean;
}

export interface StudentLeaderboardResponse {
  userId: string;
  userLeagueTier: LeagueTierKey;
  activeViewTier: LeagueTierKey;
  leaderboardOptIn: boolean;
  lastWeekOutcome: {
    weekKey: string;
    previousTier: LeagueTierKey;
    newTier: LeagueTierKey;
    rank: number;
    outcome: 'PROMOTED' | 'STAYED' | 'DEMOTED';
    gemPrize: number;
    settledAt: string;
  } | null;
  currentUserRank: number | null;
  currentUserWeeklyXp: number;
  weekWindow: {
    weekKey: string;
    weekDateKeys: string[];
    weekStartsAt: string;
    weekEndsAt: string;
    secondsRemaining: number;
  };
  config: LeaderboardConfigRecord;
  standings: LeaderboardStandingRow[];
  tiersMeta: Array<{ tier: LeagueTierKey; order: number; realCount: number }>;
}

const LEADERBOARD_SYNC_CHANNEL = 'knowmili-leaderboard-sync';
const LEADERBOARD_SYNC_KEY = 'knowmili_leaderboard_updated_at';
const LEADERBOARD_SYNC_EVENT = 'knowmili:leaderboard-updated';

export function broadcastLeaderboardUpdate(): void {
  const payload = { updatedAt: Date.now() };
  try {
    localStorage.setItem(LEADERBOARD_SYNC_KEY, JSON.stringify(payload));
  } catch {
    // ignore
  }
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(LEADERBOARD_SYNC_CHANNEL);
      ch.postMessage(payload);
      ch.close();
    }
  } catch {
    // ignore
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(LEADERBOARD_SYNC_EVENT, { detail: payload }));
  }
}

export function subscribeLeaderboardUpdates(onUpdate: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined;

  let ch: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      ch = new BroadcastChannel(LEADERBOARD_SYNC_CHANNEL);
      ch.onmessage = () => onUpdate();
    }
  } catch {
    ch = null;
  }

  const onStorage = (e: StorageEvent) => {
    if (e.key === LEADERBOARD_SYNC_KEY) onUpdate();
  };
  const onCustom = () => onUpdate();

  window.addEventListener('storage', onStorage);
  window.addEventListener(LEADERBOARD_SYNC_EVENT, onCustom);

  return () => {
    if (ch) ch.close();
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(LEADERBOARD_SYNC_EVENT, onCustom);
  };
}
