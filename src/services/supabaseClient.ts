import { createClient, type SupabaseClient } from '@supabase/supabase-js';

type EnvRecord = Record<string, string | undefined>;

function readViteEnv(): EnvRecord {
  try {
    return ((import.meta as unknown as { env?: EnvRecord }).env ?? {}) as EnvRecord;
  } catch {
    return {};
  }
}

const env = readViteEnv();
const supabaseUrl = env.VITE_SUPABASE_URL?.trim() ?? '';
const supabasePublishableKey = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ?? '';

let cachedClient: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  return Boolean(supabaseUrl && supabasePublishableKey);
}

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!cachedClient) {
    cachedClient = createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return cachedClient;
}
