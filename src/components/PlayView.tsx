import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Copy,
  Gamepad2,
  Heart,
  RotateCcw,
  Send,
  Trophy,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { GameSceneController } from '../engine/GameSceneController';
import { soundFx } from '../engine/soundEffects';
import { realtimeService } from '../services/realtimeService';
import type {
  DeviceMode,
  FriendRecord,
  GameHudState,
  PublishedGame,
  RemotePlayerState,
  RoomChatMessage,
  UserPresence,
  UserProfile,
} from '../types/game';

interface PlayViewProps {
  game: PublishedGame;
  roomId: string;
  user: UserProfile;
  deviceMode: DeviceMode;
  friends: FriendRecord[];
  presenceList: UserPresence[];
  onInviteFriendToRoom: (
    friendUsername: string,
    roomId: string,
    game: PublishedGame
  ) => void;
  onExit: () => void;
  onEarnCoins: (amount: number) => void;
}

const QUICK_REACTIONS = ['👋', '🔥', '🏆', '😂', 'Salam!', 'Gəl!'];

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function PlayView({
  game,
  roomId,
  user,
  deviceMode,
  friends,
  presenceList,
  onInviteFriendToRoom,
  onExit,
  onEarnCoins,
}: PlayViewProps) {
  const isMobile = deviceMode === 'mobile';
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<GameSceneController | null>(null);
  const rewardedRef = useRef(false);

  const [muted, setMuted] = useState(soundFx.muted);
  const [showTouchPad, setShowTouchPad] = useState(() => isMobile);
  const [contextLost, setContextLost] = useState(false);
  const [roomPlayers, setRoomPlayers] = useState<RemotePlayerState[]>([]);
  const [roomChat, setRoomChat] = useState<RoomChatMessage[]>([]);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [invitedNames, setInvitedNames] = useState<Record<string, boolean>>({});
  const [copiedRoom, setCopiedRoom] = useState(false);
  const [hud, setHud] = useState<GameHudState>({
    status: 'playing',
    score: 0,
    collected: 0,
    totalCollectibles: game.blueprint.collectibles.length,
    targetCollectibles:
      game.blueprint.winCondition.targetCount ??
      game.blueprint.collectibles.length,
    lives: game.blueprint.playerConfig.maxLives,
    maxLives: game.blueprint.playerConfig.maxLives,
    elapsedSeconds: 0,
  });

  useEffect(() => {
    if (isMobile) {
      setShowTouchPad(true);
      return;
    }
    const isTouch =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0);
    if (isTouch) setShowTouchPad(true);
  }, [isMobile]);

  useEffect(() => {
    if (!mountRef.current) return;
    rewardedRef.current = false;

    const cleanRoomId = roomId.trim().toUpperCase();
    const ctrl = new GameSceneController({
      container: mountRef.current,
      blueprint: game.blueprint,
      mode: 'play',
      avatarColor: user.avatarColor,
      avatarStyle: user.avatarStyle,
      avatarConfig: user.avatarConfig,
      localUsername: user.username,
      onHudUpdate: (nextHud) => {
        setHud(nextHud);
        if (nextHud.status === 'won' && !rewardedRef.current) {
          rewardedRef.current = true;
          const coinBonus = Math.max(25, Math.round(nextHud.score * 0.5) + 25);
          onEarnCoins(coinBonus);
        }
      },
      onLocalPlayerSync: (state) => {
        realtimeService.sendMove(cleanRoomId, {
          ...state,
          avatarConfig: user.avatarConfig,
        });
      },
      onCollectItem: (itemId) => {
        realtimeService.sendCollect(cleanRoomId, itemId, user.username);
      },
      onContextLost: () => setContextLost(true),
    });

    controllerRef.current = ctrl;

    const unsubState = realtimeService.onRoomState((payload) => {
      if (payload.roomId !== cleanRoomId) return;
      ctrl.applyCollectedIds(payload.collectedIds);
      ctrl.syncRemotePlayers(payload.players);
      setRoomPlayers(payload.players);
      setRoomChat(payload.chat.slice(-4));
    });

    const unsubPlayers = realtimeService.onRoomPlayers((payload) => {
      if (payload.roomId !== cleanRoomId) return;
      ctrl.syncRemotePlayers(payload.players);
      setRoomPlayers(payload.players);
    });

    const unsubCollected = realtimeService.onRoomCollected((payload) => {
      if (payload.roomId !== cleanRoomId) return;
      if (
        payload.username.trim().toLowerCase() !==
        user.username.trim().toLowerCase()
      ) {
        ctrl.markRemoteCollected(payload.itemId);
      }
    });

    const unsubReaction = realtimeService.onRoomReaction((payload) => {
      if (payload.roomId !== cleanRoomId) return;
      ctrl.syncRemotePlayers(payload.players);
      setRoomPlayers(payload.players);
      setRoomChat((prev) => [...prev.slice(-3), payload.message]);
    });

    const [sx, sy, sz] = game.blueprint.spawn;
    realtimeService.joinRoom(cleanRoomId, game, {
      username: user.username,
      avatarConfig: user.avatarConfig,
      x: sx,
      y: sy,
      z: sz,
      yaw: Math.PI,
      speedNorm: 0,
      grounded: true,
      score: 0,
    });

    return () => {
      unsubState();
      unsubPlayers();
      unsubCollected();
      unsubReaction();
      realtimeService.leaveRoom();
      ctrl.dispose();
      controllerRef.current = null;
    };
  }, [game.id, roomId, user.username, user.avatarColor, user.avatarStyle, user.avatarConfig]);

  const handleRestart = () => {
    rewardedRef.current = false;
    controllerRef.current?.restart();
  };

  const toggleSound = () => {
    soundFx.muted = !soundFx.muted;
    setMuted(soundFx.muted);
  };

  const setVirtualAxis = (axis: 'forward' | 'right', value: number) => {
    if (!controllerRef.current) return;
    controllerRef.current.virtualInput[axis] = value;
  };

  const setVirtualJump = (pressed: boolean) => {
    if (!controllerRef.current) return;
    controllerRef.current.virtualInput.jump = pressed;
  };

  const handleSendReaction = (text: string) => {
    realtimeService.sendReaction(roomId, user.username, text);
    controllerRef.current?.showLocalReaction(text);
  };

  const handleCopyRoomCode = async () => {
    try {
      await navigator.clipboard.writeText(roomId);
      setCopiedRoom(true);
      setTimeout(() => setCopiedRoom(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const displayPlayers = roomPlayers.some(
    (p) => p.username.toLowerCase() === user.username.toLowerCase()
  )
    ? roomPlayers
    : [
        {
          username: user.username,
          avatarConfig: user.avatarConfig,
          x: 0,
          y: 0,
          z: 0,
          yaw: 0,
          speedNorm: 0,
          grounded: true,
          score: hud.score,
        },
        ...roomPlayers,
      ];

  const earnedCoins = Math.max(25, Math.round(hud.score * 0.5) + 25);

  return (
    <div className="fixed inset-0 z-50 bg-[#090A0D] flex justify-center">
      {/* Isolated WebGL Viewport */}
      <div
        className={`relative w-full h-full overflow-hidden bg-[#0D0F14] ${
          isMobile ? 'max-w-[430px] sm:border-x sm:border-white/15' : ''
        }`}
      >
        <div ref={mountRef} className="w-full h-full" />

        {/* Top Left Controls */}
        <div
          className={`absolute z-10 flex flex-wrap items-center gap-1.5 ${
            isMobile ? 'top-3 left-3' : 'top-4 left-4 gap-2'
          }`}
        >
          <button
            type="button"
            onClick={onExit}
            className={`inline-flex items-center gap-1.5 rounded-xl bg-[#12151E]/90 hover:bg-[#1B2030] border border-white/15 font-semibold text-white transition-colors cursor-pointer whitespace-nowrap ${
              isMobile ? 'px-2.5 py-1.5 text-xs' : 'px-4 py-2.5 text-sm gap-2'
            }`}
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isMobile ? 'Menyu' : 'Menyuya qayıt'}</span>
          </button>

          {!isMobile && (
            <div className="hidden sm:flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#12151E]/90 border border-white/12 text-sm font-medium text-slate-200">
              <span>{game.title}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleRestart}
            title="Yenidən başla (R)"
            className={`inline-flex items-center gap-1.5 rounded-xl bg-[#12151E]/90 hover:bg-[#1B2030] border border-white/15 text-slate-200 transition-colors cursor-pointer ${
              isMobile ? 'p-2 text-xs' : 'px-3.5 py-2.5 text-sm'
            }`}
          >
            <RotateCcw className="w-4 h-4" />
            {!isMobile && <span className="hidden md:inline">Yenidən</span>}
          </button>

          <button
            type="button"
            onClick={toggleSound}
            title={muted ? 'Səsi aç' : 'Səsi bağla'}
            aria-label={muted ? 'Səsi aç' : 'Səsi bağla'}
            className={`rounded-xl bg-[#12151E]/90 hover:bg-[#1B2030] border border-white/15 text-slate-200 transition-colors cursor-pointer ${
              isMobile ? 'p-2' : 'p-2.5'
            }`}
          >
            {muted ? (
              <VolumeX className="w-4 h-4 text-slate-400" />
            ) : (
              <Volume2 className="w-4 h-4 text-emerald-400" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowTouchPad((v) => !v)}
            title="Ekran düymələrini göstər/gizlət"
            className={`inline-flex items-center gap-1.5 rounded-xl border font-medium transition-colors cursor-pointer ${
              isMobile ? 'p-2 text-xs' : 'px-3.5 py-2.5 text-xs'
            } ${
              showTouchPad
                ? 'bg-blue-600/90 border-blue-400 text-white'
                : 'bg-[#12151E]/90 border-white/15 text-slate-300 hover:text-white'
            }`}
          >
            <Gamepad2 className="w-4 h-4" />
            {!isMobile && (
              <span className="hidden sm:inline">Ekran Düymələri</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setInviteOpen(true)}
            title="Dostu otağa dəvət et"
            className={`inline-flex items-center gap-1.5 rounded-xl bg-emerald-600/90 hover:bg-emerald-500 border border-emerald-400/50 text-white font-semibold transition-colors cursor-pointer ${
              isMobile ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2.5 text-xs'
            }`}
          >
            <UserPlus className="w-4 h-4" />
            <span>{isMobile ? 'Dəvət' : 'Dost Dəvət Et'}</span>
          </button>
        </div>

        {/* Top Right Tabular HUD + Active Room Players List (no profile card) */}
        <div
          className={`absolute z-10 flex flex-col items-end gap-2 ${
            isMobile ? 'top-3 right-3' : 'top-4 right-4'
          }`}
        >
          <div
            className={`flex items-center rounded-xl bg-[#12151E]/90 border border-white/15 tabular-nums ${
              isMobile
                ? 'gap-2 px-2.5 py-1.5 text-xs'
                : 'gap-3 px-4 py-2.5 text-sm'
            }`}
          >
            <div className="flex items-center gap-1 text-rose-400 font-semibold">
              {Array.from({ length: hud.maxLives }).map((_, idx) => (
                <Heart
                  key={idx}
                  className={`${isMobile ? 'w-3.5 h-3.5' : 'w-4 h-4'} ${
                    idx < hud.lives
                      ? 'fill-rose-500 text-rose-500'
                      : 'text-slate-600'
                  }`}
                />
              ))}
            </div>

            <span className="text-slate-600" aria-hidden="true">
              |
            </span>

            <div className="text-slate-200 font-semibold">
              <span className="text-amber-400">{hud.score}</span>
            </div>

            {hud.totalCollectibles > 0 && (
              <>
                <span className="text-slate-600" aria-hidden="true">
                  |
                </span>
                <div className="text-emerald-400 font-semibold">
                  {hud.collected}/{hud.targetCollectibles}
                </div>
              </>
            )}

            {!isMobile && (
              <>
                <span
                  className="hidden sm:inline text-slate-600"
                  aria-hidden="true"
                >
                  |
                </span>
                <div className="hidden sm:block font-mono-code text-slate-300">
                  {formatTimer(hud.elapsedSeconds)}
                </div>
              </>
            )}
          </div>

          {/* Active Room Players List & Room Code */}
          <div
            className={`rounded-xl bg-[#12151E]/88 border border-white/15 text-xs space-y-1.5 ${
              isMobile ? 'px-2.5 py-2 max-w-[165px]' : 'px-3.5 py-2.5 min-w-[205px]'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-slate-300 border-b border-white/10 pb-1">
              <span className="inline-flex items-center gap-1 font-semibold">
                <Users className="w-3.5 h-3.5 text-emerald-400" />
                <span>Oyunçular ({displayPlayers.length})</span>
              </span>
              <button
                type="button"
                onClick={() => void handleCopyRoomCode()}
                title="Otaq kodunu kopyala"
                className="inline-flex items-center gap-1 font-mono text-[11px] text-sky-300 hover:text-white cursor-pointer"
              >
                <span>{roomId}</span>
                {copiedRoom ? (
                  <Check className="w-3 h-3 text-emerald-400" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
              </button>
            </div>

            <div className="space-y-1 max-h-24 overflow-y-auto">
              {displayPlayers.map((p) => {
                const isMe =
                  p.username.trim().toLowerCase() ===
                  user.username.trim().toLowerCase();
                return (
                  <div
                    key={p.username}
                    className="flex items-center justify-between gap-2 text-[11px]"
                  >
                    <span
                      className={`truncate font-medium ${
                        isMe ? 'text-emerald-300' : 'text-slate-200'
                      }`}
                    >
                      {p.username}
                      {isMe ? ' (Sən)' : ''}
                    </span>
                    <span className="text-amber-300 font-mono tabular-nums">
                      {isMe ? hud.score : p.score}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Quick Room Reactions & Chat Feed */}
        {hud.status === 'playing' && (
          <div
            className={`absolute z-20 flex flex-col items-end gap-1.5 ${
              showTouchPad
                ? isMobile
                  ? 'bottom-32 right-3'
                  : 'bottom-32 right-5'
                : isMobile
                  ? 'bottom-4 right-3'
                  : 'bottom-12 right-4'
            }`}
          >
            {roomChat.length > 0 && (
              <div className="flex flex-col items-end gap-1 pointer-events-none">
                {roomChat.slice(-3).map((msg) => (
                  <div
                    key={msg.id}
                    className="px-2.5 py-1 rounded-lg bg-[#12151E]/85 border border-white/12 text-[11px] text-slate-200"
                  >
                    <span className="font-semibold text-emerald-300">
                      {msg.username}:{' '}
                    </span>
                    <span>{msg.text}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#12151E]/90 border border-white/15">
              {QUICK_REACTIONS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => handleSendReaction(item)}
                  className="px-2 py-1 rounded-lg hover:bg-white/15 text-xs font-semibold text-white transition-colors cursor-pointer"
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Subtle Control Hint (Desktop only) */}
        {!isMobile && (
          <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 z-10 hidden md:block px-4 py-1.5 rounded-lg bg-[#12151E]/80 border border-white/10 text-xs text-slate-300 whitespace-nowrap">
            WASD / Oxlar: Hərəkət · Boşluq: Tullan · Siçanla sürükle: Kamera ·
            R: Yenidən
          </div>
        )}

        {/* On-Screen Directional + Jump Controls */}
        {showTouchPad && hud.status === 'playing' && (
          <>
            <div className="absolute bottom-6 left-5 z-20 grid grid-cols-3 gap-1.5 select-none">
              <div />
              <button
                type="button"
                aria-label="İrəli"
                onPointerDown={() => setVirtualAxis('forward', 1)}
                onPointerUp={() => setVirtualAxis('forward', 0)}
                onPointerLeave={() => setVirtualAxis('forward', 0)}
                className="w-12 h-12 rounded-xl bg-[#161922]/90 active:bg-blue-600 border border-white/20 flex items-center justify-center text-white cursor-pointer"
              >
                <ArrowUp className="w-5 h-5" />
              </button>
              <div />

              <button
                type="button"
                aria-label="Sola"
                onPointerDown={() => setVirtualAxis('right', -1)}
                onPointerUp={() => setVirtualAxis('right', 0)}
                onPointerLeave={() => setVirtualAxis('right', 0)}
                className="w-12 h-12 rounded-xl bg-[#161922]/90 active:bg-blue-600 border border-white/20 flex items-center justify-center text-white cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                aria-label="Geri"
                onPointerDown={() => setVirtualAxis('forward', -1)}
                onPointerUp={() => setVirtualAxis('forward', 0)}
                onPointerLeave={() => setVirtualAxis('forward', 0)}
                className="w-12 h-12 rounded-xl bg-[#161922]/90 active:bg-blue-600 border border-white/20 flex items-center justify-center text-white cursor-pointer"
              >
                <ArrowDown className="w-5 h-5" />
              </button>
              <button
                type="button"
                aria-label="Sağa"
                onPointerDown={() => setVirtualAxis('right', 1)}
                onPointerUp={() => setVirtualAxis('right', 0)}
                onPointerLeave={() => setVirtualAxis('right', 0)}
                className="w-12 h-12 rounded-xl bg-[#161922]/90 active:bg-blue-600 border border-white/20 flex items-center justify-center text-white cursor-pointer"
              >
                <ArrowRight className="w-5 h-5" />
              </button>
            </div>

            <button
              type="button"
              onPointerDown={() => setVirtualJump(true)}
              onPointerUp={() => setVirtualJump(false)}
              onPointerLeave={() => setVirtualJump(false)}
              className="absolute bottom-8 right-6 z-20 w-20 h-20 rounded-2xl bg-emerald-600/95 active:bg-emerald-500 border border-white/25 text-white font-display font-bold text-sm shadow-lg cursor-pointer select-none"
            >
              Tullan
            </button>
          </>
        )}

        {/* Context Lost Fallback */}
        {contextLost && (
          <div className="absolute inset-0 z-30 bg-[#0D0F14]/95 flex items-center justify-center p-6">
            <div className="max-w-md bg-[#161922] border border-white/15 rounded-2xl p-6 text-center space-y-4">
              <h2 className="font-display text-xl font-bold text-white">
                3D Görüntü Dayandırıldı
              </h2>
              <p className="text-sm text-slate-400">
                WebGL konteksti yenilənməlidir. Oyunu yenidən başlada
                bilərsiniz.
              </p>
              <button
                type="button"
                onClick={onExit}
                className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold cursor-pointer"
              >
                Menyuya qayıt
              </button>
            </div>
          </div>
        )}

        {/* Win / Game Over Overlay */}
        {hud.status !== 'playing' && (
          <div className="absolute inset-0 z-30 bg-[#0D0F14]/80 flex items-center justify-center p-4">
            <div className="w-full max-w-md bg-[#161922] border border-white/15 rounded-2xl p-7 text-center space-y-5">
              <div className="mx-auto w-14 h-14 rounded-2xl bg-[#1E2330] border border-white/10 flex items-center justify-center">
                {hud.status === 'won' ? (
                  <Trophy className="w-7 h-7 text-amber-400" />
                ) : (
                  <RotateCcw className="w-7 h-7 text-rose-400" />
                )}
              </div>

              <div className="space-y-1.5">
                <h2 className="font-display text-2xl font-bold text-white">
                  {hud.status === 'won' ? 'Qalib Gəldin!' : 'Oyun Bitdi'}
                </h2>
                <p className="text-sm text-slate-400">{hud.message}</p>
              </div>

              <div className="grid grid-cols-3 gap-2 py-3 px-4 rounded-xl bg-[#0D0F14] border border-white/8 text-xs tabular-nums">
                <div>
                  <div className="text-slate-500">Xal</div>
                  <div className="mt-0.5 text-base font-bold text-white">
                    {hud.score}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Müddət</div>
                  <div className="mt-0.5 text-base font-bold text-white">
                    {formatTimer(hud.elapsedSeconds)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Mükafat</div>
                  <div className="mt-0.5 text-base font-bold text-amber-400">
                    +{hud.status === 'won' ? earnedCoins : 5} Sikkə
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={handleRestart}
                  className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Yenidən Oyna</span>
                </button>

                <button
                  type="button"
                  onClick={onExit}
                  className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#1E2330] hover:bg-[#283042] border border-white/10 text-slate-200 font-medium transition-colors cursor-pointer"
                >
                  <span>Menyuya qayıt</span>
                </button>
              </div>
            </div>
          </div>
        )}
        {/* Invite Friends to Current Room Modal */}
        {inviteOpen && (
          <div className="absolute inset-0 z-40 bg-black/70 flex items-center justify-center p-4">
            <div className="w-full max-w-sm bg-[#161922] border border-white/15 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-white">
                  Dostu Otağa Dəvət Et
                </h3>
                <button
                  type="button"
                  onClick={() => setInviteOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="text-xs text-slate-400">
                Otaq kodu:{' '}
                <span className="font-mono font-bold text-sky-300">
                  {roomId}
                </span>
              </div>

              {friends.length === 0 ? (
                <p className="text-xs text-slate-400 py-3">
                  Hələ dost siyahında heç kim yoxdur. Menyudakı &ldquo;Dostlar&rdquo;
                  bölməsindən istifadəçi adı ilə dost əlavə edə bilərsən.
                </p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {friends.map((f) => {
                    const live = presenceList.find(
                      (p) =>
                        p.username.trim().toLowerCase() ===
                        f.username.trim().toLowerCase()
                    );
                    const wasSent = invitedNames[f.username];
                    return (
                      <div
                        key={f.username}
                        className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#111216] border border-white/10"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-white truncate">
                            {f.username}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {live?.statusLabel || 'Oflayn'}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            onInviteFriendToRoom(f.username, roomId, game);
                            setInvitedNames((prev) => ({
                              ...prev,
                              [f.username]: true,
                            }));
                          }}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                            wasSent
                              ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/30'
                              : 'bg-white text-[#111216] hover:bg-slate-200'
                          }`}
                        >
                          {wasSent ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>Göndərildi</span>
                            </>
                          ) : (
                            <>
                              <Send className="w-3.5 h-3.5" />
                              <span>Dəvət Et</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
