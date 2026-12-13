import { DEFAULT_NOOB_AVATAR } from '../engine/robloxCharacter';
import type {
  AvatarConfig,
  FriendRecord,
  FriendRequest,
  PublishedGame,
  UserProfile,
} from '../types/game';
import { authService } from './authService';
import {
  realtimeService,
  SIMULATED_AVATAR,
  SIMULATED_FRIEND_USERNAME,
} from './realtimeService';

export interface FriendsActionResult {
  ok: boolean;
  message?: string;
  error?: string;
}

/**
 * Clean Friends abstraction layer.
 * Currently backed by browser localStorage + real-time WebSocket relay.
 * Structured so Firebase Firestore or Supabase providers can replace it cleanly.
 */
export interface FriendsProvider {
  getFriends(username: string): FriendRecord[];
  getIncomingRequests(username: string): FriendRequest[];
  addFriendDirect(
    currentUser: UserProfile,
    targetUsername: string
  ): FriendsActionResult;
  sendFriendRequest(
    currentUser: UserProfile,
    targetUsername: string
  ): FriendsActionResult;
  acceptFriendRequest(
    currentUser: UserProfile,
    requestId: string
  ): FriendsActionResult;
  declineFriendRequest(currentUser: UserProfile, requestId: string): void;
  removeFriend(currentUser: UserProfile, friendUsername: string): void;
  persistIncomingRequest(request: FriendRequest): void;
  persistAcceptedFriend(myUsername: string, friend: FriendRecord): void;
  enableSimulatedTestFriend(
    currentUser: UserProfile,
    customGame?: PublishedGame
  ): FriendRecord;
}

const FRIENDS_KEY = 'poblox_friends_v1';
const REQUESTS_KEY = 'poblox_friend_requests_v1';

class LocalFriendsProvider implements FriendsProvider {
  private readFriendsMap(): Record<string, FriendRecord[]> {
    try {
      const raw = localStorage.getItem(FRIENDS_KEY);
      if (raw) return JSON.parse(raw) as Record<string, FriendRecord[]>;
    } catch {
      // ignore
    }
    return {};
  }

  private writeFriendsMap(map: Record<string, FriendRecord[]>): void {
    localStorage.setItem(FRIENDS_KEY, JSON.stringify(map));
  }

  private readRequests(): FriendRequest[] {
    try {
      const raw = localStorage.getItem(REQUESTS_KEY);
      if (raw) return JSON.parse(raw) as FriendRequest[];
    } catch {
      // ignore
    }
    return [];
  }

  private writeRequests(list: FriendRequest[]): void {
    localStorage.setItem(REQUESTS_KEY, JSON.stringify(list));
  }

  private resolveTargetUser(targetUsername: string): {
    username: string;
    avatarConfig: AvatarConfig;
    isSimulated?: boolean;
  } | null {
    const clean = targetUsername.trim();
    const norm = clean.toLowerCase();
    if (!norm) return null;

    if (norm === SIMULATED_FRIEND_USERNAME.toLowerCase()) {
      return {
        username: SIMULATED_FRIEND_USERNAME,
        avatarConfig: SIMULATED_AVATAR,
        isSimulated: true,
      };
    }

    const online = realtimeService.getPresence(clean);
    if (online) {
      return {
        username: online.username,
        avatarConfig: online.avatarConfig ?? { ...DEFAULT_NOOB_AVATAR },
      };
    }

    const localAccount = authService.findPublicProfile(clean);
    if (localAccount) {
      return {
        username: localAccount.username,
        avatarConfig: localAccount.avatarConfig ?? { ...DEFAULT_NOOB_AVATAR },
      };
    }

    return null;
  }

  public getFriends(username: string): FriendRecord[] {
    const key = username.trim().toLowerCase();
    if (!key) return [];
    const list = this.readFriendsMap()[key] ?? [];
    // Refresh avatars from live presence if online
    return list.map((f) => {
      const live = realtimeService.getPresence(f.username);
      return live ? { ...f, avatarConfig: live.avatarConfig } : f;
    });
  }

  public getIncomingRequests(username: string): FriendRequest[] {
    const key = username.trim().toLowerCase();
    if (!key) return [];
    return this.readRequests().filter(
      (r) => r.toUsername.trim().toLowerCase() === key
    );
  }

  private linkPair(
    userA: { username: string; avatarConfig: AvatarConfig },
    userB: {
      username: string;
      avatarConfig: AvatarConfig;
      isSimulated?: boolean;
    }
  ): void {
    const map = this.readFriendsMap();
    const keyA = userA.username.trim().toLowerCase();
    const keyB = userB.username.trim().toLowerCase();

    const listA = map[keyA] ?? [];
    if (!listA.some((f) => f.username.toLowerCase() === keyB)) {
      map[keyA] = [
        {
          username: userB.username,
          avatarConfig: userB.avatarConfig,
          isSimulated: userB.isSimulated,
          addedAt: new Date().toISOString(),
        },
        ...listA,
      ];
    }

    if (!userB.isSimulated) {
      const listB = map[keyB] ?? [];
      if (!listB.some((f) => f.username.toLowerCase() === keyA)) {
        map[keyB] = [
          {
            username: userA.username,
            avatarConfig: userA.avatarConfig,
            addedAt: new Date().toISOString(),
          },
          ...listB,
        ];
      }
    }

    this.writeFriendsMap(map);
  }

  public addFriendDirect(
    currentUser: UserProfile,
    targetUsername: string
  ): FriendsActionResult {
    const clean = targetUsername.trim();
    if (clean.length < 2) {
      return { ok: false, error: 'İstifadəçi adını düzgün daxil edin.' };
    }
    if (clean.toLowerCase() === currentUser.username.trim().toLowerCase()) {
      return { ok: false, error: 'Özünüzü dost kimi əlavə edə bilməzsiniz.' };
    }

    const resolved = this.resolveTargetUser(clean);
    if (!resolved) {
      return {
        ok: false,
        error: `"${clean}" adlı istifadəçi tapılmadı. Başqa pəncərədə həmin adla hesab yaradın və ya Test Dostunu aktiv edin.`,
      };
    }

    const existing = this.getFriends(currentUser.username);
    if (
      existing.some(
        (f) => f.username.toLowerCase() === resolved.username.toLowerCase()
      )
    ) {
      return {
        ok: false,
        error: `${resolved.username} artıq dost siyahınızdadır.`,
      };
    }

    this.linkPair(
      {
        username: currentUser.username,
        avatarConfig: currentUser.avatarConfig,
      },
      resolved
    );

    if (!resolved.isSimulated) {
      realtimeService.sendFriendAccept(resolved.username, {
        username: currentUser.username,
        avatarConfig: currentUser.avatarConfig,
        addedAt: new Date().toISOString(),
      });
    }

    return {
      ok: true,
      message: `${resolved.username} dost siyahısına əlavə olundu!`,
    };
  }

  public sendFriendRequest(
    currentUser: UserProfile,
    targetUsername: string
  ): FriendsActionResult {
    const clean = targetUsername.trim();
    if (clean.length < 2) {
      return { ok: false, error: 'İstifadəçi adını düzgün daxil edin.' };
    }
    if (clean.toLowerCase() === currentUser.username.trim().toLowerCase()) {
      return {
        ok: false,
        error: 'Özünüzə dostluq sorğusu göndərə bilməzsiniz.',
      };
    }

    const resolved = this.resolveTargetUser(clean);
    if (!resolved) {
      return {
        ok: false,
        error: `"${clean}" adlı istifadəçi tapılmadı.`,
      };
    }

    const existing = this.getFriends(currentUser.username);
    if (
      existing.some(
        (f) => f.username.toLowerCase() === resolved.username.toLowerCase()
      )
    ) {
      return {
        ok: false,
        error: `${resolved.username} artıq dost siyahınızdadır.`,
      };
    }

    // If simulated test friend, auto-accept immediately
    if (resolved.isSimulated) {
      this.linkPair(
        {
          username: currentUser.username,
          avatarConfig: currentUser.avatarConfig,
        },
        resolved
      );
      return {
        ok: true,
        message: `${resolved.username} sorğunu qəbul etdi!`,
      };
    }

    const requests = this.readRequests();
    const alreadySent = requests.some(
      (r) =>
        r.fromUsername.toLowerCase() ===
          currentUser.username.trim().toLowerCase() &&
        r.toUsername.toLowerCase() === resolved.username.toLowerCase()
    );
    if (alreadySent) {
      return {
        ok: false,
        error: `${resolved.username} üçün artıq sorğu göndərilib.`,
      };
    }

    const req: FriendRequest = {
      id: `freq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      fromUsername: currentUser.username,
      fromAvatar: currentUser.avatarConfig,
      toUsername: resolved.username,
      createdAt: Date.now(),
    };

    this.writeRequests([req, ...requests]);
    realtimeService.sendFriendRequest(req);

    return {
      ok: true,
      message: `${resolved.username} istifadəçisinə dostluq sorğusu göndərildi!`,
    };
  }

  public acceptFriendRequest(
    currentUser: UserProfile,
    requestId: string
  ): FriendsActionResult {
    const requests = this.readRequests();
    const req = requests.find((r) => r.id === requestId);
    if (!req) {
      return { ok: false, error: 'Sorğu tapılmadı.' };
    }

    this.linkPair(
      {
        username: currentUser.username,
        avatarConfig: currentUser.avatarConfig,
      },
      { username: req.fromUsername, avatarConfig: req.fromAvatar }
    );

    this.writeRequests(requests.filter((r) => r.id !== requestId));

    realtimeService.sendFriendAccept(req.fromUsername, {
      username: currentUser.username,
      avatarConfig: currentUser.avatarConfig,
      addedAt: new Date().toISOString(),
    });

    return {
      ok: true,
      message: `${req.fromUsername} dost siyahına əlavə olundu!`,
    };
  }

  public declineFriendRequest(
    _currentUser: UserProfile,
    requestId: string
  ): void {
    const requests = this.readRequests().filter((r) => r.id !== requestId);
    this.writeRequests(requests);
  }

  public removeFriend(currentUser: UserProfile, friendUsername: string): void {
    const map = this.readFriendsMap();
    const keyA = currentUser.username.trim().toLowerCase();
    const keyB = friendUsername.trim().toLowerCase();

    if (map[keyA]) {
      map[keyA] = map[keyA].filter((f) => f.username.toLowerCase() !== keyB);
    }
    if (map[keyB]) {
      map[keyB] = map[keyB].filter((f) => f.username.toLowerCase() !== keyA);
    }
    this.writeFriendsMap(map);
  }

  public persistIncomingRequest(request: FriendRequest): void {
    const requests = this.readRequests();
    if (requests.some((r) => r.id === request.id)) return;
    this.writeRequests([request, ...requests]);
  }

  public persistAcceptedFriend(myUsername: string, friend: FriendRecord): void {
    const map = this.readFriendsMap();
    const key = myUsername.trim().toLowerCase();
    const list = map[key] ?? [];
    if (!list.some((f) => f.username.toLowerCase() === friend.username.toLowerCase())) {
      map[key] = [friend, ...list];
      this.writeFriendsMap(map);
    }
  }

  public enableSimulatedTestFriend(
    currentUser: UserProfile,
    customGame?: PublishedGame
  ): FriendRecord {
    realtimeService.enableSimulatedFriend(customGame);
    const simRecord: FriendRecord = {
      username: SIMULATED_FRIEND_USERNAME,
      avatarConfig: SIMULATED_AVATAR,
      isSimulated: true,
      addedAt: new Date().toISOString(),
    };
    this.linkPair(
      {
        username: currentUser.username,
        avatarConfig: currentUser.avatarConfig,
      },
      simRecord
    );
    return simRecord;
  }
}

export const friendsService: FriendsProvider = new LocalFriendsProvider();
