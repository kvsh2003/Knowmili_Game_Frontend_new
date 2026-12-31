import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Code2, Gamepad2, ImagePlus, Lock, Plus, RotateCcw, Search, Star, Unlock, X } from 'lucide-react';
import { HiraganaMatchingGame } from './HiraganaMatchingGame';
import { KanjiFallingGame } from './KanjiFallingGame';
import { SpaceShooterGame } from './SpaceShooterGame';
import { TrafficRacerGame } from './TrafficRacerGame';
import { NinjaJungleQuestGame } from './NinjaJungleQuestGame';
import hiraganaMatchCode from './HiraganaMatchingGame.tsx?raw';
import kanjiFallingCode from './KanjiFallingGame.tsx?raw';
import spaceShooterCode from './SpaceShooterGame.tsx?raw';
import trafficRacerCode from './TrafficRacerGame.tsx?raw';
import ninjaQuestCode from './NinjaJungleQuestGame.tsx?raw';

const BUILTIN_GAME_CODES: Record<string, string> = {
  HIRAGANA: hiraganaMatchCode,
  KATAKANA: hiraganaMatchCode,
  KANJI_FALLING: kanjiFallingCode,
  SPACE_SHOOTER: spaceShooterCode,
  TRAFFIC_RACER: trafficRacerCode,
  NINJA_QUEST: ninjaQuestCode,
};
import {
  compressGameIconFile,
  createCustomGame,
  resetCustomGameIcon,
  resetGameCodeOverride,
  saveCustomGameIcon,
  saveGameCodeOverride,
  toggleGameComingSoon,
  useComingSoonGames,
  useCustomGames,
  useGameCodeOverrides,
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
  const codeOverrides = useGameCodeOverrides();
  const customGames = useCustomGames();
  const [editingCodeGame, setEditingCodeGame] = useState<GameAppItem | null>(null);
  const [codeDraft, setCodeDraft] = useState('');
  const [activeCustomGameId, setActiveCustomGameId] = useState<string | null>(null);
  const [addGameOpen, setAddGameOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('Arcade · Custom');
  const [newBadge, setNewBadge] = useState('🎮');
  const [newCountryId, setNewCountryId] = useState('');
  const [newCourseId, setNewCourseId] = useState('');
  const [newSubCategoryId, setNewSubCategoryId] = useState('');
  const [newCode, setNewCode] = useState(
    '<!DOCTYPE html>\n<html>\n<body style="margin:0;display:flex;align-items:center;justify-content:center;height:100vh;background:#0f172a;color:#fff;font-family:sans-serif;">\n  <h1>New Custom Game 🎮</h1>\n</body>\n</html>',
  );

  const filteredGames = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return GAME_APPS;
    return GAME_APPS.filter(
      (g) => g.title.toLowerCase().includes(q) || g.category.toLowerCase().includes(q),
    );
  }, [search]);

  const activeCustomGame = customGames.find((g) => g.id === activeCustomGameId);
  if (activeCustomGame) {
    return (
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => setActiveCustomGameId(null)}
          className="rounded-xl bg-slate-100 px-3.5 py-2 text-xs font-extrabold text-slate-800 hover:bg-slate-200"
        >
          ← Back to Games
        </button>
        <iframe
          title={activeCustomGame.title}
          srcDoc={activeCustomGame.code}
          className="h-[680px] w-full rounded-3xl border border-slate-200 bg-white shadow-lg"
        />
      </div>
    );
  }

  if (activeScript && codeOverrides[activeScript]) {
    return (
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => setActiveScript(null)}
          className="rounded-xl bg-slate-100 px-3.5 py-2 text-xs font-extrabold text-slate-800 hover:bg-slate-200"
        >
          ← Back to Games
        </button>
        <iframe
          title={`Custom ${activeScript}`}
          srcDoc={codeOverrides[activeScript]}
          className="h-[680px] w-full rounded-3xl border border-slate-200 bg-white shadow-lg"
        />
      </div>
    );
  }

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

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAddGameOpen(true)}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-black px-4 text-xs font-extrabold text-[#ADFF2F] shadow-sm hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
            Add New Game
          </button>
          <div className="relative w-full max-w-xs sm:w-56">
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
              <span
                role="button"
                tabIndex={0}
                onClick={(e) => {
                  e.stopPropagation();
                  setEditingCodeGame(game);
                  setCodeDraft(
                    codeOverrides[game.id] ?? BUILTIN_GAME_CODES[game.id] ?? '',
                  );
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.currentTarget.click();
                }}
                className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-700 hover:bg-black hover:text-[#ADFF2F]"
              >
                <Code2 className="h-3 w-3" />
                Code
              </span>
            </button>
            );
          })}

          {customGames
            .filter(
              (cg) =>
                !search.trim() ||
                cg.title.toLowerCase().includes(search.trim().toLowerCase()) ||
                cg.category.toLowerCase().includes(search.trim().toLowerCase()),
            )
            .map((cg) => (
              <button
                key={cg.id}
                type="button"
                onClick={() => setActiveCustomGameId(cg.id)}
                className="group flex flex-col items-center text-center focus:outline-none"
              >
                <div className="relative flex h-24 w-24 items-center justify-center overflow-hidden rounded-[26px] bg-gradient-to-br from-slate-800 to-black text-white shadow-lg ring-1 ring-black/10 transition duration-200 group-hover:scale-105 group-hover:shadow-xl">
                  <span className="text-5xl font-black drop-shadow-sm select-none">
                    {cg.badgeChar}
                  </span>
                </div>
                <span className="mt-2 line-clamp-2 text-xs font-extrabold text-slate-900 group-hover:underline">
                  {cg.title}
                </span>
                <span className="mt-0.5 text-[10px] font-semibold text-slate-500">
                  {cg.category}
                </span>
              </button>
            ))}
        </div>
      )}

      {addGameOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={() => setAddGameOpen(false)}
        >
          <div
            className="flex w-full max-w-3xl flex-col gap-3 rounded-3xl bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-black text-slate-900">Add New Game (Code &amp; Course)</h3>
              <button
                type="button"
                onClick={() => setAddGameOpen(false)}
                className="rounded-full bg-slate-100 p-1.5 text-slate-600 hover:bg-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-3">
              <input
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Game Title *"
                className="h-9 rounded-xl border border-slate-200 px-3 text-xs font-bold"
              />
              <input
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                placeholder="Category"
                className="h-9 rounded-xl border border-slate-200 px-3 text-xs font-bold"
              />
              <input
                value={newBadge}
                onChange={(e) => setNewBadge(e.target.value)}
                placeholder="Icon Emoji (e.g. 🎮)"
                className="h-9 rounded-xl border border-slate-200 px-3 text-xs font-bold"
              />
              <input
                value={newCountryId}
                onChange={(e) => setNewCountryId(e.target.value)}
                placeholder="Country ID (optional)"
                className="h-9 rounded-xl border border-slate-200 px-3 text-xs font-semibold"
              />
              <input
                value={newCourseId}
                onChange={(e) => setNewCourseId(e.target.value)}
                placeholder="Course ID (optional)"
                className="h-9 rounded-xl border border-slate-200 px-3 text-xs font-semibold"
              />
              <input
                value={newSubCategoryId}
                onChange={(e) => setNewSubCategoryId(e.target.value)}
                placeholder="Sub-Category ID (optional)"
                className="h-9 rounded-xl border border-slate-200 px-3 text-xs font-semibold"
              />
            </div>

            <textarea
              rows={12}
              value={newCode}
              onChange={(e) => setNewCode(e.target.value)}
              spellCheck={false}
              className="w-full rounded-2xl border border-slate-200 bg-slate-950 p-3 font-mono text-xs text-emerald-300 outline-none"
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAddGameOpen(false)}
                className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!newTitle.trim()}
                onClick={async () => {
                  await createCustomGame({
                    title: newTitle,
                    category: newCategory,
                    badgeChar: newBadge,
                    countryId: newCountryId,
                    courseId: newCourseId,
                    subCategoryId: newSubCategoryId,
                    code: newCode,
                  });
                  setNewTitle('');
                  setAddGameOpen(false);
                }}
                className="rounded-xl bg-black px-5 py-2 text-xs font-extrabold text-[#ADFF2F] disabled:opacity-50"
              >
                Save &amp; Publish Game
              </button>
            </div>
          </div>
        </div>
      )}

      {editingCodeGame && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={() => setEditingCodeGame(null)}
        >
          <div
            className="flex w-full max-w-3xl flex-col gap-3 rounded-3xl bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-black text-slate-900">
                  Edit Game Code — {editingCodeGame.title}
                </h3>
                <p className="text-[11px] font-semibold text-slate-500">
                  Customize HTML/CSS/JS for this game or reset to the built-in version.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingCodeGame(null)}
                className="rounded-full bg-slate-100 p-1.5 text-slate-600 hover:bg-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <textarea
              rows={18}
              value={codeDraft}
              onChange={(e) => setCodeDraft(e.target.value)}
              spellCheck={false}
              className="w-full rounded-2xl border border-slate-200 bg-slate-950 p-3 font-mono text-xs text-emerald-300 outline-none"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  resetGameCodeOverride(editingCodeGame.id);
                  setEditingCodeGame(null);
                }}
                className="rounded-xl bg-slate-100 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200"
              >
                Reset to Built-in Game
              </button>
              <button
                type="button"
                onClick={() => {
                  saveGameCodeOverride(editingCodeGame.id, codeDraft);
                  const id = editingCodeGame.id;
                  setEditingCodeGame(null);
                  setActiveScript(id);
                }}
                className="rounded-xl bg-black px-4 py-2 text-xs font-extrabold text-[#ADFF2F] hover:opacity-90"
              >
                Save &amp; Run Game
              </button>
            </div>
          </div>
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

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAddGameOpen(true)}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-black px-4 text-xs font-extrabold text-[#ADFF2F] shadow-sm hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
            Add New Game
          </button>
          <div className="relative w-full max-w-xs sm:w-56">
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
