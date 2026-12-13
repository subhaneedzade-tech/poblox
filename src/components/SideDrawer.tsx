import {
  Download,
  Hammer,
  Home,
  LogOut,
  Monitor,
  Settings,
  Smartphone,
  User,
  Users,
  X,
} from 'lucide-react';
import type { DeviceMode, UserProfile } from '../types/game';
import { NoobPortrait } from './NoobPortrait';
import { PWAInstallButton } from './PWAInstallButton';
import type { ActiveTab } from './TopNav';

interface SideDrawerProps {
  open: boolean;
  user: UserProfile;
  activeTab: ActiveTab;
  deviceMode: DeviceMode;
  onClose: () => void;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenImport: () => void;
  onSwitchDevice: (mode: DeviceMode) => void;
  onLogout: () => void;
}

export function SideDrawer({
  open,
  user,
  activeTab,
  deviceMode,
  onClose,
  onSelectTab,
  onOpenImport,
  onSwitchDevice,
  onLogout,
}: SideDrawerProps) {
  if (!open) return null;

  const navigate = (tab: ActiveTab) => {
    onSelectTab(tab);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Left Roblox-style Sidebar Panel */}
      <aside className="relative z-10 w-64 max-w-[82vw] h-full bg-[#191B1F] border-r border-white/10 flex flex-col justify-between">
        <div>
          <div className="h-14 px-4 border-b border-white/10 flex items-center justify-between">
            <span className="font-display text-lg font-extrabold tracking-tight text-white">
              POBLOX
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Menyunu bağla"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* User Info Row */}
          <button
            type="button"
            onClick={() => navigate('avatar')}
            className="w-full px-4 py-4 border-b border-white/10 flex items-center gap-3 text-left hover:bg-white/5 transition-colors cursor-pointer"
          >
            <NoobPortrait config={user.avatarConfig} sizeClass="w-10 h-10" />
            <div className="min-w-0">
              <div className="text-sm font-semibold text-white truncate">
                {user.username}
              </div>
              <div className="text-xs text-slate-400">
                {user.age} yaş · {user.gender}
              </div>
            </div>
          </button>

          {/* Navigation Items */}
          <nav className="p-2.5 space-y-1">
            <button
              type="button"
              onClick={() => navigate('home')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                activeTab === 'home'
                  ? 'bg-white/12 text-white'
                  : 'text-slate-300 hover:bg-white/6 hover:text-white'
              }`}
            >
              <Home className="w-4 h-4 shrink-0" />
              <span>Ana Səhifə</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('friends')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                activeTab === 'friends'
                  ? 'bg-white/12 text-white'
                  : 'text-slate-300 hover:bg-white/6 hover:text-white'
              }`}
            >
              <Users className="w-4 h-4 shrink-0" />
              <span>Dostlar</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('avatar')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                activeTab === 'avatar'
                  ? 'bg-white/12 text-white'
                  : 'text-slate-300 hover:bg-white/6 hover:text-white'
              }`}
            >
              <User className="w-4 h-4 shrink-0" />
              <span>Avatar</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('studio')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                activeTab === 'studio'
                  ? 'bg-white/12 text-white'
                  : 'text-slate-300 hover:bg-white/6 hover:text-white'
              }`}
            >
              <Hammer className="w-4 h-4 shrink-0" />
              <span>Yarat (AI Studio)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenImport();
              }}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-300 hover:bg-white/6 hover:text-white transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>Oyun Kodu ilə Yüklə</span>
            </button>

            <div className="my-2 border-t border-white/10" />

            <button
              type="button"
              onClick={() => navigate('settings')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                activeTab === 'settings'
                  ? 'bg-white/12 text-white'
                  : 'text-slate-300 hover:bg-white/6 hover:text-white'
              }`}
            >
              <Settings className="w-4 h-4 shrink-0" />
              <span>Ayarlar</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onSwitchDevice(deviceMode === 'desktop' ? 'mobile' : 'desktop');
                onClose();
              }}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-300 hover:bg-white/6 hover:text-white transition-colors cursor-pointer"
            >
              {deviceMode === 'desktop' ? (
                <>
                  <Smartphone className="w-4 h-4 shrink-0" />
                  <span>Telefon Rejiminə Keç</span>
                </>
              ) : (
                <>
                  <Monitor className="w-4 h-4 shrink-0" />
                  <span>Kompüter Rejiminə Keç</span>
                </>
              )}
            </button>

            <PWAInstallButton variant="drawer" />
          </nav>
        </div>

        {/* Bottom Logout */}
        <div className="p-3 border-t border-white/10">
          <button
            type="button"
            onClick={() => {
              onClose();
              onLogout();
            }}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Çıxış</span>
          </button>
        </div>
      </aside>
    </div>
  );
}
