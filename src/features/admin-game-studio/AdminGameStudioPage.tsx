import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Gamepad2, ImagePlus, Lock, RotateCcw, Search, Star, Unlock } from 'lucide-react';
import { HiraganaMatchingGame } from './HiraganaMatchingGame';
import { KanjiFallingGame } from './KanjiFallingGame';
import { SpaceShooterGame } from './SpaceShooterGame';
import { TrafficRacerGame } from './TrafficRacerGame';
import { NinjaJungleQuestGame } from './NinjaJungleQuestGame';
import {
  compressGameIconFile,
  resetCustomGameIcon,
  saveCustomGameIcon,
  toggleGameComingSoon,
  useComingSoonGames,
  useGameIcons,
} from './gameIconStorage';

type GameId =
  | 'HIRAGANA'
  | 'KATAKANA'
  | 'KANJI_FALLING'
  | 'SPACE_SHOOTER'
  | 'TRAFFIC_RACER'
  | 'NINJA_QUEST';

interface GameAppItem {
  id: GameId;
  title: string;
  category: string;
  rating: string;
  badgeChar: string;
  iconBg: string;
  iconText: string;
}

const GAME_APPS: GameAppItem[] = [
  {
    id: 'HIRAGANA',
    title: 'Hiragana Sakura Match',
    category: 'Hiragana · 46 Kana',
    rating: '4.9',
    badgeChar: 'あ',
    iconBg: 'from-emerald-400 to-teal-500',
    iconText: 'text-white',
  },
  {
    id: 'KATAKANA',
    title: 'Katakana Sakura Match',
    category: 'Katakana · 46 Kana',
    rating: '4.9',
    badgeChar: 'ア',
    iconBg: 'from-sky-400 to-indigo-500',
    iconText: 'text-white',
  },
  {
    id: 'KANJI_FALLING',
    title: 'Kanji Falling Match',
    category: 'Kanji · Falling Blocks',
    rating: '4.9',
    badgeChar: '漢',
    iconBg: 'from-rose-500 to-amber-500',
    iconText: 'text-white',
  },
  {
    id: 'SPACE_SHOOTER',
    title: 'Galaxy Space Shooter',
    category: 'Arcade · Space Shooter',
    rating: '5.0',
    badgeChar: '🚀',
    iconBg: 'from-indigo-600 via-purple-600 to-cyan-500',
    iconText: 'text-white',
  },
  {
    id: 'TRAFFIC_RACER',
    title: 'Turbo Traffic Racer',
    category: 'Arcade · Racing',
    rating: '5.0',
    badgeChar: '🏎️',
    iconBg: 'from-emerald-500 via-green-600 to-lime-500',
    iconText: 'text-white',
  },
  {
    id: 'NINJA_QUEST',
    title: 'Ninja Jungle Quest',
    category: 'Story · Action Adventure',
    rating: '5.0',
    badgeChar: '🥷',
    iconBg: 'from-emerald-700 via-teal-700 to-rose-600',
    iconText: 'text-white',
  },
];

export function PlayStoreGamesHub() {
  const [searchParams] = useSearchParams();
  const initialGame = searchParams.get('game');
  const [activeScript, setActiveScript] = useState<GameId | null>(
    initialGame === 'HIRAGANA' ||
      initialGame === 'KATAKANA' ||
      initialGame === 'KANJI_FALLING' ||
      initialGame === 'SPACE_SHOOTER' ||
      initialGame === 'TRAFFIC_RACER' ||
      initialGame === 'NINJA_QUEST'
      ? initialGame
      : null,
  );
  const [search, setSearch] = useState('');
  const customIcons = useGameIcons();
  const comingSoonMap = useComingSoonGames();

  const filteredGames = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return GAME_APPS;
    return GAME_APPS.filter(
      (g) => g.title.toLowerCase().includes(q) || g.category.toLowerCase().includes(q),
    );
  }, [search]);

  if (activeScript === 'KANJI_FALLING') {
    return <KanjiFallingGame onBack={() => setActiveScript(null)} />;
  }

  if (activeScript === 'SPACE_SHOOTER') {
    return <SpaceShooterGame onBack={() => setActiveScript(null)} />;
  }

  if (activeScript === 'TRAFFIC_RACER') {
    return <TrafficRacerGame onBack={() => setActiveScript(null)} />;
  }

  if (activeScript === 'NINJA_QUEST') {
    return <NinjaJungleQuestGame onBack={() => setActiveScript(null)} />;
  }

  if (activeScript) {
    return <HiraganaMatchingGame script={activeScript} onBack={() => setActiveScript(null)} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F6FDE8] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-black">
            <Gamepad2 className="h-3.5 w-3.5" />
            Games Store • Interactive Games
          </span>
          <h1 className="mt-1.5 text-2xl font-extrabold text-slate-900">Games Store</h1>
        </div>

        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search games..."
            className="h-10 w-full rounded-full border border-slate-200 bg-white pr-4 pl-10 text-xs font-semibold text-slate-800 shadow-2xs outline-none focus:border-black"
          />
        </div>
      </div>

      {filteredGames.length === 0 ? (
        <p className="text-xs font-semibold text-slate-500">No games match "{search}".</p>
      ) : (
        <div className="grid grid-cols-3 gap-5 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
          {filteredGames.map((game) => {
            const isComingSoon = Boolean(comingSoonMap[game.id]);
            return (
            <button
              key={game.id}
              type="button"
              disabled={isComingSoon}
              onClick={() => {
                if (!isComingSoon) setActiveScript(game.id);
              }}
              className={`group flex flex-col items-center text-center focus:outline-none ${
                isComingSoon ? 'cursor-not-allowed opacity-80' : ''
              }`}
            >
              <div
                className={`relative flex h-24 w-24 items-center justify-center overflow-hidden rounded-[26px] bg-gradient-to-br ${game.iconBg} ${game.iconText} shadow-lg ring-1 ring-black/10 transition duration-200 ${
                  isComingSoon ? 'grayscale-[35%]' : 'group-hover:scale-105 group-hover:shadow-xl'
                }`}
              >
                {customIcons[game.id] ? (
                  <img
                    src={customIcons[game.id]}
                    alt={game.title}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <>
                    <span className="pointer-events-none absolute -top-6 -left-6 h-20 w-20 rounded-full bg-white/25 blur-md" />
                    <svg
                      viewBox="0 0 32 32"
                      className="pointer-events-none absolute top-1.5 right-1.5 h-5 w-5 opacity-85"
                      aria-hidden="true"
                    >
                      {[0, 72, 144, 216, 288].map((deg) => (
                        <path
                          key={deg}
                          d="M16 15 C12 9, 12 4, 16 3 C20 4, 20 9, 16 15 Z"
                          fill="#FFF1F5"
                          transform={`rotate(${deg} 16 16)`}
                        />
                      ))}
                      <circle cx="16" cy="16" r="2.5" fill="#F472B6" />
                    </svg>
                    <span className="relative text-5xl font-black drop-shadow-sm select-none">
                      {game.badgeChar}
                    </span>
                  </>
                )}
                {isComingSoon && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-slate-950/65 text-white backdrop-blur-[1px]">
                    <Lock className="h-5 w-5 text-amber-300" />
                    <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-black tracking-wider text-slate-950">
                      COMING SOON
                    </span>
                  </div>
                )}
              </div>
              <span className="mt-2 line-clamp-2 text-xs font-extrabold text-slate-900 group-hover:underline">
                {game.title}
              </span>
              <span className="mt-0.5 text-[10px] font-semibold text-slate-500">
                {game.category}
              </span>
              <span className="mt-0.5 inline-flex items-center gap-0.5 text-[10px] font-bold text-slate-600">
                {game.rating}
                <Star className="h-2.5 w-2.5 fill-amber-400 text-amber-400" />
              </span>
            </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function GamePreviewIconManager() {
  const customIcons = useGameIcons();
  const comingSoonMap = useComingSoonGames();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const filteredGames = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return GAME_APPS;
    return GAME_APPS.filter(
      (g) => g.title.toLowerCase().includes(q) || g.category.toLowerCase().includes(q),
    );
  }, [search]);

  const handleUpload = async (gameId: GameId, file?: File) => {
    if (!file) return;
    setBusyId(gameId);
    try {
      const compressed = await compressGameIconFile(file);
      await saveCustomGameIcon(gameId, compressed);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F6FDE8] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-black">
            <ImagePlus className="h-3.5 w-3.5" />
            Game Preview · Custom App Icons
          </span>
          <h1 className="mt-1.5 text-2xl font-extrabold text-slate-900">Game Icon Manager</h1>
          <p className="mt-1 text-xs font-medium text-slate-500">
            Upload custom icon images for each game. Images are automatically optimized (max 256×256
            WebP) without pixel damage and saved to the database.
          </p>
        </div>

        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search games..."
            className="h-10 w-full rounded-full border border-slate-200 bg-white pr-4 pl-10 text-xs font-semibold text-slate-800 shadow-2xs outline-none focus:border-black"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filteredGames.map((game) => {
          const customSrc = customIcons[game.id];
          return (
            <div
              key={game.id}
              className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
            >
              <div
                className={`flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br ${game.iconBg} ${game.iconText} shadow-md`}
              >
                {customSrc ? (
                  <img src={customSrc} alt={game.title} className="h-full w-full object-cover" />
                ) : (
                  <span className="text-4xl font-black">{game.badgeChar}</span>
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-2">
                <div>
                  <p className="truncate text-sm font-extrabold text-slate-900">{game.title}</p>
                  <p className="text-[11px] font-semibold text-slate-500">{game.category}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-black px-3 py-1.5 text-[11px] font-bold text-white hover:bg-slate-800">
                    <ImagePlus className="h-3.5 w-3.5" />
                    {busyId === game.id ? 'Saving...' : 'Upload Icon'}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        void handleUpload(game.id, e.target.files?.[0]);
                        e.currentTarget.value = '';
                      }}
                    />
                  </label>

                  {customSrc && (
                    <button
                      type="button"
                      onClick={() => void resetCustomGameIcon(game.id)}
                      className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-200"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Reset
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => toggleGameComingSoon(game.id)}
                    className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition ${
                      comingSoonMap[game.id]
                        ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {comingSoonMap[game.id] ? (
                      <>
                        <Lock className="h-3 w-3" />
                        Coming Soon (Locked)
                      </>
                    ) : (
                      <>
                        <Unlock className="h-3 w-3" />
                        Live
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function AdminGameStudioPage({
  sectionTitle = 'Lesson Sequence Builder',
}: {
  sectionTitle?: string;
}) {
  if (sectionTitle === 'Game Preview') {
    return <GamePreviewIconManager />;
  }

  if (sectionTitle !== 'All Games') {
    return <div aria-label={sectionTitle} className="min-h-[60vh]" />;
  }

  return <PlayStoreGamesHub />;
}
