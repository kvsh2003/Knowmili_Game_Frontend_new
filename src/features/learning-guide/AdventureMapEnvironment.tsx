import { memo } from 'react';

export type AdventureWorldTheme = 'sakura' | 'lagoon' | 'twilight';

export const WORLD_THEME_CONFIG: Record<
  AdventureWorldTheme,
  {
    label: string;
    emoji: string;
    skyGradient: string;
    hillBack: string;
    hillMid: string;
    hillFront: string;
    waterTop: string;
    waterBottom: string;
    roadBase: string;
    roadStripe: string;
    roadShadow: string;
    ribbonBg: string;
    ribbonBorder: string;
    textDark: boolean;
    petalColor: string;
  }
> = {
  sakura: {
    label: 'Sakura Meadow',
    emoji: '🌸',
    skyGradient: 'linear-gradient(180deg, #FFF7C2 0%, #FDF2B8 24%, #E8F9D4 56%, #D7F5F0 82%, #FFEAF2 100%)',
    hillBack: '#F5E49C',
    hillMid: '#D8F1A0',
    hillFront: '#BCE88A',
    waterTop: '#C9F4F0',
    waterBottom: '#A6E6E8',
    roadBase: '#FFFFFF',
    roadStripe: '#F472B6',
    roadShadow: 'rgba(190, 24, 93, 0.22)',
    ribbonBg: 'linear-gradient(135deg, #38BDF8 0%, #2563EB 100%)',
    ribbonBorder: '#1D4ED8',
    textDark: true,
    petalColor: '#F9A8D4',
  },
  lagoon: {
    label: 'Golden Lagoon',
    emoji: '🏝️',
    skyGradient: 'linear-gradient(180deg, #FFF3B0 0%, #FFE4A1 28%, #D4F7F6 60%, #B8EEFA 100%)',
    hillBack: '#FAD689',
    hillMid: '#FCD34D',
    hillFront: '#A7F3D0',
    waterTop: '#99F6E4',
    waterBottom: '#67E8F9',
    roadBase: '#FFFFFF',
    roadStripe: '#FB7185',
    roadShadow: 'rgba(225, 29, 72, 0.22)',
    ribbonBg: 'linear-gradient(135deg, #F59E0B 0%, #EA580C 100%)',
    ribbonBorder: '#C2410C',
    textDark: true,
    petalColor: '#FDE68A',
  },
  twilight: {
    label: 'Lantern Shrine',
    emoji: '🏮',
    skyGradient: 'linear-gradient(180deg, #1E1B4B 0%, #312E81 30%, #4C1D95 62%, #6D28D9 100%)',
    hillBack: '#3730A3',
    hillMid: '#4338CA',
    hillFront: '#5B21B6',
    waterTop: '#3B2F7F',
    waterBottom: '#2E1F63',
    roadBase: '#FDE68A',
    roadStripe: '#EC4899',
    roadShadow: 'rgba(15, 23, 42, 0.45)',
    ribbonBg: 'linear-gradient(135deg, #EC4899 0%, #8B5CF6 100%)',
    ribbonBorder: '#6D28D9',
    textDark: false,
    petalColor: '#FDE047',
  },
};

const PETAL_SEEDS = [
  { left: '7%', delay: '0s', dur: '10.5s', size: 12 },
  { left: '19%', delay: '2.4s', dur: '12.5s', size: 10 },
  { left: '34%', delay: '4.1s', dur: '9.8s', size: 13 },
  { left: '51%', delay: '1.2s', dur: '11.4s', size: 11 },
  { left: '68%', delay: '5.5s', dur: '13.2s', size: 12 },
  { left: '82%', delay: '3.0s', dur: '10.2s', size: 10 },
  { left: '91%', delay: '6.8s', dur: '11.8s', size: 13 },
];

export const AdventureMapEnvironment = memo(function AdventureMapEnvironment({
  theme,
}: {
  theme: AdventureWorldTheme;
}) {
  const cfg = WORLD_THEME_CONFIG[theme];
  const isDark = !cfg.textDark;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{ background: cfg.skyGradient }}
    >
      {/* Side decorative storybook borders (like Image 2 crimson-gold scroll edges) */}
      <div className="absolute inset-y-0 left-0 w-2.5 bg-gradient-to-r from-rose-500/35 via-amber-300/20 to-transparent" />
      <div className="absolute inset-y-0 right-0 w-2.5 bg-gradient-to-l from-rose-500/35 via-amber-300/20 to-transparent" />

      {/* SLOW PARALLAX LAYER: Distant Sky, Sun/Moon, Mount Fuji, Drifting Clouds */}
      <div className="adv-parallax-slow absolute inset-0">
        {/* Sunburst or Crescent Moon + Stars */}
        <svg className="absolute top-2 right-6 h-36 w-36 opacity-85" viewBox="0 0 140 140">
          {isDark ? (
            <>
              <circle cx="88" cy="48" r="26" fill="#FEF08A" />
              <circle cx="98" cy="42" r="22" fill="#1E1B4B" />
              <circle cx="24" cy="28" r="2.2" fill="#FDE68A" />
              <circle cx="48" cy="18" r="1.8" fill="#FFFFFF" />
              <circle cx="122" cy="84" r="2.4" fill="#FDE68A" />
              <circle cx="32" cy="76" r="1.6" fill="#C4B5FD" />
            </>
          ) : (
            <>
              <circle cx="84" cy="52" r="38" fill="#FDE047" opacity="0.24" />
              <circle cx="84" cy="52" r="24" fill="#FACC15" opacity="0.45" />
              <circle cx="84" cy="52" r="16" fill="#FEF08A" />
            </>
          )}
        </svg>

        {/* Distant Mt. Fuji + Rolling Pastel Hills */}
        <svg
          className="absolute top-20 left-0 w-full opacity-90"
          viewBox="0 0 800 260"
          preserveAspectRatio="none"
        >
          {/* Distant Mount Fuji */}
          <path d="M510 190 L615 58 L720 190 Z" fill={isDark ? '#4338CA' : '#C4B5FD'} opacity="0.65" />
          <path
            d="M582 100 L615 58 L648 100 L632 108 L615 96 L598 108 Z"
            fill="#FFFFFF"
            opacity="0.92"
          />
          {/* Rolling Background Hills */}
          <path
            d="M0 175 Q140 115 290 165 T610 155 T800 170 L800 260 L0 260 Z"
            fill={cfg.hillBack}
            opacity="0.65"
          />
          <path
            d="M0 205 Q190 150 390 195 T800 185 L800 260 L0 260 Z"
            fill={cfg.hillMid}
            opacity="0.55"
          />
        </svg>

        {/* Drifting Fluffy Clouds */}
        <svg className="adv-cloud-a absolute top-10 left-[8%] h-14 w-32 opacity-85" viewBox="0 0 130 56">
          <g fill={isDark ? '#6366F1' : '#FFFFFF'} opacity={isDark ? '0.35' : '0.92'}>
            <circle cx="38" cy="34" r="16" />
            <circle cx="62" cy="24" r="21" />
            <circle cx="88" cy="34" r="15" />
            <rect x="34" y="32" width="56" height="18" rx="9" />
          </g>
        </svg>
        <svg className="adv-cloud-b absolute top-28 right-[14%] h-12 w-28 opacity-80" viewBox="0 0 120 50">
          <g fill={isDark ? '#818CF8' : '#FFFFFF'} opacity={isDark ? '0.28' : '0.88'}>
            <circle cx="32" cy="30" r="14" />
            <circle cx="56" cy="22" r="18" />
            <circle cx="78" cy="30" r="13" />
            <rect x="30" y="28" width="50" height="16" rx="8" />
          </g>
        </svg>
      </div>

      {/* MID PARALLAX LAYER: Spinning Waterwheel Mill, Torii Gate, Sakura Trees, Lagoon Ripples */}
      <div className="adv-parallax-mid absolute inset-0">
        {/* Candy-Crush-Inspired Waterwheel Cottage Mill (Top Right) */}
        <svg
          className="absolute top-[190px] right-4 h-36 w-44 opacity-95 sm:right-8"
          viewBox="0 0 180 150"
        >
          {/* Pastel hill mound */}
          <ellipse cx="95" cy="130" rx="76" ry="20" fill={cfg.hillFront} />
          {/* Purple/pink distant twin peaks */}
          <path d="M18 122 L42 74 L68 122 Z" fill={isDark ? '#7C3AED' : '#D946EF'} opacity="0.5" />
          <path d="M46 122 L66 86 L86 122 Z" fill={isDark ? '#A855F7' : '#F472B6'} opacity="0.6" />
          {/* Warm wooden cottage */}
          <rect x="66" y="74" width="54" height="46" rx="6" fill="#FDE68A" stroke="#D97706" strokeWidth="2.5" />
          <path d="M58 78 L93 48 L128 78 Z" fill="#FB923C" stroke="#C2410C" strokeWidth="2.5" strokeLinejoin="round" />
          <rect x="85" y="92" width="16" height="28" rx="4" fill="#92400E" />
          <circle cx="109" cy="94" r="5" fill="#7DD3FC" stroke="#0369A1" strokeWidth="2" />
          {/* Spinning Waterwheel */}
          <g className="adv-waterwheel" transform="translate(128, 102)">
            <circle cx="0" cy="0" r="22" fill="none" stroke="#1D4ED8" strokeWidth="5" />
            <circle cx="0" cy="0" r="15" fill="none" stroke="#60A5FA" strokeWidth="2.5" />
            <line x1="-22" y1="0" x2="22" y2="0" stroke="#1E40AF" strokeWidth="3.5" />
            <line x1="0" y1="-22" x2="0" y2="22" stroke="#1E40AF" strokeWidth="3.5" />
            <line x1="-15" y1="-15" x2="15" y2="15" stroke="#2563EB" strokeWidth="3" />
            <line x1="15" y1="-15" x2="-15" y2="15" stroke="#2563EB" strokeWidth="3" />
            <circle cx="0" cy="0" r="5.5" fill="#FACC15" stroke="#92400E" strokeWidth="2" />
          </g>
        </svg>

        {/* Traditional Japanese Red Torii Gate & Sakura Tree (Mid Left) */}
        <svg
          className="absolute top-[330px] left-3 h-40 w-36 opacity-95 sm:left-7"
          viewBox="0 0 150 160"
        >
          <ellipse cx="75" cy="144" rx="64" ry="15" fill={cfg.hillFront} />
          {/* Torii Gate */}
          <rect x="44" y="54" width="10" height="86" rx="3" fill="#EF4444" />
          <rect x="96" y="54" width="10" height="86" rx="3" fill="#EF4444" />
          <path d="M26 48 Q75 34 124 48 L120 58 Q75 47 30 58 Z" fill="#DC2626" />
          <rect x="36" y="68" width="78" height="8" rx="3" fill="#EF4444" />
          <rect x="70" y="50" width="10" height="20" rx="2" fill="#111827" />
          {/* Blooming Sakura Tree beside gate */}
          <path d="M26 140 Q30 112 22 92" stroke="#78350F" strokeWidth="6" strokeLinecap="round" fill="none" />
          <circle cx="22" cy="82" r="18" fill="#F9A8D4" />
          <circle cx="36" cy="88" r="14" fill="#FBCFE8" />
          <circle cx="14" cy="92" r="13" fill="#F472B6" />
          {/* Gently swaying glowing lantern */}
          <g className="adv-sway">
            <line x1="75" y1="76" x2="75" y2="88" stroke="#78350F" strokeWidth="2" />
            <ellipse cx="75" cy="97" rx="8" ry="10" fill="#FEF08A" stroke="#F59E0B" strokeWidth="2" />
            <rect x="71" y="86" width="8" height="3" rx="1" fill="#92400E" />
            <rect x="71" y="106" width="8" height="3" rx="1" fill="#92400E" />
          </g>
        </svg>

        {/* Shimmering Lagoon Band + Floating Lotus & Bobbing Boat (Middle) */}
        <svg
          className="absolute top-[590px] left-0 h-56 w-full opacity-85"
          viewBox="0 0 800 220"
          preserveAspectRatio="none"
        >
          <path
            d="M0 40 Q200 10 400 42 T800 32 L800 185 Q600 212 400 180 T0 192 Z"
            fill={cfg.waterTop}
            opacity="0.7"
          />
          <ellipse cx="170" cy="92" rx="44" ry="8" fill="#FFFFFF" opacity="0.45" />
          <ellipse cx="620" cy="130" rx="58" ry="10" fill="#FFFFFF" opacity="0.4" />
          <ellipse cx="390" cy="158" rx="40" ry="7" fill="#FFFFFF" opacity="0.35" />
        </svg>

        {/* Bobbing Origami Boat & Pink Lotus Island (Right Mid) */}
        <svg
          className="adv-bob absolute top-[630px] right-5 h-28 w-36 opacity-95 sm:right-10"
          viewBox="0 0 150 110"
        >
          <ellipse cx="75" cy="86" rx="52" ry="14" fill="#FFFFFF" opacity="0.38" />
          {/* Cute floating pink blossom raft */}
          <path d="M35 72 L115 72 L100 88 L50 88 Z" fill="#FB7185" stroke="#BE123C" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M75 26 L75 72 L104 72 Z" fill="#FFFFFF" stroke="#F43F5E" strokeWidth="2" />
          <path d="M75 34 L75 72 L48 72 Z" fill="#FDE68A" stroke="#D97706" strokeWidth="2" />
          <circle cx="28" cy="82" r="10" fill="#86EFAC" />
          <circle cx="28" cy="80" r="5" fill="#F472B6" />
        </svg>

        {/* 5-Tier Pagoda Shrine Silhouette (Lower Left) */}
        <svg
          className="adv-bob-slow absolute bottom-24 left-4 h-44 w-36 opacity-90 sm:left-8"
          viewBox="0 0 150 180"
        >
          <ellipse cx="75" cy="164" rx="60" ry="14" fill={cfg.hillFront} />
          <rect x="60" y="128" width="30" height="32" fill={isDark ? '#FDE68A' : '#FFFBEB'} stroke="#B45309" strokeWidth="2" />
          <path d="M36 130 L75 112 L114 130 Z" fill="#F43F5E" />
          <rect x="63" y="96" width="24" height="18" fill={isDark ? '#FDE68A' : '#FFFBEB'} stroke="#B45309" strokeWidth="2" />
          <path d="M44 98 L75 82 L106 98 Z" fill="#FB7185" />
          <rect x="66" y="68" width="18" height="16" fill={isDark ? '#FDE68A' : '#FFFBEB'} stroke="#B45309" strokeWidth="2" />
          <path d="M50 70 L75 55 L100 70 Z" fill="#F43F5E" />
          <line x1="75" y1="36" x2="75" y2="56" stroke="#F59E0B" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="75" cy="34" r="4" fill="#FACC15" />
        </svg>

        {/* Cute Tea Stand / Ramen Cart (Lower Right — nod to Image 2 lemonade stand!) */}
        <svg
          className="absolute right-4 bottom-16 h-32 w-36 opacity-95 sm:right-8"
          viewBox="0 0 140 120"
        >
          <ellipse cx="70" cy="106" rx="54" ry="12" fill={cfg.hillFront} />
          <rect x="42" y="68" width="56" height="34" rx="5" fill="#FDBA74" stroke="#C2410C" strokeWidth="2.5" />
          <line x1="46" y1="44" x2="46" y2="68" stroke="#9A3412" strokeWidth="3.5" />
          <line x1="94" y1="44" x2="94" y2="68" stroke="#9A3412" strokeWidth="3.5" />
          {/* Striped awning */}
          <path d="M32 46 L108 46 L102 32 L38 32 Z" fill="#F43F5E" stroke="#BE123C" strokeWidth="2" />
          <rect x="48" y="33" width="12" height="13" fill="#FFFFFF" />
          <rect x="74" y="33" width="12" height="13" fill="#FFFFFF" />
          {/* Matcha cups */}
          <rect x="54" y="56" width="10" height="12" rx="2" fill="#86EFAC" stroke="#15803D" strokeWidth="1.5" />
          <rect x="72" y="56" width="10" height="12" rx="2" fill="#FDE047" stroke="#A16207" strokeWidth="1.5" />
        </svg>
      </div>

      {/* NEAR PARALLAX LAYER: Falling Cherry Blossom Petals / Fireflies */}
      <div className="adv-parallax-near absolute inset-0 overflow-hidden">
        {PETAL_SEEDS.map((p, idx) => (
          <svg
            key={idx}
            className="adv-petal absolute -top-6"
            style={
              {
                left: p.left,
                width: p.size,
                height: p.size,
                '--petal-dur': p.dur,
                '--petal-delay': p.delay,
              } as React.CSSProperties
            }
            viewBox="0 0 16 16"
          >
            {isDark ? (
              <circle cx="8" cy="8" r="5" fill={cfg.petalColor} opacity="0.85" />
            ) : (
              <path
                d="M8 1 C12 3 14 8 8 15 C2 8 4 3 8 1 Z"
                fill={cfg.petalColor}
                stroke="#FFFFFF"
                strokeWidth="0.8"
              />
            )}
          </svg>
        ))}
      </div>
    </div>
  );
});
