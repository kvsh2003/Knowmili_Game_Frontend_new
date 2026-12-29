import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Pause, Play, RefreshCw, Shield, Sparkles, Trophy, Zap } from 'lucide-react';
import { GameLeaderboardButton, saveGameScore } from './GameLeaderboardCard';

type Difficulty = 'normal' | 'ace' | 'hell';

interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  fromPlayer: boolean;
  color: string;
  r: number;
}

interface Enemy {
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  radius: number;
  kind: 'drone' | 'wing' | 'boss';
  shootTimer: number;
  kanji: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface PowerUp {
  x: number;
  y: number;
  vy: number;
  kind: 'power' | 'shield' | 'bomb';
}

const CANVAS_W = 540;
const CANVAS_H = 680;

export function SpaceShooterGame({ onBack }: { onBack: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [score, setScore] = useState(0);
  const [wave, setWave] = useState(1);
  const [hp, setHp] = useState(4);
  const [power, setPower] = useState(1);
  const [bombs, setBombs] = useState(2);
  const [isPaused, setIsPaused] = useState(false);
  const [isGameOver, setIsGameOver] = useState(false);
  const [leaderboardTick, setLeaderboardTick] = useState(0);

  const stateRef = useRef({
    playerX: CANVAS_W / 2,
    playerY: CANVAS_H - 72,
    targetX: CANVAS_W / 2,
    targetY: CANVAS_H - 72,
    keys: new Set<string>(),
    bullets: [] as Bullet[],
    enemies: [] as Enemy[],
    particles: [] as Particle[],
    powerUps: [] as PowerUp[],
    stars: Array.from({ length: 70 }, () => ({
      x: Math.random() * CANVAS_W,
      y: Math.random() * CANVAS_H,
      speed: 1 + Math.random() * 2.5,
      size: 1 + Math.random() * 2,
    })),
    fireCooldown: 0,
    spawnTimer: 0,
    waveKills: 0,
    invulnTimer: 0,
    score: 0,
    wave: 1,
    hp: 4,
    power: 1,
    bombs: 2,
    isPaused: false,
    isGameOver: false,
    difficulty: 'normal' as Difficulty,
  });

  stateRef.current.isPaused = isPaused;
  stateRef.current.isGameOver = isGameOver;
  stateRef.current.difficulty = difficulty;

  const spawnExplosion = (x: number, y: number, color: string, count = 18) => {
    const s = stateRef.current;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const speed = 1.5 + Math.random() * 4.5;
      s.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        maxLife: 24 + Math.random() * 18,
        color,
        size: 2 + Math.random() * 3.5,
      });
    }
  };

  const triggerBomb = useCallback(() => {
    const s = stateRef.current;
    if (s.bombs <= 0 || s.isPaused || s.isGameOver) return;
    s.bombs -= 1;
    setBombs(s.bombs);
    s.bullets = s.bullets.filter((b) => b.fromPlayer);
    s.enemies.forEach((e) => {
      e.hp -= 12;
      spawnExplosion(e.x, e.y, '#38bdf8', 16);
    });
    s.enemies = s.enemies.filter((e) => {
      if (e.hp <= 0) {
        s.score += e.kind === 'boss' ? 500 : 100;
        setScore(s.score);
        return false;
      }
      return true;
    });
  }, []);

  const restartGame = useCallback(() => {
    const s = stateRef.current;
    s.playerX = CANVAS_W / 2;
    s.playerY = CANVAS_H - 72;
    s.targetX = CANVAS_W / 2;
    s.targetY = CANVAS_H - 72;
    s.bullets = [];
    s.enemies = [];
    s.particles = [];
    s.powerUps = [];
    s.fireCooldown = 0;
    s.spawnTimer = 0;
    s.waveKills = 0;
    s.invulnTimer = 0;
    s.score = 0;
    s.wave = 1;
    s.hp = 4;
    s.power = 1;
    s.bombs = 2;
    setScore(0);
    setWave(1);
    setHp(4);
    setPower(1);
    setBombs(2);
    setIsPaused(false);
    setIsGameOver(false);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      stateRef.current.keys.add(e.key.toLowerCase());
      if (e.key.toLowerCase() === 'b') triggerBomb();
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
  }, [triggerBomb]);

  useEffect(() => {
    let rafId = 0;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const loop = () => {
      const s = stateRef.current;

      if (!s.isPaused && !s.isGameOver) {
        // Keyboard movement
        const moveSpeed = 5.5;
        if (s.keys.has('arrowleft') || s.keys.has('a')) s.targetX -= moveSpeed;
        if (s.keys.has('arrowright') || s.keys.has('d')) s.targetX += moveSpeed;
        if (s.keys.has('arrowup') || s.keys.has('w')) s.targetY -= moveSpeed;
        if (s.keys.has('arrowdown') || s.keys.has('s')) s.targetY += moveSpeed;

        s.targetX = Math.max(24, Math.min(CANVAS_W - 24, s.targetX));
        s.targetY = Math.max(40, Math.min(CANVAS_H - 28, s.targetY));
        s.playerX += (s.targetX - s.playerX) * 0.32;
        s.playerY += (s.targetY - s.playerY) * 0.32;

        if (s.invulnTimer > 0) s.invulnTimer--;

        // Auto-fire green spread plasma
        s.fireCooldown--;
        if (s.fireCooldown <= 0) {
          s.fireCooldown = s.power >= 3 ? 8 : 10;
          const angles =
            s.power === 1
              ? [0]
              : s.power === 2
                ? [-0.12, 0.12]
                : [-0.28, -0.14, 0, 0.14, 0.28];
          for (const ang of angles) {
            s.bullets.push({
              x: s.playerX,
              y: s.playerY - 16,
              vx: Math.sin(ang) * 9,
              vy: -Math.cos(ang) * 10,
              fromPlayer: true,
              color: '#34d399',
              r: 4.5,
            });
          }
        }

        // Spawn enemies
        const diffMult = s.difficulty === 'hell' ? 1.5 : s.difficulty === 'ace' ? 1.2 : 1;
        s.spawnTimer--;
        if (s.spawnTimer <= 0) {
          s.spawnTimer = Math.max(18, Math.floor(46 / diffMult - s.wave * 2));
          const hasBoss = s.enemies.some((e) => e.kind === 'boss');
          if (s.waveKills >= 12 && !hasBoss) {
            s.enemies.push({
              x: CANVAS_W / 2,
              y: -40,
              vx: 1.6,
              vy: 0.7,
              hp: 32 + s.wave * 10,
              maxHp: 32 + s.wave * 10,
              radius: 34,
              kind: 'boss',
              shootTimer: 40,
              kanji: '',
            });
          } else if (!hasBoss) {
            const isWing = Math.random() < 0.45;
            s.enemies.push({
              x: 40 + Math.random() * (CANVAS_W - 80),
              y: -25,
              vx: isWing ? (Math.random() < 0.5 ? -1.8 : 1.8) : 0,
              vy: (1.5 + Math.random() * 1.4) * diffMult,
              hp: isWing ? 3 : 2,
              maxHp: isWing ? 3 : 2,
              radius: isWing ? 18 : 15,
              kind: isWing ? 'wing' : 'drone',
              shootTimer: 35 + Math.floor(Math.random() * 45),
              kanji: '',
            });
          }
        }

        // Update bullets
        s.bullets.forEach((b) => {
          b.x += b.vx;
          b.y += b.vy;
        });
        s.bullets = s.bullets.filter(
          (b) => b.x > -20 && b.x < CANVAS_W + 20 && b.y > -20 && b.y < CANVAS_H + 20,
        );

        // Update enemies & enemy shooting
        s.enemies.forEach((e) => {
          e.x += e.vx;
          e.y += e.vy;
          if (e.kind === 'boss') {
            if (e.y > 110) e.vy = 0;
            if (e.x < 55 || e.x > CANVAS_W - 55) e.vx *= -1;
          } else if (e.x < 24 || e.x > CANVAS_W - 24) {
            e.vx *= -1;
          }

          e.shootTimer--;
          if (e.shootTimer <= 0) {
            if (e.kind === 'boss') {
              e.shootTimer = Math.max(24, Math.floor(42 / diffMult));
              const ringCount = 10;
              for (let i = 0; i < ringCount; i++) {
                const ang = (Math.PI * 2 * i) / ringCount + Date.now() * 0.001;
                s.bullets.push({
                  x: e.x,
                  y: e.y,
                  vx: Math.cos(ang) * 3.1 * diffMult,
                  vy: Math.sin(ang) * 3.1 * diffMult,
                  fromPlayer: false,
                  color: '#e879f9',
                  r: 5.5,
                });
              }
            } else {
              e.shootTimer = Math.floor(75 / diffMult);
              const dx = s.playerX - e.x;
              const dy = s.playerY - e.y;
              const len = Math.hypot(dx, dy) || 1;
              s.bullets.push({
                x: e.x,
                y: e.y + 10,
                vx: (dx / len) * 3.4 * diffMult,
                vy: (dy / len) * 3.4 * diffMult,
                fromPlayer: false,
                color: '#ffffff',
                r: 4.5,
              });
            }
          }
        });

        // Collisions: Player bullets -> Enemies
        for (let bi = s.bullets.length - 1; bi >= 0; bi--) {
          const b = s.bullets[bi]!;
          if (!b.fromPlayer) continue;
          for (let ei = s.enemies.length - 1; ei >= 0; ei--) {
            const e = s.enemies[ei]!;
            if (Math.hypot(b.x - e.x, b.y - e.y) < e.radius + b.r) {
              s.bullets.splice(bi, 1);
              e.hp -= 1;
              spawnExplosion(b.x, b.y, '#6ee7b7', 4);
              if (e.hp <= 0) {
                spawnExplosion(e.x, e.y, e.kind === 'boss' ? '#f472b6' : '#38bdf8', 22);
                s.score += e.kind === 'boss' ? 800 : 120;
                setScore(s.score);
                s.waveKills += 1;
                if (e.kind === 'boss') {
                  s.wave += 1;
                  s.waveKills = 0;
                  setWave(s.wave);
                }
                if (Math.random() < 0.22 || e.kind === 'boss') {
                  const roll = Math.random();
                  s.powerUps.push({
                    x: e.x,
                    y: e.y,
                    vy: 2,
                    kind: roll < 0.5 ? 'power' : roll < 0.85 ? 'shield' : 'bomb',
                  });
                }
                s.enemies.splice(ei, 1);
              }
              break;
            }
          }
        }

        // Collisions: Enemy bullets & enemies -> Player
        if (s.invulnTimer <= 0) {
          const hitByBullet = s.bullets.some(
            (b) => !b.fromPlayer && Math.hypot(b.x - s.playerX, b.y - s.playerY) < 14 + b.r,
          );
          const hitByEnemy = s.enemies.some(
            (e) => Math.hypot(e.x - s.playerX, e.y - s.playerY) < e.radius + 12,
          );
          if (hitByBullet || hitByEnemy) {
            s.hp -= 1;
            s.invulnTimer = 70;
            setHp(Math.max(0, s.hp));
            spawnExplosion(s.playerX, s.playerY, '#f87171', 20);
            if (s.hp <= 0) {
              s.isGameOver = true;
              setIsGameOver(true);
              saveGameScore('SPACE_SHOOTER', s.score, `Wave ${s.wave}`);
              setLeaderboardTick((t) => t + 1);
            }
          }
        }

        // Power-ups
        s.powerUps.forEach((p) => {
          p.y += p.vy;
        });
        s.powerUps = s.powerUps.filter((p) => {
          if (Math.hypot(p.x - s.playerX, p.y - s.playerY) < 26) {
            if (p.kind === 'power') {
              s.power = Math.min(3, s.power + 1);
              setPower(s.power);
            } else if (p.kind === 'shield') {
              s.hp = Math.min(4, s.hp + 1);
              setHp(s.hp);
            } else {
              s.bombs = Math.min(5, s.bombs + 1);
              setBombs(s.bombs);
            }
            return false;
          }
          return p.y < CANVAS_H + 20;
        });

        s.enemies = s.enemies.filter((e) => e.y < CANVAS_H + 50);

        // Stars & particles
        s.stars.forEach((st) => {
          st.y += st.speed;
          if (st.y > CANVAS_H) {
            st.y = 0;
            st.x = Math.random() * CANVAS_W;
          }
        });
        s.particles.forEach((pt) => {
          pt.x += pt.vx;
          pt.y += pt.vy;
          pt.life += 1;
        });
        s.particles = s.particles.filter((pt) => pt.life < pt.maxLife);
      }

      // Draw cosmic background
      const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
      grad.addColorStop(0, '#1e1b4b');
      grad.addColorStop(0.5, '#312e81');
      grad.addColorStop(1, '#1e3a8a');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // Stars
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      s.stars.forEach((st) => {
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.size, 0, Math.PI * 2);
        ctx.fill();
      });

      // Power-ups
      s.powerUps.forEach((p) => {
        ctx.fillStyle =
          p.kind === 'power' ? '#34d399' : p.kind === 'shield' ? '#38bdf8' : '#f59e0b';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(p.kind === 'power' ? 'P' : p.kind === 'shield' ? 'S' : 'B', p.x, p.y);
      });

      // Enemies
      s.enemies.forEach((e) => {
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.fillStyle = e.kind === 'boss' ? '#c026d3' : '#06b6d4';
        ctx.shadowColor = e.kind === 'boss' ? '#f472b6' : '#22d3ee';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        if (e.kind === 'boss') {
          ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
        } else {
          ctx.moveTo(0, e.radius);
          ctx.lineTo(-e.radius, -e.radius * 0.7);
          ctx.lineTo(0, -e.radius * 0.3);
          ctx.lineTo(e.radius, -e.radius * 0.7);
          ctx.closePath();
        }
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.restore();
      });

      // Bullets
      s.bullets.forEach((b) => {
        ctx.save();
        ctx.fillStyle = b.color;
        ctx.shadowColor = b.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // Player ship
      if (s.invulnTimer % 6 < 4) {
        ctx.save();
        ctx.translate(s.playerX, s.playerY);
        ctx.fillStyle = '#22c55e';
        ctx.shadowColor = '#4ade80';
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.moveTo(0, -20);
        ctx.lineTo(-16, 14);
        ctx.lineTo(0, 7);
        ctx.lineTo(16, 14);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Particles
      s.particles.forEach((pt) => {
        ctx.globalAlpha = 1 - pt.life / pt.maxLife;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = CANVAS_W / rect.width;
    const scaleY = CANVAS_H / rect.height;
    stateRef.current.targetX = (e.clientX - rect.left) * scaleX;
    stateRef.current.targetY = (e.clientY - rect.top) * scaleY;
  };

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
            gameId="SPACE_SHOOTER"
            gameTitle="Galaxy Space Shooter"
            refreshKey={leaderboardTick}
          />
          {(['normal', 'ace', 'hell'] as Difficulty[]).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setDifficulty(lvl)}
              className={`rounded-full px-3 py-1 text-xs font-extrabold uppercase transition ${
                difficulty === lvl
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>
      </div>

      <div className="relative mx-auto w-full max-w-[540px] overflow-hidden rounded-3xl bg-slate-950 shadow-2xl ring-2 ring-cyan-400/40">
        {/* Top HUD */}
        <div className="flex items-center justify-between bg-slate-900/90 px-4 py-2 text-xs font-extrabold text-white">
          <span className="inline-flex items-center gap-1.5 text-cyan-300">
            <Sparkles className="h-3.5 w-3.5" />
            WAVE {wave}
          </span>
          <span className="inline-flex items-center gap-1.5 text-emerald-300">
            <Zap className="h-3.5 w-3.5" />
            POWER LV.{power}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={triggerBomb}
              disabled={bombs <= 0}
              className="rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-black text-slate-950 disabled:opacity-40"
            >
              BOMB ({bombs}) [B]
            </button>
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
          <canvas
            ref={canvasRef}
            width={CANVAS_W}
            height={CANVAS_H}
            onPointerMove={handlePointerMove}
            className="block h-auto w-full cursor-crosshair touch-none"
          />

          {/* Bottom-Left Digital Score + Bottom-Right Shield Bar */}
          <div className="pointer-events-none absolute right-4 bottom-3 left-4 flex items-end justify-between">
            <div className="font-mono text-2xl font-black tracking-widest text-cyan-300 drop-shadow-[0_0_8px_rgba(34,211,238,0.85)]">
              {String(score).padStart(8, '0')}
            </div>
            <div className="flex items-center gap-1.5 rounded-lg bg-slate-900/80 px-2.5 py-1.5 ring-1 ring-cyan-400/50">
              <Shield className="h-4 w-4 text-cyan-300" />
              {[0, 1, 2, 3].map((idx) => (
                <span
                  key={idx}
                  className={`h-3.5 w-5 -skew-x-12 rounded-xs transition ${
                    idx < hp ? 'bg-cyan-400 shadow-[0_0_6px_#22d3ee]' : 'bg-slate-700'
                  }`}
                />
              ))}
            </div>
          </div>

          {isGameOver && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-950/80 p-6 text-center text-white backdrop-blur-xs">
              <Trophy className="h-12 w-12 text-amber-400" />
              <p className="text-2xl font-black">MISSION FAILED</p>
              <p className="font-mono text-sm text-cyan-300">
                FINAL SCORE: {String(score).padStart(8, '0')} · WAVE {wave}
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
