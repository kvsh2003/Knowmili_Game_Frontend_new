import { useEffect, useState } from 'react';
import { Medal, Trophy, X } from 'lucide-react';

export interface GameScoreEntry {
  id: string;
  playerName: string;
  score: number;
  detail?: string;
  playedAt: string;
}

const STORAGE_PREFIX = 'knowmili_game_leaderboard_';

function resolveCurrentPlayerName(): string {
  const keys = ['knowmili_user', 'user', 'knowmili_auth', 'auth_user'];
  for (const storage of [localStorage, sessionStorage]) {
    for (const key of keys) {
      try {
        const raw = storage.getItem(key);
        if (!raw) continue;
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        const target =
          parsed.user && typeof parsed.user === 'object'
            ? (parsed.user as Record<string, unknown>)
            : parsed;
        const name = String(
          target.username || target.fullName || target.name || target.email || '',
        ).trim();
        if (name) return name;
      } catch {
        // ignore
      }
    }
  }
  return 'Player';
}

export function loadGameLeaderboard(gameId: string): GameScoreEntry[] {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${gameId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveGameScore(gameId: string, score: number, detail?: string): GameScoreEntry[] {
  if (score <= 0) return loadGameLeaderboard(gameId);
  const existing = loadGameLeaderboard(gameId);
  const entry: GameScoreEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    playerName: resolveCurrentPlayerName(),
    score,
    detail,
    playedAt: new Date().toLocaleDateString(),
  };
  const updated = [...existing, entry]
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${gameId}`, JSON.stringify(updated));
  } catch {
    // ignore quota errors
  }
  return updated;
}

export function GameLeaderboardButton({
  gameId,
  gameTitle,
  refreshKey,
}: {
  gameId: string;
  gameTitle: string;
  refreshKey: number;
}) {
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<GameScoreEntry[]>(() => loadGameLeaderboard(gameId));

  useEffect(() => {
    setEntries(loadGameLeaderboard(gameId));
  }, [gameId, refreshKey, open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-3 py-1 text-xs font-extrabold text-slate-950 shadow-sm transition hover:bg-amber-300"
      >
        <Trophy className="h-3.5 w-3.5" />
        Top Players
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Trophy className="h-5 w-5 text-amber-500" />
                <div>
                  <h3 className="text-sm font-black text-slate-900">Top Players</h3>
                  <p className="text-[11px] font-semibold text-slate-500">{gameTitle}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-full bg-slate-100 p-1.5 text-slate-600 hover:bg-slate-200"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {entries.length === 0 ? (
              <p className="py-8 text-center text-xs font-semibold text-slate-500">
                No scores recorded yet. Finish a round to set the first high score!
              </p>
            ) : (
              <div className="mt-3 max-h-80 divide-y divide-slate-100 overflow-y-auto">
                {entries.map((entry, idx) => (
                  <div key={entry.id} className="flex items-center justify-between py-2.5 text-xs">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-black ${
                          idx === 0
                            ? 'bg-amber-400 text-slate-950'
                            : idx === 1
                              ? 'bg-slate-300 text-slate-900'
                              : idx === 2
                                ? 'bg-amber-700 text-white'
                                : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {idx < 3 ? <Medal className="h-3.5 w-3.5" /> : idx + 1}
                      </span>
                      <div>
                        <p className="font-extrabold text-slate-900">{entry.playerName}</p>
                        <p className="text-[10px] font-semibold text-slate-400">
                          {entry.detail ? `${entry.detail} · ` : ''}
                          {entry.playedAt}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-sm font-black text-emerald-600">
                      {entry.score.toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
