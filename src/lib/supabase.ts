import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const supabasePublishableKey = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  ''
).trim();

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
    browserSupabaseClient = createClient(supabaseUrl, supabasePublishableKey);
  }
  return browserSupabaseClient;
}
