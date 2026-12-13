import { useMemo, useState } from 'react';
import {
  Download,
  Heart,
  Play,
  Plus,
  Search,
  Share2,
  UserPlus,
} from 'lucide-react';
import type {
  DeviceMode,
  FriendRecord,
  PublishedGame,
  UserPresence,
  UserProfile,
} from '../types/game';
import { GameThumbnail } from './GameThumbnail';
import { NoobPortrait } from './NoobPortrait';

interface DiscoverViewProps {
  games: PublishedGame[];
  user: UserProfile;
  deviceMode: DeviceMode;
  friends: FriendRecord[];
  presenceList: UserPresence[];
  onPlayGame: (game: PublishedGame) => void;
  onToggleLike: (gameId: string) => void;
  onShareGame: (game: PublishedGame) => void;
  onOpenStudio: () => void;
  onOpenImport: () => void;
  onOpenAvatar: () => void;
  onOpenFriends: () => void;
  onJoinFriendRoom: (presence: UserPresence) => void;
}

export function DiscoverView({
  games,
  user,
  deviceMode,
  friends,
  presenceList,
  onPlayGame,
  onToggleLike,
  onShareGame,
  onOpenStudio,
  onOpenImport,
  onOpenAvatar,
  onOpenFriends,
  onJoinFriendRoom,
}: DiscoverViewProps) {
  const isMobile = deviceMode === 'mobile';
  const [searchQuery, setSearchQuery] = useState('');
  const [scope, setScope] = useState<'mine' | 'all'>('mine');

  const presenceMap = new Map<string, UserPresence>();
  presenceList.forEach((p) => {
    presenceMap.set(p.username.trim().toLowerCase(), p);
  });

  const userNorm = user.username.trim().toLowerCase();

  const myGames = useMemo(
    () =>
      games.filter(
        (g) =>
          g.creatorName.trim().toLowerCase() === userNorm ||
          (g.importedBy ?? []).some((u) => u.trim().toLowerCase() === userNorm)
      ),
    [games, userNorm]
  );

  const hasOtherAccountGames = games.length > myGames.length;
  const scopedGames = scope === 'mine' ? myGames : games;

  const filteredGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return scopedGames;
    return scopedGames.filter(
      (g) =>
        g.title.toLowerCase().includes(q) ||
        g.description.toLowerCase().includes(q) ||
        g.creatorName.toLowerCase().includes(q) ||
        g.shareCode.toLowerCase().includes(q)
    );
  }, [scopedGames, searchQuery]);

  return (
    <main
      className={`mx-auto ${
        isMobile
          ? 'px-3.5 py-4 space-y-5'
          : 'max-w-7xl px-6 py-8 space-y-8'
      }`}
    >
      {/* Roblox-style Home User Greeting Row with Clickable Poblox Noob Avatar */}
      <section
        className={`flex justify-between gap-4 ${
          isMobile
            ? 'flex-col items-stretch'
            : 'flex-col sm:flex-row sm:items-center'
        }`}
      >
        <button
          type="button"
          onClick={onOpenAvatar}
          title="Avatarı düzənləmək üçün kliklə"
          className="group flex items-center gap-3.5 text-left cursor-pointer w-fit"
        >
          <div className="transition-transform group-hover:scale-105">
            <NoobPortrait
              config={user.avatarConfig}
              sizeClass={isMobile ? 'w-14 h-14' : 'w-16 h-16'}
            />
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <h1
                className={`font-display font-bold text-white tracking-tight group-hover:underline ${
                  isMobile ? 'text-lg' : 'text-2xl'
                }`}
              >
                {user.username}
              </h1>
              <span className="text-xs text-slate-400">
                @{user.username.toLowerCase().replace(/\s+/g, '_')}
              </span>
            </div>
            <p className="text-xs text-slate-400 tabular-nums mt-0.5">
              Dostlar: {friends.length} · Oyunlar: {myGames.length} · Avatarı
              düzənlə
            </p>
          </div>
        </button>

        <div className={isMobile ? 'relative w-full' : 'relative w-full sm:w-80'}>
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Oyun axtar..."
            className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#191B1F] border border-white/12 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-white/40 transition-colors"
          />
        </div>
      </section>

      {/* Roblox-style Friends Row */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-white">
            Dostlar ({friends.length})
          </h2>
          <button
            type="button"
            onClick={onOpenFriends}
            className="text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
          >
            Hamısına bax →
          </button>
        </div>

        <div className="flex items-stretch gap-3 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={onOpenFriends}
            className={`flex flex-col items-center justify-center gap-2 p-3 rounded-xl bg-[#191B1F] border border-white/10 hover:border-white/25 transition-colors shrink-0 cursor-pointer ${
              isMobile ? 'w-24' : 'w-32'
            }`}
          >
            <div className="w-12 h-12 rounded-full bg-[#111216] border border-white/12 flex items-center justify-center text-slate-300">
              <UserPlus className="w-5 h-5" />
            </div>
            <span className="text-xs font-medium text-slate-300 whitespace-nowrap">
              Dost tap
            </span>
          </button>

          {friends.length === 0 ? (
            <div className="flex items-center text-xs text-slate-500 px-2">
              Hələ dost əlavə edilməyib.
            </div>
          ) : (
            friends.map((friend) => {
              const live = presenceMap.get(
                friend.username.trim().toLowerCase()
              );
              const isPlaying = live?.status === 'playing' && !!live.roomId;
              const isOnline = !!live && live.status !== 'offline';
              return (
                <div
                  key={friend.username}
                  className={`flex flex-col items-center justify-between gap-2 p-3 rounded-xl bg-[#191B1F] border border-white/10 shrink-0 ${
                    isMobile ? 'w-28' : 'w-36'
                  }`}
                >
                  <button
                    type="button"
                    onClick={onOpenFriends}
                    className="flex flex-col items-center gap-1.5 w-full cursor-pointer"
                  >
                    <div className="relative">
                      <NoobPortrait
                        config={live?.avatarConfig ?? friend.avatarConfig}
                        sizeClass="w-12 h-12"
                      />
                      <span
                        className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-[#191B1F] ${
                          isPlaying
                            ? 'bg-emerald-400'
                            : isOnline
                              ? 'bg-sky-400'
                              : 'bg-slate-500'
                        }`}
                      />
                    </div>
                    <span className="text-xs font-semibold text-white truncate max-w-full">
                      {friend.username}
                    </span>
                    <span
                      className={`text-[10px] truncate max-w-full ${
                        isPlaying
                          ? 'text-emerald-400'
                          : isOnline
                            ? 'text-sky-300'
                            : 'text-slate-500'
                      }`}
                    >
                      {live?.statusLabel || 'Oflayn'}
                    </span>
                  </button>

                  {isPlaying && live && (
                    <button
                      type="button"
                      onClick={() => onJoinFriendRoom(live)}
                      className="w-full py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold cursor-pointer"
                    >
                      Qoşul
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Games Section */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-display text-lg font-bold text-white">
              Oyunlar
            </h2>

            {hasOtherAccountGames && (
              <div className="flex items-center gap-1 p-1 rounded-lg bg-[#191B1F] border border-white/10">
                <button
                  type="button"
                  onClick={() => setScope('mine')}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    scope === 'mine'
                      ? 'bg-white text-[#111216]'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Mənim ({myGames.length})
                </button>
                <button
                  type="button"
                  onClick={() => setScope('all')}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    scope === 'all'
                      ? 'bg-white text-[#111216]'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Hamısı ({games.length})
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenImport}
              className={`inline-flex items-center gap-1.5 rounded-lg bg-[#191B1F] hover:bg-[#23262D] border border-white/12 font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap ${
                isMobile ? 'px-3 py-2 text-xs' : 'px-4 py-2.5 text-sm'
              }`}
            >
              <Download className="w-4 h-4" />
              <span>Oyun Kodu ilə Yüklə</span>
            </button>

            <button
              type="button"
              onClick={onOpenStudio}
              className={`inline-flex items-center gap-1.5 rounded-lg bg-white hover:bg-slate-200 text-[#111216] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                isMobile ? 'px-3 py-2 text-xs' : 'px-5 py-2.5 text-sm'
              }`}
            >
              <Plus className="w-4 h-4" />
              <span>Oyun Yarat</span>
            </button>
          </div>
        </div>

        {filteredGames.length === 0 ? (
          <div
            className={`bg-[#191B1F] border border-white/10 rounded-xl text-center space-y-3 ${
              isMobile ? 'p-6' : 'p-12 sm:p-14'
            }`}
          >
            <h3 className="font-display text-lg font-bold text-white">
              {scopedGames.length === 0
                ? 'Hələ oyun əlavə edilməyib'
                : 'Axtarışa uyğun oyun tapılmadı'}
            </h3>
            <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto">
              {scopedGames.length === 0
                ? 'Poblox ana menyusu hazırdır. İstədiyin vaxt öz oyununu yarada və ya paylaşım kodu ilə oyun əlavə edə bilərsən.'
                : 'Başqa açar sözlə yoxlayın.'}
            </p>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onOpenStudio}
                className={`inline-flex items-center justify-center gap-2 rounded-lg bg-white hover:bg-slate-200 text-[#111216] font-bold transition-colors cursor-pointer ${
                  isMobile ? 'w-full py-2.5 px-4 text-sm' : 'px-6 py-3 text-sm'
                }`}
              >
                <Plus className="w-4 h-4" />
                <span>Oyun Yarat</span>
              </button>
              <button
                type="button"
                onClick={onOpenImport}
                className={`inline-flex items-center justify-center gap-2 rounded-lg bg-[#111216] hover:bg-[#23262D] border border-white/15 font-medium text-slate-200 transition-colors cursor-pointer ${
                  isMobile ? 'w-full py-2.5 px-4 text-sm' : 'px-6 py-3 text-sm'
                }`}
              >
                <Download className="w-4 h-4" />
                <span>Oyun Kodu ilə Yüklə</span>
              </button>
            </div>
          </div>
        ) : (
          <div
            className={`grid gap-4 ${
              isMobile
                ? 'grid-cols-1'
                : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
            }`}
          >
            {filteredGames.map((game) => (
              <article
                key={game.id}
                className="group bg-[#191B1F] border border-white/10 hover:border-white/25 rounded-xl overflow-hidden flex flex-col transition-colors"
              >
                <div className="relative aspect-video overflow-hidden border-b border-white/10">
                  <GameThumbnail
                    theme={game.theme}
                    blueprint={game.blueprint}
                    className="w-full h-full"
                  />
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1">
                    <h3 className="font-display text-base font-bold text-white truncate">
                      {game.title}
                    </h3>
                    <div className="text-xs text-slate-400 truncate">
                      {game.creatorName} · {game.category}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/8">
                    <div className="flex items-center gap-2.5 text-xs text-slate-400 tabular-nums">
                      <span>{game.plays}</span>
                      <button
                        type="button"
                        onClick={() => onToggleLike(game.id)}
                        className={`inline-flex items-center gap-1 cursor-pointer ${
                          game.likedByMe
                            ? 'text-rose-400 font-semibold'
                            : 'text-slate-400 hover:text-rose-400'
                        }`}
                      >
                        <Heart
                          className={`w-3.5 h-3.5 ${
                            game.likedByMe ? 'fill-current' : ''
                          }`}
                        />
                        <span>{game.likes}</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onShareGame(game)}
                        title="Paylaşım kodu"
                        className="p-2 rounded-lg bg-[#111216] border border-white/10 text-slate-300 hover:text-white cursor-pointer"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onPlayGame(game)}
                        className={`inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold cursor-pointer ${
                          isMobile ? 'px-3.5 py-2 text-xs' : 'px-4 py-2 text-sm'
                        }`}
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Oyna</span>
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
