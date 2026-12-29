import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Heart, Pause, Play, RefreshCw, Sparkles, Sword, Trophy } from 'lucide-react';
import { GameLeaderboardButton, saveGameScore } from './GameLeaderboardCard';

type WeaponKind = 'sword' | 'pistol' | 'shuriken';

interface Platform {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'ground' | 'branch' | 'stone';
}

interface WaterZone {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Enemy {
  id: number;
  x: number;
  y: number;
  vx: number;
  hp: number;
  maxHp: number;
  kind: 'beast' | 'ninja' | 'piranha' | 'boss';
  minX: number;
  maxX: number;
  facing: 1 | -1;
}

interface Pickup {
  id: number;
  x: number;
  y: number;
  kind: 'gold' | 'health' | 'pistol' | 'shuriken' | 'red_flower';
  collected: boolean;
}

interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: 'pistol' | 'shuriken';
  fromPlayer: boolean;
}

const VIEW_W = 760;
const VIEW_H = 440;
const WORLD_W = 4200;
const GROUND_Y = 365;

function createWorld() {
  const platforms: Platform[] = [
    // Ground segments (leaving a deep river gap for underwater swimming!)
    { x: 0, y: GROUND_Y, w: 1250, h: 80, kind: 'ground' },
    { x: 1250, y: 415, w: 680, h: 35, kind: 'stone' }, // river bed
    { x: 1930, y: GROUND_Y, w: 2270, h: 80, kind: 'ground' },

    // Tree branches & canopies (Zone 1)
    { x: 240, y: 270, w: 150, h: 18, kind: 'branch' },
    { x: 460, y: 205, w: 170, h: 18, kind: 'branch' },
    { x: 700, y: 255, w: 160, h: 18, kind: 'branch' },
    { x: 940, y: 190, w: 180, h: 18, kind: 'branch' },

    // Ruins & high platforms (Zone 3 & 4)
    { x: 2150, y: 265, w: 150, h: 20, kind: 'stone' },
    { x: 2400, y: 195, w: 170, h: 20, kind: 'stone' },
    { x: 2690, y: 260, w: 160, h: 20, kind: 'branch' },
    { x: 2980, y: 190, w: 180, h: 20, kind: 'branch' },
    { x: 3320, y: 260, w: 150, h: 20, kind: 'stone' },
  ];

  const waterZones: WaterZone[] = [{ x: 1250, y: 315, w: 680, h: 105 }];

  const enemies: Enemy[] = [
    { id: 1, x: 520, y: GROUND_Y - 28, vx: 1.5, hp: 3, maxHp: 3, kind: 'beast', minX: 400, maxX: 680, facing: 1 },
    { id: 2, x: 520, y: 205 - 28, vx: 1.2, hp: 3, maxHp: 3, kind: 'ninja', minX: 470, maxX: 610, facing: 1 },
    { id: 3, x: 980, y: GROUND_Y - 28, vx: 1.8, hp: 4, maxHp: 4, kind: 'ninja', minX: 840, maxX: 1180, facing: -1 },
    // Underwater piranhas
    { id: 4, x: 1450, y: 365, vx: 1.6, hp: 2, maxHp: 2, kind: 'piranha', minX: 1300, maxX: 1620, facing: 1 },
    { id: 5, x: 1750, y: 350, vx: -1.8, hp: 2, maxHp: 2, kind: 'piranha', minX: 1560, maxX: 1890, facing: -1 },
    // Zone 3: Ruins & Ninja Ambush
    { id: 6, x: 2220, y: GROUND_Y - 28, vx: 1.9, hp: 4, maxHp: 4, kind: 'beast', minX: 2050, maxX: 2380, facing: 1 },
    { id: 7, x: 2470, y: 195 - 28, vx: 1.5, hp: 4, maxHp: 4, kind: 'ninja', minX: 2410, maxX: 2550, facing: -1 },
    { id: 8, x: 2820, y: GROUND_Y - 28, vx: 2.1, hp: 5, maxHp: 5, kind: 'ninja', minX: 2650, maxX: 3050, facing: 1 },
    { id: 9, x: 3250, y: GROUND_Y - 28, vx: 2.0, hp: 5, maxHp: 5, kind: 'beast', minX: 3100, maxX: 3450, facing: -1 },
    // Zone 4: Guardian Boss
    { id: 10, x: 3820, y: GROUND_Y - 42, vx: 1.7, hp: 16, maxHp: 16, kind: 'boss', minX: 3620, maxX: 3980, facing: -1 },
  ];

  const pickups: Pickup[] = [
    { id: 1, x: 300, y: 235, kind: 'gold', collected: false },
    { id: 2, x: 540, y: 170, kind: 'gold', collected: false },
    { id: 3, x: 770, y: 220, kind: 'health', collected: false },
    { id: 4, x: 1020, y: 155, kind: 'pistol', collected: false }, // Unlock Pistol!
    { id: 5, x: 1520, y: 385, kind: 'gold', collected: false },
    { id: 6, x: 1740, y: 380, kind: 'gold', collected: false },
    { id: 7, x: 2220, y: 230, kind: 'gold', collected: false },
    { id: 8, x: 2480, y: 160, kind: 'shuriken', collected: false }, // Unlock Shuriken!
    { id: 9, x: 3060, y: 155, kind: 'health', collected: false },
    { id: 10, x: 3400, y: 225, kind: 'gold', collected: false },
    // Red 3-Petal Sacred Flower (Goal of Location 1!)
    { id: 11, x: 4060, y: GROUND_Y - 26, kind: 'red_flower', collected: false },
  ];

  return { platforms, waterZones, enemies, pickups };
}

export function NinjaJungleQuestGame({ onBack }: { onBack: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hp, setHp] = useState(5);
  const [gold, setGold] = useState(0);
  const [score, setScore] = useState(0);
  const [weapon, setWeapon] = useState<WeaponKind>('sword');
  const [unlockedWeapons, setUnlockedWeapons] = useState<WeaponKind[]>(['sword']);
  const [isPaused, setIsPaused] = useState(false);
  const [isGameOver, setIsGameOver] = useState(false);
  const [isVictory, setIsVictory] = useState(false);
  const [leaderboardTick, setLeaderboardTick] = useState(0);

  const stateRef = useRef({
    px: 80,
    py: GROUND_Y - 34,
    vx: 0,
    vy: 0,
    facing: 1 as 1 | -1,
    onGround: false,
    inWater: false,
    slashTimer: 0,
    invulnTimer: 0,
    hp: 5,
    gold: 0,
    score: 0,
    weapon: 'sword' as WeaponKind,
    unlockedWeapons: ['sword'] as WeaponKind[],
    keys: new Set<string>(),
    touchLeft: false,
    touchRight: false,
    world: createWorld(),
    projectiles: [] as Projectile[],
    isPaused: false,
    isGameOver: false,
    isVictory: false,
  });

  stateRef.current.isPaused = isPaused;
  stateRef.current.isGameOver = isGameOver;
  stateRef.current.isVictory = isVictory;

  const restartGame = useCallback(() => {
    const s = stateRef.current;
    s.px = 80;
    s.py = GROUND_Y - 34;
    s.vx = 0;
    s.vy = 0;
    s.facing = 1;
    s.slashTimer = 0;
    s.invulnTimer = 0;
    s.hp = 5;
    s.gold = 0;
    s.score = 0;
    s.weapon = 'sword';
    s.unlockedWeapons = ['sword'];
    s.world = createWorld();
    s.projectiles = [];
    setHp(5);
    setGold(0);
    setScore(0);
    setWeapon('sword');
    setUnlockedWeapons(['sword']);
    setIsPaused(false);
    setIsGameOver(false);
    setIsVictory(false);
  }, []);

  const performAttack = useCallback(() => {
    const s = stateRef.current;
    if (s.isPaused || s.isGameOver || s.isVictory) return;

    if (s.weapon === 'sword') {
      s.slashTimer = 14;
      s.world.enemies.forEach((e) => {
        const dist = Math.hypot(e.x - (s.px + s.facing * 32), e.y - s.py);
        if (dist < (e.kind === 'boss' ? 62 : 48)) {
          e.hp -= 2;
        }
      });
    } else if (s.weapon === 'pistol') {
      s.projectiles.push({
        x: s.px + s.facing * 20,
        y: s.py - 4,
        vx: s.facing * 11,
        vy: 0,
        kind: 'pistol',
        fromPlayer: true,
      });
    } else if (s.weapon === 'shuriken') {
      s.projectiles.push({
        x: s.px + s.facing * 18,
        y: s.py - 6,
        vx: s.facing * 9,
        vy: -0.5,
        kind: 'shuriken',
        fromPlayer: true,
      });
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      stateRef.current.keys.add(k);
      if (k === 'j' || k === 'f' || k === 'enter') {
        e.preventDefault();
        performAttack();
      }
      if (k === '1') {
        stateRef.current.weapon = 'sword';
        setWeapon('sword');
      }
      if (k === '2' && stateRef.current.unlockedWeapons.includes('pistol')) {
        stateRef.current.weapon = 'pistol';
        setWeapon('pistol');
      }
      if (k === '3' && stateRef.current.unlockedWeapons.includes('shuriken')) {
        stateRef.current.weapon = 'shuriken';
        setWeapon('shuriken');
      }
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
  }, [performAttack]);

  useEffect(() => {
    let rafId = 0;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const loop = () => {
      const s = stateRef.current;

      if (!s.isPaused && !s.isGameOver && !s.isVictory) {
        const left = s.keys.has('arrowleft') || s.keys.has('a') || s.touchLeft;
        const right = s.keys.has('arrowright') || s.keys.has('d') || s.touchRight;
        const jump = s.keys.has('arrowup') || s.keys.has('w') || s.keys.has(' ');

        s.inWater = s.world.waterZones.some(
          (w) => s.px > w.x && s.px < w.x + w.w && s.py > w.y,
        );

        const speed = s.inWater ? 3.2 : 4.6;
        if (left) {
          s.vx = -speed;
          s.facing = -1;
        } else if (right) {
          s.vx = speed;
          s.facing = 1;
        } else {
          s.vx *= 0.75;
        }

        if (jump) {
          if (s.inWater) {
            s.vy = -3.8;
          } else if (s.onGround) {
            s.vy = -11.5;
            s.onGround = false;
          }
        }

        s.vy += s.inWater ? 0.22 : 0.58;
        s.vy = Math.min(s.vy, s.inWater ? 3.5 : 12);

        s.px = Math.max(20, Math.min(WORLD_W - 20, s.px + s.vx));
        s.py += s.vy;
        s.onGround = false;

        for (const p of s.world.platforms) {
          if (
            s.px + 12 > p.x &&
            s.px - 12 < p.x + p.w &&
            s.py + 28 >= p.y &&
            s.py + 28 - s.vy <= p.y + 12 &&
            s.vy >= 0
          ) {
            s.py = p.y - 28;
            s.vy = 0;
            s.onGround = true;
          }
        }

        if (s.slashTimer > 0) s.slashTimer--;
        if (s.invulnTimer > 0) s.invulnTimer--;

        // Projectiles
        s.projectiles.forEach((pr) => {
          pr.x += pr.vx;
          pr.y += pr.vy;
          if (pr.fromPlayer) {
            for (const e of s.world.enemies) {
              if (Math.hypot(pr.x - e.x, pr.y - e.y) < (e.kind === 'boss' ? 36 : 24)) {
                e.hp -= pr.kind === 'pistol' ? 2 : 1.5;
                pr.x = -9999;
              }
            }
          }
        });
        s.projectiles = s.projectiles.filter((pr) => pr.x > 0 && pr.x < WORLD_W);

        // Enemies
        s.world.enemies = s.world.enemies.filter((e) => {
          if (e.hp <= 0) {
            s.score += e.kind === 'boss' ? 1000 : 150;
            s.gold += e.kind === 'boss' ? 50 : 10;
            setScore(s.score);
            setGold(s.gold);
            return false;
          }
          e.x += e.vx;
          if (e.x < e.minX || e.x > e.maxX) {
            e.vx *= -1;
            e.facing = e.vx > 0 ? 1 : -1;
          }
          if (
            s.invulnTimer <= 0 &&
            Math.hypot(e.x - s.px, e.y - s.py) < (e.kind === 'boss' ? 38 : 26)
          ) {
            s.hp -= 1;
            s.invulnTimer = 55;
            setHp(Math.max(0, s.hp));
            if (s.hp <= 0) {
              s.isGameOver = true;
              setIsGameOver(true);
              saveGameScore('NINJA_QUEST', s.score, `${s.gold} gold`);
              setLeaderboardTick((t) => t + 1);
            }
          }
          return true;
        });

        // Pickups
        for (const pk of s.world.pickups) {
          if (pk.collected) continue;
          if (Math.hypot(pk.x - s.px, pk.y - s.py) < 32) {
            pk.collected = true;
            if (pk.kind === 'gold') {
              s.gold += 15;
              s.score += 100;
              setGold(s.gold);
              setScore(s.score);
            } else if (pk.kind === 'health') {
              s.hp = Math.min(5, s.hp + 1);
              setHp(s.hp);
            } else if (pk.kind === 'pistol') {
              if (!s.unlockedWeapons.includes('pistol')) {
                s.unlockedWeapons = [...s.unlockedWeapons, 'pistol'];
                setUnlockedWeapons(s.unlockedWeapons);
              }
              s.weapon = 'pistol';
              setWeapon('pistol');
            } else if (pk.kind === 'shuriken') {
              if (!s.unlockedWeapons.includes('shuriken')) {
                s.unlockedWeapons = [...s.unlockedWeapons, 'shuriken'];
                setUnlockedWeapons(s.unlockedWeapons);
              }
              s.weapon = 'shuriken';
              setWeapon('shuriken');
            } else if (pk.kind === 'red_flower') {
              s.score += 1500;
              setScore(s.score);
              s.isVictory = true;
              setIsVictory(true);
              saveGameScore('NINJA_QUEST', s.score, 'Location 1 Cleared!');
              setLeaderboardTick((t) => t + 1);
            }
          }
        }
      }

      // Camera
      const camX = Math.max(0, Math.min(WORLD_W - VIEW_W, s.px - VIEW_W * 0.35));

      // Draw Jungle Sky
      const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
      sky.addColorStop(0, '#064e3b');
      sky.addColorStop(0.6, '#047857');
      sky.addColorStop(1, '#022c22');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);

      ctx.save();
      ctx.translate(-camX, 0);

      // Background Jungle Trees
      for (let tx = 80; tx < WORLD_W; tx += 220) {
        ctx.fillStyle = '#3f2e21';
        ctx.fillRect(tx, 110, 26, GROUND_Y - 110);
        ctx.fillStyle = '#14532d';
        ctx.beginPath();
        ctx.arc(tx + 13, 100, 65, 0, Math.PI * 2);
        ctx.fill();
      }

      // Water Zones
      for (const w of s.world.waterZones) {
        ctx.fillStyle = 'rgba(14, 165, 233, 0.55)';
        ctx.fillRect(w.x, w.y, w.w, w.h);
      }

      // Platforms
      for (const p of s.world.platforms) {
        ctx.fillStyle =
          p.kind === 'ground' ? '#166534' : p.kind === 'branch' ? '#78350f' : '#475569';
        ctx.fillRect(p.x, p.y, p.w, p.h);
        if (p.kind === 'ground') {
          ctx.fillStyle = '#22c55e';
          ctx.fillRect(p.x, p.y, p.w, 6);
        }
      }

      // Pickups (including Red 3-Petal Flower!)
      for (const pk of s.world.pickups) {
        if (pk.collected) continue;
        if (pk.kind === 'red_flower') {
          ctx.save();
          ctx.translate(pk.x, pk.y);
          ctx.fillStyle = '#ef4444';
          for (const ang of [-0.5, 0, 0.5]) {
            ctx.beginPath();
            ctx.ellipse(Math.sin(ang) * 10, -8 - Math.cos(ang) * 6, 8, 13, ang, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.arc(0, -6, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          ctx.fillStyle =
            pk.kind === 'gold'
              ? '#facc15'
              : pk.kind === 'health'
                ? '#f43f5e'
                : pk.kind === 'pistol'
                  ? '#38bdf8'
                  : '#a855f7';
          ctx.beginPath();
          ctx.arc(pk.x, pk.y, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.font = 'bold 10px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(
            pk.kind === 'gold'
              ? 'G'
              : pk.kind === 'health'
                ? '+'
                : pk.kind === 'pistol'
                  ? 'P'
                  : 'S',
            pk.x,
            pk.y,
          );
        }
      }

      // Enemies
      for (const e of s.world.enemies) {
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.fillStyle =
          e.kind === 'boss'
            ? '#dc2626'
            : e.kind === 'ninja'
              ? '#1e293b'
              : e.kind === 'piranha'
                ? '#0284c7'
                : '#92400e';
        const r = e.kind === 'boss' ? 32 : 18;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${Math.ceil(e.hp)}`, 0, -r - 6);
        ctx.restore();
      }

      // Projectiles
      for (const pr of s.projectiles) {
        ctx.fillStyle = pr.kind === 'pistol' ? '#38bdf8' : '#e879f9';
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, 5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Ninja Player
      if (s.invulnTimer % 6 < 4) {
        ctx.save();
        ctx.translate(s.px, s.py);
        // Body
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-10, -12, 20, 38);
        // Headband
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(-11, -18, 22, 6);
        // Sword slash arc
        if (s.slashTimer > 0) {
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(s.facing * 18, 0, 28, -0.9, 0.9);
          ctx.stroke();
        }
        ctx.restore();
      }

      ctx.restore();
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="mx-auto max-w-4xl space-y-4">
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
            gameId="NINJA_QUEST"
            gameTitle="Ninja Jungle Quest"
            refreshKey={leaderboardTick}
          />
          {unlockedWeapons.map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => {
                stateRef.current.weapon = w;
                setWeapon(w);
              }}
              className={`rounded-full px-3 py-1 text-xs font-extrabold capitalize ${
                weapon === w ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              {w}
            </button>
          ))}
        </div>
      </div>

      <div className="relative overflow-hidden rounded-3xl bg-slate-950 shadow-2xl ring-2 ring-emerald-500/40">
        <div className="flex items-center justify-between bg-slate-900 px-4 py-2 text-xs font-extrabold text-white">
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1 text-emerald-300">
              <Sparkles className="h-3.5 w-3.5" />
              Location 1: Emerald Jungle (Find 🌺 Red 3-Petal Flower)
            </span>
            <span className="text-amber-300">🪙 {gold}</span>
            <span className="text-cyan-300">Score: {score}</span>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-0.5">
              {[0, 1, 2, 3, 4].map((i) => (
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
            >
              {isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={restartGame}
              className="rounded-lg bg-rose-600 p-1.5 text-white hover:bg-rose-500"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="relative">
          <canvas ref={canvasRef} width={VIEW_W} height={VIEW_H} className="block h-auto w-full" />

          <div className="absolute right-3 bottom-3 left-3 flex items-center justify-between">
            <div className="flex gap-2">
              <button
                type="button"
                onPointerDown={() => (stateRef.current.touchLeft = true)}
                onPointerUp={() => (stateRef.current.touchLeft = false)}
                onPointerLeave={() => (stateRef.current.touchLeft = false)}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-900/80 text-white shadow ring-1 ring-white/20"
              >
                ◀
              </button>
              <button
                type="button"
                onPointerDown={() => (stateRef.current.touchRight = true)}
                onPointerUp={() => (stateRef.current.touchRight = false)}
                onPointerLeave={() => (stateRef.current.touchRight = false)}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-900/80 text-white shadow ring-1 ring-white/20"
              >
                ▶
              </button>
            </div>
            <button
              type="button"
              onClick={performAttack}
              className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-4 py-2.5 text-xs font-black text-white shadow-lg active:scale-95"
            >
              <Sword className="h-4 w-4" />
              ATTACK ({weapon.toUpperCase()})
            </button>
          </div>

          {(isGameOver || isVictory) && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-950/80 p-6 text-center text-white backdrop-blur-xs">
              <Trophy className="h-12 w-12 text-amber-400" />
              <p className="text-2xl font-black">
                {isVictory ? '🌺 RED FLOWER FOUND! LEVEL 1 COMPLETE!' : 'NINJA DEFEATED'}
              </p>
              <p className="text-sm font-bold text-slate-200">
                Score: {score} · Gold: {gold}
              </p>
              <button
                type="button"
                onClick={restartGame}
                className="rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-400"
              >
                PLAY AGAIN
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
