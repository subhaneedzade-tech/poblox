import { useId } from 'react';
import { DEFAULT_NOOB_AVATAR } from '../engine/robloxCharacter';
import type { AvatarConfig } from '../types/game';

interface NoobPortraitProps {
  config?: AvatarConfig;
  sizeClass?: string;
}

/**
 * 5-sided pentagon (5-bucaq) Roblox-style profile avatar frame.
 */
export function NoobPortrait({
  config = DEFAULT_NOOB_AVATAR,
  sizeClass = 'w-12 h-12',
}: NoobPortraitProps) {
  const clipId = useId();
  const skin = config.skinColor || '#facc15';
  const torso = config.torsoColor || '#2563eb';
  const pants = config.pantsColor || '#22c55e';
  const head = config.headStyle || 'noob';

  return (
    <div
      className={`${sizeClass} shrink-0 flex items-center justify-center`}
    >
      <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
        <defs>
          <clipPath id={clipId}>
            <polygon points="32,2 61,23 50,59 14,59 3,23" />
          </clipPath>
        </defs>

        {/* Pentagon clipped avatar body */}
        <g clipPath={`url(#${clipId})`}>
          <rect width="64" height="64" fill="#23262E" />

          {/* Legs */}
          <rect x="21" y="48" width="9" height="14" rx="1" fill={pants} />
          <rect x="34" y="48" width="9" height="14" rx="1" fill={pants} />

          {/* Arms */}
          <rect
            x="10"
            y="30"
            width="9"
            height="19"
            rx="2"
            fill={head === 'noob' ? skin : torso}
          />
          <rect
            x="45"
            y="30"
            width="9"
            height="19"
            rx="2"
            fill={head === 'noob' ? skin : torso}
          />

          {/* Torso */}
          <rect x="20" y="30" width="24" height="19" rx="2" fill={torso} />

          {/* Head */}
          <rect x="22" y="12" width="20" height="17" rx="3" fill={skin} />

          {/* Headgear variants */}
          {head === 'kepka' && (
            <>
              <rect x="21" y="9" width="22" height="6" rx="2" fill={torso} />
              <rect x="23" y="13" width="22" height="3" rx="1" fill="#111827" />
            </>
          )}
          {head === 'ninja_band' && (
            <rect x="21" y="13" width="22" height="4" fill={torso} />
          )}
          {head === 'explorer_hat' && (
            <>
              <rect x="16" y="11" width="32" height="3" rx="1" fill="#b45309" />
              <rect x="22" y="7" width="20" height="5" rx="1" fill="#b45309" />
            </>
          )}
          {head === 'crown' && (
            <polygon
              points="22,12 25,6 30,10 32,5 34,10 39,6 42,12"
              fill="#facc15"
            />
          )}
          {head === 'headset' && (
            <>
              <path
                d="M20 20 V14 C20 8 44 8 44 14 V20"
                fill="none"
                stroke="#111827"
                strokeWidth="3"
              />
              <rect x="18" y="16" width="4" height="7" rx="1" fill="#38bdf8" />
              <rect x="42" y="16" width="4" height="7" rx="1" fill="#38bdf8" />
            </>
          )}
          {head === 'space_helmet' && (
            <rect
              x="20"
              y="10"
              width="24"
              height="19"
              rx="5"
              fill="none"
              stroke="#e2e8f0"
              strokeWidth="2.5"
            />
          )}

          {/* Face */}
          {head === 'robot_visor' ? (
            <rect x="25" y="18" width="14" height="4" rx="1" fill="#38bdf8" />
          ) : (
            <>
              <circle cx="28" cy="19" r="1.6" fill="#111827" />
              <circle cx="36" cy="19" r="1.6" fill="#111827" />
              <path
                d="M27 23 Q32 26 37 23"
                fill="none"
                stroke="#111827"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </>
          )}
        </g>

        {/* Crisp 5-sided pentagon border */}
        <polygon
          points="32,2 61,23 50,59 14,59 3,23"
          fill="none"
          stroke="rgba(255,255,255,0.28)"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
