const PLACEHOLDER = /YOUR_|YOUR_PROJECT/i;

function read(name: string): string {
  return process.env[name]?.trim() ?? '';
}

export function getSupabaseEnv(): { url: string; key: string } | null {
  const url = read('EXPO_PUBLIC_SUPABASE_URL');
  const key = read('EXPO_PUBLIC_SUPABASE_ANON_KEY') || read('EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY');
  if (!url || !key || PLACEHOLDER.test(url) || PLACEHOLDER.test(key)) {
    return null;
  }
  return { url, key };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseEnv() !== null;
}
