import { BUILT_IN_GAMES } from '../data/builtInGames';
import type {
  AvatarConfig,
  FriendRecord,
  FriendRequest,
  GameInvite,
  PublishedGame,
  RemotePlayerState,
  RoomChatMessage,
  UserPresence,
} from '../types/game';
import { realtimeConfig } from './realtimeConfig';

export interface RoomStatePayload {
  roomId: string;
  game?: PublishedGame;
  players: RemotePlayerState[];
  collectedIds: string[];
  chat: RoomChatMessage[];
}

export function generateRoomId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `ODA-${suffix}`;
}

export const SIMULATED_FRIEND_USERNAME = 'Aylin_Test';
export const SIMULATED_ROOM_ID = 'ODA-TEST';
export const SIMULATED_AVATAR: AvatarConfig = {
  skinColor: '#fde6c4',
  torsoColor: '#7c3aed',
  pantsColor: '#1e1b4b',
  headStyle: 'headset',
  outfitName: 'Bənövşəyi Neon',
};

type Listener<T> = (payload: T) => void;

/**
 * Real-time Presence, Room Synchronization, and Invite Service.
 * Backed by WebSocket (/ws) on port 3000 with BroadcastChannel cross-tab
 * fallback and optional single-tab test simulation.
 * Configured via `realtimeConfig` so Firebase / Supabase adapters can be
 * swapped in cleanly.
 */
class RealtimeService {
  private ws: WebSocket | null = null;
  private bc: BroadcastChannel | null = null;
  private reconnectTimer: number | null = null;
  private sendQueue: string[] = [];

  private presenceMap = new Map<string, UserPresence>();
  private currentPresence: UserPresence | null = null;
  private activeRoomId: string | null = null;
  private activeGame: PublishedGame | null = null;

  // Optional simulated test friend state for single-tab verification
  private simulatedEnabled = false;
  private simTimer: number | null = null;
  private simAngle = 0;
  private simRoomId = SIMULATED_ROOM_ID;
  private simGame: PublishedGame = BUILT_IN_GAMES[0];
  private simReaction?: { text: string; at: number };

  private pendingLookups = new Map<
    string,
    (game: PublishedGame | null) => void
  >();

  private presenceListeners = new Set<Listener<UserPresence[]>>();
  private inviteListeners = new Set<Listener<GameInvite>>();
  private friendReqListeners = new Set<Listener<FriendRequest>>();
  private friendAcceptListeners = new Set<Listener<FriendRecord>>();
  private roomStateListeners = new Set<Listener<RoomStatePayload>>();
  private roomPlayersListeners = new Set<
    Listener<{ roomId: string; players: RemotePlayerState[] }>
  >();
  private roomCollectListeners = new Set<
    Listener<{ roomId: string; itemId: string; username: string }>
  >();
  private roomReactionListeners = new Set<
    Listener<{
      roomId: string;
      message: RoomChatMessage;
      players: RemotePlayerState[];
    }>
  >();

  constructor() {
    if (typeof window !== 'undefined') {
      if ('BroadcastChannel' in window) {
        this.bc = new BroadcastChannel('poblox_realtime_v1');
        this.bc.onmessage = (ev) => {
          this.handleIncoming(ev.data, true);
        };
      }
      this.connect();
    }
  }

  public getProviderKind() {
    return realtimeConfig.provider;
  }

  private connect(): void {
    if (typeof window === 'undefined') return;
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN ||
        this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;

    try {
      const socket = new WebSocket(url);
      this.ws = socket;

      socket.onopen = () => {
        while (this.sendQueue.length > 0 && socket.readyState === WebSocket.OPEN) {
          const item = this.sendQueue.shift();
          if (item) socket.send(item);
        }
        if (this.currentPresence) {
          this.sendRaw({
            type: 'presence:update',
            presence: this.currentPresence,
          });
        }
      };

      socket.onmessage = (event) => {
        try {
          const parsed = JSON.parse(String(event.data));
          this.handleIncoming(parsed, false);
        } catch {
          // ignore malformed frames
        }
      };

      socket.onclose = () => {
        this.ws = null;
        if (this.reconnectTimer) window.clearTimeout(this.reconnectTimer);
        this.reconnectTimer = window.setTimeout(() => this.connect(), 2500);
      };

      socket.onerror = () => {
        // handled on close
      };
    } catch {
      // BroadcastChannel still works as fallback
    }
  }

  private sendRaw(payload: Record<string, unknown>, mirrorBroadcast = false): void {
    const serialized = JSON.stringify(payload);
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(serialized);
    } else {
      if (this.sendQueue.length < 40) {
        this.sendQueue.push(serialized);
      }
    }
    if (mirrorBroadcast && this.bc) {
      this.bc.postMessage(payload);
    }
  }

  private handleIncoming(msg: Record<string, unknown>, fromBc: boolean): void {
    const type = String(msg.type || '');

    if (type === 'presence:list' && Array.isArray(msg.list)) {
      const next = new Map<string, UserPresence>();
      (msg.list as UserPresence[]).forEach((p) => {
        if (p?.username) {
          next.set(p.username.trim().toLowerCase(), p);
        }
      });
      this.presenceMap = next;
      this.emitPresence();
      return;
    }

    if (type === 'presence:update' && fromBc && msg.presence) {
      const p = msg.presence as UserPresence;
      if (p?.username) {
        this.presenceMap.set(p.username.trim().toLowerCase(), p);
        this.emitPresence();
      }
      return;
    }

    if (type === 'friend:request' && msg.request) {
      const req = msg.request as FriendRequest;
      if (
        this.currentPresence &&
        req.toUsername.trim().toLowerCase() ===
          this.currentPresence.username.trim().toLowerCase()
      ) {
        this.friendReqListeners.forEach((cb) => cb(req));
      }
      return;
    }

    if (type === 'friend:accept' && msg.fromUser) {
      const target = String(msg.toUsername || '').trim().toLowerCase();
      if (
        !fromBc ||
        (this.currentPresence &&
          target === this.currentPresence.username.trim().toLowerCase())
      ) {
        this.friendAcceptListeners.forEach((cb) =>
          cb(msg.fromUser as FriendRecord)
        );
      }
      return;
    }

    if (type === 'invite:received' && msg.invite) {
      const inv = msg.invite as GameInvite;
      if (
        this.currentPresence &&
        inv.toUsername.trim().toLowerCase() ===
          this.currentPresence.username.trim().toLowerCase()
      ) {
        this.inviteListeners.forEach((cb) => cb(inv));
      }
      return;
    }

    if (type === 'room:lookup_result') {
      const requestId = String(msg.requestId || '');
      const resolver = this.pendingLookups.get(requestId);
      if (resolver) {
        this.pendingLookups.delete(requestId);
        resolver((msg.game as PublishedGame | null) ?? null);
      }
      return;
    }

    if (type === 'room:state') {
      const payload: RoomStatePayload = {
        roomId: String(msg.roomId || ''),
        game: msg.game as PublishedGame | undefined,
        players: Array.isArray(msg.players)
          ? (msg.players as RemotePlayerState[])
          : [],
        collectedIds: Array.isArray(msg.collectedIds)
          ? (msg.collectedIds as string[])
          : [],
        chat: Array.isArray(msg.chat) ? (msg.chat as RoomChatMessage[]) : [],
      };
      this.roomStateListeners.forEach((cb) => cb(payload));
      return;
    }

    if (type === 'room:players') {
      const roomId = String(msg.roomId || '');
      const players = Array.isArray(msg.players)
        ? (msg.players as RemotePlayerState[])
        : [];
      this.roomPlayersListeners.forEach((cb) =>
        cb({
          roomId,
          players: this.mergeSimulatedIntoPlayers(roomId, players),
        })
      );
      return;
    }

    if (type === 'room:collected') {
      const roomId = String(msg.roomId || '');
      const itemId = String(msg.itemId || '');
      const username = String(msg.username || '');
      this.roomCollectListeners.forEach((cb) =>
        cb({ roomId, itemId, username })
      );
      return;
    }

    if (type === 'room:reaction') {
      const roomId = String(msg.roomId || '');
      const message = msg.message as RoomChatMessage;
      const players = Array.isArray(msg.players)
        ? (msg.players as RemotePlayerState[])
        : [];
      this.roomReactionListeners.forEach((cb) =>
        cb({
          roomId,
          message,
          players: this.mergeSimulatedIntoPlayers(roomId, players),
        })
      );
    }
  }

  private emitPresence(): void {
    const list = this.getAllPresence();
    this.presenceListeners.forEach((cb) => cb(list));
  }

  public getAllPresence(): UserPresence[] {
    const merged = new Map(this.presenceMap);
    if (this.simulatedEnabled) {
      merged.set(SIMULATED_FRIEND_USERNAME.toLowerCase(), {
        username: SIMULATED_FRIEND_USERNAME,
        avatarConfig: SIMULATED_AVATAR,
        status: 'playing',
        statusLabel: `Oyunda: ${this.simGame.title}`,
        gameId: this.simGame.id,
        gameTitle: this.simGame.title,
        roomId: this.simRoomId,
        gameSnapshot: this.simGame,
        updatedAt: Date.now(),
      });
    }
    return Array.from(merged.values());
  }

  public getPresence(username: string): UserPresence | undefined {
    const key = username.trim().toLowerCase();
    if (this.simulatedEnabled && key === SIMULATED_FRIEND_USERNAME.toLowerCase()) {
      return {
        username: SIMULATED_FRIEND_USERNAME,
        avatarConfig: SIMULATED_AVATAR,
        status: 'playing',
        statusLabel: `Oyunda: ${this.simGame.title}`,
        gameId: this.simGame.id,
        gameTitle: this.simGame.title,
        roomId: this.simRoomId,
        gameSnapshot: this.simGame,
        updatedAt: Date.now(),
      };
    }
    return this.presenceMap.get(key);
  }

  public updatePresence(presence: UserPresence): void {
    this.currentPresence = presence;
    this.presenceMap.set(presence.username.trim().toLowerCase(), presence);
    this.sendRaw({ type: 'presence:update', presence }, true);
    this.emitPresence();
  }

  public clearPresence(): void {
    if (!this.currentPresence) return;
    const offline: UserPresence = {
      ...this.currentPresence,
      status: 'offline',
      statusLabel: 'Oflayn',
      roomId: undefined,
      gameId: undefined,
      gameTitle: undefined,
      updatedAt: Date.now(),
    };
    this.currentPresence = null;
    this.sendRaw({ type: 'presence:update', presence: offline }, true);
    this.emitPresence();
  }

  public sendFriendRequest(request: FriendRequest): void {
    this.sendRaw({ type: 'friend:request', request }, true);
  }

  public sendFriendAccept(toUsername: string, fromUser: FriendRecord): void {
    this.sendRaw({ type: 'friend:accept', toUsername, fromUser }, true);
  }

  public sendGameInvite(invite: GameInvite): void {
    if (
      this.simulatedEnabled &&
      invite.toUsername.trim().toLowerCase() ===
        SIMULATED_FRIEND_USERNAME.toLowerCase()
    ) {
      // Simulated friend accepts and joins your room after a short beat!
      this.simRoomId = invite.roomId;
      this.simGame = invite.game;
      this.simReaction = { text: 'Gəldim! 🔥', at: Date.now() };
      this.emitPresence();
      if (this.activeRoomId === invite.roomId) {
        this.startSimulatedBotLoop();
      }
      return;
    }
    this.sendRaw({ type: 'invite:send', invite }, true);
  }

  public async lookupRoom(roomId: string): Promise<PublishedGame | null> {
    const clean = roomId.trim().toUpperCase();
    if (!clean) return null;

    if (this.simulatedEnabled && clean === this.simRoomId) {
      return this.simGame;
    }

    const fromPresence = this.getAllPresence().find(
      (p) => p.roomId?.toUpperCase() === clean && p.gameSnapshot
    );
    if (fromPresence?.gameSnapshot) {
      return fromPresence.gameSnapshot;
    }

    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return null;
    }

    const requestId = `lk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    return new Promise((resolve) => {
      const timeout = window.setTimeout(() => {
        this.pendingLookups.delete(requestId);
        resolve(null);
      }, 2200);

      this.pendingLookups.set(requestId, (game) => {
        window.clearTimeout(timeout);
        resolve(game);
      });

      this.sendRaw({
        type: 'room:lookup',
        roomId: clean,
        requestId,
      });
    });
  }

  public joinRoom(
    roomId: string,
    game: PublishedGame,
    localPlayer: RemotePlayerState
  ): void {
    const clean = roomId.trim().toUpperCase();
    this.activeRoomId = clean;
    this.activeGame = game;

    this.sendRaw({
      type: 'room:join',
      roomId: clean,
      game,
      player: localPlayer,
    });

    if (this.simulatedEnabled && clean === this.simRoomId) {
      this.startSimulatedBotLoop();
    }
  }

  public leaveRoom(): void {
    this.activeRoomId = null;
    this.activeGame = null;
    this.stopSimulatedBotLoop();
    this.sendRaw({ type: 'room:leave' });
  }

  public sendMove(roomId: string, player: RemotePlayerState): void {
    this.sendRaw({
      type: 'room:move',
      roomId: roomId.trim().toUpperCase(),
      player,
    });
  }

  public sendCollect(roomId: string, itemId: string, username: string): void {
    this.sendRaw({
      type: 'room:collect',
      roomId: roomId.trim().toUpperCase(),
      itemId,
      username,
    });
  }

  public sendReaction(roomId: string, username: string, text: string): void {
    this.sendRaw({
      type: 'room:reaction',
      roomId: roomId.trim().toUpperCase(),
      username,
      text,
    });
  }

  // --- Single-Tab Test Simulation Support ---
  public enableSimulatedFriend(customGame?: PublishedGame): void {
    this.simulatedEnabled = true;
    this.simRoomId = SIMULATED_ROOM_ID;
    this.simGame = customGame ?? BUILT_IN_GAMES[0];
    this.emitPresence();
  }

  public isSimulatedFriendEnabled(): boolean {
    return this.simulatedEnabled;
  }

  public triggerSimulatedInviteToMe(toUsername: string): void {
    this.enableSimulatedFriend();
    const inv: GameInvite = {
      id: `sim-inv-${Date.now()}`,
      fromUsername: SIMULATED_FRIEND_USERNAME,
      fromAvatar: SIMULATED_AVATAR,
      toUsername,
      roomId: this.simRoomId,
      game: this.simGame,
      createdAt: Date.now(),
    };
    this.inviteListeners.forEach((cb) => cb(inv));
  }

  private mergeSimulatedIntoPlayers(
    roomId: string,
    players: RemotePlayerState[]
  ): RemotePlayerState[] {
    if (!this.simulatedEnabled || roomId !== this.simRoomId) return players;
    const exists = players.some(
      (p) =>
        p.username.toLowerCase() === SIMULATED_FRIEND_USERNAME.toLowerCase()
    );
    if (exists) return players;
    return [...players, this.buildSimulatedBotPlayer()];
  }

  private buildSimulatedBotPlayer(): RemotePlayerState {
    const [sx, sy, sz] = this.simGame.blueprint.spawn;
    const r = 2.2;
    const x = sx + Math.cos(this.simAngle) * r;
    const z = sz + Math.sin(this.simAngle) * r;
    const jumpArc = Math.max(0, Math.sin(this.simAngle * 2.2)) * 1.1;
    const yaw = Math.atan2(
      -Math.sin(this.simAngle),
      Math.cos(this.simAngle)
    );
    return {
      username: SIMULATED_FRIEND_USERNAME,
      avatarConfig: SIMULATED_AVATAR,
      x,
      y: sy - 0.5 + jumpArc,
      z,
      yaw,
      speedNorm: 0.75,
      grounded: jumpArc < 0.08,
      score: 50,
      reaction: this.simReaction,
    };
  }

  private startSimulatedBotLoop(): void {
    this.stopSimulatedBotLoop();
    this.simReaction = { text: 'Salam! 👋', at: Date.now() };
    this.simTimer = window.setInterval(() => {
      if (!this.activeRoomId || this.activeRoomId !== this.simRoomId) return;
      this.simAngle += 0.14;
      const bot = this.buildSimulatedBotPlayer();
      const localName = this.currentPresence?.username;
      const list: RemotePlayerState[] = [bot];
      if (localName) {
        list.push({
          username: localName,
          avatarConfig: this.currentPresence!.avatarConfig,
          x: 0,
          y: 0,
          z: 0,
          yaw: 0,
          speedNorm: 0,
          grounded: true,
          score: 0,
        });
      }
      this.roomPlayersListeners.forEach((cb) =>
        cb({ roomId: this.simRoomId, players: list })
      );
    }, 90);
  }

  private stopSimulatedBotLoop(): void {
    if (this.simTimer) {
      window.clearInterval(this.simTimer);
      this.simTimer = null;
    }
  }

  // --- Subscriptions ---
  public onPresenceChange(cb: Listener<UserPresence[]>): () => void {
    this.presenceListeners.add(cb);
    cb(this.getAllPresence());
    return () => this.presenceListeners.delete(cb);
  }

  public onInviteReceived(cb: Listener<GameInvite>): () => void {
    this.inviteListeners.add(cb);
    return () => this.inviteListeners.delete(cb);
  }

  public onFriendRequestReceived(cb: Listener<FriendRequest>): () => void {
    this.friendReqListeners.add(cb);
    return () => this.friendReqListeners.delete(cb);
  }

  public onFriendAccepted(cb: Listener<FriendRecord>): () => void {
    this.friendAcceptListeners.add(cb);
    return () => this.friendAcceptListeners.delete(cb);
  }

  public onRoomState(cb: Listener<RoomStatePayload>): () => void {
    this.roomStateListeners.add(cb);
    return () => this.roomStateListeners.delete(cb);
  }

  public onRoomPlayers(
    cb: Listener<{ roomId: string; players: RemotePlayerState[] }>
  ): () => void {
    this.roomPlayersListeners.add(cb);
    return () => this.roomPlayersListeners.delete(cb);
  }

  public onRoomCollected(
    cb: Listener<{ roomId: string; itemId: string; username: string }>
  ): () => void {
    this.roomCollectListeners.add(cb);
    return () => this.roomCollectListeners.delete(cb);
  }

  public onRoomReaction(
    cb: Listener<{
      roomId: string;
      message: RoomChatMessage;
      players: RemotePlayerState[];
    }>
  ): () => void {
    this.roomReactionListeners.add(cb);
    return () => this.roomReactionListeners.delete(cb);
  }
}

export const realtimeService = new RealtimeService();
