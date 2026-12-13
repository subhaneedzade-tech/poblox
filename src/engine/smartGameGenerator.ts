import type {
  CollectibleSpec,
  DecorationSpec,
  GameBlueprint,
  GameCategory,
  GameTheme,
  HazardSpec,
  PlatformSpec,
} from '../types/game';

export interface GenerationResult {
  blueprint: GameBlueprint;
  source: 'gemini' | 'local';
  summary: string;
}

const COLOR_MAP: Array<[RegExp, string]> = [
  [/qırmızı|qirmizi|al|lava/i, '#ef4444'],
  [/yaşıl|yasil|zümrüd/i, '#22c55e'],
  [/mavi|göy|goy|okean|su/i, '#3b82f6'],
  [/sarı|sari|qızıl|qizil/i, '#f59e0b'],
  [/bənövşəyi|benovseyi|mor|kosm/i, '#8b5cf6'],
  [/narıncı|narinci|alov/i, '#f97316'],
  [/çəhrayı|cehrayi|neon/i, '#ec4899'],
  [/buz|ağ|ag|qar/i, '#cbd5e1'],
];

function detectColor(text: string, fallback: string): string {
  for (const [regex, hex] of COLOR_MAP) {
    if (regex.test(text)) return hex;
  }
  return fallback;
}

function detectCollectibleColor(text: string): string {
  // Check specifically around crystal/coin words
  const sentences = text.split(/,|və|üzərindən|üstündən/i);
  for (const part of sentences) {
    if (/kristal|sikkə|sikke|qızıl|qizil|ulduz|topla|yığ|yig/i.test(part)) {
      const c = detectColor(part, '');
      if (c) return c;
    }
  }
  if (/yaşıl|yasil/i.test(text) && !/yaşıl platforma/i.test(text)) {
    return '#22c55e';
  }
  if (/qızıl|qizil|sikkə|sikke|sarı/i.test(text)) return '#f59e0b';
  return '#22c55e';
}

function detectPlatformColor(text: string): string {
  const sentences = text.split(/,|və|tullanıb|yığ/i);
  for (const part of sentences) {
    if (/platforma|blok|yol|körpü|ada|daş/i.test(part)) {
      const c = detectColor(part, '');
      if (c) return c;
    }
  }
  return detectColor(text, '#ef4444');
}

export function generateLocalGameBlueprint(
  prompt: string,
  previous?: GameBlueprint
): GameBlueprint {
  const lower = prompt.toLowerCase();

  // If user is asking to tweak an existing blueprint
  if (
    previous &&
    /sürət|suret|əlavə|elave|çətin|cetin|asan|maneə|manee|can|rəng|reng/i.test(
      lower
    ) &&
    !/yeni|sıfırdan|sifirdan|düzəlt|duzelt|yarat|qur/i.test(lower)
  ) {
    const updated: GameBlueprint = JSON.parse(JSON.stringify(previous));
    if (/daha sürətli|sürəti artır|sureti artir/i.test(lower)) {
      updated.playerConfig.speed = Math.min(16, updated.playerConfig.speed + 2.2);
    }
    if (/yavaş|yavas|asan/i.test(lower)) {
      updated.playerConfig.speed = Math.max(7.5, updated.playerConfig.speed - 1.5);
    }
    if (/hündür|hundur|çox tullan/i.test(lower)) {
      updated.playerConfig.jumpForce = Math.min(20, updated.playerConfig.jumpForce + 2);
    }
    if (/1 can|düşəndə uduz|dusende uduz/i.test(lower)) {
      updated.playerConfig.maxLives = 1;
    }
    if (/maneə|manee|fırlanan|firlanan|lazer/i.test(lower)) {
      const midPlat =
        updated.platforms[Math.floor(updated.platforms.length / 2)] ??
        updated.platforms[0];
      updated.hazards.push({
        id: `hz-add-${Date.now()}`,
        position: [
          midPlat.position[0],
          midPlat.position[1] + midPlat.size[1] / 2 + 0.65,
          midPlat.position[2],
        ],
        size: [4.6, 0.5, 0.5],
        kind: 'spinner',
        color: '#ef4444',
        spinSpeed: 2.3,
      });
    }
    if (/kristal|sikkə|sikke|ulduz/i.test(lower)) {
      const lastPlat = updated.platforms[updated.platforms.length - 1];
      updated.collectibles.push({
        id: `col-add-${Date.now()}`,
        position: [
          lastPlat.position[0] + 1.2,
          lastPlat.position[1] + 2.0,
          lastPlat.position[2],
        ],
        kind: 'crystal',
        color: detectCollectibleColor(lower),
        points: 35,
      });
    }
    updated.aiSummary = `Oyun yeniləndi: "${prompt.trim()}" əmri tətbiq olundu.`;
    return updated;
  }

  // Detect theme
  let theme: GameTheme = 'neon_city';
  if (/kosm|ulduz|qalaktik|planet|fəza/i.test(lower)) theme = 'cosmic';
  else if (/vulkan|lava|od|alov|cəhənnəm/i.test(lower)) theme = 'volcano';
  else if (/buz|qar|qış|qis|arktik/i.test(lower)) theme = 'arctic';
  else if (/ada|meşə|mese|yaşıl|yasil|təbiət/i.test(lower))
    theme = 'emerald_island';

  // Detect category
  let category: GameCategory = 'Parkur';
  if (/qaç|qac|sürət|suret|yol/i.test(lower)) category = 'Qaçış';
  else if (/arena|döyüş|meydan/i.test(lower)) category = 'Arena';
  else if (/topla|yığ|yig/i.test(lower) && !/parkur|tullan/i.test(lower))
    category = 'Toplama';

  const platformColor = detectPlatformColor(lower);
  const collectibleColor = detectCollectibleColor(lower);
  const collectibleKind: CollectibleSpec['kind'] = /sikkə|sikke|qızıl|qizil/i.test(
    lower
  )
    ? 'coin'
    : /ulduz/i.test(lower)
      ? 'star'
      : 'crystal';

  const instantLoseOnFall =
    /sərhəddən düşəndə uduz|serhedden dusende uduz|düşəndə uduz|1 can/i.test(
      lower
    );

  const winByPortal = /portal|finiş|finis|sona çat|sona cat/i.test(lower);

  const platforms: PlatformSpec[] = [];
  const collectibles: CollectibleSpec[] = [];
  const hazards: HazardSpec[] = [];
  const bouncePads: GameBlueprint['bouncePads'] = [];
  const decorations: DecorationSpec[] = [];

  const platStyle: PlatformSpec['style'] =
    theme === 'cosmic' || theme === 'neon_city'
      ? 'neon'
      : theme === 'arctic'
        ? 'ice'
        : 'stud';

  if (category === 'Arena' || category === 'Toplama') {
    // Island / Arena layout
    platforms.push(
      {
        id: 'p-base',
        position: [0, 0, 0],
        size: [20, 1.6, 20],
        color: platformColor,
        style: 'stud',
      },
      {
        id: 'p-top-n',
        position: [0, 2.4, -12],
        size: [8, 1.3, 5.5],
        color: platformColor,
        style: platStyle,
      },
      {
        id: 'p-top-e',
        position: [12.5, 2.0, 0],
        size: [5.5, 1.3, 8],
        color: platformColor,
        style: platStyle,
      },
      {
        id: 'p-top-w',
        position: [-12.5, 2.0, 0],
        size: [5.5, 1.3, 8],
        color: platformColor,
        style: platStyle,
      }
    );

    const pts: Array<[number, number, number]> = [
      [-6.5, 2.2, 6.5],
      [6.5, 2.2, 6.5],
      [-6.5, 2.2, -6.5],
      [6.5, 2.2, -6.5],
      [0, 4.2, -12],
      [12.5, 3.8, 0],
      [-12.5, 3.8, 0],
    ];
    pts.forEach((pos, idx) => {
      collectibles.push({
        id: `c-${idx}`,
        position: pos,
        kind: collectibleKind,
        color: collectibleColor,
        points: 30,
      });
    });

    bouncePads.push(
      {
        id: 'bp-n',
        position: [0, 1.0, -7.8],
        size: [2.2, 0.45, 2.2],
        boost: 18,
        color: '#f59e0b',
      },
      {
        id: 'bp-e',
        position: [7.8, 1.0, 0],
        size: [2.2, 0.45, 2.2],
        boost: 17,
        color: '#f59e0b',
      }
    );

    hazards.push({
      id: 'hz-spin',
      position: [0, 1.6, 0],
      size: [10, 0.5, 0.55],
      kind: 'spinner',
      color: '#ef4444',
      spinSpeed: 1.9,
    });

    decorations.push(
      {
        id: 'dec-1',
        position: [-8.5, 0.8, 8.5],
        kind: theme === 'emerald_island' ? 'tree' : 'crystal_spire',
        color: collectibleColor,
        scale: 1,
      },
      {
        id: 'dec-2',
        position: [8.5, 0.8, 8.5],
        kind: theme === 'emerald_island' ? 'tree' : 'crystal_spire',
        color: collectibleColor,
        scale: 1,
      }
    );
  } else {
    // Parkour / Runner progression path
    platforms.push({
      id: 'p-start',
      position: [0, 0, 0],
      size: [8, 1.5, 8],
      color: platformColor,
      style: 'stud',
    });

    const stepCount = 7;
    let curX = 0;
    let curY = 0;
    let curZ = 0;

    for (let i = 1; i <= stepCount; i++) {
      curZ -= 6.4;
      curY += i % 3 === 0 ? 1.5 : 0.7;
      curX = i % 2 === 1 ? (i === 1 ? 0 : 2.6) : -2.6;
      const isMoving = i === 3 || i === 6;

      platforms.push({
        id: `p-${i}`,
        position: [curX, curY, curZ],
        size: i === stepCount ? [7.5, 1.5, 7.5] : [4.6, 1.2, 4.6],
        color: platformColor,
        style: i % 2 === 0 ? platStyle : 'stud',
        ...(isMoving
          ? {
              moveAxis: 'x' as const,
              moveRange: 2.6,
              moveSpeed: 1.45,
            }
          : {}),
      });

      collectibles.push({
        id: `c-${i}`,
        position: [curX, curY + 1.9, curZ],
        kind: collectibleKind,
        color: collectibleColor,
        points: 25,
      });

      if (i === 2 || i === 5) {
        hazards.push({
          id: `hz-${i}`,
          position: [curX, curY + 1.05, curZ],
          size: [4.0, 0.45, 0.45],
          kind: i === 5 ? 'spinner' : 'laser',
          color: '#fbbf24',
          spinSpeed: 2.0,
          moveAxis: i === 2 ? 'z' : undefined,
          moveRange: i === 2 ? 1.4 : undefined,
          moveSpeed: 2.0,
        });
      }
    }

    bouncePads.push({
      id: 'bp-mid',
      position: [platforms[4].position[0], platforms[4].position[1] + 0.85, platforms[4].position[2] - 1.2],
      size: [2.1, 0.45, 2.1],
      boost: 19.5,
      color: '#38bdf8',
    });

    decorations.push(
      {
        id: 'dec-s1',
        position: [-3, 0.75, -2.5],
        kind: theme === 'emerald_island' ? 'tree' : 'pillar',
        color: collectibleColor,
        scale: 0.9,
      },
      {
        id: 'dec-s2',
        position: [3, 0.75, -2.5],
        kind: theme === 'emerald_island' ? 'tree' : 'pillar',
        color: collectibleColor,
        scale: 0.9,
      }
    );
  }

  const lastPlat = platforms[platforms.length - 1];

  return {
    theme,
    category,
    aiSummary: `İstəyinizə uyğun ${category.toLowerCase()} janrında 3D oyun quruldu (${collectibles.length} toplanacaq obyekt, ${hazards.length} maneə${instantLoseOnFall ? ', sərhəddən düşəndə məğlubiyyət' : ''}).`,
    playerConfig: {
      speed: category === 'Qaçış' ? 12 : 10.5,
      jumpForce: 15.4,
      gravity: 34,
      maxLives: instantLoseOnFall ? 1 : 3,
      fallLimitY: -10,
    },
    winCondition: {
      type: winByPortal ? 'reach_goal' : 'collect_all',
    },
    spawn: [0, 2.2, 0],
    platforms,
    collectibles,
    hazards,
    bouncePads,
    decorations,
    ...(winByPortal
      ? {
          goalPortal: {
            position: [
              lastPlat.position[0],
              lastPlat.position[1] + 2.3,
              lastPlat.position[2],
            ],
            color: collectibleColor,
          },
        }
      : {}),
  };
}

function sanitizeBlueprint(raw: unknown): GameBlueprint | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<GameBlueprint>;
  if (!Array.isArray(obj.platforms) || obj.platforms.length === 0) return null;
  if (!obj.playerConfig || !obj.winCondition || !Array.isArray(obj.spawn))
    return null;

  const validThemes: GameTheme[] = [
    'neon_city',
    'cosmic',
    'emerald_island',
    'volcano',
    'arctic',
  ];
  const validCategories: GameCategory[] = [
    'Parkur',
    'Qaçış',
    'Toplama',
    'Arena',
  ];

  return {
    theme: validThemes.includes(obj.theme as GameTheme)
      ? (obj.theme as GameTheme)
      : 'neon_city',
    category: validCategories.includes(obj.category as GameCategory)
      ? (obj.category as GameCategory)
      : 'Parkur',
    aiSummary:
      typeof obj.aiSummary === 'string' && obj.aiSummary.trim()
        ? obj.aiSummary
        : 'AI tərəfindən 3D oyun xəritəsi yaradıldı.',
    playerConfig: {
      speed: Number(obj.playerConfig.speed) || 10.5,
      jumpForce: Number(obj.playerConfig.jumpForce) || 15.2,
      gravity: Number(obj.playerConfig.gravity) || 34,
      maxLives: Math.max(1, Math.min(5, Number(obj.playerConfig.maxLives) || 3)),
      fallLimitY: Number(obj.playerConfig.fallLimitY) || -11,
    },
    winCondition: {
      type:
        obj.winCondition.type === 'reach_goal' ||
        obj.winCondition.type === 'collect_count'
          ? obj.winCondition.type
          : 'collect_all',
      targetCount: obj.winCondition.targetCount,
    },
    spawn: [
      Number(obj.spawn[0]) || 0,
      Number(obj.spawn[1]) || 2.2,
      Number(obj.spawn[2]) || 0,
    ],
    platforms: obj.platforms,
    collectibles: Array.isArray(obj.collectibles) ? obj.collectibles : [],
    hazards: Array.isArray(obj.hazards) ? obj.hazards : [],
    bouncePads: Array.isArray(obj.bouncePads) ? obj.bouncePads : [],
    decorations: Array.isArray(obj.decorations) ? obj.decorations : [],
    goalPortal: obj.goalPortal,
  };
}

export async function generateGameFromPrompt(
  prompt: string,
  currentBlueprint?: GameBlueprint
): Promise<GenerationResult> {
  try {
    const res = await fetch('/api/ai/generate-game', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt, currentBlueprint }),
    });

    if (res.ok) {
      const data = (await res.json()) as {
        source?: string;
        blueprint?: unknown;
      };
      if (data.source === 'gemini' && data.blueprint) {
        const sanitized = sanitizeBlueprint(data.blueprint);
        if (sanitized) {
          return {
            blueprint: sanitized,
            source: 'gemini',
            summary:
              sanitized.aiSummary ||
              'Gemini AI tərəfindən xüsusi 3D oyun yaradıldı.',
          };
        }
      }
    }
  } catch {
    // Fall back seamlessly to local smart generator
  }

  const localBlueprint = generateLocalGameBlueprint(prompt, currentBlueprint);
  return {
    blueprint: localBlueprint,
    source: 'local',
    summary:
      localBlueprint.aiSummary ||
      'Ağıllı oyun generatoru ilə 3D səhnə quruldu.',
  };
}
