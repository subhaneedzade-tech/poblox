import type { GameBlueprint, GameTheme } from '../types/game';

interface GameThumbnailProps {
  theme: GameTheme;
  blueprint: GameBlueprint;
  className?: string;
}

const THEME_BG: Record<GameTheme, [string, string, string]> = {
  neon_city: ['#090f24', '#172554', '#0ea5e9'],
  cosmic: ['#09061a', '#2e1065', '#a855f7'],
  emerald_island: ['#0f2942', '#0369a1', '#22c55e'],
  volcano: ['#1c0909', '#7c2d12', '#f97316'],
  arctic: ['#0f172a', '#1e3a5f', '#7dd3fc'],
};

export function GameThumbnail({
  theme,
  blueprint,
  className = '',
}: GameThumbnailProps) {
  const [c1, c2, accent] = THEME_BG[theme] || THEME_BG.neon_city;
  const platColor = blueprint.platforms[0]?.color || accent;
  const secondColor = blueprint.platforms[1]?.color || accent;
  const crystalColor = blueprint.collectibles[0]?.color || '#22c55e';

  return (
    <div
      className={`relative overflow-hidden select-none ${className}`}
      style={{
        background: `linear-gradient(155deg, ${c1} 0%, ${c2} 65%, ${c1} 100%)`,
      }}
    >
      <svg
        viewBox="0 0 400 225"
        className="w-full h-full block"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`glow-${theme}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={accent} stopOpacity="0.35" />
            <stop offset="100%" stopColor={accent} stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Subtle horizon grid */}
        <circle cx="310" cy="65" r="95" fill={`url(#glow-${theme})`} />
        <line
          x1="0"
          y1="175"
          x2="400"
          y2="175"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth="1"
        />

        {/* Isometric Stud Platforms */}
        <g transform="translate(55, 128)">
          <rect
            x="0"
            y="14"
            width="92"
            height="24"
            rx="4"
            fill={platColor}
            opacity="0.85"
          />
          <rect x="0" y="6" width="92" height="14" rx="4" fill={platColor} />
          <circle cx="18" cy="11" r="4" fill="rgba(255,255,255,0.35)" />
          <circle cx="38" cy="11" r="4" fill="rgba(255,255,255,0.35)" />
          <circle cx="58" cy="11" r="4" fill="rgba(255,255,255,0.35)" />
          <circle cx="78" cy="11" r="4" fill="rgba(255,255,255,0.35)" />
        </g>

        <g transform="translate(168, 96)">
          <rect
            x="0"
            y="12"
            width="78"
            height="22"
            rx="4"
            fill={secondColor}
            opacity="0.85"
          />
          <rect x="0" y="5" width="78" height="12" rx="4" fill={secondColor} />
          <circle cx="16" cy="10" r="3.5" fill="rgba(255,255,255,0.35)" />
          <circle cx="39" cy="10" r="3.5" fill="rgba(255,255,255,0.35)" />
          <circle cx="62" cy="10" r="3.5" fill="rgba(255,255,255,0.35)" />
        </g>

        <g transform="translate(268, 66)">
          <rect
            x="0"
            y="12"
            width="76"
            height="20"
            rx="4"
            fill={platColor}
            opacity="0.85"
          />
          <rect x="0" y="5" width="76" height="12" rx="4" fill={platColor} />
        </g>

        {/* Floating Crystal Collectible */}
        <polygon
          points="207,58 218,74 207,90 196,74"
          fill={crystalColor}
          stroke="rgba(255,255,255,0.75)"
          strokeWidth="1.5"
        />

        {/* Mini Blocky Character Silhouette */}
        <g transform="translate(86, 86)">
          <rect x="4" y="0" width="16" height="15" rx="2" fill="#f8d29d" />
          <rect x="2" y="16" width="20" height="20" rx="2" fill={accent} />
          <rect x="4" y="36" width="7" height="12" rx="1" fill="#1e293b" />
          <rect x="13" y="36" width="7" height="12" rx="1" fill="#1e293b" />
        </g>
      </svg>
    </div>
  );
}
