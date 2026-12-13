/**
 * Cloud Realtime & Database Configuration.
 *
 * By default, Poblox runs in 'local_ws' mode (built-in Express WebSocket + browser
 * BroadcastChannel fallback) so multiplayer, presence, friends, and invites work
 * immediately without any external cloud keys.
 *
 * To migrate to Firebase Realtime Database / Firestore or Supabase Realtime later:
 * 1. Set `provider` to 'firebase' or 'supabase'
 * 2. Populate the corresponding config object from environment variables (VITE_*)
 * 3. Plug your provider adapter into `realtimeService.ts` and `friendsService.ts`
 */
export type RealtimeProviderKind = 'local_ws' | 'firebase' | 'supabase';

export interface RealtimeCloudConfig {
  provider: RealtimeProviderKind;
  firebase: {
    apiKey: string;
    authDomain: string;
    databaseURL: string;
    projectId: string;
    appId: string;
  };
  supabase: {
    url: string;
    anonKey: string;
  };
}

export const realtimeConfig: RealtimeCloudConfig = {
  provider: 'local_ws',
  firebase: {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
    databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL || '',
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
    appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
  },
  supabase: {
    url: import.meta.env.VITE_SUPABASE_URL || '',
    anonKey: import.meta.env.VITE_SUPABASE_ANON_KEY || '',
  },
};

export function isCloudRealtimeConfigured(): boolean {
  if (realtimeConfig.provider === 'firebase') {
    return Boolean(
      realtimeConfig.firebase.apiKey && realtimeConfig.firebase.databaseURL
    );
  }
  if (realtimeConfig.provider === 'supabase') {
    return Boolean(
      realtimeConfig.supabase.url && realtimeConfig.supabase.anonKey
    );
  }
  return false;
}
