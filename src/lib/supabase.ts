import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = (
  (typeof process !== 'undefined' ? process.env.NEXT_PUBLIC_SUPABASE_URL : undefined) ||
  import.meta.env?.VITE_SUPABASE_URL ||
  ''
).trim();
const supabasePublishableKey = (
  (typeof process !== 'undefined' ? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY : undefined) ||
  (typeof process !== 'undefined' ? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY : undefined) ||
  import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env?.VITE_SUPABASE_ANON_KEY ||
  ''
).trim();

const REMEMBER_ME_PREF_KEY = 'kinamall_remember_me_v1';
const REMEMBERED_USER_KEY = 'kinamall_remembered_user_v1';

export interface RememberedUserProfile {
  email: string;
  fullName: string;
  phone?: string;
  role?: 'customer' | 'seller' | 'admin';
  savedAt: string;
}

export function getRememberMePreference(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(REMEMBER_ME_PREF_KEY) !== 'false';
  } catch {
    return true;
  }
}

export function setRememberMePreference(remember: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(REMEMBER_ME_PREF_KEY, remember ? 'true' : 'false');
  } catch {
    // Ignore storage quota errors
  }
}

export function getRememberedUser(): RememberedUserProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(REMEMBERED_USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<RememberedUserProfile>;
    if (typeof parsed.email !== 'string' || !parsed.email.trim()) return null;
    return {
      email: parsed.email.trim(),
      fullName: typeof parsed.fullName === 'string' ? parsed.fullName.trim() : '',
      phone: typeof parsed.phone === 'string' ? parsed.phone.trim() : undefined,
      role:
        parsed.role === 'customer' || parsed.role === 'seller' || parsed.role === 'admin'
          ? parsed.role
          : undefined,
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveRememberedUser(user: {
  email: string;
  fullName?: string;
  phone?: string;
  role?: 'customer' | 'seller' | 'admin';
}): void {
  if (typeof window === 'undefined') return;
  const email = user.email.trim().toLowerCase();
  if (!email) return;
  const payload: RememberedUserProfile = {
    email,
    fullName: (user.fullName || '').trim(),
    phone: user.phone?.trim() || undefined,
    role: user.role,
    savedAt: new Date().toISOString(),
  };
  try {
    window.localStorage.setItem(REMEMBERED_USER_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearRememberedUser(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(REMEMBERED_USER_KEY);
  } catch {
    // Ignore storage errors
  }
}

export const adaptiveAuthStorage = {
  getItem(key: string): string | null {
    if (typeof window === 'undefined') return null;
    try {
      if (getRememberMePreference()) {
        return window.localStorage.getItem(key) ?? window.sessionStorage.getItem(key);
      }
      return window.sessionStorage.getItem(key) ?? window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem(key: string, value: string): void {
    if (typeof window === 'undefined') return;
    try {
      if (getRememberMePreference()) {
        window.localStorage.setItem(key, value);
        window.sessionStorage.removeItem(key);
      } else {
        window.sessionStorage.setItem(key, value);
        window.localStorage.removeItem(key);
      }
    } catch {
      // Ignore storage quota errors
    }
  },
  removeItem(key: string): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.removeItem(key);
      window.sessionStorage.removeItem(key);
    } catch {
      // Ignore storage errors
    }
  },
};

let browserSupabaseClient: SupabaseClient | null = null;

export function isBrowserSupabaseConfigured(): boolean {
  if (!supabaseUrl || !supabasePublishableKey) return false;
  try {
    const parsed = new URL(supabaseUrl);
    return parsed.protocol === 'https:' && parsed.hostname.length > 0;
  } catch {
    return false;
  }
}

export function getBrowserSupabaseClient(): SupabaseClient | null {
  if (!isBrowserSupabaseConfigured()) return null;
  if (!browserSupabaseClient) {
    browserSupabaseClient = createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storage: adaptiveAuthStorage,
      },
    });
  }
  return browserSupabaseClient;
}
