import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import type { LessonWordOption } from './alphabetLessonShared';

type Dir = 'up' | 'down' | 'left' | 'right';
type Point = { x: number; y: number };

interface BoardWord extends LessonWordOption {
  isCorrect: boolean;
  x: number;
  y: number;
}

interface AlphabetSnakeWordGameProps {
  character: string;
  seed: string;
  correctWords: LessonWordOption[];
  distractorWords: LessonWordOption[];
  locked?: boolean;
  onEatCorrect: (word: LessonWordOption) => void;
  onWin: () => void;
  onFail: (message: string) => void;
  onRestart?: () => void;
}

const GRID = 9;
const SPEED_LEVELS = [
  { label: 'Slowest', tickMs: 460 },
  { label: 'Slow', tickMs: 360 },
  { label: 'Medium', tickMs: 270 },
  { label: 'Fast', tickMs: 200 },
  { label: 'Fastest', tickMs: 140 },
] as const;
const MIN_SPEED_INDEX = 0;
const MAX_SPEED_INDEX = SPEED_LEVELS.length - 1;
const START_SNAKE: Point[] = [
  { x: 4, y: 7 },
  { x: 4, y: 8 },
  { x: 3, y: 8 },
];

const DIR_DELTA: Record<Dir, Point> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const OPPOSITE: Record<Dir, Dir> = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
};

function cellKey(x: number, y: number) {
  return `${x},${y}`;
}

function hashSeed(seed: string) {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return hash || 1;
}

function placeBoardWords(
  correctWords: LessonWordOption[],
  distractorWords: LessonWordOption[],
  seed: string,
): BoardWord[] {
  const occupied = new Set(START_SNAKE.map((p) => cellKey(p.x, p.y)));
  occupied.add(cellKey(4, 6));
  occupied.add(cellKey(5, 7));
  occupied.add(cellKey(5, 8));

  const slots: Point[] = [];
  for (let y = 0; y < GRID; y += 1) {
    for (let x = 0; x < GRID; x += 1) {
      if (!occupied.has(cellKey(x, y))) slots.push({ x, y });
    }
  }

  let hash = hashSeed(seed);
  for (let i = slots.length - 1; i > 0; i -= 1) {
    hash = (hash * 1664525 + 1013904223) >>> 0;
    const j = hash % (i + 1);
    const tmp = slots[i];
    const swap = slots[j];
    if (tmp && swap) {
      slots[i] = swap;
      slots[j] = tmp;
    }
  }

  const foods: BoardWord[] = [];
  const items = [
    ...correctWords.map((w) => ({ ...w, isCorrect: true })),
    ...distractorWords.map((w) => ({ ...w, isCorrect: false })),
  ];
  items.forEach((item, idx) => {
    const slot = slots[idx];
    if (!slot) return;
    foods.push({ ...item, x: slot.x, y: slot.y });
  });
  return foods;
}

export function AlphabetSnakeWordGame({
  character,
  seed,
  correctWords,
  distractorWords,
  locked = false,
  onEatCorrect,
  onWin,
  onFail,
  onRestart,
}: AlphabetSnakeWordGameProps) {
  const initialFoods = useMemo(
    () => placeBoardWords(correctWords, distractorWords, seed),
    [correctWords, distractorWords, seed],
  );

  const [snake, setSnake] = useState<Point[]>(START_SNAKE);
  const [foods, setFoods] = useState<BoardWord[]>(initialFoods);
  const [dir, setDir] = useState<Dir>('up');
  const [running, setRunning] = useState(false);
  const [failed, setFailed] = useState(false);
  const [eatenCount, setEatenCount] = useState(0);
  const [speedIndex, setSpeedIndex] = useState(MIN_SPEED_INDEX);

  const snakeRef = useRef(snake);
  const foodsRef = useRef(foods);
  const dirRef = useRef(dir);
  const queuedDirRef = useRef<Dir | null>(null);
  const runningRef = useRef(running);
  const failedRef = useRef(failed);
  const lockedRef = useRef(locked);
  const touchStartRef = useRef<Point | null>(null);

  snakeRef.current = snake;
  foodsRef.current = foods;
  dirRef.current = dir;
  runningRef.current = running;
  failedRef.current = failed;
  lockedRef.current = locked;

  const resetGame = useCallback(() => {
    setSnake(START_SNAKE);
    setFoods(initialFoods);
    setDir('up');
    setRunning(false);
    setFailed(false);
    setEatenCount(0);
    setSpeedIndex(MIN_SPEED_INDEX);
    queuedDirRef.current = null;
  }, [initialFoods]);

  const changeSpeed = (delta: -1 | 1) => {
    setSpeedIndex((current) => Math.min(MAX_SPEED_INDEX, Math.max(MIN_SPEED_INDEX, current + delta)));
  };

  const speed = SPEED_LEVELS[speedIndex] ?? SPEED_LEVELS[MIN_SPEED_INDEX];

  useEffect(() => {
    resetGame();
  }, [resetGame]);

  const steer = useCallback((next: Dir) => {
    if (lockedRef.current || failedRef.current) return;
    const current = queuedDirRef.current ?? dirRef.current;
    if (OPPOSITE[current] === next && snakeRef.current.length > 1) return;
    queuedDirRef.current = next;
    setDir(next);
    setRunning(true);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const map: Record<string, Dir> = {
        ArrowUp: 'up',
        ArrowDown: 'down',
        ArrowLeft: 'left',
        ArrowRight: 'right',
        w: 'up',
        a: 'left',
        s: 'down',
        d: 'right',
        W: 'up',
        A: 'left',
        S: 'down',
        D: 'right',
      };
      const next = map[event.key];
      if (!next) return;
      event.preventDefault();
      steer(next);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [steer]);

  useEffect(() => {
    if (!running || failed || locked) return;
    const timer = window.setInterval(() => {
      if (!runningRef.current || failedRef.current || lockedRef.current) return;
      const nextDir = queuedDirRef.current ?? dirRef.current;
      queuedDirRef.current = null;
      dirRef.current = nextDir;
      setDir(nextDir);

      const delta = DIR_DELTA[nextDir];
      const head = snakeRef.current[0];
      if (!head) return;
      const nextHead = { x: head.x + delta.x, y: head.y + delta.y };

      if (nextHead.x < 0 || nextHead.y < 0 || nextHead.x >= GRID || nextHead.y >= GRID) {
        setFailed(true);
        setRunning(false);
        onFail('The snake hit the edge. Try again and eat only the correct words.');
        return;
      }
      if (snakeRef.current.some((part) => part.x === nextHead.x && part.y === nextHead.y)) {
        setFailed(true);
        setRunning(false);
        onFail('The snake bumped into itself. Try again.');
        return;
      }

      const hit = foodsRef.current.find((food) => food.x === nextHead.x && food.y === nextHead.y);
      if (hit && !hit.isCorrect) {
        setFailed(true);
        setRunning(false);
        onFail(
          `"${hit.word}" does not contain "${character}". Try again and eat only the correct words.`,
        );
        return;
      }

      const nextSnake = [nextHead, ...snakeRef.current];
      if (hit?.isCorrect) {
        const remaining = foodsRef.current.filter((food) => food.word !== hit.word);
        foodsRef.current = remaining;
        setFoods(remaining);
        setEatenCount((count) => count + 1);
        onEatCorrect(hit);
        const remainingCorrect = remaining.filter((food) => food.isCorrect).length;
        if (remainingCorrect === 0) {
          setRunning(false);
          onWin();
        }
      } else {
        nextSnake.pop();
      }
      snakeRef.current = nextSnake;
      setSnake(nextSnake);
    }, speed.tickMs);
    return () => window.clearInterval(timer);
  }, [character, failed, locked, onEatCorrect, onFail, onWin, running, speed.tickMs]);

  const foodByCell = useMemo(() => {
    const map = new Map<string, BoardWord>();
    for (const food of foods) map.set(cellKey(food.x, food.y), food);
    return map;
  }, [foods]);

  const snakeCells = useMemo(() => {
    const map = new Map<string, number>();
    snake.forEach((part, idx) => map.set(cellKey(part.x, part.y), idx));
    return map;
  }, [snake]);

  const remainingCorrect = foods.filter((food) => food.isCorrect);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-extrabold text-[#11183C]">
          Eaten {eatenCount} / {correctWords.length} correct words
        </p>
        <button
          type="button"
          onClick={() => {
            resetGame();
            onRestart?.();
          }}
          className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-200"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Restart
        </button>
      </div>

      <div
        data-snake-board="true"
        data-snake-running={running ? 'true' : 'false'}
        data-snake-failed={failed ? 'true' : 'false'}
        data-snake-dir={dir}
        data-snake-speed={speed.label}
        data-snake-tick={String(speed.tickMs)}
        className="mx-auto w-full max-w-[420px] touch-none rounded-3xl border-2 border-black bg-[#10210A] p-2 shadow-inner"
        onTouchStart={(event) => {
          const touch = event.changedTouches[0];
          if (!touch) return;
          touchStartRef.current = { x: touch.clientX, y: touch.clientY };
        }}
        onTouchEnd={(event) => {
          const start = touchStartRef.current;
          const touch = event.changedTouches[0];
          touchStartRef.current = null;
          if (!start || !touch) return;
          const dx = touch.clientX - start.x;
          const dy = touch.clientY - start.y;
          if (Math.abs(dx) < 18 && Math.abs(dy) < 18) return;
          if (Math.abs(dx) > Math.abs(dy)) steer(dx > 0 ? 'right' : 'left');
          else steer(dy > 0 ? 'down' : 'up');
        }}
      >
        <div
          className="grid gap-0.5"
          style={{ gridTemplateColumns: `repeat(${GRID}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: GRID * GRID }, (_, idx) => {
            const x = idx % GRID;
            const y = Math.floor(idx / GRID);
            const key = cellKey(x, y);
            const food = foodByCell.get(key);
            const snakeIdx = snakeCells.get(key);
            const isHead = snakeIdx === 0;
            const isBody = snakeIdx !== undefined && snakeIdx > 0;
            return (
              <div
                key={key}
                data-snake-cell={key}
                data-snake-head={isHead ? 'true' : undefined}
                data-word={food?.word}
                data-correct={food ? (food.isCorrect ? 'true' : 'false') : undefined}
                className={`relative flex aspect-square items-center justify-center rounded-md ${
                  isHead
                    ? 'bg-[#ADFF2F]'
                    : isBody
                      ? 'bg-[#58CC02]'
                      : food
                        ? 'bg-[#1B3A12]'
                        : 'bg-[#16300F]'
                }`}
              >
                {isHead && (
                  <span className="text-[11px] font-black leading-none text-black">●</span>
                )}
                {food && !isHead && !isBody && (
                  <span className="max-w-full break-all px-0.5 text-center text-[9px] font-black leading-tight text-white sm:text-[11px]">
                    {food.word}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-xs items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => changeSpeed(-1)}
          disabled={speedIndex <= MIN_SPEED_INDEX}
          className="h-10 rounded-xl bg-slate-100 px-3 text-xs font-extrabold text-slate-700 hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Slower
        </button>
        <p className="min-w-24 text-center text-xs font-extrabold text-[#11183C]">
          Speed: {speed.label}
        </p>
        <button
          type="button"
          onClick={() => changeSpeed(1)}
          disabled={speedIndex >= MAX_SPEED_INDEX}
          className="h-10 rounded-xl bg-black px-3 text-xs font-extrabold text-[#ADFF2F] hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Faster
        </button>
      </div>

      <div
        data-snake-pad="true"
        className="sticky bottom-3 z-20 mx-auto w-full max-w-[280px] rounded-[2rem] border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur sm:static sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none"
      >
        <div className="mx-auto grid w-[252px] grid-cols-3 gap-3">
          <span />
          <button
            type="button"
            aria-label="Move snake up"
            onPointerDown={(event) => {
              event.preventDefault();
              steer('up');
            }}
            onClick={() => steer('up')}
            className="flex h-[72px] w-[72px] touch-manipulation select-none items-center justify-center rounded-full bg-black text-3xl font-black text-[#ADFF2F] shadow-md active:scale-95 active:bg-neutral-800"
          >
            ↑
          </button>
          <span />
          <button
            type="button"
            aria-label="Move snake left"
            onPointerDown={(event) => {
              event.preventDefault();
              steer('left');
            }}
            onClick={() => steer('left')}
            className="flex h-[72px] w-[72px] touch-manipulation select-none items-center justify-center rounded-full bg-black text-3xl font-black text-[#ADFF2F] shadow-md active:scale-95 active:bg-neutral-800"
          >
            ←
          </button>
          <button
            type="button"
            aria-label="Move snake down"
            onPointerDown={(event) => {
              event.preventDefault();
              steer('down');
            }}
            onClick={() => steer('down')}
            className="flex h-[72px] w-[72px] touch-manipulation select-none items-center justify-center rounded-full bg-black text-3xl font-black text-[#ADFF2F] shadow-md active:scale-95 active:bg-neutral-800"
          >
            ↓
          </button>
          <button
            type="button"
            aria-label="Move snake right"
            onPointerDown={(event) => {
              event.preventDefault();
              steer('right');
            }}
            onClick={() => steer('right')}
            className="flex h-[72px] w-[72px] touch-manipulation select-none items-center justify-center rounded-full bg-black text-3xl font-black text-[#ADFF2F] shadow-md active:scale-95 active:bg-neutral-800"
          >
            →
          </button>
        </div>
      </div>

      <p className="text-center text-[11px] font-semibold text-slate-500">
        {remainingCorrect.length} correct word{remainingCorrect.length === 1 ? '' : 's'} left. Use
        arrows, WASD, swipe, or the pad to move the snake. Use Slower and Faster to change speed.
      </p>
    </div>
  );
}
