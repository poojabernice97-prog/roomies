import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { getSupabaseEnv } from '@/lib/env';

let client: SupabaseClient | null = null;
let refreshBound = false;

export function getSupabase(): SupabaseClient | null {
  const env = getSupabaseEnv();
  if (!env) {
    return null;
  }
  if (!client) {
    client = createClient(env.url, env.key, {
      auth: {
        ...(Platform.OS !== 'web' ? { storage: AsyncStorage } : {}),
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    });
  }
  if (!refreshBound && Platform.OS !== 'web') {
    refreshBound = true;
    AppState.addEventListener('change', (state) => {
      if (!client) {
        return;
      }
      if (state === 'active') {
        client.auth.startAutoRefresh();
      } else {
        client.auth.stopAutoRefresh();
      }
    });
  }
  return client;
}
