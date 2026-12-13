import { useCallback, useEffect, useState } from 'react';
import { BellRing, Check, X } from 'lucide-react';
import { AuthScreen } from './components/AuthScreen';
import { AvatarView } from './components/AvatarView';
import { DeviceSelectScreen } from './components/DeviceSelectScreen';
import { DiscoverView } from './components/DiscoverView';
import { FriendsView } from './components/FriendsView';
import { MobileBottomNav } from './components/MobileBottomNav';
import { NoobPortrait } from './components/NoobPortrait';
import { OfflineIndicator } from './components/PWAInstallButton';
import { PlayView } from './components/PlayView';
import { SettingsView } from './components/SettingsView';
import { ImportGameModal, ShareGameModal } from './components/ShareModals';
import { SideDrawer } from './components/SideDrawer';
import { StudioView } from './components/StudioView';
import { type ActiveTab, TopNav } from './components/TopNav';
import { BUILT_IN_GAMES } from './data/builtInGames';
import { authService } from './services/authService';
import { friendsService } from './services/friendsService';
import { generateRoomId, realtimeService } from './services/realtimeService';
import { storageService } from './services/storageService';
import type {
  DeviceMode,
  FriendRecord,
  FriendRequest,
  GameInvite,
  PublishedGame,
  UserPresence,
  UserProfile,
} from './types/game';

export default function App() {
  const [deviceMode, setDeviceMode] = useState<DeviceMode | null>(null);
  const [user, setUser] = useState<UserProfile | null>(() =>
    authService.getCurrentUser()
  );
  const [games, setGames] = useState<PublishedGame[]>(() =>
    storageService.getGames(authService.getCurrentUser()?.username)
  );
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [playingGame, setPlayingGame] = useState<PublishedGame | null>(null);
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [sharingGame, setSharingGame] = useState<PublishedGame | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [presenceList, setPresenceList] = useState<UserPresence[]>(() =>
    realtimeService.getAllPresence()
  );
  const [friends, setFriends] = useState<FriendRecord[]>(() => {
    const u = authService.getCurrentUser();
    return u ? friendsService.getFriends(u.username) : [];
  });
  const [incomingRequests, setIncomingRequests] = useState<FriendRequest[]>(
    () => {
      const u = authService.getCurrentUser();
      return u ? friendsService.getIncomingRequests(u.username) : [];
    }
  );
  const [pendingInvites, setPendingInvites] = useState<GameInvite[]>([]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3400);
  }, []);

  const refreshFriendsState = useCallback((username?: string) => {
    if (!username) {
      setFriends([]);
      setIncomingRequests([]);
      return;
    }
    setFriends(friendsService.getFriends(username));
    setIncomingRequests(friendsService.getIncomingRequests(username));
  }, []);

  // Broadcast live user presence whenever user, tab, or active game room changes
  useEffect(() => {
    if (!user) {
      realtimeService.clearPresence();
      return;
    }

    if (playingGame && activeRoomId) {
      realtimeService.updatePresence({
        username: user.username,
        avatarConfig: user.avatarConfig,
        status: 'playing',
        statusLabel: `Oyunda: ${playingGame.title}`,
        gameId: playingGame.id,
        gameTitle: playingGame.title,
        roomId: activeRoomId,
        gameSnapshot: playingGame,
        updatedAt: Date.now(),
      });
    } else if (activeTab === 'studio') {
      realtimeService.updatePresence({
        username: user.username,
        avatarConfig: user.avatarConfig,
        status: 'studio',
        statusLabel: 'Oyun Yaradır (AI Studio)',
        updatedAt: Date.now(),
      });
    } else {
      realtimeService.updatePresence({
        username: user.username,
        avatarConfig: user.avatarConfig,
        status: 'menu',
        statusLabel: 'Onlayn (Menyuda)',
        updatedAt: Date.now(),
      });
    }
  }, [user, activeTab, playingGame, activeRoomId]);

  // Subscribe to real-time presence, friend requests, accepts, and game invites
  useEffect(() => {
    const unsubPresence = realtimeService.onPresenceChange((list) => {
      setPresenceList(list);
      if (user) {
        setFriends(friendsService.getFriends(user.username));
      }
    });

    const unsubReq = realtimeService.onFriendRequestReceived((req) => {
      if (!user) return;
      if (req.toUsername.trim().toLowerCase() !== user.username.trim().toLowerCase()) {
        return;
      }
      friendsService.persistIncomingRequest(req);
      refreshFriendsState(user.username);
      showToast(`${req.fromUsername} sənə dostluq sorğusu göndərdi!`);
    });

    const unsubAccept = realtimeService.onFriendAccepted((friend) => {
      if (!user) return;
      friendsService.persistAcceptedFriend(user.username, friend);
      refreshFriendsState(user.username);
      showToast(`${friend.username} dost siyahına qoşuldu!`);
    });

    const unsubInvite = realtimeService.onInviteReceived((invite) => {
      if (!user) return;
      if (
        invite.toUsername.trim().toLowerCase() !==
        user.username.trim().toLowerCase()
      ) {
        return;
      }
      setPendingInvites((prev) =>
        prev.some((i) => i.id === invite.id) ? prev : [invite, ...prev]
      );
    });

    const handleStorage = () => {
      if (user) refreshFriendsState(user.username);
    };
    window.addEventListener('storage', handleStorage);

    return () => {
      unsubPresence();
      unsubReq();
      unsubAccept();
      unsubInvite();
      window.removeEventListener('storage', handleStorage);
    };
  }, [user, refreshFriendsState, showToast]);

  const handleSelectDevice = (mode: DeviceMode) => {
    setDeviceMode(mode);
  };

  const handleSwitchDevice = (mode: DeviceMode) => {
    setDeviceMode(mode);
    showToast(
      mode === 'mobile'
        ? 'Telefon görünüşünə keçildi'
        : 'Kompüter görünüşünə keçildi'
    );
  };

  const handleLogin = (loggedUser: UserProfile) => {
    setUser(loggedUser);
    setGames(storageService.getGames(loggedUser.username));
    refreshFriendsState(loggedUser.username);
    setActiveTab('home');
    showToast(`Xoş gəldin, ${loggedUser.username}!`);
  };

  const handleUpdateUser = async (
    updated: UserProfile
  ): Promise<{ ok: boolean; error?: string }> => {
    const previousUsername = user?.username;
    const res = await authService.updateProfile(updated);
    if (res.error || !res.user) {
      return { ok: false, error: res.error || 'Hesab yenilənmədi.' };
    }

    if (
      previousUsername &&
      previousUsername.toLowerCase() !== res.user.username.toLowerCase()
    ) {
      storageService.renameCreator(previousUsername, res.user.username);
    }

    setUser(res.user);
    setGames(storageService.getGames(res.user.username));
    refreshFriendsState(res.user.username);
    return { ok: true };
  };

  const handleAvatarUpdate = (updated: UserProfile) => {
    void handleUpdateUser(updated);
  };

  const handleLogout = async () => {
    realtimeService.clearPresence();
    await authService.signOut();
    setPlayingGame(null);
    setActiveRoomId(null);
    setDrawerOpen(false);
    setPendingInvites([]);
    setUser(null);
    refreshFriendsState(undefined);
    showToast('Hesabdan çıxış edildi.');
  };

  const handlePlayGame = (game: PublishedGame, existingRoomId?: string) => {
    const updated = storageService.incrementPlay(game.id, user?.username);
    setGames(updated);
    const fresh = updated.find((g) => g.id === game.id) ?? game;
    const roomId = existingRoomId?.trim().toUpperCase() || generateRoomId();
    setActiveRoomId(roomId);
    setPlayingGame(fresh);
  };

  const handleExitGame = () => {
    setPlayingGame(null);
    setActiveRoomId(null);
  };

  const handleToggleLike = (gameId: string) => {
    const updated = storageService.toggleLike(gameId, user?.username);
    setGames(updated);
  };

  const handleEarnCoins = (amount: number) => {
    if (!user) return;
    const nextUser: UserProfile = {
      ...user,
      coins: user.coins + amount,
    };
    setUser(nextUser);
    void authService.updateProfile(nextUser);
  };

  const handleGamePublished = (published: PublishedGame) => {
    setGames(storageService.getGames(user?.username));
    showToast(`"${published.title}" yayımlandı! Kod: ${published.shareCode}`);
  };

  const handleImported = (imported: PublishedGame) => {
    setGames(storageService.getGames(user?.username));
    setImportOpen(false);
    showToast(`"${imported.title}" idxal olundu!`);
    handlePlayGame(imported);
  };

  // --- Friends & Multiplayer Actions ---
  const handleSendFriendRequest = (targetUsername: string) => {
    if (!user) return { ok: false, error: 'Əvvəlcə daxil olun.' };
    const res = friendsService.sendFriendRequest(user, targetUsername);
    refreshFriendsState(user.username);
    return res;
  };

  const handleAddFriendDirect = (targetUsername: string) => {
    if (!user) return { ok: false, error: 'Əvvəlcə daxil olun.' };
    const res = friendsService.addFriendDirect(user, targetUsername);
    refreshFriendsState(user.username);
    return res;
  };

  const handleAcceptFriendRequest = (requestId: string) => {
    if (!user) return;
    const res = friendsService.acceptFriendRequest(user, requestId);
    refreshFriendsState(user.username);
    if (res.ok && res.message) showToast(res.message);
  };

  const handleDeclineFriendRequest = (requestId: string) => {
    if (!user) return;
    friendsService.declineFriendRequest(user, requestId);
    refreshFriendsState(user.username);
  };

  const handleRemoveFriend = (friendUsername: string) => {
    if (!user) return;
    friendsService.removeFriend(user, friendUsername);
    refreshFriendsState(user.username);
    showToast(`${friendUsername} dost siyahısından çıxarıldı.`);
  };

  const handleJoinFriendRoom = async (presence: UserPresence) => {
    if (!presence.roomId) {
      showToast('Dost hazırda aktiv otaqda deyil.');
      return;
    }
    const targetGame =
      presence.gameSnapshot ??
      (await realtimeService.lookupRoom(presence.roomId)) ??
      games.find((g) => g.id === presence.gameId) ??
      BUILT_IN_GAMES[0];

    handlePlayGame(targetGame, presence.roomId);
    showToast(`${presence.username} ilə ${presence.roomId} otağına qoşuldun!`);
  };

  const handleJoinRoomCode = async (
    roomCode: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const clean = roomCode.trim().toUpperCase();
    if (!clean) {
      return { ok: false, error: 'Otaq kodunu daxil edin.' };
    }
    const found = await realtimeService.lookupRoom(clean);
    if (!found) {
      return {
        ok: false,
        error: `"${clean}" kodlu aktiv otaq tapılmadı.`,
      };
    }
    handlePlayGame(found, clean);
    showToast(`${clean} otağına qoşuldun!`);
    return { ok: true };
  };

  const handleInviteFriendToRoom = (
    friendUsername: string,
    roomId: string,
    game: PublishedGame
  ) => {
    if (!user) return;
    realtimeService.sendGameInvite({
      id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      fromUsername: user.username,
      fromAvatar: user.avatarConfig,
      toUsername: friendUsername,
      roomId,
      game,
      createdAt: Date.now(),
    });
    showToast(`${friendUsername} oyun otağına dəvət olundu!`);
  };

  const handleInviteFriendFromPanel = (friendUsername: string) => {
    if (!user) return;
    if (playingGame && activeRoomId) {
      handleInviteFriendToRoom(friendUsername, activeRoomId, playingGame);
      return;
    }

    const userNorm = user.username.trim().toLowerCase();
    const preferredGame =
      games.find((g) => g.creatorName.trim().toLowerCase() === userNorm) ??
      games[0] ??
      BUILT_IN_GAMES[0];
    const newRoomId = generateRoomId();
    handlePlayGame(preferredGame, newRoomId);
    handleInviteFriendToRoom(friendUsername, newRoomId, preferredGame);
  };

  const handleEnableTestFriend = () => {
    if (!user) return;
    const hostGame = games[0] ?? BUILT_IN_GAMES[0];
    const sim = friendsService.enableSimulatedTestFriend(user, hostGame);
    refreshFriendsState(user.username);
    showToast(`${sim.username} dost siyahısına əlavə edildi (Otaq: ODA-TEST)!`);
  };

  const handleTriggerTestInvite = () => {
    if (!user) return;
    friendsService.enableSimulatedTestFriend(user, games[0] ?? BUILT_IN_GAMES[0]);
    refreshFriendsState(user.username);
    realtimeService.triggerSimulatedInviteToMe(user.username);
  };

  const handleAcceptInvite = (invite: GameInvite) => {
    setPendingInvites((prev) => prev.filter((i) => i.id !== invite.id));
    setDrawerOpen(false);
    setImportOpen(false);
    setSharingGame(null);
    handlePlayGame(invite.game, invite.roomId);
    showToast(`${invite.fromUsername} ilə oyuna qoşuldun!`);
  };

  const handleDeclineInvite = (inviteId: string) => {
    setPendingInvites((prev) => prev.filter((i) => i.id !== inviteId));
  };

  // 1. Ask device BEFORE anything else
  if (!deviceMode) {
    return <DeviceSelectScreen onSelect={handleSelectDevice} />;
  }

  // 2. Account sign-in / sign-up screen adapted to chosen device
  if (!user) {
    return (
      <AuthScreen
        deviceMode={deviceMode}
        onLogin={handleLogin}
        onChangeDevice={() => setDeviceMode(null)}
      />
    );
  }

  const isMobile = deviceMode === 'mobile';
  const activeInvite = pendingInvites[0] ?? null;

  return (
    <div
      className={
        isMobile
          ? 'min-h-screen bg-[#090A0D] flex justify-center text-[#F1F5F9]'
          : 'min-h-screen bg-[#111216] text-[#F1F5F9] flex flex-col'
      }
    >
      <div
        className={
          isMobile
            ? 'w-full max-w-[430px] min-h-screen bg-[#111216] sm:border-x sm:border-white/15 flex flex-col relative'
            : 'min-h-screen flex flex-col flex-1'
        }
      >
        <TopNav
          user={user}
          activeTab={activeTab}
          deviceMode={deviceMode}
          pendingRequestCount={incomingRequests.length}
          onToggleDrawer={() => setDrawerOpen(true)}
          onSelectTab={setActiveTab}
        />

        <SideDrawer
          open={drawerOpen}
          user={user}
          activeTab={activeTab}
          deviceMode={deviceMode}
          onClose={() => setDrawerOpen(false)}
          onSelectTab={setActiveTab}
          onOpenImport={() => setImportOpen(true)}
          onSwitchDevice={handleSwitchDevice}
          onLogout={() => {
            void handleLogout();
          }}
        />

        <div className="flex-1">
          {activeTab === 'home' && (
            <DiscoverView
              games={games}
              user={user}
              deviceMode={deviceMode}
              friends={friends}
              presenceList={presenceList}
              onPlayGame={(g) => handlePlayGame(g)}
              onToggleLike={handleToggleLike}
              onShareGame={(g) => setSharingGame(g)}
              onOpenStudio={() => setActiveTab('studio')}
              onOpenImport={() => setImportOpen(true)}
              onOpenAvatar={() => setActiveTab('avatar')}
              onOpenFriends={() => setActiveTab('friends')}
              onJoinFriendRoom={(p) => {
                void handleJoinFriendRoom(p);
              }}
            />
          )}

          {activeTab === 'friends' && (
            <FriendsView
              user={user}
              deviceMode={deviceMode}
              friends={friends}
              incomingRequests={incomingRequests}
              presenceList={presenceList}
              onSendRequest={handleSendFriendRequest}
              onAddDirect={handleAddFriendDirect}
              onAcceptRequest={handleAcceptFriendRequest}
              onDeclineRequest={handleDeclineFriendRequest}
              onRemoveFriend={handleRemoveFriend}
              onJoinFriendRoom={(p) => {
                void handleJoinFriendRoom(p);
              }}
              onInviteFriend={handleInviteFriendFromPanel}
              onJoinRoomCode={handleJoinRoomCode}
              onEnableTestFriend={handleEnableTestFriend}
              onTriggerTestInvite={handleTriggerTestInvite}
            />
          )}

          {activeTab === 'avatar' && (
            <AvatarView
              user={user}
              deviceMode={deviceMode}
              onUpdateUser={handleAvatarUpdate}
            />
          )}

          {activeTab === 'studio' && (
            <StudioView
              user={user}
              deviceMode={deviceMode}
              onGamePublished={handleGamePublished}
              onPlayPublished={(g) => handlePlayGame(g)}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              user={user}
              deviceMode={deviceMode}
              onSwitchDevice={handleSwitchDevice}
              onUpdateUser={handleUpdateUser}
              onLogout={() => {
                void handleLogout();
              }}
            />
          )}
        </div>

        {isMobile && (
          <MobileBottomNav activeTab={activeTab} onSelectTab={setActiveTab} />
        )}

        {playingGame && activeRoomId && (
          <PlayView
            game={playingGame}
            roomId={activeRoomId}
            user={user}
            deviceMode={deviceMode}
            friends={friends}
            presenceList={presenceList}
            onInviteFriendToRoom={handleInviteFriendToRoom}
            onExit={handleExitGame}
            onEarnCoins={handleEarnCoins}
          />
        )}

        <ShareGameModal
          game={sharingGame}
          onClose={() => setSharingGame(null)}
        />

        <ImportGameModal
          open={importOpen}
          currentUsername={user.username}
          onClose={() => setImportOpen(false)}
          onImported={handleImported}
        />

        {/* Live Game Invite Notification Banner */}
        {activeInvite && (
          <div
            role="alert"
            className={`fixed z-[60] bg-[#191B1F] border border-emerald-500/45 rounded-2xl p-3.5 shadow-2xl space-y-3 ${
              isMobile
                ? 'top-14 left-3 right-3'
                : 'top-20 right-5 w-88 max-w-[92vw]'
            }`}
          >
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex items-center gap-3 min-w-0">
                <NoobPortrait config={activeInvite.fromAvatar} sizeClass="w-11 h-11" />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-400">
                    <BellRing className="w-3.5 h-3.5 shrink-0" />
                    <span>Oyuna Dəvət!</span>
                  </div>
                  <div className="text-sm font-bold text-white truncate">
                    {activeInvite.fromUsername} səni çağırır
                  </div>
                  <div className="text-xs text-slate-300 truncate">
                    {activeInvite.game.title} ·{' '}
                    <span className="font-mono text-sky-300">
                      {activeInvite.roomId}
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleDeclineInvite(activeInvite.id)}
                aria-label="Bağla"
                className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleAcceptInvite(activeInvite)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer transition-colors"
              >
                <Check className="w-4 h-4" />
                <span>Qəbul Et</span>
              </button>
              <button
                type="button"
                onClick={() => handleDeclineInvite(activeInvite.id)}
                className="py-2 px-3 rounded-xl bg-[#111216] hover:bg-[#23262D] border border-white/12 text-slate-300 text-xs font-semibold cursor-pointer transition-colors"
              >
                Rədd Et
              </button>
            </div>
          </div>
        )}

        {toast && (
          <div
            role="status"
            className={`fixed z-[65] px-4 py-3 rounded-xl bg-[#191B1F] border border-white/20 text-sm font-medium text-white shadow-lg ${
              isMobile ? 'bottom-16 left-4 right-4 text-center' : 'bottom-5 right-5'
            }`}
          >
            {toast}
          </div>
        )}

        <OfflineIndicator />
      </div>
    </div>
  );
}
