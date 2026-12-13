import { useState } from 'react';
import { Check, Copy, Download, X } from 'lucide-react';
import { storageService } from '../services/storageService';
import type { PublishedGame } from '../types/game';

interface ShareGameModalProps {
  game: PublishedGame | null;
  onClose: () => void;
}

export function ShareGameModal({ game, onClose }: ShareGameModalProps) {
  const [copied, setCopied] = useState<'short' | 'full' | null>(null);
  if (!game) return null;

  const fullCode = storageService.encodeSharePayload(game);

  const handleCopy = (val: string, kind: 'short' | 'full') => {
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopied(kind);
    setTimeout(() => setCopied(null), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#161922] border border-white/15 rounded-2xl p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-white">
              Oyunu Paylaş
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">{game.title}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Bağla"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3.5 rounded-xl bg-[#0D0F14] border border-white/10 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs text-slate-400">Qısa Kod</div>
            <div className="font-mono-code text-base font-bold text-white mt-0.5">
              {game.shareCode}
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleCopy(game.shareCode, 'short')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1E2330] hover:bg-[#283042] text-xs font-medium text-white cursor-pointer"
          >
            {copied === 'short' ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>{copied === 'short' ? 'Kopyalandı' : 'Kopyala'}</span>
          </button>
        </div>

        <div className="p-3.5 rounded-xl bg-[#0D0F14] border border-white/10 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs text-slate-400">
              Tam İdxal Kodu (Başqa cihazda açmaq üçün)
            </div>
            <div className="font-mono-code text-xs text-slate-300 truncate mt-0.5">
              {fullCode}
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleCopy(fullCode, 'full')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1E2330] hover:bg-[#283042] text-xs font-medium text-white shrink-0 cursor-pointer"
          >
            {copied === 'full' ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>{copied === 'full' ? 'Kopyalandı' : 'Kopyala'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface ImportGameModalProps {
  open: boolean;
  currentUsername: string;
  onClose: () => void;
  onImported: (game: PublishedGame) => void;
}

export function ImportGameModal({
  open,
  currentUsername,
  onClose,
  onImported,
}: ImportGameModalProps) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');

  if (!open) return null;

  const handleImport = (e: React.FormEvent) => {
    e.preventDefault();
    const res = storageService.importByShareCode(code, currentUsername);
    if (res.error || !res.game) {
      setError(res.error || 'Kod oxunmadı.');
      return;
    }
    setCode('');
    setError('');
    onImported(res.game);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#161922] border border-white/15 rounded-2xl p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-white">
              Oyun Kodu ilə Oyun Yüklə
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Başqasının paylaşdığı oyunu əlavə etmək üçün{' '}
              <span className="font-mono-code">BLOK-XXXX</span> və ya tam{' '}
              <span className="font-mono-code">BD1:...</span> oyun kodunu
              yapışdırın.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Bağla"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleImport} className="space-y-3">
          <textarea
            rows={3}
            value={code}
            onChange={(e) => {
              setCode(e.target.value);
              if (error) setError('');
            }}
            placeholder="Məsələn: BLOK-NEON və ya BD1:eyJ0Ijoi..."
            className="w-full p-3.5 rounded-xl bg-[#0D0F14] border border-white/12 font-mono-code text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500 resize-none"
          />

          {error && (
            <p className="text-xs text-red-400" role="alert">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-[#1E2330] hover:bg-[#283042] text-xs sm:text-sm text-slate-200 cursor-pointer"
            >
              Bağla
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs sm:text-sm font-semibold text-white cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>İdxal Et və Oyna</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
