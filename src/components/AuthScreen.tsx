import { useState } from 'react';
import { Eye, EyeOff, Loader2, LogIn, UserPlus } from 'lucide-react';
import { authService } from '../services/authService';
import type { DeviceMode, GenderOption, UserProfile } from '../types/game';

interface AuthScreenProps {
  deviceMode: DeviceMode;
  onLogin: (user: UserProfile) => void;
  onChangeDevice: () => void;
}

type AuthMode = 'signin' | 'signup';

const GENDER_OPTIONS: Array<{ id: GenderOption; label: string }> = [
  { id: 'kişi', label: 'Kişi' },
  { id: 'qadın', label: 'Qadın' },
  { id: 'digər', label: 'Digər' },
];

export function AuthScreen({
  deviceMode,
  onLogin,
  onChangeDevice,
}: AuthScreenProps) {
  const isMobile = deviceMode === 'mobile';
  const [mode, setMode] = useState<AuthMode>(() =>
    authService.hasAccounts() ? 'signin' : 'signup'
  );
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState<GenderOption>('digər');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setError('');
    setPassword('');
    setShowPassword(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const cleanedName = username.trim();

    if (mode === 'signin') {
      if (!cleanedName || !password) {
        setError('İstifadəçi adı və şifrəni daxil edin.');
        return;
      }

      setIsSubmitting(true);
      setError('');
      try {
        const res = await authService.signIn({
          username: cleanedName,
          password,
        });
        if (res.error || !res.user) {
          setError(res.error || 'İstifadəçi adı və ya şifrə yanlışdır');
          return;
        }
        onLogin(res.user);
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // Sign Up flow
    if (cleanedName.length < 2) {
      setError('İstifadəçi adı ən azı 2 simvoldan ibarət olmalıdır.');
      return;
    }
    if (!password || password.trim().length < 4) {
      setError('Şifrə boş ola bilməz və ən azı 4 simvol olmalıdır.');
      return;
    }

    let numericAge: number | undefined;
    if (age.trim() !== '') {
      numericAge = Number(age);
      if (Number.isNaN(numericAge) || numericAge < 5 || numericAge > 120) {
        setError('Düzgün yaş daxil edin (5 - 120 arası).');
        return;
      }
    }

    setIsSubmitting(true);
    setError('');
    try {
      const res = await authService.signUp({
        username: cleanedName,
        password,
        age: numericAge,
        gender,
      });
      if (res.error || !res.user) {
        setError(res.error || 'Qeydiyyat zamanı xəta baş verdi.');
        return;
      }
      onLogin(res.user);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className={
        isMobile
          ? 'min-h-screen bg-[#090A0D] flex justify-center'
          : 'min-h-screen bg-[#111216] flex flex-col'
      }
    >
      <div
        className={
          isMobile
            ? 'w-full max-w-[430px] min-h-screen bg-[#111216] sm:border-x sm:border-white/15 flex flex-col'
            : 'min-h-screen flex flex-col flex-1'
        }
      >
        <header className="border-b border-white/10 bg-[#191B1F]">
          <div className="max-w-5xl mx-auto px-4 sm:px-5 h-14 flex items-center justify-between">
            <span className="font-display text-2xl font-extrabold tracking-tight text-white">
              POBLOX
            </span>
            <button
              type="button"
              onClick={onChangeDevice}
              className="text-xs text-slate-300 hover:text-white underline cursor-pointer whitespace-nowrap"
            >
              Cihazı dəyiş ({isMobile ? 'Telefon' : 'Kompüter'})
            </button>
          </div>
        </header>

        <main
          className={`flex-1 flex items-center justify-center ${
            isMobile ? 'p-4' : 'p-6 sm:p-10'
          }`}
        >
          <div
            className={`w-full bg-[#191B1F] border border-white/10 rounded-xl ${
              isMobile ? 'p-5' : 'max-w-lg p-8'
            }`}
          >
            {/* Segmented Mode Switch: Giriş Et / Hesab Yarat */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#111216] border border-white/10 mb-6">
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className={`py-2 px-3 rounded-md text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  mode === 'signin'
                    ? 'bg-white text-[#111216]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Giriş Et
              </button>
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className={`py-2 px-3 rounded-md text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  mode === 'signup'
                    ? 'bg-white text-[#111216]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Hesab Yarat
              </button>
            </div>

            <h1
              className={`font-display font-bold text-white tracking-tight ${
                isMobile ? 'text-xl' : 'text-2xl'
              }`}
            >
              {mode === 'signin' ? 'Poblox Hesabına Giriş' : 'Poblox Hesabı Yarat'}
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              {mode === 'signin'
                ? 'Yaratdığın oyunlara və xallarına qayıtmaq üçün istifadəçi adı və şifrəni yaz.'
                : 'Yeni hesab yaratmaq üçün istifadəçi adı və şifrə təyin et.'}
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="auth-username"
                  className="block text-xs font-semibold text-slate-300 mb-1.5"
                >
                  İstifadəçi adı
                </label>
                <input
                  id="auth-username"
                  type="text"
                  autoComplete="username"
                  maxLength={24}
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Məsələn: Əli_Pro"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#111216] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-white transition-colors"
                />
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-semibold text-slate-300 mb-1.5"
                >
                  Şifrə
                </label>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={
                      mode === 'signin' ? 'current-password' : 'new-password'
                    }
                    maxLength={40}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder={
                      mode === 'signin' ? 'Şifrəni daxil et' : 'Ən azı 4 simvol'
                    }
                    className="w-full pl-3.5 pr-11 py-2.5 rounded-lg bg-[#111216] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-white transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={
                      showPassword ? 'Şifrəni gizlət' : 'Şifrəni göstər'
                    }
                    title={showPassword ? 'Şifrəni gizlət' : 'Şifrəni göstər'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-white cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {mode === 'signup' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  <div>
                    <label
                      htmlFor="signup-age"
                      className="block text-xs font-semibold text-slate-300 mb-1.5"
                    >
                      Yaş (istəyə bağlı)
                    </label>
                    <input
                      id="signup-age"
                      type="number"
                      min={5}
                      max={120}
                      value={age}
                      onChange={(e) => {
                        setAge(e.target.value);
                        if (error) setError('');
                      }}
                      placeholder="14"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#111216] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-white transition-colors tabular-nums"
                    />
                  </div>

                  <div>
                    <span className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Cinsiyyət
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {GENDER_OPTIONS.map((opt) => {
                        const active = gender === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setGender(opt.id)}
                            className={`py-2.5 px-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                              active
                                ? 'bg-white text-[#111216] border-white font-semibold'
                                : 'bg-[#111216] border-white/15 text-slate-300 hover:border-white/35 hover:text-white'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="px-3.5 py-2.5 rounded-lg bg-rose-500/12 border border-rose-500/35 text-xs font-medium text-rose-300"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className={`w-full mt-2 inline-flex items-center justify-center gap-2 rounded-lg bg-white hover:bg-slate-200 disabled:opacity-60 text-[#111216] font-bold transition-colors cursor-pointer ${
                  isMobile ? 'py-3 px-4 text-sm' : 'py-3.5 px-6 text-base'
                }`}
              >
                {isSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : mode === 'signin' ? (
                  <LogIn className="w-4 h-4" />
                ) : (
                  <UserPlus className="w-4 h-4" />
                )}
                <span>
                  {mode === 'signin' ? 'Daxil Ol' : 'Hesab Yarat və Daxil Ol'}
                </span>
              </button>
            </form>

            <div className="mt-5 pt-4 border-t border-white/10 text-center text-xs text-slate-400">
              {mode === 'signin' ? (
                <>
                  Hələ hesabın yoxdur?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('signup')}
                    className="text-white font-semibold hover:underline cursor-pointer"
                  >
                    Yeni hesab yarat
                  </button>
                </>
              ) : (
                <>
                  Artıq hesabın var?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('signin')}
                    className="text-white font-semibold hover:underline cursor-pointer"
                  >
                    Giriş et
                  </button>
                </>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
