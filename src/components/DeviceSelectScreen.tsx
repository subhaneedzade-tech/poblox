import { Monitor, Smartphone } from 'lucide-react';
import type { DeviceMode } from '../types/game';

interface DeviceSelectScreenProps {
  onSelect: (mode: DeviceMode) => void;
}

export function DeviceSelectScreen({ onSelect }: DeviceSelectScreenProps) {
  return (
    <div className="min-h-screen bg-[#111216] flex flex-col">
      <header className="border-b border-white/10 bg-[#191B1F]">
        <div className="max-w-5xl mx-auto px-5 h-14 flex items-center justify-between">
          <span className="font-display text-2xl font-extrabold tracking-tight text-white">
            POBLOX
          </span>
          <span className="text-xs text-slate-400">Cihaz Seçimi</span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-2xl space-y-6 text-center">
          <div className="space-y-2">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Hansı cihazla daxil olursan?
            </h1>
            <p className="text-sm text-slate-400">
              Ekran ölçüsü və idarəetmə düymələri seçdiyin cihaza uyğun
              qurulacaq.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5 pt-2">
            <button
              type="button"
              onClick={() => onSelect('desktop')}
              className="group bg-[#191B1F] hover:bg-[#22252C] border border-white/12 hover:border-white rounded-2xl p-7 sm:p-8 text-left transition-all cursor-pointer flex flex-col items-start gap-4"
            >
              <div className="w-14 h-14 rounded-xl bg-[#111216] border border-white/15 group-hover:border-white/40 flex items-center justify-center text-white transition-colors">
                <Monitor className="w-7 h-7" />
              </div>
              <div className="space-y-1.5">
                <div className="font-display text-xl font-bold text-white">
                  Kompüter
                </div>
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                  Geniş ekran görünüşü, böyük düymələr, klaviatura (WASD) və
                  siçan idarəetməsi.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onSelect('mobile')}
              className="group bg-[#191B1F] hover:bg-[#22252C] border border-white/12 hover:border-white rounded-2xl p-7 sm:p-8 text-left transition-all cursor-pointer flex flex-col items-start gap-4"
            >
              <div className="w-14 h-14 rounded-xl bg-[#111216] border border-white/15 group-hover:border-white/40 flex items-center justify-center text-white transition-colors">
                <Smartphone className="w-7 h-7" />
              </div>
              <div className="space-y-1.5">
                <div className="font-display text-xl font-bold text-white">
                  Telefon
                </div>
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                  Telefona uyğun kompakt ekran, alt menyu paneli və toxunma
                  oyun düymələri.
                </p>
              </div>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
