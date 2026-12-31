import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Pause,
  Play,
  RotateCw,
  RefreshCw,
  Trophy,
} from 'lucide-react';
import { GameLeaderboardButton, saveGameScore } from './GameLeaderboardCard';

interface KanjiPair {
  id: string;
  kanji: string;
  reading: string;
  meaning: string;
}

const KANJI_POOL: KanjiPair[] = [
  { id: 'sun', kanji: '日', reading: 'hi', meaning: 'sun' },
  { id: 'moon', kanji: '月', reading: 'tsuki', meaning: 'moon' },
  { id: 'fire', kanji: '火', reading: 'ka', meaning: 'fire' },
  { id: 'water', kanji: '水', reading: 'mizu', meaning: 'water' },
  { id: 'tree', kanji: '木', reading: 'ki', meaning: 'tree' },
  { id: 'gold', kanji: '金', reading: 'kane', meaning: 'gold' },
  { id: 'earth', kanji: '土', reading: 'tsuchi', meaning: 'earth' },
  { id: 'mountain', kanji: '山', reading: 'yama', meaning: 'mountain' },
  { id: 'river', kanji: '川', reading: 'kawa', meaning: 'river' },
  { id: 'person', kanji: '人', reading: 'hito', meaning: 'person' },
  { id: 'mouth', kanji: '口', reading: 'kuchi', meaning: 'mouth' },
  { id: 'eye', kanji: '目', reading: 'me', meaning: 'eye' },
  { id: 'hand', kanji: '手', reading: 'te', meaning: 'hand' },
  { id: 'foot', kanji: '足', reading: 'ashi', meaning: 'foot' },
  { id: 'one', kanji: '一', reading: 'ichi', meaning: 'one' },
  { id: 'two', kanji: '二', reading: 'ni', meaning: 'two' },
  { id: 'three', kanji: '三', reading: 'san', meaning: 'three' },
  { id: 'big', kanji: '大', reading: 'dai', meaning: 'big' },
  { id: 'small', kanji: '小', reading: 'shou', meaning: 'small' },
  { id: 'study', kanji: '学', reading: 'gaku', meaning: 'study' },
];

type Difficulty = 'easy' | 'medium' | 'hard';

const DIFFICULTY_SPEED_MS: Record<Difficulty, number> = {
  easy: 850,
  medium: 580,
  hard: 360,
};

const COLS = 8;
const ROWS = 12;

interface CellTile {
  pairId: string;
  kind: 'kanji' | 'reading';
  label: string;
  colorClass: string;
}

type Board = (CellTile | null)[][];

interface FallingPair {
  x: number;
  y: number;
  orientation: 0 | 1 | 2 | 3; // 0: right, 1: down, 2: left, 3: up
  a: CellTile;
  b: CellTile;
}

function createEmptyBoard(): Board {
  return Array.from({ length: ROWS }, () => Array<CellTile | null>(COLS).fill(null));
}

function randomTileFromPool(pool: KanjiPair[]): CellTile {
  const item = pool[Math.floor(Math.random() * pool.length)]!;
  const isKanji = Math.random() < 0.5;
  return {
    pairId: item.id,
    kind: isKanji ? 'kanji' : 'reading',
    label: isKanji ? item.kanji : item.reading,
    colorClass: isKanji
      ? 'bg-gradient-to-br from-rose-500 to-red-600 text-white border-rose-300'
      : 'bg-gradient-to-br from-amber-300 to-yellow-400 text-slate-900 border-amber-100',
  };
}

function createRandomPair(pool: KanjiPair[]): { a: CellTile; b: CellTile } {
  const a = randomTileFromPool(pool);
  let b = randomTileFromPool(pool);
  if (a.pairId === b.pairId && a.kind === b.kind) {
    b = {
      ...b,
      kind: a.kind === 'kanji' ? 'reading' : 'kanji',
      label:
        a.kind === 'kanji'
          ? (pool.find((p) => p.id === a.pairId)?.reading ?? b.label)
          : (pool.find((p) => p.id === a.pairId)?.kanji ?? b.label),
      colorClass:
        a.kind === 'kanji'
          ? 'bg-gradient-to-br from-amber-300 to-yellow-400 text-slate-900 border-amber-100'
          : 'bg-gradient-to-br from-rose-500 to-red-600 text-white border-rose-300',
    };
  }
  return { a, b };
}

function getSecondOffset(orientation: 0 | 1 | 2 | 3): { dx: number; dy: number } {
  switch (orientation) {
    case 0:
      return { dx: 1, dy: 0 };
    case 1:
      return { dx: 0, dy: 1 };
    case 2:
      return { dx: -1, dy: 0 };
    case 3:
      return { dx: 0, dy: -1 };
  }
}

function canPlace(board: Board, x: number, y: number, orientation: 0 | 1 | 2 | 3): boolean {
  const { dx, dy } = getSecondOffset(orientation);
  const x2 = x + dx;
  const y2 = y + dy;
  if (x < 0 || x >= COLS || y >= ROWS) return false;
  if (x2 < 0 || x2 >= COLS || y2 >= ROWS) return false;
  if (y >= 0 && board[y]?.[x] !== null) return false;
  if (y2 >= 0 && board[y2]?.[x2] !== null) return false;
  return true;
}

function applyGravity(board: Board): Board {
  const next = createEmptyBoard();
  for (let c = 0; c < COLS; c++) {
    let writeRow = ROWS - 1;
    for (let r = ROWS - 1; r >= 0; r--) {
      const tile = board[r]?.[c];
      if (tile) {
        next[writeRow]![c] = tile;
        writeRow--;
      }
    }
  }
  return next;
}

function resolveMatches(board: Board): { nextBoard: Board; clearedCount: number } {
  let current = board.map((row) => [...row]);
  let totalCleared = 0;

  while (true) {
    const toClear = Array.from({ length: ROWS }, () => Array<boolean>(COLS).fill(false));
    let found = false;

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const tile = current[r]?.[c];
        if (!tile) continue;

        const neighbors = [
          [r, c + 1],
          [r + 1, c],
        ];
        for (const [nr, nc] of neighbors) {
          if (nr! < ROWS && nc! < COLS) {
            const other = current[nr!]?.[nc!];
            if (other && other.pairId === tile.pairId && other.kind !== tile.kind) {
              toClear[r]![c] = true;
              toClear[nr!]![nc!] = true;
              found = true;
            }
          }
        }
      }
    }

    if (!found) break;

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (toClear[r]?.[c]) {
          current[r]![c] = null;
          totalCleared++;
        }
      }
    }

    current = applyGravity(current);
  }

  return { nextBoard: current, clearedCount: totalCleared };
}

export function KanjiFallingGame({ onBack }: { onBack: () => void }) {
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [board, setBoard] = useState<Board>(() => createEmptyBoard());
  const [nextPair, setNextPair] = useState<{ a: CellTile; b: CellTile }>(() =>
    createRandomPair(KANJI_POOL),
  );
  const [active, setActive] = useState<FallingPair | null>(() => {
    const first = createRandomPair(KANJI_POOL);
    return { x: 3, y: 0, orientation: 0, a: first.a, b: first.b };
  });
  const [score, setScore] = useState(0);
  const [matches, setMatches] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isGameOver, setIsGameOver] = useState(false);
  const [leaderboardTick, setLeaderboardTick] = useState(0);

  const boardRef = useRef(board);
  boardRef.current = board;
  const activeRef = useRef(active);
  activeRef.current = active;
  const nextPairRef = useRef(nextPair);
  nextPairRef.current = nextPair;

  const restartGame = useCallback(() => {
    const freshBoard = createEmptyBoard();
    const first = createRandomPair(KANJI_POOL);
    const upcoming = createRandomPair(KANJI_POOL);
    setBoard(freshBoard);
    setActive({ x: 3, y: 0, orientation: 0, a: first.a, b: first.b });
    setNextPair(upcoming);
    setScore(0);
    setMatches(0);
    setIsPaused(false);
    setIsGameOver(false);
  }, []);

  const lockAndSpawn = useCallback((curr: FallingPair) => {
    const nextB = boardRef.current.map((row) => [...row]);
    const { dx, dy } = getSecondOffset(curr.orientation);
    const x2 = curr.x + dx;
    const y2 = curr.y + dy;

    if (curr.y >= 0 && curr.y < ROWS) nextB[curr.y]![curr.x] = curr.a;
    if (y2 >= 0 && y2 < ROWS) nextB[y2]![x2] = curr.b;

    const settled = applyGravity(nextB);
    const { nextBoard, clearedCount } = resolveMatches(settled);
    setBoard(nextBoard);

    if (clearedCount > 0) {
      setScore((s) => s + clearedCount * 50);
      setMatches((m) => m + Math.floor(clearedCount / 2));
    }

    const upcoming = nextPairRef.current;
    const spawned: FallingPair = {
      x: 3,
      y: 0,
      orientation: 0,
      a: upcoming.a,
      b: upcoming.b,
    };

    if (!canPlace(nextBoard, spawned.x, spawned.y, spawned.orientation)) {
      setActive(null);
      setIsGameOver(true);
      saveGameScore('KANJI_FALLING', score, `${matches} matches`);
      setLeaderboardTick((t) => t + 1);
      return;
    }

    setActive(spawned);
    setNextPair(createRandomPair(KANJI_POOL));
  }, []);

  const move = useCallback(
    (dx: number, dy: number) => {
      const curr = activeRef.current;
      if (!curr || isPaused || isGameOver) return;
      if (canPlace(boardRef.current, curr.x + dx, curr.y + dy, curr.orientation)) {
        setActive({ ...curr, x: curr.x + dx, y: curr.y + dy });
      } else if (dy > 0) {
        lockAndSpawn(curr);
      }
    },
    [isGameOver, isPaused, lockAndSpawn],
  );

  const rotate = useCallback(() => {
    const curr = activeRef.current;
    if (!curr || isPaused || isGameOver) return;
    const nextOri = ((curr.orientation + 1) % 4) as 0 | 1 | 2 | 3;
    if (canPlace(boardRef.current, curr.x, curr.y, nextOri)) {
      setActive({ ...curr, orientation: nextOri });
    }
  }, [isGameOver, isPaused]);

  const hardDrop = useCallback(() => {
    const curr = activeRef.current;
    if (!curr || isPaused || isGameOver) return;
    let dropY = curr.y;
    while (canPlace(boardRef.current, curr.x, dropY + 1, curr.orientation)) {
      dropY++;
    }
    lockAndSpawn({ ...curr, y: dropY });
  }, [isGameOver, isPaused, lockAndSpawn]);

  useEffect(() => {
    if (isPaused || isGameOver) return;
    const timer = window.setInterval(() => {
      move(0, 1);
    }, DIFFICULTY_SPEED_MS[difficulty]);
    return () => window.clearInterval(timer);
  }, [difficulty, isGameOver, isPaused, move]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        move(-1, 0);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        move(1, 0);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        move(0, 1);
      } else if (e.key === 'ArrowUp' || e.key === ' ') {
        e.preventDefault();
        rotate();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        hardDrop();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hardDrop, move, rotate]);

  const activeCells = new Map<string, CellTile>();
  if (active) {
    activeCells.set(`${active.y}-${active.x}`, active.a);
    const { dx, dy } = getSecondOffset(active.orientation);
    activeCells.set(`${active.y + dy}-${active.x + dx}`, active.b);
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3.5 py-2 text-xs font-extrabold text-slate-800 hover:bg-slate-200"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Games
        </button>

        <div className="flex items-center gap-2">
          <GameLeaderboardButton
            gameId="KANJI_FALLING"
            gameTitle="Kanji Falling Match"
            refreshKey={leaderboardTick}
          />
          {(['easy', 'medium', 'hard'] as Difficulty[]).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setDifficulty(lvl)}
              className={`rounded-full px-3 py-1 text-xs font-extrabold capitalize transition ${
                difficulty === lvl
                  ? 'bg-black text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>
      </div>

      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-b from-sky-200 via-sky-100 to-slate-100 p-5 shadow-xl ring-1 ring-black/10">
        <div className="grid gap-6 md:grid-cols-[1fr_220px] md:items-start">
          {/* Torii Red Frame Board */}
          <div className="mx-auto w-full max-w-[340px] rounded-2xl border-4 border-red-600 bg-[#5c3d28] p-2 shadow-2xl">
            <div className="mb-1.5 flex items-center justify-between px-1 text-white">
              <span className="rounded-md bg-red-600 px-2 py-0.5 text-xs font-black tracking-wider">
                漢字ゲーム
              </span>
              <span className="text-[11px] font-bold text-amber-200">
                Match Kanji + Reading!
              </span>
            </div>

            <div className="relative grid grid-cols-8 gap-0.5 rounded-lg bg-[#472e1d] p-1">
              {board.map((row, r) =>
                row.map((cell, c) => {
                  const tile = activeCells.get(`${r}-${c}`) ?? cell;
                  return (
                    <div
                      key={`${r}-${c}`}
                      className="flex aspect-square items-center justify-center rounded-sm bg-[#3a2416]/70"
                    >
                      {tile && (
                        <div
                          className={`flex h-full w-full items-center justify-center rounded-sm border text-xs font-black shadow-sm ${tile.colorClass}`}
                        >
                          {tile.label}
                        </div>
                      )}
                    </div>
                  );
                }),
              )}

              {isGameOver && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-lg bg-black/75 p-4 text-center text-white backdrop-blur-xs">
                  <Trophy className="h-10 w-10 text-amber-400" />
                  <p className="text-lg font-black">Game Over!</p>
                  <p className="text-xs font-semibold text-slate-200">
                    Final Score: {score} · Matches: {matches}
                  </p>
                  <button
                    type="button"
                    onClick={restartGame}
                    className="rounded-xl bg-[#58CC02] px-4 py-2 text-xs font-extrabold text-white hover:brightness-105"
                  >
                    Play Again
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Side HUD: Next, Score, Controls */}
          <div className="space-y-4">
            <div className="rounded-2xl border-4 border-emerald-500 bg-slate-900 p-3 text-white shadow-lg">
              <p className="text-xs font-black text-emerald-300">つぎ (NEXT)</p>
              <div className="mt-2 flex items-center justify-center gap-1.5">
                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-md border text-sm font-black ${nextPair.a.colorClass}`}
                >
                  {nextPair.a.label}
                </div>
                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-md border text-sm font-black ${nextPair.b.colorClass}`}
                >
                  {nextPair.b.label}
                </div>
              </div>
            </div>

            <div className="rounded-2xl border-4 border-blue-500 bg-slate-900 p-3 text-white shadow-lg">
              <p className="text-xs font-black text-sky-300">得点 (SCORE)</p>
              <p className="mt-1 font-mono text-2xl font-black text-amber-300">{score}</p>
              <p className="mt-0.5 text-[11px] font-bold text-slate-300">
                Matches: {matches}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => move(-1, 0)}
                className="flex h-10 items-center justify-center rounded-xl bg-white font-bold text-slate-800 shadow hover:bg-slate-50"
                aria-label="Move Left"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={rotate}
                className="flex h-10 items-center justify-center rounded-xl bg-white font-bold text-slate-800 shadow hover:bg-slate-50"
                aria-label="Rotate"
              >
                <RotateCw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => move(1, 0)}
                className="flex h-10 items-center justify-center rounded-xl bg-white font-bold text-slate-800 shadow hover:bg-slate-50"
                aria-label="Move Right"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={hardDrop}
                className="col-span-3 flex h-10 items-center justify-center gap-1.5 rounded-xl bg-amber-400 text-xs font-extrabold text-slate-900 shadow hover:bg-amber-300"
              >
                <ArrowDown className="h-4 w-4" />
                Drop (Enter)
              </button>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setIsPaused((p) => !p)}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-800 py-2 text-xs font-extrabold text-white hover:bg-slate-700"
              >
                {isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                {isPaused ? 'Resume' : 'Pause'}
              </button>
              <button
                type="button"
                onClick={restartGame}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-600 py-2 text-xs font-extrabold text-white hover:bg-rose-500"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Restart
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
