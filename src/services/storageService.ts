import { BUILT_IN_GAMES } from '../data/builtInGames';
import type { GameBlueprint, PublishedGame } from '../types/game';

/**
 * Clean storage abstraction layer for games and engagement stats.
 * Currently backed by browser localStorage; structured so Firebase / Supabase
 * providers can implement this exact StorageProvider interface later.
 */
export interface StorageProvider {
  getGames(username?: string): PublishedGame[];
  getUserGames(username: string): PublishedGame[];
  publishGame(
    game: Omit<
      PublishedGame,
      'id' | 'shareCode' | 'plays' | 'likes' | 'createdAt'
    >
  ): PublishedGame;
  incrementPlay(gameId: string, username?: string): PublishedGame[];
  toggleLike(gameId: string, username?: string): PublishedGame[];
  renameCreator(oldUsername: string, newUsername: string): void;
  encodeSharePayload(game: PublishedGame): string;
  importByShareCode(
    code: string,
    ownerUsername?: string
  ): { game?: PublishedGame; error?: string };
}

const CUSTOM_GAMES_KEY = 'blokdunya_custom_games_v1';
const STATS_KEY = 'blokdunya_game_stats_v2';

interface StoredGameStats {
  plays: Record<string, number>;
  likes: Record<string, number>;
  likedIdsByUser: Record<string, string[]>;
}

function generateShortCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `BLOK-${suffix}`;
}

function toBase64Utf8(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  bytes.forEach((b) => {
    bin += String.fromCharCode(b);
  });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Utf8(b64url: string): string {
  const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

class LocalStorageProvider implements StorageProvider {
  private readStats(): StoredGameStats {
    try {
      const raw = localStorage.getItem(STATS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as StoredGameStats;
        return {
          plays: parsed.plays ?? {},
          likes: parsed.likes ?? {},
          likedIdsByUser: parsed.likedIdsByUser ?? {},
        };
      }
    } catch {
      // ignore
    }
    return { plays: {}, likes: {}, likedIdsByUser: {} };
  }

  private writeStats(stats: StoredGameStats): void {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  }

  private readCustomGames(): PublishedGame[] {
    try {
      const raw = localStorage.getItem(CUSTOM_GAMES_KEY);
      if (raw) return JSON.parse(raw) as PublishedGame[];
    } catch {
      // ignore
    }
    return [];
  }

  private writeCustomGames(games: PublishedGame[]): void {
    localStorage.setItem(CUSTOM_GAMES_KEY, JSON.stringify(games));
  }

  private hydrateGames(
    games: PublishedGame[],
    username?: string
  ): PublishedGame[] {
    const stats = this.readStats();
    const userKey = (username || '_anon').trim().toLowerCase();
    const userLikes = stats.likedIdsByUser[userKey] ?? [];

    return games.map((g) => ({
      ...g,
      plays: g.plays + (stats.plays[g.id] ?? 0),
      likes: g.likes + (stats.likes[g.id] ?? 0),
      likedByMe: userLikes.includes(g.id),
    }));
  }

  public getGames(username?: string): PublishedGame[] {
    return this.hydrateGames(this.readCustomGames(), username);
  }

  public getUserGames(username: string): PublishedGame[] {
    const target = username.trim().toLowerCase();
    if (!target) return [];
    const custom = this.readCustomGames().filter(
      (g) =>
        g.creatorName.trim().toLowerCase() === target ||
        (g.importedBy ?? []).some((u) => u.trim().toLowerCase() === target)
    );
    return this.hydrateGames(custom, username);
  }

  public publishGame(
    input: Omit<
      PublishedGame,
      'id' | 'shareCode' | 'plays' | 'likes' | 'createdAt'
    >
  ): PublishedGame {
    const existing = this.readCustomGames();
    let code = generateShortCode();
    const usedCodes = new Set([
      ...existing.map((g) => g.shareCode),
      ...BUILT_IN_GAMES.map((g) => g.shareCode),
    ]);
    while (usedCodes.has(code)) {
      code = generateShortCode();
    }

    const created: PublishedGame = {
      ...input,
      id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      shareCode: code,
      plays: 0,
      likes: 0,
      likedByMe: false,
      isBuiltIn: false,
      createdAt: new Date().toISOString(),
    };

    this.writeCustomGames([created, ...existing]);
    return created;
  }

  public incrementPlay(gameId: string, username?: string): PublishedGame[] {
    const stats = this.readStats();
    stats.plays[gameId] = (stats.plays[gameId] ?? 0) + 1;
    this.writeStats(stats);
    return this.getGames(username);
  }

  public toggleLike(gameId: string, username?: string): PublishedGame[] {
    const stats = this.readStats();
    const userKey = (username || '_anon').trim().toLowerCase();
    const userLikes = stats.likedIdsByUser[userKey] ?? [];
    const alreadyLiked = userLikes.includes(gameId);

    if (alreadyLiked) {
      stats.likedIdsByUser[userKey] = userLikes.filter((id) => id !== gameId);
      stats.likes[gameId] = Math.max(0, (stats.likes[gameId] ?? 0) - 1);
    } else {
      stats.likedIdsByUser[userKey] = [...userLikes, gameId];
      stats.likes[gameId] = (stats.likes[gameId] ?? 0) + 1;
    }

    this.writeStats(stats);
    return this.getGames(username);
  }

  public renameCreator(oldUsername: string, newUsername: string): void {
    const oldNorm = oldUsername.trim().toLowerCase();
    const newClean = newUsername.trim();
    const newNorm = newClean.toLowerCase();
    if (!oldNorm || !newClean || oldNorm === newNorm) return;

    const custom = this.readCustomGames();
    let changed = false;
    const updated = custom.map((g) => {
      let next = g;
      if (g.creatorName.trim().toLowerCase() === oldNorm) {
        next = { ...next, creatorName: newClean };
        changed = true;
      }
      if (g.importedBy?.some((u) => u.trim().toLowerCase() === oldNorm)) {
        next = {
          ...next,
          importedBy: next.importedBy?.map((u) =>
            u.trim().toLowerCase() === oldNorm ? newNorm : u
          ),
        };
        changed = true;
      }
      return next;
    });

    if (changed) {
      this.writeCustomGames(updated);
    }

    const stats = this.readStats();
    if (stats.likedIdsByUser[oldNorm]) {
      stats.likedIdsByUser[newNorm] = Array.from(
        new Set([
          ...(stats.likedIdsByUser[newNorm] ?? []),
          ...stats.likedIdsByUser[oldNorm],
        ])
      );
      delete stats.likedIdsByUser[oldNorm];
      this.writeStats(stats);
    }
  }

  public encodeSharePayload(game: PublishedGame): string {
    const compact = {
      t: game.title,
      d: game.description,
      c: game.creatorName,
      cc: game.creatorColor,
      cat: game.category,
      th: game.theme,
      bp: game.blueprint,
    };
    return `BD1:${toBase64Utf8(JSON.stringify(compact))}`;
  }

  public importByShareCode(
    rawCode: string,
    ownerUsername?: string
  ): {
    game?: PublishedGame;
    error?: string;
  } {
    const trimmed = rawCode.trim();
    if (!trimmed) {
      return { error: 'Zəhmət olmasa paylaşım kodunu daxil edin.' };
    }
    const ownerNorm = ownerUsername?.trim().toLowerCase();

    // 1. Check portable BD1:... payload
    if (trimmed.startsWith('BD1:')) {
      try {
        const jsonStr = fromBase64Utf8(trimmed.slice(4));
        const parsed = JSON.parse(jsonStr) as {
          t?: string;
          d?: string;
          c?: string;
          cc?: string;
          cat?: PublishedGame['category'];
          th?: PublishedGame['theme'];
          bp?: GameBlueprint;
        };
        if (!parsed.t || !parsed.bp || !Array.isArray(parsed.bp.platforms)) {
          return { error: 'Paylaşım kodu zədələnib və ya düzgün deyil.' };
        }
        const imported = this.publishGame({
          title: parsed.t,
          description: parsed.d || 'Paylaşım kodu ilə idxal edilmiş 3D oyun.',
          creatorName: parsed.c || 'İcma Yaradıcısı',
          creatorColor: parsed.cc || '#3b82f6',
          importedBy: ownerNorm ? [ownerNorm] : undefined,
          category: parsed.cat || parsed.bp.category || 'Parkur',
          theme: parsed.th || parsed.bp.theme || 'neon_city',
          blueprint: parsed.bp,
        });
        return { game: imported };
      } catch {
        return { error: 'Bu paylaşım kodu oxunmadı. Kodu yoxlayın.' };
      }
    }

    // 2. Check short code (BLOK-XXXX) in local & built-in catalog
    const normalized = trimmed.toUpperCase();
    const customList = this.readCustomGames();
    const localIdx = customList.findIndex(
      (g) => g.shareCode.toUpperCase() === normalized
    );
    if (localIdx !== -1) {
      const localMatch = customList[localIdx];
      if (
        ownerNorm &&
        localMatch.creatorName.trim().toLowerCase() !== ownerNorm &&
        !(localMatch.importedBy ?? []).includes(ownerNorm)
      ) {
        customList[localIdx] = {
          ...localMatch,
          importedBy: [...(localMatch.importedBy ?? []), ownerNorm],
        };
        this.writeCustomGames(customList);
      }
      return { game: this.hydrateGames([customList[localIdx]], ownerUsername)[0] };
    }

    const builtInMatch = BUILT_IN_GAMES.find(
      (g) => g.shareCode.toUpperCase() === normalized
    );
    if (builtInMatch) {
      const imported = this.publishGame({
        title: builtInMatch.title,
        description: builtInMatch.description,
        creatorName: builtInMatch.creatorName,
        creatorColor: builtInMatch.creatorColor,
        importedBy: ownerNorm ? [ownerNorm] : undefined,
        category: builtInMatch.category,
        theme: builtInMatch.theme,
        blueprint: builtInMatch.blueprint,
      });
      return { game: imported };
    }

    return {
      error:
        'Bu kodla oyun tapılmadı. Yerli BLOK-XXXX kodu və ya tam BD1:... paylaşım kodu daxil edin.',
    };
  }
}

export const storageService: StorageProvider = new LocalStorageProvider();
