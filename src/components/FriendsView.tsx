import { useState } from 'react';
import {
  BellRing,
  Check,
  DoorOpen,
  Gamepad2,
  Play,
  Send,
  Sparkles,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  DeviceMode,
  FriendRecord,
  FriendRequest,
  UserPresence,
  UserProfile,
} from '../types/game';
import { NoobPortrait } from './NoobPortrait';

interface FriendsViewProps {
  user: UserProfile;
  deviceMode: DeviceMode;
  friends: FriendRecord[];
  incomingRequests: FriendRequest[];
  presenceList: UserPresence[];
  onSendRequest: (username: string) => {
    ok: boolean;
    message?: string;
    error?: string;
  };
  onAddDirect: (username: string) => {
    ok: boolean;
    message?: string;
    error?: string;
  };
  onAcceptRequest: (requestId: string) => void;
  onDeclineRequest: (requestId: string) => void;
  onRemoveFriend: (username: string) => void;
  onJoinFriendRoom: (presence: UserPresence) => void;
  onInviteFriend: (friendUsername: string) => void;
  onJoinRoomCode: (roomCode: string) => Promise<{ ok: boolean; error?: string }>;
  onEnableTestFriend: () => void;
  onTriggerTestInvite: () => void;
}

function getPresenceMeta(presence?: UserPresence) {
  if (!presence || presence.status === 'offline') {
    return {
      label: 'Oflayn',
      dotClass: 'bg-slate-500',
      textClass: 'text-slate-400',
      isOnline: false,
      isPlaying: false,
    };
  }
  if (presence.status === 'playing') {
    return {
      label: presence.statusLabel || `Oyunda: ${presence.gameTitle ?? 'Oyun'}`,
      dotClass: 'bg-emerald-400',
      textClass: 'text-emerald-400',
      isOnline: true,
      isPlaying: true,
    };
  }
  if (presence.status === 'studio') {
    return {
      label: presence.statusLabel || 'Oyun Yaradır (AI Studio)',
      dotClass: 'bg-amber-400',
      textClass: 'text-amber-300',
      isOnline: true,
      isPlaying: false,
    };
  }
  return {
    label: presence.statusLabel || 'Onlayn (Menyuda)',
    dotClass: 'bg-sky-400',
    textClass: 'text-sky-300',
    isOnline: true,
    isPlaying: false,
  };
}

export function FriendsView({
  user,
  deviceMode,
  friends,
  incomingRequests,
  presenceList,
  onSendRequest,
  onAddDirect,
  onAcceptRequest,
  onDeclineRequest,
  onRemoveFriend,
  onJoinFriendRoom,
  onInviteFriend,
  onJoinRoomCode,
  onEnableTestFriend,
  onTriggerTestInvite,
}: FriendsViewProps) {
  const isMobile = deviceMode === 'mobile';
  const [targetUsername, setTargetUsername] = useState('');
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [feedback, setFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [joiningRoom, setJoiningRoom] = useState(false);

  const presenceByKey = new Map<string, UserPresence>();
  presenceList.forEach((p) => {
    presenceByKey.set(p.username.trim().toLowerCase(), p);
  });

  const otherOnlineUsers = presenceList.filter(
    (p) =>
      p.status !== 'offline' &&
      p.username.trim().toLowerCase() !== user.username.trim().toLowerCase() &&
      !friends.some(
        (f) => f.username.trim().toLowerCase() === p.username.trim().toLowerCase()
      )
  );

  const handleSendRequest = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onSendRequest(targetUsername);
    if (res.ok) {
      setFeedback({ type: 'ok', text: res.message || 'Sorğu göndərildi!' });
      setTargetUsername('');
    } else {
      setFeedback({ type: 'err', text: res.error || 'Sorğu göndərilmədi.' });
    }
  };

  const handleAddDirect = () => {
    const res = onAddDirect(targetUsername);
    if (res.ok) {
      setFeedback({ type: 'ok', text: res.message || 'Dost əlavə edildi!' });
      setTargetUsername('');
    } else {
      setFeedback({ type: 'err', text: res.error || 'Dost əlavə edilmədi.' });
    }
  };

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomCodeInput.trim()) return;
    setJoiningRoom(true);
    const res = await onJoinRoomCode(roomCodeInput);
    setJoiningRoom(false);
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error || 'Otaq tapılmadı.' });
    }
  };

  return (
    <main
      className={`mx-auto ${
        isMobile ? 'px-3.5 py-4 space-y-5' : 'max-w-6xl px-6 py-8 space-y-7'
      }`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1
            className={`font-display font-bold text-white flex items-center gap-2.5 ${
              isMobile ? 'text-xl' : 'text-2xl'
            }`}
          >
            <Users className="w-6 h-6 text-emerald-400" />
            <span>Dostlar və Birlikdə Oyun</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            İstifadəçi adı ilə dost əlavə et, canlı statusunu gör və eyni otağa
            qoşularaq birlikdə oyna.
          </p>
        </div>

        {/* Single-tab Test Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onEnableTestFriend}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#191B1F] hover:bg-[#23262D] border border-white/15 text-xs font-semibold text-amber-300 cursor-pointer transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Test Dostu Əlavə Et</span>
          </button>

          <button
            type="button"
            onClick={onTriggerTestInvite}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#191B1F] hover:bg-[#23262D] border border-white/15 text-xs font-semibold text-sky-300 cursor-pointer transition-colors"
          >
            <BellRing className="w-3.5 h-3.5" />
            <span>Test Dəvəti Al</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-sm ${
            feedback.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="p-1 rounded hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Add Friend + Join Room Grid */}
      <div
        className={`grid gap-4 ${
          isMobile ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-2'
        }`}
      >
        {/* Add Friend Form */}
        <form
          onSubmit={handleSendRequest}
          className="bg-[#191B1F] border border-white/10 rounded-xl p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <UserPlus className="w-4 h-4 text-emerald-400" />
            <span>İstifadəçi Adı ilə Dost Əlavə Et</span>
          </div>

          <input
            type="text"
            value={targetUsername}
            onChange={(e) => setTargetUsername(e.target.value)}
            placeholder="Məs: Aylin_Test və ya dostunun ləqəbi"
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#111216] border border-white/12 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-white/40"
          />

          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-white hover:bg-slate-200 text-[#111216] text-xs sm:text-sm font-bold cursor-pointer transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Sorğu Göndər</span>
            </button>

            <button
              type="button"
              onClick={handleAddDirect}
              className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#111216] hover:bg-[#23262D] border border-white/15 text-slate-200 text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Birbaşa Əlavə Et</span>
            </button>
          </div>
        </form>

        {/* Join Room by Code Form */}
        <form
          onSubmit={handleJoinRoom}
          className="bg-[#191B1F] border border-white/10 rounded-xl p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <DoorOpen className="w-4 h-4 text-sky-400" />
            <span>Otaq Kodu ilə Qoşul</span>
          </div>

          <input
            type="text"
            value={roomCodeInput}
            onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
            placeholder="Məs: ODA-TEST və ya ODA-X7K2"
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#111216] border border-white/12 text-sm text-white font-mono placeholder:text-slate-500 focus:outline-none focus:border-white/40 uppercase"
          />

          <button
            type="submit"
            disabled={joiningRoom}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs sm:text-sm font-bold cursor-pointer transition-colors"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>{joiningRoom ? 'Otaq axtarılır...' : 'Otağa Qoşul'}</span>
          </button>
        </form>
      </div>

      {/* Incoming Friend Requests */}
      {incomingRequests.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-base font-bold text-white">
            Gələn Dostluq Sorğuları ({incomingRequests.length})
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {incomingRequests.map((req) => (
              <div
                key={req.id}
                className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#191B1F] border border-amber-400/30"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <NoobPortrait config={req.fromAvatar} sizeClass="w-11 h-11" />
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white truncate">
                      {req.fromUsername}
                    </div>
                    <div className="text-xs text-amber-300">
                      Sənə dostluq sorğusu göndərib
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onAcceptRequest(req.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Qəbul Et</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeclineRequest(req.id)}
                    aria-label="Rədd Et"
                    className="p-1.5 rounded-lg bg-[#111216] border border-white/10 text-slate-400 hover:text-rose-400 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Active Online Discovery Strip (great for testing across 2 browser tabs) */}
      {otherOnlineUsers.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="font-display text-sm font-bold text-slate-300">
            Hazırda Onlayn Oyunçular ({otherOnlineUsers.length})
          </h2>
          <div className="flex items-center gap-3 overflow-x-auto pb-1">
            {otherOnlineUsers.map((p) => (
              <div
                key={p.username}
                className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-[#191B1F] border border-white/10 shrink-0"
              >
                <NoobPortrait config={p.avatarConfig} sizeClass="w-9 h-9" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">
                    {p.username}
                  </div>
                  <div className="text-[11px] text-emerald-400 truncate max-w-[140px]">
                    {p.statusLabel}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const res = onAddDirect(p.username);
                    setFeedback(
                      res.ok
                        ? { type: 'ok', text: res.message || 'Əlavə edildi!' }
                        : { type: 'err', text: res.error || 'Xəta' }
                    );
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-white text-[#111216] text-xs font-bold cursor-pointer hover:bg-slate-200"
                >
                  + Dost Et
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Friends List */}
      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold text-white">
          Dostlar Siyahısı ({friends.length})
        </h2>

        {friends.length === 0 ? (
          <div className="bg-[#191B1F] border border-white/10 rounded-xl p-8 text-center space-y-3">
            <p className="text-sm text-slate-300 font-medium">
              Hələ dost siyahın boşdur.
            </p>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Başqa pəncərədə yeni hesab açıb adını yuxarıdakı xanaya yaz və ya
              tək pəncərədə yoxlamaq üçün &ldquo;Test Dostu Əlavə Et&rdquo;
              düyməsinə bas.
            </p>
          </div>
        ) : (
          <div
            className={`grid gap-3 ${
              isMobile ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'
            }`}
          >
            {friends.map((friend) => {
              const live = presenceByKey.get(
                friend.username.trim().toLowerCase()
              );
              const meta = getPresenceMeta(live);
              return (
                <div
                  key={friend.username}
                  className="bg-[#191B1F] border border-white/10 rounded-xl p-4 flex flex-col justify-between gap-3.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative shrink-0">
                        <NoobPortrait
                          config={live?.avatarConfig ?? friend.avatarConfig}
                          sizeClass="w-12 h-12"
                        />
                        <span
                          className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-[#191B1F] ${meta.dotClass}`}
                        />
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-display text-base font-bold text-white truncate">
                            {friend.username}
                          </span>
                          {friend.isSimulated && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 text-[10px] font-semibold">
                              Test
                            </span>
                          )}
                        </div>
                        <div className={`text-xs font-medium mt-0.5 ${meta.textClass}`}>
                          {meta.label}
                        </div>
                        {meta.isPlaying && live?.roomId && (
                          <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                            Otaq: {live.roomId}
                          </div>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onRemoveFriend(friend.username)}
                      title="Dostu sil"
                      className="p-2 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-white/5 cursor-pointer transition-colors"
                    >
                      <UserMinus className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/8">
                    {meta.isPlaying && live?.roomId ? (
                      <button
                        type="button"
                        onClick={() => onJoinFriendRoom(live)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer transition-colors"
                      >
                        <Gamepad2 className="w-3.5 h-3.5" />
                        <span>Birlikdə Oyna / Qoşul</span>
                      </button>
                    ) : (
                      <div className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#111216] border border-white/8 text-slate-500 text-xs font-medium">
                        <span>Hazırda oyunda deyil</span>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => onInviteFriend(friend.username)}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-white hover:bg-slate-200 text-[#111216] text-xs font-bold cursor-pointer transition-colors"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Dəvət Göndər</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
