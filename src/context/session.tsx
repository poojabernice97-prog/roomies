import { createContext, use, useEffect, useMemo, useState, type ReactNode } from 'react';

import { createDemoApi } from '@/lib/demoApi';
import { clearDemo, DEMO_USER_ID, loadDemo, saveDemo } from '@/lib/demoStore';
import { isSupabaseConfigured } from '@/lib/env';
import { createLiveApi } from '@/lib/liveApi';
import { getSupabase } from '@/lib/supabase';
import type { Profile, ProfileInput, RoomiesClient } from '@/lib/types';

type Mode = 'live' | 'demo' | 'signed_out';

type SessionValue = {
  isLoading: boolean;
  configured: boolean;
  mode: Mode;
  email: string | null;
  userId: string | null;
  profile: Profile | null;
  client: RoomiesClient | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, displayName: string) => Promise<void>;
  signOut: () => Promise<void>;
  enterDemo: () => Promise<void>;
  saveProfile: (input: ProfileInput) => Promise<void>;
};

const SessionContext = createContext<SessionValue | null>(null);

export function useSession(): SessionValue {
  const value = use(SessionContext);
  if (!value) {
    throw new Error('useSession must be used inside SessionProvider');
  }
  return value;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const configured = isSupabaseConfigured();
  const [authChecked, setAuthChecked] = useState(!configured);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>('signed_out');
  const [email, setEmail] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) {
      loadDemo()
        .then((record) => {
          if (record.active) {
            setMode('demo');
            setUserId(DEMO_USER_ID);
            setEmail('demo@roomies.app');
            setProfile(record.profile);
          }
        })
        .finally(() => setAuthChecked(true));
      return;
    }

    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setAuthChecked(true);
      if (!session) {
        setMode('signed_out');
        setUserId(null);
        setEmail(null);
        setProfile(null);
        setLoadedFor(null);
        return;
      }
      setMode('live');
      setUserId(session.user.id);
      setEmail(session.user.email ?? null);
    });

    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (mode !== 'live' || !userId) {
      return;
    }
    const supabase = getSupabase();
    if (!supabase) {
      return;
    }
    let cancelled = false;
    createLiveApi(supabase, userId)
      .getMyProfile()
      .then((next) => {
        if (!cancelled) {
          setProfile(next);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setProfile(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadedFor(userId);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [mode, userId]);

  const client = useMemo(() => {
    if (mode === 'demo' && userId) {
      return createDemoApi(userId);
    }
    const supabase = getSupabase();
    if (mode === 'live' && userId && supabase) {
      return createLiveApi(supabase, userId);
    }
    return null;
  }, [mode, userId]);

  const value = useMemo<SessionValue>(
    () => ({
      isLoading: !authChecked || (mode === 'live' && userId !== null && loadedFor !== userId),
      configured,
      mode,
      email,
      userId,
      profile,
      client,
      async signIn(nextEmail, password) {
        const supabase = getSupabase();
        if (!supabase) {
          throw new Error('Add your Supabase URL and anon key to .env first.');
        }
        const { error } = await supabase.auth.signInWithPassword({
          email: nextEmail.trim().toLowerCase(),
          password,
        });
        if (error) {
          throw new Error(error.message);
        }
        await clearDemo();
      },
      async signUp(nextEmail, password, displayName) {
        const supabase = getSupabase();
        if (!supabase) {
          throw new Error('Add your Supabase URL and anon key to .env first.');
        }
        const { data, error } = await supabase.auth.signUp({
          email: nextEmail.trim().toLowerCase(),
          password,
          options: { data: { display_name: displayName.trim() } },
        });
        if (error) {
          throw new Error(error.message);
        }
        await clearDemo();
        if (!data.session) {
          throw new Error(
            'Check your email to confirm the account, then sign in. For local development, turn off email confirmations in the Supabase Auth settings.',
          );
        }
      },
      async signOut() {
        await getSupabase()?.auth.signOut();
        await clearDemo();
        setMode('signed_out');
        setUserId(null);
        setEmail(null);
        setProfile(null);
      },
      async enterDemo() {
        const record = await loadDemo();
        await saveDemo({ ...record, active: true });
        setMode('demo');
        setUserId(DEMO_USER_ID);
        setEmail('demo@roomies.app');
        setProfile(record.profile);
        setAuthChecked(true);
      },
      async saveProfile(input) {
        if (!client) {
          throw new Error('Sign in before saving a profile.');
        }
        const next = await client.saveProfile(input);
        setProfile(next);
      },
    }),
    [authChecked, client, configured, email, loadedFor, mode, profile, userId],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
