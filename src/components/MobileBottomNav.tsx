import { Hammer, Home, Settings, User, Users } from 'lucide-react';
import type { ActiveTab } from './TopNav';

interface MobileBottomNavProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
}

const ITEMS: Array<{
  id: ActiveTab;
  label: string;
  Icon: typeof Home;
}> = [
  { id: 'home', label: 'Ana', Icon: Home },
  { id: 'friends', label: 'Dostlar', Icon: Users },
  { id: 'studio', label: 'Yarat', Icon: Hammer },
  { id: 'avatar', label: 'Avatar', Icon: User },
  { id: 'settings', label: 'Ayarlar', Icon: Settings },
];

export function MobileBottomNav({
  activeTab,
  onSelectTab,
}: MobileBottomNavProps) {
  return (
    <nav
      aria-label="Telefon alt menyusu"
      className="sticky bottom-0 z-30 bg-[#191B1F] border-t border-white/10 h-[58px] px-1.5 grid grid-cols-5 items-center"
    >
      {ITEMS.map(({ id, label, Icon }) => {
        const active = activeTab === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onSelectTab(id)}
            className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
              active ? 'text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span className="text-[11px] font-medium whitespace-nowrap">
              {label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
