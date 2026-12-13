import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Copy,
  Eye,
  Heart,
  Loader2,
  Play,
  RotateCcw,
  Send,
  Upload,
  Wand2,
} from 'lucide-react';
import { GameSceneController } from '../engine/GameSceneController';
import {
  generateGameFromPrompt,
  generateLocalGameBlueprint,
} from '../engine/smartGameGenerator';
import { storageService } from '../services/storageService';
import type {
  DeviceMode,
  GameBlueprint,
  GameHudState,
  GameTheme,
  PublishedGame,
  UserProfile,
} from '../types/game';

interface StudioViewProps {
  user: UserProfile;
  deviceMode: DeviceMode;
  onGamePublished: (game: PublishedGame) => void;
  onPlayPublished: (game: PublishedGame) => void;
}

const QUICK_TEMPLATES: Array<{ label: string; prompt: string }> = [
  {
    label: 'Qırmızı Parkur & Yaşıl Kristallar',
    prompt:
      'Qırmızı platformaların üstündən tullanıb yaşıl kristalları yığdığım və sərhəddən düşəndə uduzduğum oyun düzəlt',
  },
  {
    label: 'Kosmik Lazer Qaçışı',
    prompt:
      'Kosmosda bənövşəyi platformalarda sürətli qaçış və fırlanan lazerlərdən yayınaraq finiş portalına çatmaq oyunu düzəlt',
  },
  {
    label: 'Qızıl Sikkə Adası',
    prompt:
      'Yaşıl adada qızıl sikkələri topladığım və tramplinlərlə yüksəkliyə tullandığım arena oyunu qur',
  },
  {
    label: 'Vulkan Sınağı',
    prompt:
      'Vulkan temalı narıncı bloklardan tullanıb sarı ulduzları yığdığım çətin parkur düzəlt',
  },
];

const THEME_OPTIONS: Array<{ id: GameTheme; label: string }> = [
  { id: 'neon_city', label: 'Neon Şəhər' },
  { id: 'cosmic', label: 'Kosmos' },
  { id: 'emerald_island', label: 'Yaşıl Ada' },
  { id: 'volcano', label: 'Vulkan' },
  { id: 'arctic', label: 'Arktika Buzu' },
];

const PLATFORM_COLORS = [
  '#ef4444',
  '#3b82f6',
  '#22c55e',
  '#8b5cf6',
  '#f59e0b',
  '#ec4899',
];

export function StudioView({
  user,
  deviceMode,
  onGamePublished,
  onPlayPublished,
}: StudioViewProps) {
  const isMobile = deviceMode === 'mobile';
  const [prompt, setPrompt] = useState(QUICK_TEMPLATES[0].prompt);
  const [blueprint, setBlueprint] = useState<GameBlueprint>(() =>
    generateLocalGameBlueprint(QUICK_TEMPLATES[0].prompt)
  );
  const [studioMode, setStudioMode] = useState<'preview' | 'play'>('preview');
  const [isGenerating, setIsGenerating] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string>(
    'Hazır şablon seçin və ya istədiyiniz oyunu təsvir edin.'
  );
  const [hud, setHud] = useState<GameHudState>({
    status: 'playing',
    score: 0,
    collected: 0,
    totalCollectibles: blueprint.collectibles.length,
    targetCollectibles: blueprint.collectibles.length,
    lives: blueprint.playerConfig.maxLives,
    maxLives: blueprint.playerConfig.maxLives,
    elapsedSeconds: 0,
  });

  // Publish modal state
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [pubTitle, setPubTitle] = useState('');
  const [pubDesc, setPubDesc] = useState('');
  const [pubError, setPubError] = useState('');
  const [publishedResult, setPublishedResult] = useState<PublishedGame | null>(
    null
  );
  const [copiedKey, setCopiedKey] = useState<'short' | 'full' | null>(null);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<GameSceneController | null>(null);

  // Initialize 3D Scene once
  useEffect(() => {
    if (!mountRef.current) return;
    const ctrl = new GameSceneController({
      container: mountRef.current,
      blueprint,
      mode: studioMode,
      avatarColor: user.avatarColor,
      avatarStyle: user.avatarStyle,
      avatarConfig: user.avatarConfig,
      onHudUpdate: (nextHud) => setHud(nextHud),
    });
    controllerRef.current = ctrl;
    return () => {
      ctrl.dispose();
      controllerRef.current = null;
    };
  }, []);

  // Reload scene when blueprint changes
  useEffect(() => {
    controllerRef.current?.loadBlueprint(blueprint, studioMode);
  }, [blueprint]);

  // Switch between Orbit Preview and Test Play
  useEffect(() => {
    controllerRef.current?.setMode(studioMode);
  }, [studioMode]);

  const handleGenerate = async (customPrompt?: string) => {
    const activePrompt = (customPrompt ?? prompt).trim();
    if (!activePrompt) return;
    if (customPrompt) setPrompt(customPrompt);

    setIsGenerating(true);
    setStatusMessage('3D oyun səhnəsi hazırlanır...');
    try {
      const result = await generateGameFromPrompt(
        activePrompt,
        customPrompt ? undefined : blueprint
      );
      setBlueprint(result.blueprint);
      setStudioMode('play');
      setStatusMessage(
        result.source === 'gemini'
          ? `AI Qurucu: ${result.summary}`
          : result.summary
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleThemeChange = (theme: GameTheme) => {
    setBlueprint((prev) => ({ ...prev, theme }));
  };

  const handlePlatformColorChange = (color: string) => {
    setBlueprint((prev) => ({
      ...prev,
      platforms: prev.platforms.map((p) => ({ ...p, color })),
    }));
  };

  const handleSpeedChange = (speed: number) => {
    setBlueprint((prev) => ({
      ...prev,
      playerConfig: { ...prev.playerConfig, speed },
    }));
  };

  const handleOneLifeToggle = (enabled: boolean) => {
    setBlueprint((prev) => ({
      ...prev,
      playerConfig: { ...prev.playerConfig, maxLives: enabled ? 1 : 3 },
    }));
  };

  const openPublish = () => {
    setPublishedResult(null);
    setPubError('');
    setPubTitle('');
    setPubDesc(blueprint.aiSummary || '');
    setShowPublishModal(true);
  };

  const handlePublishSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const title = pubTitle.trim();
    const desc = pubDesc.trim();
    if (title.length < 3) {
      setPubError('Oyunun adı ən azı 3 simvol olmalıdır.');
      return;
    }
    if (desc.length < 6) {
      setPubError('Zəhmət olmasa qısa təsvir əlavə edin.');
      return;
    }

    const saved = storageService.publishGame({
      title,
      description: desc,
      creatorId: user.id,
      creatorName: user.username,
      creatorColor: user.avatarColor,
      category: blueprint.category,
      theme: blueprint.theme,
      blueprint,
    });

    setPublishedResult(saved);
    onGamePublished(saved);
  };

  const copyText = (text: string, which: 'short' | 'full') => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(which);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const setVirtualAxis = (axis: 'forward' | 'right', value: number) => {
    if (!controllerRef.current) return;
    controllerRef.current.virtualInput[axis] = value;
  };

  const setVirtualJump = (pressed: boolean) => {
    if (!controllerRef.current) return;
    controllerRef.current.virtualInput.jump = pressed;
  };

  return (
    <main
      className={`mx-auto ${
        isMobile ? 'px-3.5 py-4' : 'max-w-7xl px-6 py-6'
      }`}
    >
      <div
        className={`grid items-stretch ${
          isMobile
            ? 'grid-cols-1 gap-4'
            : 'grid-cols-1 lg:grid-cols-12 gap-6'
        }`}
      >
        {/* Left: Live 3D Preview & Test Viewport */}
        <section
          className={`${
            isMobile ? '' : 'lg:col-span-7 xl:col-span-8'
          } bg-[#161922] border border-white/10 rounded-2xl overflow-hidden flex flex-col`}
        >
          {/* Viewport Toolbar */}
          <div className="px-3 sm:px-4 py-3 bg-[#12151E] border-b border-white/10 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-1 p-1 bg-[#0D0F14] border border-white/10 rounded-xl">
              <button
                type="button"
                onClick={() => setStudioMode('preview')}
                className={`inline-flex items-center gap-1.5 rounded-lg font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  isMobile ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-xs'
                } ${
                  studioMode === 'preview'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Önizləmə</span>
              </button>
              <button
                type="button"
                onClick={() => setStudioMode('play')}
                className={`inline-flex items-center gap-1.5 rounded-lg font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  isMobile ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-xs'
                } ${
                  studioMode === 'play'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Test Et</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => controllerRef.current?.restart()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1E2330] hover:bg-[#272E3F] border border-white/10 text-xs font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Sıfırla</span>
              </button>

              <button
                type="button"
                onClick={openPublish}
                className={`inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 font-semibold text-white transition-colors cursor-pointer whitespace-nowrap ${
                  isMobile ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm'
                }`}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Yayımla</span>
              </button>
            </div>
          </div>

          {/* 3D Canvas Container */}
          <div
            className={`relative w-full bg-[#090B10] ${
              isMobile
                ? 'h-[300px]'
                : 'h-[380px] sm:h-[470px] lg:h-[520px]'
            }`}
          >
            <div ref={mountRef} className="w-full h-full" />

            {/* Live Test HUD Overlay */}
            {studioMode === 'play' && (
              <>
                <div className="absolute top-3 right-3 z-10 flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-[#12151E]/90 border border-white/15 text-xs tabular-nums">
                  <span className="inline-flex items-center gap-1 text-rose-400 font-semibold">
                    <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500" />
                    {hud.lives}
                  </span>
                  <span className="text-slate-600">|</span>
                  <span className="text-amber-400 font-semibold">
                    Xal: {hud.score}
                  </span>
                  <span className="text-slate-600">|</span>
                  <span className="text-emerald-400 font-semibold">
                    {hud.collected}/{hud.targetCollectibles}
                  </span>
                </div>

                {/* Compact Touch/Click Test Pad */}
                <div
                  className={`absolute bottom-3 left-3 z-10 items-center gap-1 select-none ${
                    isMobile ? 'flex' : 'flex lg:hidden'
                  }`}
                >
                  <button
                    type="button"
                    aria-label="Sola"
                    onPointerDown={() => setVirtualAxis('right', -1)}
                    onPointerUp={() => setVirtualAxis('right', 0)}
                    onPointerLeave={() => setVirtualAxis('right', 0)}
                    className="w-10 h-10 rounded-lg bg-[#12151E]/90 border border-white/20 flex items-center justify-center text-white"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="İrəli"
                    onPointerDown={() => setVirtualAxis('forward', 1)}
                    onPointerUp={() => setVirtualAxis('forward', 0)}
                    onPointerLeave={() => setVirtualAxis('forward', 0)}
                    className="w-10 h-10 rounded-lg bg-[#12151E]/90 border border-white/20 flex items-center justify-center text-white"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Geri"
                    onPointerDown={() => setVirtualAxis('forward', -1)}
                    onPointerUp={() => setVirtualAxis('forward', 0)}
                    onPointerLeave={() => setVirtualAxis('forward', 0)}
                    className="w-10 h-10 rounded-lg bg-[#12151E]/90 border border-white/20 flex items-center justify-center text-white"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Sağa"
                    onPointerDown={() => setVirtualAxis('right', 1)}
                    onPointerUp={() => setVirtualAxis('right', 0)}
                    onPointerLeave={() => setVirtualAxis('right', 0)}
                    className="w-10 h-10 rounded-lg bg-[#12151E]/90 border border-white/20 flex items-center justify-center text-white"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onPointerDown={() => setVirtualJump(true)}
                  onPointerUp={() => setVirtualJump(false)}
                  onPointerLeave={() => setVirtualJump(false)}
                  className={`${
                    isMobile ? 'block' : 'lg:hidden'
                  } absolute bottom-3 right-3 z-10 px-4 py-2.5 rounded-xl bg-emerald-600/95 border border-white/25 text-xs font-bold text-white`}
                >
                  Tullan
                </button>

                {hud.status !== 'playing' && (
                  <div className="absolute inset-0 z-20 bg-[#0D0F14]/80 flex items-center justify-center p-4">
                    <div className="bg-[#161922] border border-white/15 rounded-2xl p-6 text-center max-w-xs space-y-3">
                      <h3 className="font-display text-xl font-bold text-white">
                        {hud.status === 'won'
                          ? 'Test Uğurlu Oldu!'
                          : 'Test Bitdi'}
                      </h3>
                      <p className="text-xs text-slate-400">{hud.message}</p>
                      <button
                        type="button"
                        onClick={() => controllerRef.current?.restart()}
                        className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-sm font-semibold text-white cursor-pointer"
                      >
                        Yenidən Test Et
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Bottom Scene Summary Strip */}
          <div className="px-4 py-3 bg-[#12151E] border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 tabular-nums">
            <span>
              {blueprint.platforms.length} platforma ·{' '}
              {blueprint.collectibles.length} toplanacaq obyekt ·{' '}
              {blueprint.hazards.length} maneə
            </span>
            <span>
              {studioMode === 'play'
                ? 'WASD / Oxlar: Hərəkət · Boşluq: Tullan'
                : 'Siçanla fırlat · Test Et düyməsi ilə dərhal oyna'}
            </span>
          </div>
        </section>

        {/* Right: Mini AI Oyun Qurucu Panel */}
        <aside
          className={`${
            isMobile ? 'p-4' : 'lg:col-span-5 xl:col-span-4 p-5 sm:p-6'
          } bg-[#161922] border border-white/10 rounded-2xl flex flex-col justify-between gap-5`}
        >
          <div className="space-y-5">
            <div>
              <h1 className="font-display text-xl font-bold text-white tracking-tight">
                Mini AI Oyun Qurucu
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-slate-400 leading-relaxed">
                İstədiyin oyunu Azərbaycan dilində yaz, AI dərhal oynanıla
                bilən 3D səhnə yaratsın.
              </p>
            </div>

            <div className="space-y-2.5">
              <label
                htmlFor="ai-prompt"
                className="block text-xs font-semibold text-slate-300"
              >
                Oyun Təsviri və ya Dəyişiklik Əmri
              </label>
              <textarea
                id="ai-prompt"
                rows={4}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Məsələn: Qırmızı platformaların üstündən tullanıb yaşıl kristalları yığdığım və sərhəddən düşəndə uduzduğum oyun düzəlt"
                className="w-full p-3.5 rounded-xl bg-[#0D0F14] border border-white/12 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500 transition-colors resize-none"
              />

              <button
                type="button"
                disabled={isGenerating || !prompt.trim()}
                onClick={() => handleGenerate()}
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Oyun Qurulur...</span>
                  </>
                ) : (
                  <>
                    <Wand2 className="w-4 h-4" />
                    <span>AI ilə Oyun Qur</span>
                  </>
                )}
              </button>

              <p className="text-xs text-slate-400 bg-[#0D0F14] border border-white/8 rounded-lg px-3 py-2">
                {statusMessage}
              </p>
            </div>

            {/* Ready-Made Templates */}
            <div className="space-y-2">
              <span className="block text-xs font-semibold text-slate-300">
                Hazır Şablonlar
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
                {QUICK_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.label}
                    type="button"
                    onClick={() => handleGenerate(tpl.prompt)}
                    className="text-left px-3.5 py-2.5 rounded-xl bg-[#0D0F14] hover:bg-[#1E2330] border border-white/8 hover:border-white/20 text-xs font-medium text-slate-200 transition-colors cursor-pointer flex items-center justify-between gap-2"
                  >
                    <span className="truncate">{tpl.label}</span>
                    <Send className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </button>
                ))}
              </div>
            </div>

            {/* Quick Live Parameter Controls */}
            <div className="pt-3 border-t border-white/10 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="theme-select"
                    className="block text-xs text-slate-400 mb-1.5"
                  >
                    Mühit Teması
                  </label>
                  <select
                    id="theme-select"
                    value={blueprint.theme}
                    onChange={(e) =>
                      handleThemeChange(e.target.value as GameTheme)
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/12 text-xs text-white focus:outline-none focus:border-blue-500"
                  >
                    {THEME_OPTIONS.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="speed-range"
                    className="block text-xs text-slate-400 mb-1.5 tabular-nums"
                  >
                    Sürət: {blueprint.playerConfig.speed.toFixed(1)}
                  </label>
                  <input
                    id="speed-range"
                    type="range"
                    min={7}
                    max={16}
                    step={0.5}
                    value={blueprint.playerConfig.speed}
                    onChange={(e) => handleSpeedChange(Number(e.target.value))}
                    className="w-full accent-blue-500 mt-1.5"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-slate-400">Platforma Rəngi</span>
                <div className="flex items-center gap-1.5">
                  {PLATFORM_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Rəng ${hex}`}
                      onClick={() => handlePlatformColorChange(hex)}
                      className="w-6 h-6 rounded-md border border-white/20 hover:scale-110 transition-transform cursor-pointer"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>

              <label className="flex items-center justify-between gap-2 text-xs text-slate-300 cursor-pointer">
                <span>Sərhəddən düşəndə dərhal uduz (1 can)</span>
                <input
                  type="checkbox"
                  checked={blueprint.playerConfig.maxLives === 1}
                  onChange={(e) => handleOneLifeToggle(e.target.checked)}
                  className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
                />
              </label>
            </div>
          </div>
        </aside>
      </div>

      {/* Publish Modal */}
      {showPublishModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#161922] border border-white/15 rounded-2xl p-6 space-y-5">
            {!publishedResult ? (
              <form onSubmit={handlePublishSubmit} className="space-y-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-white">
                    Oyunu Yayımla
                  </h2>
                  <p className="mt-1 text-xs text-slate-400">
                    Oyununuz Ana Menyuya əlavə olunacaq və paylaşım kodu
                    yaradılacaq.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="pub-title"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Oyunun Adı
                  </label>
                  <input
                    id="pub-title"
                    type="text"
                    maxLength={40}
                    value={pubTitle}
                    onChange={(e) => {
                      setPubTitle(e.target.value);
                      if (pubError) setPubError('');
                    }}
                    placeholder="Məsələn: Qırmızı Kristal Parkuru"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0F14] border border-white/12 text-sm text-white focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="pub-desc"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Qısa Təsvir
                  </label>
                  <textarea
                    id="pub-desc"
                    rows={3}
                    maxLength={140}
                    value={pubDesc}
                    onChange={(e) => {
                      setPubDesc(e.target.value);
                      if (pubError) setPubError('');
                    }}
                    placeholder="Oyunçulara oyunun məqsədini izah edin..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0F14] border border-white/12 text-sm text-white focus:outline-none focus:border-blue-500 resize-none"
                  />
                </div>

                {pubError && (
                  <p className="text-xs text-red-400" role="alert">
                    {pubError}
                  </p>
                )}

                <div className="flex items-center justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowPublishModal(false)}
                    className="px-4 py-2 rounded-xl bg-[#1E2330] hover:bg-[#272E3F] text-xs sm:text-sm text-slate-200 cursor-pointer"
                  >
                    Ləğv et
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs sm:text-sm font-semibold text-white cursor-pointer"
                  >
                    Yayımla
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-white">
                    Oyun Yayımlandı!
                  </h2>
                  <p className="mt-1 text-xs text-slate-400">
                    "{publishedResult.title}" artıq Ana Menyuda əlçatandır.
                  </p>
                </div>

                <div className="space-y-3">
                  <div className="p-3.5 rounded-xl bg-[#0D0F14] border border-white/10 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs text-slate-400">
                        Qısa Paylaşım Kodu
                      </div>
                      <div className="font-mono-code text-base font-bold text-white mt-0.5">
                        {publishedResult.shareCode}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        copyText(publishedResult.shareCode, 'short')
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1E2330] hover:bg-[#283042] text-xs font-medium text-white cursor-pointer"
                    >
                      {copiedKey === 'short' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedKey === 'short' ? 'Kopyalandı' : 'Kopyala'}</span>
                    </button>
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#0D0F14] border border-white/10 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs text-slate-400">
                        Tam İdxal Kodu (İstənilən brauzer üçün)
                      </div>
                      <div className="font-mono-code text-xs text-slate-300 truncate mt-0.5">
                        {storageService.encodeSharePayload(publishedResult)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        copyText(
                          storageService.encodeSharePayload(publishedResult),
                          'full'
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1E2330] hover:bg-[#283042] text-xs font-medium text-white shrink-0 cursor-pointer"
                    >
                      {copiedKey === 'full' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedKey === 'full' ? 'Kopyalandı' : 'Kopyala'}</span>
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowPublishModal(false);
                      onPlayPublished(publishedResult);
                    }}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-sm font-semibold text-white cursor-pointer"
                  >
                    İndi Oyna
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowPublishModal(false)}
                    className="py-2.5 px-4 rounded-xl bg-[#1E2330] hover:bg-[#283042] text-sm text-slate-200 cursor-pointer"
                  >
                    Bağla
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
