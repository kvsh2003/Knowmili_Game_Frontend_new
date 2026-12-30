import { useEffect, useRef, useState } from 'react';

export interface GlobeCountryItem {
  code: string;
  name: string;
  nativeName: string;
  tagline: string;
  flagEmoji?: string;
  isLocked: boolean;
  publishedCount: number;
}

interface CountryGlobeSelectorProps {
  countries: GlobeCountryItem[];
  activeCountryCode: string;
  onSelectCountry: (code: string) => void;
}

const COUNTRY_FLAGS: Record<string, string> = {
  LK: '🇱🇰',
  SL: '🇱🇰',
  JP: '🇯🇵',
  KR: '🇰🇷',
  DE: '🇩🇪',
  AU: '🇦🇺',
  UK: '🇬🇧',
  GB: '🇬🇧',
  CA: '🇨🇦',
  US: '🇺🇸',
  SG: '🇸🇬',
  FR: '🇫🇷',
  IN: '🇮🇳',
  NZ: '🇳🇿',
};

function getFlag(code: string, customFlag?: string) {
  if (customFlag && customFlag.trim()) return customFlag.trim();
  return COUNTRY_FLAGS[code.toUpperCase()] ?? '🌏';
}

// Fibonacci sphere distribution for even, balanced 3D placement
function getSpherePoint(index: number, total: number, rotY: number, rotX: number) {
  const n = Math.max(total, 1);
  const phi = Math.acos(1 - (2 * (index + 0.5)) / n);
  const theta = Math.PI * (1 + Math.sqrt(5)) * index;

  const x0 = Math.sin(phi) * Math.cos(theta);
  const y0 = Math.cos(phi);
  const z0 = Math.sin(phi) * Math.sin(theta);

  const cosY = Math.cos(rotY);
  const sinY = Math.sin(rotY);
  const x1 = x0 * cosY - z0 * sinY;
  const z1 = x0 * sinY + z0 * cosY;

  const cosX = Math.cos(rotX);
  const sinX = Math.sin(rotX);
  const y2 = y0 * cosX - z1 * sinX;
  const z2 = y0 * sinX + z1 * cosX;

  return { x: x1, y: y2, z: z2, phi, theta };
}

export function CountryGlobeSelector({
  countries,
  activeCountryCode,
  onSelectCountry,
}: CountryGlobeSelectorProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rotRef = useRef({
    y: 0.4,
    x: 0.15,
    targetY: null as number | null,
    targetX: null as number | null,
  });
  const dragRef = useRef({ isDragging: false, lastX: 0, lastY: 0, vx: 0, vy: 0 });
  const [hoveredCode, setHoveredCode] = useState<string | null>(null);
  const [showGlobe, setShowGlobe] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia('(min-width: 1024px)');
    const sync = () => setShowGlobe(media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);

  // Build 18 sphere nodes (repeating countries if fewer than 18 so the 3D sphere looks full like the reference)
  const sphereNodes = Array.from({ length: Math.max(countries.length, 16) }, (_, i) => {
    const country = countries[i % Math.max(countries.length, 1)];
    return { country, nodeIndex: i, isPrimary: i < countries.length };
  }).filter((n): n is { country: GlobeCountryItem; nodeIndex: number; isPrimary: boolean } =>
    Boolean(n.country),
  );

  const focusCountry = (code: string) => {
    const idx = countries.findIndex((c) => c.code === code);
    if (idx < 0) return;
    const total = Math.max(sphereNodes.length, 1);
    const phi = Math.acos(1 - (2 * (idx + 0.5)) / total);
    const theta = Math.PI * (1 + Math.sqrt(5)) * idx;
    rotRef.current.targetY = Math.PI / 2 - theta;
    rotRef.current.targetX = (phi - Math.PI / 2) * 0.5;
  };

  useEffect(() => {
    focusCountry(activeCountryCode);
  }, [activeCountryCode, countries.length]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;

    const render = () => {
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      if (
        canvas.width !== Math.round(rect.width * dpr) ||
        canvas.height !== Math.round(rect.height * dpr)
      ) {
        canvas.width = Math.round(rect.width * dpr);
        canvas.height = Math.round(rect.height * dpr);
      }

      const w = canvas.width;
      const h = canvas.height;
      const cx = w / 2;
      const cy = h / 2;
      const radius = Math.min(w, h) * 0.42;

      ctx.clearRect(0, 0, w, h);

      const rot = rotRef.current;
      const drag = dragRef.current;

      if (!drag.isDragging) {
        if (rot.targetY !== null && rot.targetX !== null) {
          rot.y += (rot.targetY - rot.y) * 0.08;
          rot.x += (rot.targetX - rot.x) * 0.08;
          if (Math.abs(rot.targetY - rot.y) < 0.005 && Math.abs(rot.targetX - rot.x) < 0.005) {
            rot.targetY = null;
            rot.targetX = null;
          }
        } else {
          rot.y += drag.vx + 0.0025;
          rot.x = Math.max(-0.85, Math.min(0.85, rot.x + drag.vy));
          drag.vx *= 0.94;
          drag.vy *= 0.94;
        }
      }

      // Soft mint + warm cream ambient sphere glow
      const glow = ctx.createRadialGradient(cx, cy, radius * 0.1, cx, cy, radius * 1.35);
      glow.addColorStop(0, 'rgba(114, 216, 142, 0.28)');
      glow.addColorStop(0.55, 'rgba(77, 115, 255, 0.08)');
      glow.addColorStop(1, 'rgba(250, 249, 245, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 1.35, 0, Math.PI * 2);
      ctx.fill();

      // Project and sort back-to-front by z
      const projected = sphereNodes
        .map((node) => {
          const p = getSpherePoint(node.nodeIndex, sphereNodes.length, rot.y, rot.x);
          return { ...node, ...p };
        })
        .sort((a, b) => a.z - b.z);

      for (const item of projected) {
        const depth = (item.z + 1) / 2; // 0 (back) -> 1 (front)
        if (depth < 0.12) continue;

        const px = cx + item.x * radius;
        const py = cy + item.y * radius;
        const isSelected = item.country.code === activeCountryCode && item.isPrimary;
        const isHovered = item.country.code === hoveredCode;

        const baseSize = (22 + depth * 22) * dpr;
        const flagSize = isSelected || isHovered ? baseSize * 1.15 : baseSize;

        ctx.save();
        ctx.globalAlpha = 0.25 + depth * 0.75;

        // Subtle #ADFF2F halo for selected flag only
        if (isSelected) {
          ctx.shadowColor = 'rgba(173, 255, 47, 0.85)';
          ctx.shadowBlur = 20 * dpr;
        } else {
          ctx.shadowColor = 'rgba(0, 0, 0, 0.14)';
          ctx.shadowBlur = 8 * dpr;
        }

        // Flag emoji only (no white circle background)
        ctx.font = `${Math.round(flagSize * 1.25)}px "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(getFlag(item.country.code, item.country.flagEmoji), px, py);

        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;

        // Show country name pill for front-facing primary nodes or selected
        if (depth > 0.72 && (item.isPrimary || isSelected)) {
          const label = item.country.name;
          ctx.font = `700 ${11 * dpr}px system-ui, -apple-system, sans-serif`;
          const tw = ctx.measureText(label).width;
          const pw = tw + 14 * dpr;
          const ph = 20 * dpr;
          const pillY = py + flagSize * 0.72 + 4 * dpr;

          ctx.fillStyle = isSelected ? '#111111' : 'rgba(255, 255, 255, 0.94)';
          ctx.beginPath();
          ctx.roundRect(px - pw / 2, pillY, pw, ph, 10 * dpr);
          ctx.fill();

          ctx.fillStyle = isSelected ? '#FFFFFF' : '#111111';
          ctx.fillText(label, px, pillY + ph / 2);
        }

        ctx.restore();
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [countries, activeCountryCode, hoveredCode, showGlobe]);

  const findCountryAtPoint = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const radius = Math.min(rect.width, rect.height) * 0.42;

    let best: GlobeCountryItem | null = null;
    let bestZ = -1;

    for (const node of sphereNodes) {
      const p = getSpherePoint(
        node.nodeIndex,
        sphereNodes.length,
        rotRef.current.y,
        rotRef.current.x,
      );
      if (p.z < 0) continue;
      const px = cx + p.x * radius;
      const py = cy + p.y * radius;
      if (Math.hypot(x - px, y - py) < 34 && p.z > bestZ) {
        best = node.country;
        bestZ = p.z;
      }
    }
    return best;
  };

  const selectedCountry = countries.find((c) => c.code === activeCountryCode) ?? countries[0];

  return (
    <div className="grid items-center gap-8 lg:grid-cols-12">
      {/* Left Side: Clean Editorial Copy + Selected Country Pill */}
      <div className="lg:col-span-5">
        <h1 className="text-4xl font-black leading-[1.08] tracking-tight text-[#111111] sm:text-5xl lg:text-[3.25rem]">
          Explore Language &amp;
          <br />
          <span className="inline-block rounded-2xl bg-[#7CE59B] px-3 py-0.5 text-[#111111]">
            Skill Courses.
          </span>
        </h1>

        <p className="mt-5 max-w-md text-sm leading-relaxed text-neutral-600 sm:text-base">
          <span className="hidden lg:inline">Rotate the 3D globe or pick a destination</span>
          <span className="lg:hidden">Pick a destination</span> to unlock interactive JLPT,
          JFT-Basic, and SSW skill-test tracks tailored to your goal.
        </p>

        {/* Reference-style Pill Bar showing Selected Country */}
        {selectedCountry && (
          <div className="mt-7 flex max-w-md items-center justify-between gap-3 rounded-full border border-black/15 bg-white p-1.5 pl-4 shadow-md shadow-black/5">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="text-2xl leading-none">
                {getFlag(selectedCountry.code, selectedCountry.flagEmoji)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-extrabold text-black">
                  {selectedCountry.name}{' '}
                  <span className="font-semibold text-neutral-500">
                    {selectedCountry.nativeName}
                  </span>
                </p>
                <p className="truncate text-[11px] text-neutral-500">
                  {selectedCountry.publishedCount > 0
                    ? `${selectedCountry.publishedCount} Published Item(s)`
                    : selectedCountry.tagline}
                </p>
              </div>
            </div>

            <span className="shrink-0 rounded-full bg-[#72D88E] px-4 py-2 text-xs font-extrabold text-[#111111]">
              {selectedCountry.isLocked ? 'Locked' : 'Open'}
            </span>
          </div>
        )}

        {/* Quick Country Switcher Pills */}
        <div className="mt-5 flex flex-wrap gap-2">
          {countries.map((country) => {
            const isSelected = country.code === activeCountryCode;
            const isOpen = !country.isLocked;
            return (
              <button
                key={country.code}
                type="button"
                disabled={!isOpen}
                onClick={() => {
                  if (!isOpen) return;
                  focusCountry(country.code);
                  onSelectCountry(country.code);
                }}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                  isSelected
                    ? 'bg-[#111111] text-white'
                    : isOpen
                      ? 'border border-black/15 bg-white text-[#111111] hover:border-[#111111] hover:bg-[#F4F1E8]'
                      : 'cursor-not-allowed bg-neutral-100 text-neutral-400'
                }`}
              >
                <span>{getFlag(country.code, country.flagEmoji)}</span>
                <span>{country.code}</span>
                {isOpen && country.publishedCount > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-black leading-none ${
                      isSelected ? 'bg-[#72D88E] text-[#111111]' : 'bg-[#F4F1E8] text-[#111111]'
                    }`}
                  >
                    {country.publishedCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Right Side: 3D Floating Flag Sphere — desktop only */}
      {showGlobe && (
      <div className="hidden flex-col items-center justify-center lg:flex lg:col-span-7">
        <canvas
          ref={canvasRef}
          onPointerDown={(e) => {
            dragRef.current.isDragging = true;
            dragRef.current.lastX = e.clientX;
            dragRef.current.lastY = e.clientY;
            rotRef.current.targetY = null;
            rotRef.current.targetX = null;
          }}
          onPointerMove={(e) => {
            if (dragRef.current.isDragging) {
              const dx = e.clientX - dragRef.current.lastX;
              const dy = e.clientY - dragRef.current.lastY;
              dragRef.current.lastX = e.clientX;
              dragRef.current.lastY = e.clientY;
              rotRef.current.y += dx * 0.007;
              rotRef.current.x = Math.max(-0.85, Math.min(0.85, rotRef.current.x + dy * 0.007));
              dragRef.current.vx = dx * 0.003;
              dragRef.current.vy = dy * 0.003;
            } else {
              const hit = findCountryAtPoint(e.clientX, e.clientY);
              setHoveredCode(hit ? hit.code : null);
            }
          }}
          onPointerUp={(e) => {
            dragRef.current.isDragging = false;
            const hit = findCountryAtPoint(e.clientX, e.clientY);
            if (hit && !hit.isLocked) {
              focusCountry(hit.code);
              onSelectCountry(hit.code);
            }
          }}
          onPointerLeave={() => {
            dragRef.current.isDragging = false;
            setHoveredCode(null);
          }}
          className={`h-[460px] w-full max-w-[680px] touch-none sm:h-[540px] ${
            hoveredCode ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'
          }`}
        />
      </div>
      )}
    </div>
  );
}
