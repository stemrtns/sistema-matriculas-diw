

export const SUPABASE_CONFIG = {
  url: 'https://uojpwwriegqcwiyntppt.supabase.co',
  anonKey: 'sb_publishable_wqZDUbBGTjxFHO71RVZXcA_y5uQN1b_',
};

let cachedClient = null;

export function isSupabaseConfigured() {
  return Boolean(
    SUPABASE_CONFIG.url &&
    SUPABASE_CONFIG.anonKey &&
    SUPABASE_CONFIG.url.startsWith('https://') &&
    typeof window !== 'undefined' &&
    window.supabase &&
    typeof window.supabase.createClient === 'function'
  );
}

export function getSupabaseClient() {
  if (!isSupabaseConfigured()) {
    return null;
  }
  if (!cachedClient) {
    cachedClient = window.supabase.createClient(
      SUPABASE_CONFIG.url,
      SUPABASE_CONFIG.anonKey,
      {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
        },
      }
    );
  }
  return cachedClient;
}
