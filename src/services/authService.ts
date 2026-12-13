import { DEFAULT_NOOB_AVATAR } from '../engine/robloxCharacter';
import type {
  AvatarConfig,
  GenderOption,
  StoredAccountRecord,
  UserProfile,
} from '../types/game';

export interface SignUpInput {
  username: string;
  password: string;
  age?: number;
  gender?: GenderOption;
  avatarConfig?: AvatarConfig;
}

export interface SignInInput {
  username: string;
  password: string;
}

export interface AuthResult {
  user?: UserProfile;
  error?: string;
}

/**
 * Clean authentication abstraction layer.
 * Currently backed by browser localStorage with salted password hashing.
 * Designed so Firebase Auth or Supabase Auth providers can implement
 * this exact AuthProvider interface without changing UI components.
 */
export interface AuthProvider {
  hasAccounts(): boolean;
  getCurrentUser(): UserProfile | null;
  findPublicProfile(username: string): UserProfile | null;
  signUp(input: SignUpInput): Promise<AuthResult>;
  signIn(input: SignInInput): Promise<AuthResult>;
  signOut(): Promise<void>;
  updateProfile(updated: UserProfile): Promise<AuthResult>;
  changePassword(
    userId: string,
    newPassword: string
  ): Promise<{ ok: boolean; error?: string }>;
}

const ACCOUNTS_KEY = 'poblox_accounts_v1';
const SESSION_KEY = 'poblox_session_v1';

function generateSaltHex(): string {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function bytesToHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer), (b) =>
    b.toString(16).padStart(2, '0')
  ).join('');
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Pure-JS fallback hash (used only if Web Crypto subtle is unavailable in an
 * insecure non-localhost HTTP context).
 */
function fallbackHash(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let round = 0; round < 64; round++) {
    for (let i = 0; i < input.length; i++) {
      const ch = input.charCodeAt(i);
      h1 = Math.imul(h1 ^ (ch + round), 0x01000193);
      h2 = Math.imul(h2 ^ (ch + round * 31), 0x85ebca6b);
    }
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0)
    .toString(16)
    .padStart(8, '0')}`;
}

async function hashPassword(password: string, saltHex: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    try {
      const enc = new TextEncoder();
      const keyMaterial = await crypto.subtle.importKey(
        'raw',
        enc.encode(password),
        { name: 'PBKDF2' },
        false,
        ['deriveBits']
      );
      const derived = await crypto.subtle.deriveBits(
        {
          name: 'PBKDF2',
          salt: enc.encode(`poblox:${saltHex}`),
          iterations: 10000,
          hash: 'SHA-256',
        },
        keyMaterial,
        256
      );
      return `pbkdf2:${bytesToHex(derived)}`;
    } catch {
      // fallback below
    }
  }
  return `fb:${fallbackHash(`${saltHex}:${password}`)}`;
}

class LocalAuthProvider implements AuthProvider {
  private readAccounts(): StoredAccountRecord[] {
    try {
      const raw = localStorage.getItem(ACCOUNTS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as StoredAccountRecord[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private writeAccounts(accounts: StoredAccountRecord[]): void {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  }

  private readSessionUserId(): string | null {
    try {
      return localStorage.getItem(SESSION_KEY);
    } catch {
      return null;
    }
  }

  private writeSessionUserId(userId: string | null): void {
    if (!userId) {
      localStorage.removeItem(SESSION_KEY);
    } else {
      localStorage.setItem(SESSION_KEY, userId);
    }
  }

  public hasAccounts(): boolean {
    return this.readAccounts().length > 0;
  }

  public findPublicProfile(username: string): UserProfile | null {
    const target = username.trim().toLowerCase();
    if (!target) return null;
    const match = this.readAccounts().find(
      (acc) => acc.usernameNormalized === target
    );
    if (!match) return null;
    return {
      ...match.profile,
      avatarConfig: match.profile.avatarConfig ?? { ...DEFAULT_NOOB_AVATAR },
    };
  }

  public getCurrentUser(): UserProfile | null {
    const sessionId = this.readSessionUserId();
    if (!sessionId) return null;
    const accounts = this.readAccounts();
    const match = accounts.find((acc) => acc.profile.id === sessionId);
    if (!match) return null;
    return {
      ...match.profile,
      avatarConfig: match.profile.avatarConfig ?? { ...DEFAULT_NOOB_AVATAR },
    };
  }

  public async signUp(input: SignUpInput): Promise<AuthResult> {
    const cleanedName = input.username.trim();
    const normalized = cleanedName.toLowerCase();

    if (cleanedName.length < 2) {
      return {
        error: 'İstifadəçi adı ən azı 2 simvoldan ibarət olmalıdır.',
      };
    }

    if (!input.password || input.password.trim().length < 4) {
      return {
        error: 'Şifrə boş ola bilməz və ən azı 4 simvol olmalıdır.',
      };
    }

    const numericAge =
      typeof input.age === 'number' && !Number.isNaN(input.age)
        ? input.age
        : 14;
    if (numericAge < 5 || numericAge > 120) {
      return { error: 'Yaş 5 ilə 120 arasında olmalıdır.' };
    }

    const accounts = this.readAccounts();
    const duplicate = accounts.some(
      (acc) => acc.usernameNormalized === normalized
    );
    if (duplicate) {
      return { error: 'Bu istifadəçi adı artıq götürülüb' };
    }

    const avatarCfg: AvatarConfig = input.avatarConfig
      ? { ...input.avatarConfig }
      : { ...DEFAULT_NOOB_AVATAR };

    const profile: UserProfile = {
      id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      username: cleanedName,
      age: numericAge,
      gender: input.gender ?? 'digər',
      avatarColor: avatarCfg.torsoColor,
      avatarStyle: 'klassik',
      avatarConfig: avatarCfg,
      coins: 0,
      isGuest: false,
      createdAt: new Date().toISOString(),
    };

    const salt = generateSaltHex();
    const passwordHash = await hashPassword(input.password, salt);

    const record: StoredAccountRecord = {
      profile,
      usernameNormalized: normalized,
      passwordSalt: salt,
      passwordHash,
    };

    this.writeAccounts([...accounts, record]);
    this.writeSessionUserId(profile.id);
    return { user: profile };
  }

  public async signIn(input: SignInInput): Promise<AuthResult> {
    const cleanedName = input.username.trim();
    const normalized = cleanedName.toLowerCase();

    if (!cleanedName || !input.password) {
      return { error: 'İstifadəçi adı və şifrəni daxil edin.' };
    }

    const accounts = this.readAccounts();
    const match = accounts.find((acc) => acc.usernameNormalized === normalized);
    if (!match) {
      return { error: 'İstifadəçi adı və ya şifrə yanlışdır' };
    }

    const computedHash = await hashPassword(input.password, match.passwordSalt);
    if (!constantTimeEqual(computedHash, match.passwordHash)) {
      return { error: 'İstifadəçi adı və ya şifrə yanlışdır' };
    }

    const restoredProfile: UserProfile = {
      ...match.profile,
      avatarConfig: match.profile.avatarConfig ?? { ...DEFAULT_NOOB_AVATAR },
    };

    this.writeSessionUserId(restoredProfile.id);
    return { user: restoredProfile };
  }

  public async signOut(): Promise<void> {
    this.writeSessionUserId(null);
  }

  public async updateProfile(updated: UserProfile): Promise<AuthResult> {
    const cleanedName = updated.username.trim();
    const normalized = cleanedName.toLowerCase();

    if (cleanedName.length < 2) {
      return {
        error: 'İstifadəçi adı ən azı 2 simvoldan ibarət olmalıdır.',
      };
    }

    const accounts = this.readAccounts();
    const idx = accounts.findIndex((acc) => acc.profile.id === updated.id);
    if (idx === -1) {
      return { error: 'Hesab tapılmadı.' };
    }

    const nameTaken = accounts.some(
      (acc) =>
        acc.profile.id !== updated.id && acc.usernameNormalized === normalized
    );
    if (nameTaken) {
      return { error: 'Bu istifadəçi adı artıq götürülüb' };
    }

    const nextProfile: UserProfile = {
      ...updated,
      username: cleanedName,
    };

    accounts[idx] = {
      ...accounts[idx],
      profile: nextProfile,
      usernameNormalized: normalized,
    };

    this.writeAccounts(accounts);
    return { user: nextProfile };
  }

  public async changePassword(
    userId: string,
    newPassword: string
  ): Promise<{ ok: boolean; error?: string }> {
    if (!newPassword || newPassword.trim().length < 4) {
      return {
        ok: false,
        error: 'Yeni şifrə boş ola bilməz və ən azı 4 simvol olmalıdır.',
      };
    }

    const accounts = this.readAccounts();
    const idx = accounts.findIndex((acc) => acc.profile.id === userId);
    if (idx === -1) {
      return { ok: false, error: 'Hesab tapılmadı.' };
    }

    const salt = generateSaltHex();
    const passwordHash = await hashPassword(newPassword, salt);
    accounts[idx] = {
      ...accounts[idx],
      passwordSalt: salt,
      passwordHash,
    };
    this.writeAccounts(accounts);
    return { ok: true };
  }
}

export const authService: AuthProvider = new LocalAuthProvider();
