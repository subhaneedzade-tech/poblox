import { useEffect, useRef, useState } from 'react';
import { Check, RotateCcw } from 'lucide-react';
import { AvatarPreviewController } from '../engine/AvatarPreviewCanvas';
import { DEFAULT_NOOB_AVATAR } from '../engine/robloxCharacter';
import type {
  AvatarConfig,
  AvatarHeadStyle,
  AvatarStyle,
  DeviceMode,
  UserProfile,
} from '../types/game';
import { NoobPortrait } from './NoobPortrait';

interface AvatarViewProps {
  user: UserProfile;
  deviceMode: DeviceMode;
  onUpdateUser: (updated: UserProfile) => void;
}

type AvatarSectionTab = 'paltarlar' | 'reng' | 'kafalar' | 'hazir';

const OUTFITS: Array<{
  id: string;
  name: string;
  torsoColor: string;
  pantsColor: string;
  desc: string;
}> = [
  {
    id: 'noob-klassik',
    name: 'Noob Klassik',
    torsoColor: '#2563eb',
    pantsColor: '#22c55e',
    desc: 'Göy köynək · Yaşıl şalvar',
  },
  {
    id: 'qirmizi-yarisci',
    name: 'Qırmızı Yarışçı',
    torsoColor: '#ef4444',
    pantsColor: '#1e293b',
    desc: 'Al gödəkçə · Qara şalvar',
  },
  {
    id: 'kiber-goy',
    name: 'Kiber Göy',
    torsoColor: '#0284c7',
    pantsColor: '#0f172a',
    desc: 'Elektrik mavi · Tünd zireh',
  },
  {
    id: 'qizil-cempion',
    name: 'Qızıl Çempion',
    torsoColor: '#eab308',
    pantsColor: '#18181b',
    desc: 'Qızılı üst · Qara alt',
  },
  {
    id: 'zumrud-kesfiyyatci',
    name: 'Zümrüd Kəşfiyyatçı',
    torsoColor: '#15803d',
    pantsColor: '#78350f',
    desc: 'Meşə yaşılı · Qəhvəyi',
  },
  {
    id: 'qara-kolge',
    name: 'Qara Kölgə',
    torsoColor: '#1e293b',
    pantsColor: '#09090b',
    desc: 'Tam tünd ninja geyimi',
  },
  {
    id: 'ag-kosmonavt',
    name: 'Ağ Kosmonavt',
    torsoColor: '#e2e8f0',
    pantsColor: '#475569',
    desc: 'Ağ skafandr · Boz alt',
  },
  {
    id: 'benovseyi-neon',
    name: 'Bənövşəyi Neon',
    torsoColor: '#7c3aed',
    pantsColor: '#1e1b4b',
    desc: 'Neon bənövşəyi dəst',
  },
];

const SKIN_COLORS = [
  { hex: '#facc15', name: 'Noob Sarı' },
  { hex: '#f8d29d', name: 'Klassik Dəri' },
  { hex: '#fde6c4', name: 'Açıq Dəri' },
  { hex: '#8d5524', name: 'Qəhvəyi' },
  { hex: '#94a3b8', name: 'Robot Gümüşü' },
  { hex: '#7dd3fc', name: 'Buz Mavi' },
  { hex: '#4ade80', name: 'Zümrüd' },
  { hex: '#c084fc', name: 'Kosmik' },
];

const EXTRA_COLORS = [
  '#2563eb',
  '#ef4444',
  '#10b981',
  '#eab308',
  '#7c3aed',
  '#ec4899',
  '#f97316',
  '#1e293b',
  '#e2e8f0',
];

const HEADS: Array<{
  id: AvatarHeadStyle;
  name: string;
  desc: string;
}> = [
  { id: 'noob', name: 'Sadə Noob Kafa', desc: 'Klassik stud baş' },
  { id: 'kepka', name: 'Klassik Kepka', desc: 'İdman kepkası' },
  { id: 'robot_visor', name: 'Robot Vizoru', desc: 'Mavi visor + antena' },
  { id: 'ninja_band', name: 'Ninja Sarğısı', desc: 'Alın sarğısı + katana' },
  { id: 'explorer_hat', name: 'Kəşfiyyatçı Şapkası', desc: 'Geniş macəra şlyapası' },
  { id: 'crown', name: 'Qızıl Tac', desc: 'Kral tacı' },
  { id: 'headset', name: 'Oyunçu Qulaqlığı', desc: 'Neon qulaqlıq' },
  { id: 'space_helmet', name: 'Kosmos Dəbilqəsi', desc: 'Şüşəli dəbilqə' },
];

const PRESET_AVATARS: Array<{
  id: string;
  name: string;
  desc: string;
  config: AvatarConfig;
}> = [
  {
    id: 'preset-noob',
    name: 'Poblox Noob',
    desc: 'Əfsanəvi sarı-göy-yaşıl klassik',
    config: { ...DEFAULT_NOOB_AVATAR },
  },
  {
    id: 'preset-robot',
    name: 'Kiber Robot',
    desc: 'Gümüşü gövdə və mavi vizor',
    config: {
      skinColor: '#94a3b8',
      torsoColor: '#0284c7',
      pantsColor: '#0f172a',
      headStyle: 'robot_visor',
      outfitName: 'Kiber Göy',
    },
  },
  {
    id: 'preset-ninja',
    name: 'Kölgə Ninja',
    desc: 'Qara geyim və alın sarğısı',
    config: {
      skinColor: '#f8d29d',
      torsoColor: '#1e293b',
      pantsColor: '#09090b',
      headStyle: 'ninja_band',
      outfitName: 'Qara Kölgə',
    },
  },
  {
    id: 'preset-king',
    name: 'Qızıl Kral',
    desc: 'Qızıl tac və çempion kostyumu',
    config: {
      skinColor: '#fde6c4',
      torsoColor: '#eab308',
      pantsColor: '#18181b',
      headStyle: 'crown',
      outfitName: 'Qızıl Çempion',
    },
  },
  {
    id: 'preset-explorer',
    name: 'Macəraçı',
    desc: 'Şlyapa və meşə geyimi',
    config: {
      skinColor: '#f8d29d',
      torsoColor: '#15803d',
      pantsColor: '#78350f',
      headStyle: 'explorer_hat',
      outfitName: 'Zümrüd Kəşfiyyatçı',
    },
  },
  {
    id: 'preset-astro',
    name: 'Kosmonavt',
    desc: 'Kosmos dəbilqəsi və ağ skafandr',
    config: {
      skinColor: '#fde6c4',
      torsoColor: '#e2e8f0',
      pantsColor: '#475569',
      headStyle: 'space_helmet',
      outfitName: 'Ağ Kosmonavt',
    },
  },
  {
    id: 'preset-gamer',
    name: 'Neon Oyunçu',
    desc: 'Qulaqlıq və bənövşəyi neon',
    config: {
      skinColor: '#c084fc',
      torsoColor: '#7c3aed',
      pantsColor: '#1e1b4b',
      headStyle: 'headset',
      outfitName: 'Bənövşəyi Neon',
    },
  },
  {
    id: 'preset-racer',
    name: 'Alov Qəhrəman',
    desc: 'Kepka və qırmızı yarış gödəkçəsi',
    config: {
      skinColor: '#f8d29d',
      torsoColor: '#ef4444',
      pantsColor: '#1e293b',
      headStyle: 'kepka',
      outfitName: 'Qırmızı Yarışçı',
    },
  },
];

function headToLegacyStyle(head: AvatarHeadStyle): AvatarStyle {
  if (head === 'robot_visor') return 'robot';
  if (head === 'ninja_band') return 'ninja';
  if (head === 'explorer_hat') return 'kesfiyyatci';
  return 'klassik';
}

export function AvatarView({ user, deviceMode, onUpdateUser }: AvatarViewProps) {
  const isMobile = deviceMode === 'mobile';
  const [config, setConfig] = useState<AvatarConfig>(
    user.avatarConfig ?? DEFAULT_NOOB_AVATAR
  );
  const [section, setSection] = useState<AvatarSectionTab>('paltarlar');
  const [saved, setSaved] = useState(false);

  const previewRef = useRef<HTMLDivElement | null>(null);
  const ctrlRef = useRef<AvatarPreviewController | null>(null);

  useEffect(() => {
    if (!previewRef.current) return;
    const ctrl = new AvatarPreviewController(previewRef.current, config);
    ctrlRef.current = ctrl;
    return () => {
      ctrl.dispose();
      ctrlRef.current = null;
    };
  }, []);

  useEffect(() => {
    ctrlRef.current?.setAvatar(config);
  }, [config]);

  const applyConfig = (next: AvatarConfig) => {
    setConfig(next);
    onUpdateUser({
      ...user,
      avatarColor: next.torsoColor,
      avatarStyle: headToLegacyStyle(next.headStyle),
      avatarConfig: next,
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  return (
    <main
      className={`mx-auto ${
        isMobile ? 'px-3.5 py-4 space-y-4' : 'max-w-6xl px-6 py-8 space-y-6'
      }`}
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1
            className={`font-display font-bold text-white tracking-tight ${
              isMobile ? 'text-xl' : 'text-2xl'
            }`}
          >
            Avatar Düzənləmə
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Paltar, rəng, kafa və ya hazır avatar seç — dəyişikliklər dərhal
            tətbiq olunur.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {saved && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 mr-2">
              <Check className="w-3.5 h-3.5" />
              Saxlandı
            </span>
          )}
          <button
            type="button"
            onClick={() => applyConfig({ ...DEFAULT_NOOB_AVATAR })}
            className={`inline-flex items-center gap-1.5 rounded-lg bg-[#191B1F] hover:bg-[#23262E] border border-white/12 font-medium text-slate-200 transition-colors cursor-pointer ${
              isMobile ? 'px-3 py-2 text-xs' : 'px-4 py-2.5 text-sm'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Noob-a Sıfırla</span>
          </button>
        </div>
      </div>

      {/* Top: 3D Avatar Viewport */}
      <section className="bg-[#191B1F] border border-white/10 rounded-xl overflow-hidden">
        <div
          className={`w-full bg-[#0D0E12] relative ${
            isMobile ? 'h-56' : 'h-80'
          }`}
        >
          <div ref={previewRef} className="w-full h-full" />
          <div className="absolute bottom-3 left-4 text-xs text-slate-400 pointer-events-none">
            {config.outfitName} ·{' '}
            {HEADS.find((h) => h.id === config.headStyle)?.name}
          </div>
        </div>
      </section>

      {/* Bottom: 4 Populated Sections Under Avatar */}
      <section className="bg-[#191B1F] border border-white/10 rounded-xl overflow-hidden">
        {/* Section Tabs */}
        <div className="flex items-center gap-1 p-2 bg-[#14161A] border-b border-white/10 overflow-x-auto">
          {(
            [
              { id: 'paltarlar', label: 'Paltarlar' },
              { id: 'reng', label: 'Rəng' },
              { id: 'kafalar', label: 'Kafalar' },
              { id: 'hazir', label: 'Hazır Avatarlar' },
            ] as const
          ).map((tab) => {
            const active = section === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSection(tab.id)}
                className={`rounded-lg font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isMobile ? 'px-3 py-2 text-xs' : 'px-5 py-2.5 text-sm'
                } ${
                  active
                    ? 'bg-white text-[#111216]'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Section Content */}
        <div className={isMobile ? 'p-3.5' : 'p-6'}>
          {/* 1. Paltarlar */}
          {section === 'paltarlar' && (
            <div
              className={`grid gap-3 ${
                isMobile
                  ? 'grid-cols-1'
                  : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5'
              }`}
            >
              {OUTFITS.map((outfit) => {
                const active =
                  config.torsoColor === outfit.torsoColor &&
                  config.pantsColor === outfit.pantsColor;
                return (
                  <button
                    key={outfit.id}
                    type="button"
                    onClick={() =>
                      applyConfig({
                        ...config,
                        torsoColor: outfit.torsoColor,
                        pantsColor: outfit.pantsColor,
                        outfitName: outfit.name,
                      })
                    }
                    className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer flex items-center gap-3 ${
                      active
                        ? 'bg-[#23262E] border-white'
                        : 'bg-[#111216] border-white/10 hover:border-white/30'
                    }`}
                  >
                    <div className="w-10 h-12 rounded-lg overflow-hidden border border-white/15 shrink-0 flex flex-col">
                      <div
                        className="flex-1"
                        style={{ backgroundColor: outfit.torsoColor }}
                      />
                      <div
                        className="h-4"
                        style={{ backgroundColor: outfit.pantsColor }}
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate">
                        {outfit.name}
                      </div>
                      <div className="text-xs text-slate-400 truncate mt-0.5">
                        {outfit.desc}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* 2. Rəng */}
          {section === 'reng' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xs font-semibold text-slate-300 mb-3">
                  Dəri və Baş Rəngi
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {SKIN_COLORS.map((c) => {
                    const active = config.skinColor === c.hex;
                    return (
                      <button
                        key={c.hex}
                        type="button"
                        onClick={() =>
                          applyConfig({ ...config, skinColor: c.hex })
                        }
                        className={`p-3 rounded-xl border flex items-center gap-3 cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#23262E] border-white'
                            : 'bg-[#111216] border-white/10 hover:border-white/30'
                        }`}
                      >
                        <span
                          className="w-7 h-7 rounded-lg border border-white/20 shrink-0"
                          style={{ backgroundColor: c.hex }}
                        />
                        <span className="text-xs font-medium text-white truncate">
                          {c.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4 border-t border-white/10">
                <div>
                  <h2 className="text-xs font-semibold text-slate-300 mb-3">
                    Köynək / Gövdə Rəngi
                  </h2>
                  <div className="flex flex-wrap gap-2.5">
                    {EXTRA_COLORS.map((hex) => (
                      <button
                        key={`t-${hex}`}
                        type="button"
                        aria-label={`Köynək rəngi ${hex}`}
                        onClick={() =>
                          applyConfig({
                            ...config,
                            torsoColor: hex,
                            outfitName: 'Xüsusi Geyim',
                          })
                        }
                        className={`w-9 h-9 rounded-lg border border-white/20 cursor-pointer transition-transform ${
                          config.torsoColor === hex
                            ? 'ring-2 ring-white scale-110'
                            : 'hover:scale-105'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <h2 className="text-xs font-semibold text-slate-300 mb-3">
                    Şalvar / Ayaq Rəngi
                  </h2>
                  <div className="flex flex-wrap gap-2.5">
                    {EXTRA_COLORS.map((hex) => (
                      <button
                        key={`p-${hex}`}
                        type="button"
                        aria-label={`Şalvar rəngi ${hex}`}
                        onClick={() =>
                          applyConfig({
                            ...config,
                            pantsColor: hex,
                            outfitName: 'Xüsusi Geyim',
                          })
                        }
                        className={`w-9 h-9 rounded-lg border border-white/20 cursor-pointer transition-transform ${
                          config.pantsColor === hex
                            ? 'ring-2 ring-white scale-110'
                            : 'hover:scale-105'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 3. Kafalar */}
          {section === 'kafalar' && (
            <div
              className={`grid gap-3 ${
                isMobile
                  ? 'grid-cols-1'
                  : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5'
              }`}
            >
              {HEADS.map((hd) => {
                const active = config.headStyle === hd.id;
                return (
                  <button
                    key={hd.id}
                    type="button"
                    onClick={() =>
                      applyConfig({ ...config, headStyle: hd.id })
                    }
                    className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer flex items-center gap-3 ${
                      active
                        ? 'bg-[#23262E] border-white'
                        : 'bg-[#111216] border-white/10 hover:border-white/30'
                    }`}
                  >
                    <NoobPortrait
                      config={{ ...config, headStyle: hd.id }}
                      sizeClass="w-11 h-11"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate">
                        {hd.name}
                      </div>
                      <div className="text-xs text-slate-400 truncate mt-0.5">
                        {hd.desc}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* 4. Hazır Avatarlar */}
          {section === 'hazir' && (
            <div
              className={`grid gap-3 ${
                isMobile
                  ? 'grid-cols-1'
                  : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5'
              }`}
            >
              {PRESET_AVATARS.map((preset) => {
                const active =
                  config.headStyle === preset.config.headStyle &&
                  config.skinColor === preset.config.skinColor &&
                  config.torsoColor === preset.config.torsoColor &&
                  config.pantsColor === preset.config.pantsColor;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyConfig({ ...preset.config })}
                    className={`p-4 rounded-xl border text-left transition-colors cursor-pointer flex items-center gap-3.5 ${
                      active
                        ? 'bg-[#23262E] border-white'
                        : 'bg-[#111216] border-white/10 hover:border-white/30'
                    }`}
                  >
                    <NoobPortrait
                      config={preset.config}
                      sizeClass="w-12 h-12"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate">
                        {preset.name}
                      </div>
                      <div className="text-xs text-slate-400 line-clamp-2 mt-0.5">
                        {preset.desc}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
