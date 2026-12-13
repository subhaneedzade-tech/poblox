import { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'drawer' | 'card';
}

export function PWAInstallButton({ variant = 'card' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={
          variant === 'drawer'
            ? 'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-emerald-300 hover:bg-emerald-500/10 transition-colors cursor-pointer'
            : 'inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer'
        }
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>Tətbiq Kimi Yüklə</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={
            variant === 'drawer'
              ? 'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-emerald-300 hover:bg-emerald-500/10 transition-colors cursor-pointer'
              : 'inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#111216] hover:bg-[#23262D] border border-white/15 text-slate-200 text-xs sm:text-sm font-semibold transition-colors cursor-pointer'
          }
        >
          <Smartphone className="w-4 h-4 shrink-0" />
          <span>iPhone / iPad-a Yüklə</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4">
            <div className="w-full max-w-sm rounded-2xl bg-[#191B1F] border border-white/15 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-white">
                  Ana Ekrana Əlavə Et
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                1. Safari panelində <strong>Paylaş (Share)</strong> düyməsinə
                basın.
                <br />
                2. Aşağı sürüşdürüb{' '}
                <strong>Ana Ekrana Əlavə Et (Add to Home Screen)</strong>{' '}
                seçin.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2.5 rounded-xl bg-white text-[#111216] text-xs font-bold cursor-pointer hover:bg-slate-200"
              >
                Bağla
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-[68] flex items-center gap-2 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-[#111216] shadow-lg">
      <span className="h-2 w-2 rounded-full bg-[#111216] animate-pulse" />
      <span>Oflayn rejim — Keşlənmiş məlumatlar istifadə olunur</span>
    </div>
  );
}
