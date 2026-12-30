import { useEffect, useRef, useState } from 'react';
import { Compass, Globe2, Lock, Plane, Sparkles } from 'lucide-react';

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

const COUNTRY_ACCENTS: Record<string, { badge: string; glow: string }> = {
  JP: { badge: 'from-rose-500 to-pink-500', glow: 'rgba(244, 114, 182, 0.45)' },
  LK: { badge: 'from-amber-500 to-orange-500', glow: 'rgba(245, 158, 11, 0.45)' },
  KR: { badge: 'from-sky-500 to-indigo-500', glow: 'rgba(56, 189, 248, 0.45)' },
  DE: { badge: 'from-amber-500 to-rose-500', glow: 'rgba(251, 191, 36, 0.45)' },
  AU: { badge: 'from-emerald-500 to-teal-500', glow: 'rgba(16, 185, 129, 0.45)' },
  UK: { badge: 'from-indigo-500 to-violet-500', glow: 'rgba(99, 102, 241, 0.45)' },
  CA: { badge: 'from-red-500 to-rose-500', glow: 'rgba(239, 68, 68, 0.45)' },
};

function getFlag(code: string, customFlag?: string) {
  if (customFlag && customFlag.trim()) return customFlag.trim();
  return COUNTRY_FLAGS[code.toUpperCase()] ?? '🌏';
}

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

function projectLatLon(latDeg: number, lonDeg: number, rotY: number, rotX: number) {
  const lat = (latDeg * Math.PI) / 180;
  const lon = (lonDeg * Math.PI) / 180;
  const x0 = Math.cos(lat) * Math.cos(lon);
  const y0 = Math.sin(lat);
  const z0 = Math.cos(lat) * Math.sin(lon);

  const cosY = Math.cos(rotY);
  const sinY = Math.sin(rotY);
  const x1 = x0 * cosY - z0 * sinY;
  const z1 = x0 * sinY + z0 * cosY;

  const cosX = Math.cos(rotX);
  const sinX = Math.sin(rotX);
  const y2 = y0 * cosX - z1 * sinX;
  const z2 = y0 * sinX + z1 * cosX;

  return { x: x1, y: y2, z: z2 };
}

export function CountryGlobeSelector({
  countries,
  activeCountryCode,
  onSelectCountry,
}: CountryGlobeSelectorProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rotRef = useRef({
    y: 0.4,
    x: 0.18,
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

  const sphereNodes = Array.from({ length: Math.max(countries.length, 14) }, (_, i) => {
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
    rotRef.current.targetX = (phi - Math.PI / 2) * 0.45;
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
    let tick = 0;

    const render = () => {
      tick += 0.025;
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
      const radius = Math.min(w, h) * 0.39;

      ctx.clearRect(0, 0, w, h);

      const rot = rotRef.current;
      const drag = dragRef.current;

      if (!drag.isDragging) {
        if (rot.targetY !== null && rot.targetX !== null) {
          rot.y += (rot.targetY - rot.y) * 0.085;
          rot.x += (rot.targetX - rot.x) * 0.085;
          if (Math.abs(rot.targetY - rot.y) < 0.005 && Math.abs(rot.targetX - rot.x) < 0.005) {
            rot.targetY = null;
            rot.targetX = null;
          }
        } else {
          rot.y += drag.vx + 0.0028;
          rot.x = Math.max(-0.82, Math.min(0.82, rot.x + drag.vy));
          drag.vx *= 0.94;
          drag.vy *= 0.94;
        }
      }

      // 1. Soft Iridescent Atmospheric Halo Behind Globe
      const halo = ctx.createRadialGradient(cx, cy, radius * 0.45, cx, cy, radius * 1.48);
      halo.addColorStop(0, 'rgba(139, 92, 246, 0.22)');
      halo.addColorStop(0.42, 'rgba(56, 189, 248, 0.16)');
      halo.addColorStop(0.75, 'rgba(114, 216, 142, 0.10)');
      halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 1.48, 0, Math.PI * 2);
      ctx.fill();

      // 2. Tilted Orbital Ring (behind globe)
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.32);
      ctx.scale(1, 0.34);
      ctx.strokeStyle = 'rgba(17, 17, 17, 0.08)';
      ctx.lineWidth = 1.5 * dpr;
      ctx.setLineDash([6 * dpr, 7 * dpr]);
      ctx.beginPath();
      ctx.arc(0, 0, radius * 1.24, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // 3. Glassy Tactile 3D Globe Sphere Body
      const sphereGrad = ctx.createRadialGradient(
        cx - radius * 0.32,
        cy - radius * 0.32,
        radius * 0.08,
        cx,
        cy,
        radius,
      );
      sphereGrad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
      sphereGrad.addColorStop(0.55, 'rgba(241, 245, 255, 0.86)');
      sphereGrad.addColorStop(0.88, 'rgba(224, 234, 254, 0.78)');
      sphereGrad.addColorStop(1, 'rgba(199, 210, 254, 0.88)');

      ctx.save();
      ctx.shadowColor = 'rgba(79, 70, 229, 0.14)';
      ctx.shadowBlur = 32 * dpr;
      ctx.fillStyle = sphereGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Crisp specular rim
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.lineWidth = 2 * dpr;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();

      // 4. Subtle Rotating Latitude & Longitude Wireframe Lines
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius - 1, 0, Math.PI * 2);
      ctx.clip();

      ctx.strokeStyle = 'rgba(99, 102, 241, 0.13)';
      ctx.lineWidth = 1 * dpr;

      // Latitude parallels
      for (const lat of [-60, -30, 0, 30, 60]) {
        ctx.beginPath();
        let started = false;
        for (let lon = 0; lon <= 360; lon += 10) {
          const p = projectLatLon(lat, lon, rot.y, rot.x);
          if (p.z >= -0.08) {
            const px = cx + p.x * radius;
            const py = cy + p.y * radius;
            if (!started) {
              ctx.moveTo(px, py);
              started = true;
            } else {
              ctx.lineTo(px, py);
            }
          } else {
            started = false;
          }
        }
        ctx.stroke();
      }

      // Longitude meridians
      for (let lon = 0; lon < 360; lon += 30) {
        ctx.beginPath();
        let started = false;
        for (let lat = -85; lat <= 85; lat += 8) {
          const p = projectLatLon(lat, lon, rot.y, rot.x);
          if (p.z >= -0.08) {
            const px = cx + p.x * radius;
            const py = cy + p.y * radius;
            if (!started) {
              ctx.moveTo(px, py);
              started = true;
            } else {
              ctx.lineTo(px, py);
            }
          } else {
            started = false;
          }
        }
        ctx.stroke();
      }
      ctx.restore();

      // Project nodes back-to-front
      const projected = sphereNodes
        .map((node) => {
          const p = getSpherePoint(node.nodeIndex, sphereNodes.length, rot.y, rot.x);
          return { ...node, ...p };
        })
        .sort((a, b) => a.z - b.z);

      // 5. Animated Curved Flight Arcs connecting front primary destination to neighbors
      const activeNode = projected.find(
        (n) => n.country.code === activeCountryCode && n.isPrimary && n.z > 0.1,
      );
      if (activeNode) {
        const ax = cx + activeNode.x * radius;
        const ay = cy + activeNode.y * radius;
        for (const other of projected) {
          if (!other.isPrimary || other === activeNode || other.z < 0.15) continue;
          const ox = cx + other.x * radius;
          const oy = cy + other.y * radius;
          const mx = (ax + ox) / 2;
          const my = (ay + oy) / 2 - 28 * dpr;

          ctx.save();
          ctx.strokeStyle = other.country.isLocked
            ? 'rgba(148, 163, 184, 0.35)'
            : 'rgba(16, 185, 129, 0.55)';
          ctx.lineWidth = 1.6 * dpr;
          ctx.setLineDash([4 * dpr, 5 * dpr]);
          ctx.lineDashOffset = -tick * 16 * dpr;
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.quadraticCurveTo(mx, my, ox, oy);
          ctx.stroke();
          ctx.restore();
        }
      }

      // 6. Floating Country Medallions & Pulsing Active Pin
      for (const item of projected) {
        const depth = (item.z + 1) / 2;
        if (depth < 0.18) continue;

        const px = cx + item.x * radius;
        const py = cy + item.y * radius;
        const isSelected = item.country.code === activeCountryCode && item.isPrimary;
        const isHovered = item.country.code === hoveredCode;
        const baseR = (15 + depth * 12) * dpr;
        const badgeR = isSelected || isHovered ? baseR * 1.2 : baseR;

        ctx.save();
        ctx.globalAlpha = 0.28 + depth * 0.72;

        // Pulsing beacon ring for selected destination
        if (isSelected) {
          const pulse = (Math.sin(tick * 2.4) + 1) / 2;
          ctx.beginPath();
          ctx.arc(px, py, badgeR + (6 + pulse * 10) * dpr, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(16, 185, 129, ${0.55 - pulse * 0.4})`;
          ctx.lineWidth = 2.5 * dpr;
          ctx.stroke();
        }

        // Tactile circular medallion backing
        ctx.shadowColor = isSelected
          ? (COUNTRY_ACCENTS[item.country.code]?.glow ?? 'rgba(16, 185, 129, 0.45)')
          : 'rgba(17, 17, 17, 0.15)';
        ctx.shadowBlur = (isSelected ? 20 : 10) * dpr;
        ctx.fillStyle = isSelected ? '#111111' : 'rgba(255, 255, 255, 0.96)';
        ctx.beginPath();
        ctx.arc(px, py, badgeR, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;

        // Crisp border ring
        ctx.strokeStyle = isSelected
          ? '#34D399'
          : item.country.isLocked
            ? 'rgba(148, 163, 184, 0.4)'
            : 'rgba(17, 17, 17, 0.12)';
        ctx.lineWidth = (isSelected ? 2.5 : 1.5) * dpr;
        ctx.stroke();

        // Flag inside medallion
        ctx.font = `${Math.round(badgeR * 1.15)}px "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(getFlag(item.country.code, item.country.flagEmoji), px, py + 1 * dpr);

        // Floating destination label pill
        if (depth > 0.68 && (item.isPrimary || isSelected)) {
          const label = item.country.name;
          ctx.font = `800 ${10.5 * dpr}px system-ui, -apple-system, sans-serif`;
          const tw = ctx.measureText(label).width;
          const pw = tw + 16 * dpr;
          const ph = 20 * dpr;
          const pillY = py + badgeR + 5 * dpr;

          ctx.fillStyle = isSelected ? '#111111' : 'rgba(255, 255, 255, 0.95)';
          ctx.beginPath();
          ctx.roundRect(px - pw / 2, pillY, pw, ph, 10 * dpr);
          ctx.fill();

          ctx.fillStyle = isSelected ? '#FFFFFF' : '#111111';
          ctx.fillText(label, px, pillY + ph / 2 + 0.5 * dpr);
        }

        ctx.restore();
      }

      // 7. Front Half of Tilted Orbital Ring (in front of globe for 3D depth)
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.32);
      ctx.scale(1, 0.34);
      ctx.strokeStyle = 'rgba(139, 92, 246, 0.25)';
      ctx.lineWidth = 1.6 * dpr;
      ctx.beginPath();
      ctx.arc(0, 0, radius * 1.24, 0, Math.PI);
      ctx.stroke();

      // Tiny orbiting dot along front ring
      const orbAngle = (tick * 0.7) % Math.PI;
      const ox = Math.cos(orbAngle) * radius * 1.24;
      const oy = Math.sin(orbAngle) * radius * 1.24;
      ctx.fillStyle = '#111111';
      ctx.beginPath();
      ctx.arc(ox, oy, 4 * dpr, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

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
    const radius = Math.min(rect.width, rect.height) * 0.39;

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
      if (Math.hypot(x - px, y - py) < 36 && p.z > bestZ) {
        best = node.country;
        bestZ = p.z;
      }
    }
    return best;
  };

  const selectedCountry = countries.find((c) => c.code === activeCountryCode) ?? countries[0];
  const openCount = countries.filter((c) => !c.isLocked).length;

  return (
    <div className="grid items-center gap-8 lg:grid-cols-12">
      {/* Left Side: Editorial Title + Boarding Pass Banner + Interactive Country Passport Grid */}
      <div className="lg:col-span-6">
        <div className="inline-flex items-center gap-2 rounded-full border border-black/[0.08] bg-white px-3.5 py-1.5 text-[11px] font-extrabold text-[#111111] shadow-2xs">
          <span className="flex h-2 w-2 rounded-full bg-emerald-500" />
          <Globe2 className="h-3.5 w-3.5 text-violet-600" />
          <span>{openCount} Live Destination{openCount === 1 ? '' : 's'} Open</span>
        </div>

        <h1 className="mt-4 text-4xl font-black leading-[1.06] tracking-tight text-[#111111] sm:text-5xl">
          Choose Your Study
          <br />
          <span className="bg-gradient-to-r from-violet-600 via-pink-500 to-amber-500 bg-clip-text text-transparent">
            Destination World.
          </span>
        </h1>

        <p className="mt-3.5 max-w-lg text-sm leading-relaxed text-neutral-500 sm:text-base">
          Spin the interactive 3D globe or pick a country passport below to explore JLPT,
          JFT-Basic, and SSW skill-test tracks tailored to your destination.
        </p>

        {/* Active Destination Boarding-Pass Summary */}
        {selectedCountry && (
          <div className="sw-iridescent-card mt-5 flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-white/80 p-4 shadow-sm">
            <div className="flex min-w-0 items-center gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-2xl shadow-xs">
                {getFlag(selectedCountry.code, selectedCountry.flagEmoji)}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[10px] font-black tracking-wider text-neutral-600 uppercase">
                  <Plane className="h-3 w-3 text-violet-600" />
                  <span>Active Destination</span>
                </div>
                <p className="truncate text-sm font-black text-[#111111]">
                  {selectedCountry.name} ·{' '}
                  <span className="font-bold text-neutral-600">{selectedCountry.nativeName}</span>
                </p>
                <p className="truncate text-[11px] font-semibold text-neutral-600">
                  {selectedCountry.publishedCount > 0
                    ? `${selectedCountry.publishedCount} Published Course Track(s) Ready`
                    : selectedCountry.tagline}
                </p>
              </div>
            </div>

            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#111111] px-4 py-1.5 text-xs font-extrabold text-white shadow-xs">
              <span
                className={`h-2 w-2 rounded-full ${
                  selectedCountry.isLocked ? 'bg-amber-400' : 'bg-emerald-400'
                }`}
              />
              {selectedCountry.isLocked ? 'Locked' : 'Open'}
            </span>
          </div>
        )}

        {/* Creative Interactive Country Passport Cards Grid */}
        <div className="mt-5">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="text-[11px] font-extrabold tracking-wider text-neutral-400 uppercase">
              Select Country Passport
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-neutral-500">
              <Sparkles className="h-3 w-3 text-violet-500" />
              Hover or tap to focus globe
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {countries.map((country) => {
              const isSelected = country.code === activeCountryCode;
              const isOpen = !country.isLocked;
              return (
                <button
                  key={country.code}
                  type="button"
                  disabled={!isOpen}
                  onMouseEnter={() => {
                    if (isOpen) {
                      setHoveredCode(country.code);
                      focusCountry(country.code);
                    }
                  }}
                  onMouseLeave={() => setHoveredCode(null)}
                  onClick={() => {
                    if (!isOpen) return;
                    focusCountry(country.code);
                    onSelectCountry(country.code);
                  }}
                  className={`group relative flex flex-col justify-between rounded-[20px] border p-3.5 text-left transition-all duration-200 ${
                    isSelected
                      ? 'border-[#111111] bg-[#111111] text-white shadow-[0_12px_28px_rgba(17,17,17,0.18)] -translate-y-0.5'
                      : isOpen
                        ? 'border-black/[0.07] bg-white text-[#111111] shadow-2xs hover:-translate-y-0.5 hover:border-black/20 hover:shadow-md'
                        : 'cursor-not-allowed border-black/[0.04] bg-white/60 text-neutral-400 opacity-75'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F4F4F7] text-xl transition group-hover:scale-110">
                      {getFlag(country.code, country.flagEmoji)}
                    </span>
                    <div className="flex items-center gap-1">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-black tracking-wider ${
                          isSelected
                            ? 'bg-white/15 text-white'
                            : isOpen
                              ? 'bg-[#F4F4F7] text-neutral-700'
                              : 'bg-neutral-100 text-neutral-400'
                        }`}
                      >
                        {country.code}
                      </span>
                      {!isOpen && <Lock className="h-3 w-3 text-neutral-400" />}
                    </div>
                  </div>

                  <div className="mt-3">
                    <p
                      className={`truncate text-xs font-black ${
                        isSelected
                          ? 'text-white'
                          : isOpen
                            ? 'text-[#111111]'
                            : 'text-neutral-500'
                      }`}
                    >
                      {country.name}
                    </p>
                    <p
                      className={`mt-0.5 truncate text-[10px] font-semibold ${
                        isSelected ? 'text-white/70' : 'text-neutral-400'
                      }`}
                    >
                      {isOpen
                        ? country.publishedCount > 0
                          ? `${country.publishedCount} track${country.publishedCount === 1 ? '' : 's'} live`
                          : country.nativeName
                        : 'Coming soon'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right Side: Interactive 3D Glassy Orbital Flight-Globe — desktop */}
      {showGlobe && (
        <div className="relative hidden flex-col items-center justify-center lg:col-span-6 lg:flex">
          <div className="relative flex w-full max-w-[600px] flex-col items-center">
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
                  rotRef.current.x = Math.max(-0.82, Math.min(0.82, rotRef.current.x + dy * 0.007));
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
              className={`h-[440px] w-full touch-none xl:h-[500px] ${
                hoveredCode ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'
              }`}
            />

            {/* Floating Globe Interaction Hint Pill */}
            <div className="inline-flex items-center gap-2 rounded-full border border-black/[0.06] bg-white/90 px-4 py-1.5 text-[11px] font-bold text-neutral-600 shadow-sm backdrop-blur-md">
              <Compass className="h-3.5 w-3.5 text-violet-600" />
              <span>Drag to spin the 3D globe · Click any glowing destination pin</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
