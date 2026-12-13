import { Coins, Menu } from 'lucide-react';
import type { DeviceMode, UserProfile } from '../types/game';
import { NoobPortrait } from './NoobPortrait';

export type ActiveTab = 'home' | 'friends' | 'studio' | 'avatar' | 'settings';

interface TopNavProps {
  user: UserProfile;
  activeTab: ActiveTab;
  deviceMode: DeviceMode;
  pendingRequestCount?: number;
  onToggleDrawer: () => void;
  onSelectTab: (tab: ActiveTab) => void;
}

export function TopNav({
  user,
  activeTab,
  deviceMode,
  pendingRequestCount = 0,
  onToggleDrawer,
  onSelectTab,
}: TopNavProps) {
  const isMobile = deviceMode === 'mobile';

  return (
    <header className="sticky top-0 z-30 bg-[#191B1F] border-b border-white/10">
      <div
        className={`w-full flex items-center justify-between gap-4 ${
          isMobile ? 'px-3 h-12' : 'px-6 h-16'
        }`}
      >
        {/* Zone 1 (Top-Left): 3-Line Menu Button + POBLOX Brand */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleDrawer}
            aria-label="Menyunu aç"
            title="Menyu və Ayarlar"
            className="p-2 -ml-1 rounded-lg text-slate-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('home')}
            className={`font-display font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer ${
              isMobile ? 'text-lg' : 'text-xl'
            }`}
          >
            POBLOX
          </button>
        </div>

        {/* Zone 2: Wide Desktop Navigation Links (hidden in Telefon mode) */}
        {!isMobile && (
          <nav className="hidden md:flex items-center gap-7 text-sm font-semibold">
            <button
              type="button"
              onClick={() => onSelectTab('home')}
              className={`py-2 px-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                activeTab === 'home'
                  ? 'text-white border-white'
                  : 'text-slate-400 border-transparent hover:text-white'
              }`}
            >
              Ana Səhifə
            </button>

            <button
              type="button"
              onClick={() => onSelectTab('friends')}
              className={`py-2 px-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 inline-flex items-center gap-1.5 ${
                activeTab === 'friends'
                  ? 'text-white border-white'
                  : 'text-slate-400 border-transparent hover:text-white'
              }`}
            >
              <span>Dostlar</span>
              {pendingRequestCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-emerald-500 text-[#111216] text-[10px] font-bold leading-none">
                  {pendingRequestCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onSelectTab('studio')}
              className={`py-2 px-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                activeTab === 'studio'
                  ? 'text-white border-white'
                  : 'text-slate-400 border-transparent hover:text-white'
              }`}
            >
              Yarat
            </button>

            <button
              type="button"
              onClick={() => onSelectTab('avatar')}
              className={`py-2 px-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                activeTab === 'avatar'
                  ? 'text-white border-white'
                  : 'text-slate-400 border-transparent hover:text-white'
              }`}
            >
              Avatar
            </button>

            <button
              type="button"
              onClick={() => onSelectTab('settings')}
              className={`py-2 px-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                activeTab === 'settings'
                  ? 'text-white border-white'
                  : 'text-slate-400 border-transparent hover:text-white'
              }`}
            >
              Ayarlar
            </button>
          </nav>
        )}

        {/* Zone 3 (Top-Right): Clickable Noob Avatar Profile + Coins */}
        <div className="flex items-center gap-3.5 shrink-0">
          <button
            type="button"
            onClick={() => onSelectTab('avatar')}
            title="Avatarını düzənlə"
            className="flex items-center gap-2 text-sm text-slate-100 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
          >
            <NoobPortrait
              config={user.avatarConfig}
              sizeClass={isMobile ? 'w-7 h-7' : 'w-9 h-9'}
            />
            {!isMobile && (
              <span className="hidden sm:inline font-medium max-w-[120px] truncate">
                {user.username}
              </span>
            )}
          </button>

          <div
            className="flex items-center gap-1.5 text-sm font-semibold text-amber-400 tabular-nums whitespace-nowrap shrink-0"
            title="Pobux balansı"
          >
            <Coins className="w-4 h-4 shrink-0" />
            <span>{user.coins}</span>
          </div>
        </div>
      </div>
    </header>
  );
}
