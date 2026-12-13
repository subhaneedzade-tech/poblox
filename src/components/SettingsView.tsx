import { useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  LogOut,
  Monitor,
  Smartphone,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { soundFx } from '../engine/soundEffects';
import { authService } from '../services/authService';
import type { DeviceMode, GenderOption, UserProfile } from '../types/game';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  user: UserProfile;
  deviceMode: DeviceMode;
  onSwitchDevice: (mode: DeviceMode) => void;
  onUpdateUser: (updated: UserProfile) => Promise<{ ok: boolean; error?: string }>;
  onLogout: () => void;
}

const GENDERS: Array<{ id: GenderOption; label: string }> = [
  { id: 'kişi', label: 'Kişi' },
  { id: 'qadın', label: 'Qadın' },
  { id: 'digər', label: 'Digər' },
];

export function SettingsView({
  user,
  deviceMode,
  onSwitchDevice,
  onUpdateUser,
  onLogout,
}: SettingsViewProps) {
  const isMobile = deviceMode === 'mobile';
  const [username, setUsername] = useState(user.username);
  const [age, setAge] = useState(String(user.age));
  const [gender, setGender] = useState<GenderOption>(user.gender);
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(!soundFx.muted);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = username.trim();
    const numAge = Number(age);
    if (cleaned.length < 2) {
      setError('İstifadəçi adı ən azı 2 simvol olmalıdır.');
      return;
    }
    if (Number.isNaN(numAge) || numAge < 5 || numAge > 120) {
      setError('Yaş 5 ilə 120 arasında olmalıdır.');
      return;
    }
    if (newPassword && newPassword.trim().length < 4) {
      setError('Yeni şifrə ən azı 4 simvol olmalıdır.');
      return;
    }

    setError('');

    if (newPassword) {
      const pwRes = await authService.changePassword(user.id, newPassword);
      if (!pwRes.ok) {
        setError(pwRes.error || 'Şifrə yenilənmədi.');
        return;
      }
    }

    const res = await onUpdateUser({
      ...user,
      username: cleaned,
      age: numAge,
      gender,
    });
    if (!res.ok) {
      setError(res.error || 'Məlumatlar saxlanmadı.');
      return;
    }

    setNewPassword('');
    setShowNewPassword(false);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const toggleSound = () => {
    const next = !soundEnabled;
    soundFx.muted = !next;
    setSoundEnabled(next);
  };

  return (
    <main
      className={`mx-auto space-y-5 ${
        isMobile ? 'px-3.5 py-4' : 'max-w-4xl px-6 py-8 space-y-6'
      }`}
    >
      <div>
        <h1
          className={`font-display font-bold text-white tracking-tight ${
            isMobile ? 'text-xl' : 'text-2xl'
          }`}
        >
          Ayarlar
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-slate-400">
          Hesab məlumatlarını, cihaz görünüşünü və səs parametrlərini idarə et.
        </p>
      </div>

      {/* Device Mode Selector */}
      <div
        className={`bg-[#191B1F] border border-white/10 rounded-xl space-y-3 ${
          isMobile ? 'p-4' : 'p-6'
        }`}
      >
        <h2 className="font-display text-base font-bold text-white">
          Cihaz Rejimi
        </h2>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onSwitchDevice('desktop')}
            className={`flex items-center justify-center gap-2 rounded-lg border font-semibold transition-colors cursor-pointer ${
              isMobile ? 'py-2.5 px-3 text-xs' : 'py-3.5 px-4 text-sm'
            } ${
              deviceMode === 'desktop'
                ? 'bg-white text-[#111216] border-white'
                : 'bg-[#111216] text-slate-300 border-white/15 hover:border-white/35'
            }`}
          >
            <Monitor className="w-4 h-4 shrink-0" />
            <span>Kompüter</span>
          </button>

          <button
            type="button"
            onClick={() => onSwitchDevice('mobile')}
            className={`flex items-center justify-center gap-2 rounded-lg border font-semibold transition-colors cursor-pointer ${
              isMobile ? 'py-2.5 px-3 text-xs' : 'py-3.5 px-4 text-sm'
            } ${
              deviceMode === 'mobile'
                ? 'bg-white text-[#111216] border-white'
                : 'bg-[#111216] text-slate-300 border-white/15 hover:border-white/35'
            }`}
          >
            <Smartphone className="w-4 h-4 shrink-0" />
            <span>Telefon</span>
          </button>
        </div>
        <div className="pt-1">
          <PWAInstallButton variant="card" />
        </div>
      </div>

      {/* Account Details */}
      <form
        onSubmit={handleSave}
        className={`bg-[#191B1F] border border-white/10 rounded-xl space-y-5 ${
          isMobile ? 'p-4' : 'p-6'
        }`}
      >
        <h2 className="font-display text-base font-bold text-white">
          Hesab Məlumatları
        </h2>

        <div
          className={`grid gap-4 ${
            isMobile ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
          }`}
        >
          <div>
            <label
              htmlFor="set-name"
              className="block text-xs font-semibold text-slate-300 mb-1.5"
            >
              İstifadəçi adı
            </label>
            <input
              id="set-name"
              type="text"
              maxLength={24}
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                if (error) setError('');
              }}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#111216] border border-white/15 text-sm text-white focus:outline-none focus:border-white"
            />
          </div>

          <div>
            <label
              htmlFor="set-age"
              className="block text-xs font-semibold text-slate-300 mb-1.5"
            >
              Yaş
            </label>
            <input
              id="set-age"
              type="number"
              min={5}
              max={120}
              value={age}
              onChange={(e) => setAge(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#111216] border border-white/15 text-sm text-white focus:outline-none focus:border-white tabular-nums"
            />
          </div>
        </div>

        <div>
          <span className="block text-xs font-semibold text-slate-300 mb-1.5">
            Cinsiyyət
          </span>
          <div className="grid grid-cols-3 gap-2">
            {GENDERS.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGender(g.id)}
                className={`py-2 px-3 rounded-lg text-sm font-medium border transition-colors cursor-pointer ${
                  gender === g.id
                    ? 'bg-white text-[#111216] border-white font-semibold'
                    : 'bg-[#111216] border-white/15 text-slate-300 hover:border-white/35'
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label
            htmlFor="set-pass"
            className="block text-xs font-semibold text-slate-300 mb-1.5"
          >
            Yeni Şifrə (istəyə bağlı)
          </label>
          <div className="relative">
            <input
              id="set-pass"
              type={showNewPassword ? 'text' : 'password'}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Dəyişmək istəmirsinizsə boş buraxın"
              className="w-full pl-3.5 pr-11 py-2.5 rounded-lg bg-[#111216] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-white"
            />
            <button
              type="button"
              onClick={() => setShowNewPassword((v) => !v)}
              aria-label={
                showNewPassword ? 'Şifrəni gizlət' : 'Şifrəni göstər'
              }
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-white cursor-pointer"
            >
              {showNewPassword ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {error && (
          <p className="text-xs text-rose-400" role="alert">
            {error}
          </p>
        )}

        <div className="flex items-center justify-between pt-2">
          <button
            type="submit"
            className={`inline-flex items-center gap-2 rounded-lg bg-white hover:bg-slate-200 text-[#111216] font-bold transition-colors cursor-pointer ${
              isMobile
                ? 'px-4 py-2.5 text-xs w-full justify-center'
                : 'px-6 py-3 text-sm'
            }`}
          >
            {savedNotice && <Check className="w-4 h-4 text-emerald-600" />}
            <span>
              {savedNotice ? 'Yadda saxlandı' : 'Dəyişiklikləri Saxla'}
            </span>
          </button>
        </div>
      </form>

      {/* Sound & Session */}
      <div
        className={`bg-[#191B1F] border border-white/10 rounded-xl space-y-4 ${
          isMobile ? 'p-4' : 'p-6'
        }`}
      >
        <h2 className="font-display text-base font-bold text-white">
          Oyun və Səs Ayarları
        </h2>

        <div className="flex items-center justify-between py-2 gap-3">
          <div>
            <div className="text-sm font-medium text-white">
              Oyun Səs Effektləri
            </div>
            <div className="text-xs text-slate-400">
              Tullanma, sikkə və qalibiyyət səsləri
            </div>
          </div>

          <button
            type="button"
            onClick={toggleSound}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer shrink-0 ${
              soundEnabled
                ? 'bg-emerald-600/20 border-emerald-500/40 text-emerald-300'
                : 'bg-[#111216] border-white/15 text-slate-400'
            }`}
          >
            {soundEnabled ? (
              <>
                <Volume2 className="w-4 h-4" />
                <span>Açıqdır</span>
              </>
            ) : (
              <>
                <VolumeX className="w-4 h-4" />
                <span>Bağlıdır</span>
              </>
            )}
          </button>
        </div>

        <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-400">
            Mövcud hesabdan çıxış etmək üçün
          </div>
          <button
            type="button"
            onClick={onLogout}
            className={`inline-flex items-center gap-2 rounded-lg bg-rose-600/15 hover:bg-rose-600/25 border border-rose-500/30 font-medium text-rose-300 transition-colors cursor-pointer ${
              isMobile ? 'px-3.5 py-2 text-xs' : 'px-5 py-2.5 text-sm'
            }`}
          >
            <LogOut className="w-4 h-4" />
            <span>Hesabdan Çıxış</span>
          </button>
        </div>
      </div>
    </main>
  );
}
