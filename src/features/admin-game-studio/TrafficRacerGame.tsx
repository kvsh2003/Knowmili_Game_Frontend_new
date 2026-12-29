import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Flame,
  Gauge,
  Heart,
  Pause,
  Play,
  RefreshCw,
  Trophy,
} from 'lucide-react';
import { GameLeaderboardButton, saveGameScore } from './GameLeaderboardCard';

type Difficulty = 'easy' | 'normal' | 'pro';

interface TrafficCar {
  x: number;
  y: number;
  w: number;
  h: number;
  speed: number;
  color: string;
  roofColor: string;
  kind: 'sedan' | 'taxi' | 'suv' | 'truck';
}

interface Cone {
  x: number;
  y: number;
  r: number;
}

interface Coin {
  x: number;
  y: number;
  r: number;
}

interface Tree {
  x: number;
  y: number;
  r: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

const CANVAS_W = 520;
const CANVAS_H = 660;
const ROAD_X = 110;
const ROAD_W = 300;
const LANE_W = ROAD_W / 4;

const CAR_PALETTES = [
  { color: '#eab308', roofColor: '#ca8a04', kind: 'taxi' as const },
  { color: '#3b82f6', roofColor: '#1d4ed8', kind: 'sedan' as const },
  { color: '#10b981', roofColor: '#047857', kind: 'suv' as const },
  { color: '#f97316', roofColor: '#c2410c', kind: 'truck' as const },
  { color: '#8b5cf6', roofColor: '#6d28d9', kind: 'sedan' as const },
];

function drawRealisticCar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  bodyColor: string,
  roofColor: string,
  tilt = 0,
  isPlayer = false,
  nitroActive = false,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);

  // Drop shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.roundRect(-w / 2 + 4, -h / 2 + 6, w, h, 10);
  ctx.fill();

  // Wheels
  ctx.fillStyle = '#0f172a';
  const wheelW = 5;
  const wheelH = 12;
  ctx.fillRect(-w / 2 - 2, -h / 2 + 10, wheelW, wheelH);
  ctx.fillRect(w / 2 - 3, -h / 2 + 10, wheelW, wheelH);
  ctx.fillRect(-w / 2 - 2, h / 2 - 22, wheelW, wheelH);
  ctx.fillRect(w / 2 - 3, h / 2 - 22, wheelW, wheelH);

  // Car body
  const grad = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
  grad.addColorStop(0, bodyColor);
  grad.addColorStop(0.5, roofColor);
  grad.addColorStop(1, bodyColor);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, 10);
  ctx.fill();

  // Windshield & rear window
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.roundRect(-w / 2 + 5, -h / 2 + 14, w - 10, 14, 4);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(-w / 2 + 6, h / 2 - 20, w - 12, 10, 3);
  ctx.fill();

  // Roof
  ctx.fillStyle = roofColor;
  ctx.beginPath();
  ctx.roundRect(-w / 2 + 6, -h / 2 + 29, w - 12, h - 50, 4);
  ctx.fill();

  // Headlights
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(-w / 2 + 5, -h / 2 + 1, 7, 4);
  ctx.fillRect(w / 2 - 12, -h / 2 + 1, 7, 4);

  // Taillights
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(-w / 2 + 5, h / 2 - 4, 7, 3);
  ctx.fillRect(w / 2 - 12, h / 2 - 4, 7, 3);

  // Nitro flames for player
  if (isPlayer && nitroActive) {
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(-8, h / 2);
    ctx.lineTo(-4, h / 2 + 18 + Math.random() * 10);
    ctx.lineTo(0, h / 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(4, h / 2 + 18 + Math.random() * 10);
    ctx.lineTo(8, h / 2);
    ctx.fill();
  }

  ctx.restore();
}

export function TrafficRacerGame({ onBack }: { onBack: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [score, setScore] = useState(0);
  const [coins, setCoins] = useState(0);
  const [speedKmh, setSpeedKmh] = useState(110);
  const [hp, setHp] = useState(3);
  const [nitro, setNitro] = useState(100);
  const [isPaused, setIsPaused] = useState(false);
  const [isGameOver, setIsGameOver] = useState(false);
  const [leaderboardTick, setLeaderboardTick] = useState(0);

  const stateRef = useRef({
    playerX: CANVAS_W / 2,
    playerY: CANVAS_H - 95,
    tilt: 0,
    keys: new Set<string>(),
    steerLeft: false,
    steerRight: false,
    nitroPressed: false,
    roadOffset: 0,
    traffic: [] as TrafficCar[],
    cones: [] as Cone[],
    coinItems: [] as Coin[],
    sparks: [] as Spark[],
    trees: Array.from({ length: 10 }, (_, i) => ({
      x: i % 2 === 0 ? 35 + Math.random() * 45 : ROAD_X + ROAD_W + 30 + Math.random() * 45,
      y: (i * 80) % CANVAS_H,
      r: 20 + Math.random() * 10,
    })) as Tree[],
    spawnTimer: 0,
    coinTimer: 0,
    invulnTimer: 0,
    score: 0,
    coins: 0,
    hp: 3,
    nitro: 100,
    isPaused: false,
    isGameOver: false,
    difficulty: 'normal' as Difficulty,
  });

  stateRef.current.isPaused = isPaused;
  stateRef.current.isGameOver = isGameOver;
  stateRef.current.difficulty = difficulty;

  const restartGame = useCallback(() => {
    const s = stateRef.current;
    s.playerX = CANVAS_W / 2;
    s.tilt = 0;
    s.traffic = [];
    s.cones = [];
    s.coinItems = [];
    s.sparks = [];
    s.spawnTimer = 0;
    s.coinTimer = 0;
    s.invulnTimer = 0;
    s.score = 0;
    s.coins = 0;
    s.hp = 3;
    s.nitro = 100;
    setScore(0);
    setCoins(0);
    setHp(3);
    setNitro(100);
    setIsPaused(false);
    setIsGameOver(false);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      stateRef.current.keys.add(e.key.toLowerCase());
    };
    const onKeyUp = (e: KeyboardEvent) => {
      stateRef.current.keys.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  useEffect(() => {
    let rafId = 0;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const loop = () => {
      const s = stateRef.current;

      if (!s.isPaused && !s.isGameOver) {
        const baseSpeed = s.difficulty === 'pro' ? 7.2 : s.difficulty === 'normal' ? 5.6 : 4.2;
        const usingNitro =
          (s.keys.has(' ') || s.keys.has('shift') || s.nitroPressed) && s.nitro > 2;
        const worldSpeed = usingNitro ? baseSpeed * 1.65 : baseSpeed;

        if (usingNitro) {
          s.nitro = Math.max(0, s.nitro - 0.7);
        } else {
          s.nitro = Math.min(100, s.nitro + 0.18);
        }
        setNitro(Math.round(s.nitro));
        setSpeedKmh(Math.round(worldSpeed * 22));

        // Steering
        const left = s.keys.has('arrowleft') || s.keys.has('a') || s.steerLeft;
        const right = s.keys.has('arrowright') || s.keys.has('d') || s.steerRight;
        if (left) {
          s.playerX -= 5.2;
          s.tilt = Math.max(-0.14, s.tilt - 0.03);
        } else if (right) {
          s.playerX += 5.2;
          s.tilt = Math.min(0.14, s.tilt + 0.03);
        } else {
          s.tilt *= 0.8;
        }
        s.playerX = Math.max(ROAD_X + 24, Math.min(ROAD_X + ROAD_W - 24, s.playerX));

        s.roadOffset = (s.roadOffset + worldSpeed) % 60;
        s.score += Math.round(worldSpeed * 0.4);
        setScore(s.score);
        if (s.invulnTimer > 0) s.invulnTimer--;

        // Spawn traffic & cones
        s.spawnTimer--;
        if (s.spawnTimer <= 0) {
          s.spawnTimer = s.difficulty === 'pro' ? 28 : s.difficulty === 'normal' ? 38 : 50;
          const lane = Math.floor(Math.random() * 4);
          const laneX = ROAD_X + lane * LANE_W + LANE_W / 2;
          if (Math.random() < 0.28) {
            s.cones.push({ x: laneX, y: -25, r: 14 });
          } else {
            const pal = CAR_PALETTES[Math.floor(Math.random() * CAR_PALETTES.length)]!;
            const isTruck = pal.kind === 'truck';
            s.traffic.push({
              x: laneX,
              y: -55,
              w: isTruck ? 42 : 36,
              h: isTruck ? 86 : 66,
              speed: 1.8 + Math.random() * 2.2,
              color: pal.color,
              roofColor: pal.roofColor,
              kind: pal.kind,
            });
          }
        }

        // Spawn coins
        s.coinTimer--;
        if (s.coinTimer <= 0) {
          s.coinTimer = 45;
          const lane = Math.floor(Math.random() * 4);
          s.coinItems.push({
            x: ROAD_X + lane * LANE_W + LANE_W / 2,
            y: -20,
            r: 10,
          });
        }

        // Move traffic, cones, coins, trees
        s.traffic.forEach((c) => {
          c.y += worldSpeed - c.speed * 0.45;
        });
        s.traffic = s.traffic.filter((c) => c.y < CANVAS_H + 80);

        s.cones.forEach((cn) => {
          cn.y += worldSpeed;
        });
        s.cones = s.cones.filter((cn) => cn.y < CANVAS_H + 40);

        s.coinItems.forEach((co) => {
          co.y += worldSpeed;
        });
        s.coinItems = s.coinItems.filter((co) => {
          if (Math.hypot(co.x - s.playerX, co.y - s.playerY) < 28) {
            s.coins += 1;
            s.score += 50;
            setCoins(s.coins);
            setScore(s.score);
            return false;
          }
          return co.y < CANVAS_H + 30;
        });

        s.trees.forEach((t) => {
          t.y += worldSpeed;
          if (t.y > CANVAS_H + 40) {
            t.y = -40;
          }
        });

        // Collisions (Bumper cars bounce + sparks!)
        if (s.invulnTimer <= 0) {
          const hitCar = s.traffic.find(
            (c) =>
              Math.abs(c.x - s.playerX) < c.w / 2 + 16 &&
              Math.abs(c.y - s.playerY) < c.h / 2 + 28,
          );
          const hitCone = s.cones.find(
            (cn) => Math.hypot(cn.x - s.playerX, cn.y - s.playerY) < cn.r + 20,
          );
          if (hitCar || hitCone) {
            s.hp -= 1;
            s.invulnTimer = 65;
            setHp(Math.max(0, s.hp));
            for (let i = 0; i < 16; i++) {
              const ang = Math.random() * Math.PI * 2;
              s.sparks.push({
                x: s.playerX,
                y: s.playerY - 15,
                vx: Math.cos(ang) * (2 + Math.random() * 4),
                vy: Math.sin(ang) * (2 + Math.random() * 4),
                life: 20,
                color: '#facc15',
              });
            }
            if (s.hp <= 0) {
              s.isGameOver = true;
              setIsGameOver(true);
              saveGameScore('TRAFFIC_RACER', s.score, `${s.coins} coins`);
              setLeaderboardTick((t) => t + 1);
            }
          }
        }

        s.sparks.forEach((sp) => {
          sp.x += sp.vx;
          sp.y += sp.vy;
          sp.life -= 1;
        });
        s.sparks = s.sparks.filter((sp) => sp.life > 0);
      }

      // Draw Grass
      ctx.fillStyle = '#6aa84f';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // Draw Trees
      stateRef.current.trees.forEach((t) => {
        ctx.fillStyle = 'rgba(0,0,0,0.2)';
        ctx.beginPath();
        ctx.arc(t.x + 5, t.y + 6, t.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#38761d';
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
        ctx.fill();
      });

      // Draw Asphalt Road
      ctx.fillStyle = '#2d3136';
      ctx.fillRect(ROAD_X, 0, ROAD_W, CANVAS_H);

      // Road edges
      ctx.fillStyle = '#e5e7eb';
      ctx.fillRect(ROAD_X, 0, 5, CANVAS_H);
      ctx.fillRect(ROAD_X + ROAD_W - 5, 0, 5, CANVAS_H);

      // Lane dividers
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 3;
      ctx.setLineDash([28, 28]);
      ctx.lineDashOffset = -stateRef.current.roadOffset;
      for (let i = 1; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(ROAD_X + i * LANE_W, 0);
        ctx.lineTo(ROAD_X + i * LANE_W, CANVAS_H);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Draw Coins
      stateRef.current.coinItems.forEach((co) => {
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(co.x, co.y, co.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ca8a04';
        ctx.lineWidth = 2;
        ctx.stroke();
      });

      // Draw Cones
      stateRef.current.cones.forEach((cn) => {
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.moveTo(cn.x, cn.y - 14);
        ctx.lineTo(cn.x - 12, cn.y + 10);
        ctx.lineTo(cn.x + 12, cn.y + 10);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cn.x - 6, cn.y - 2, 12, 4);
      });

      // Draw Traffic Cars
      stateRef.current.traffic.forEach((c) => {
        drawRealisticCar(ctx, c.x, c.y, c.w, c.h, c.color, c.roofColor);
      });

      // Draw Player Car
      if (s.invulnTimer % 6 < 4) {
        const usingNitro =
          (s.keys.has(' ') || s.keys.has('shift') || s.nitroPressed) && s.nitro > 2;
        drawRealisticCar(
          ctx,
          s.playerX,
          s.playerY,
          38,
          68,
          '#ef4444',
          '#b91c1c',
          s.tilt,
          true,
          usingNitro,
        );
      }

      // Sparks
      s.sparks.forEach((sp) => {
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 3, 0, Math.PI * 2);
        ctx.fill();
      });

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="mx-auto max-w-3xl space-y-4">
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
            gameId="TRAFFIC_RACER"
            gameTitle="Turbo Traffic Racer"
            refreshKey={leaderboardTick}
          />
          {(['easy', 'normal', 'pro'] as Difficulty[]).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setDifficulty(lvl)}
              className={`rounded-full px-3 py-1 text-xs font-extrabold uppercase transition ${
                difficulty === lvl
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>
      </div>

      <div className="relative mx-auto w-full max-w-[520px] overflow-hidden rounded-3xl bg-slate-950 shadow-2xl ring-2 ring-emerald-500/40">
        {/* Top HUD */}
        <div className="flex items-center justify-between bg-slate-900 px-4 py-2 text-xs font-extrabold text-white">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1 text-amber-300">
              <Trophy className="h-3.5 w-3.5" />
              {score}
            </span>
            <span className="text-yellow-400">🪙 {coins}</span>
            <span className="inline-flex items-center gap-1 text-cyan-300">
              <Gauge className="h-3.5 w-3.5" />
              {speedKmh} km/h
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-0.5">
              {[0, 1, 2].map((i) => (
                <Heart
                  key={i}
                  className={`h-3.5 w-3.5 ${
                    i < hp ? 'fill-rose-500 text-rose-500' : 'text-slate-600'
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => setIsPaused((p) => !p)}
              className="rounded-lg bg-slate-800 p-1.5 text-white hover:bg-slate-700"
              aria-label="Pause"
            >
              {isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={restartGame}
              className="rounded-lg bg-rose-600 p-1.5 text-white hover:bg-rose-500"
              aria-label="Restart"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="relative">
          <canvas ref={canvasRef} width={CANVAS_W} height={CANVAS_H} className="block h-auto w-full" />

          {/* Touch Steering & Nitro Controls */}
          <div className="absolute right-3 bottom-3 left-3 flex items-center justify-between">
            <div className="flex gap-2">
              <button
                type="button"
                onPointerDown={() => (stateRef.current.steerLeft = true)}
                onPointerUp={() => (stateRef.current.steerLeft = false)}
                onPointerLeave={() => (stateRef.current.steerLeft = false)}
                className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-900/80 text-white shadow-lg ring-1 ring-white/20 active:scale-95"
              >
                ◀
              </button>
              <button
                type="button"
                onPointerDown={() => (stateRef.current.steerRight = true)}
                onPointerUp={() => (stateRef.current.steerRight = false)}
                onPointerLeave={() => (stateRef.current.steerRight = false)}
                className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-900/80 text-white shadow-lg ring-1 ring-white/20 active:scale-95"
              >
                ▶
              </button>
            </div>

            <button
              type="button"
              onPointerDown={() => (stateRef.current.nitroPressed = true)}
              onPointerUp={() => (stateRef.current.nitroPressed = false)}
              onPointerLeave={() => (stateRef.current.nitroPressed = false)}
              className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/90 px-4 py-2.5 text-xs font-black text-white shadow-lg active:scale-95"
            >
              <Flame className="h-4 w-4" />
              NITRO ({nitro}%)
            </button>
          </div>

          {isGameOver && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-950/80 p-6 text-center text-white backdrop-blur-xs">
              <Trophy className="h-12 w-12 text-amber-400" />
              <p className="text-2xl font-black">CRASHED!</p>
              <p className="text-sm font-bold text-slate-200">
                Score: {score} · Coins: {coins}
              </p>
              <button
                type="button"
                onClick={restartGame}
                className="rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-400"
              >
                RACE AGAIN
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
