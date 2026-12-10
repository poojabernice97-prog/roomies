import type { SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

import type {
  GuestFrequency,
  PetPreference,
  SleepSchedule,
  SmokingPreference,
} from '@/lib/compatibility';
import { obtainPushToken } from '@/lib/push';
import type {
  BlockedPerson,
  Candidate,
  ChatMessage,
  Housing,
  MatchSummary,
  Profile,
  RoomiesClient,
} from '@/lib/types';

type ProfileRow = {
  id: string;
  display_name: string;
  bio: string;
  budget_min: number | null;
  budget_max: number | null;
  move_in_date: string | null;
  city: string | null;
  neighborhood: string | null;
  latitude: number | string | null;
  longitude: number | string | null;
  cleanliness: number | null;
  sleep_schedule: SleepSchedule | null;
  noise_level: number | null;
  guests: GuestFrequency | null;
  pets: PetPreference | null;
  smoking: SmokingPreference | null;
  housing: Housing | null;
  onboarding_complete: boolean;
};

type FeedRow = ProfileRow & {
  score: number;
  distance_km: number | string | null;
  photo_path: string | null;
  interests: string[] | null;
};

type MatchRow = {
  match_id: number;
  conversation_id: number;
  other_user_id: string;
  display_name: string;
  city: string | null;
  photo_path: string | null;
  created_at: string;
};

type MessageRow = {
  id: number;
  conversation_id: number;
  sender_id: string;
  body: string;
  created_at: string;
};

type BlockRow = {
  user_id: string;
  display_name: string;
  created_at: string;
};

function fail(error: { message: string } | null): void {
  if (error) {
    throw new Error(error.message);
  }
}

function asNumber(value: number | string | null | undefined): number | null {
  if (value == null) {
    return null;
  }
  const number = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(number) ? number : null;
}

function mapProfile(row: ProfileRow, interests: string[], photoUrl: string | null): Profile {
  return {
    id: row.id,
    displayName: row.display_name,
    bio: row.bio,
    budgetMin: row.budget_min,
    budgetMax: row.budget_max,
    moveInDate: row.move_in_date,
    city: row.city,
    neighborhood: row.neighborhood ?? '',
    latitude: asNumber(row.latitude),
    longitude: asNumber(row.longitude),
    cleanliness: row.cleanliness,
    sleepSchedule: row.sleep_schedule,
    noiseLevel: row.noise_level,
    guests: row.guests,
    pets: row.pets,
    smoking: row.smoking,
    housing: row.housing,
    interests,
    onboardingComplete: row.onboarding_complete,
    photoUrl,
  };
}

async function signedUrl(supabase: SupabaseClient, path: string | null): Promise<string | null> {
  if (!path) {
    return null;
  }
  const { data, error } = await supabase.storage
    .from('profile-photos')
    .createSignedUrl(path, 60 * 60);
  if (error) {
    return null;
  }
  return data.signedUrl;
}

async function signedUrls(supabase: SupabaseClient, paths: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(paths)];
  const urls = new Map<string, string>();
  if (unique.length === 0) {
    return urls;
  }
  const { data, error } = await supabase.storage
    .from('profile-photos')
    .createSignedUrls(unique, 60 * 60);
  if (error || !data) {
    return urls;
  }
  for (const item of data) {
    if (item.path && item.signedUrl) {
      urls.set(item.path, item.signedUrl);
    }
  }
  return urls;
}

async function interestSlugs(supabase: SupabaseClient, profileId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from('profile_interests')
    .select('interests(slug)')
    .eq('profile_id', profileId);
  fail(error);
  return (data ?? []).flatMap((row) => {
    const nested = row.interests as { slug: string } | { slug: string }[] | null;
    if (!nested) {
      return [];
    }
    return Array.isArray(nested) ? nested.map((item) => item.slug) : [nested.slug];
  });
}

async function firstPhotoPath(supabase: SupabaseClient, profileId: string): Promise<string | null> {
  const { data, error } = await supabase
    .from('photos')
    .select('storage_path')
    .eq('profile_id', profileId)
    .order('sort_order', { ascending: true })
    .order('id', { ascending: true })
    .limit(1)
    .maybeSingle();
  fail(error);
  return data?.storage_path ?? null;
}

function extensionFor(uri: string): { ext: string; contentType: string } {
  const lower = uri.toLowerCase();
  if (lower.includes('.png')) {
    return { ext: 'png', contentType: 'image/png' };
  }
  if (lower.includes('.webp')) {
    return { ext: 'webp', contentType: 'image/webp' };
  }
  return { ext: 'jpg', contentType: 'image/jpeg' };
}

async function replacePhoto(
  supabase: SupabaseClient,
  userId: string,
  uri: string,
): Promise<string | null> {
  const file = await fetch(uri);
  const bytes = await file.arrayBuffer();
  const { ext, contentType } = extensionFor(uri);
  const path = `${userId}/${Date.now()}.${ext}`;
  const upload = await supabase.storage.from('profile-photos').upload(path, bytes, { contentType });
  fail(upload.error);
  const inserted = await supabase
    .from('photos')
    .insert({ profile_id: userId, storage_path: path, sort_order: 0 })
    .select('id')
    .single();
  fail(inserted.error);
  if (!inserted.data) {
    throw new Error('Could not save the photo.');
  }
  const removed = await supabase
    .from('photos')
    .delete()
    .eq('profile_id', userId)
    .neq('id', inserted.data.id);
  fail(removed.error);
  return signedUrl(supabase, path);
}

export function createLiveApi(supabase: SupabaseClient, userId: string): RoomiesClient {
  return {
    async getMyProfile() {
      let row: ProfileRow | null = null;
      for (let attempt = 0; attempt < 4; attempt += 1) {
        const result = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
        fail(result.error);
        row = result.data as ProfileRow | null;
        if (row) {
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      if (!row) {
        return null;
      }
      const [interests, photoPath] = await Promise.all([
        interestSlugs(supabase, userId),
        firstPhotoPath(supabase, userId),
      ]);
      return mapProfile(row, interests, await signedUrl(supabase, photoPath));
    },
    async saveProfile(input) {
      const updated = await supabase
        .from('profiles')
        .update({
          display_name: input.displayName,
          bio: input.bio,
          budget_min: input.budgetMin,
          budget_max: input.budgetMax,
          move_in_date: input.moveInDate,
          city: input.city,
          neighborhood: input.neighborhood || null,
          latitude: input.latitude,
          longitude: input.longitude,
          cleanliness: input.cleanliness,
          sleep_schedule: input.sleepSchedule,
          noise_level: input.noiseLevel,
          guests: input.guests,
          pets: input.pets,
          smoking: input.smoking,
          housing: input.housing,
          onboarding_complete: true,
        })
        .eq('id', userId);
      fail(updated.error);

      const catalog = await supabase
        .from('interests')
        .select('id, slug')
        .in('slug', input.interests);
      fail(catalog.error);
      const cleared = await supabase.from('profile_interests').delete().eq('profile_id', userId);
      fail(cleared.error);
      if ((catalog.data ?? []).length > 0) {
        const inserted = await supabase.from('profile_interests').insert(
          (catalog.data ?? []).map((interest) => ({
            profile_id: userId,
            interest_id: interest.id,
          })),
        );
        fail(inserted.error);
      }

      let photoUrl: string | null = null;
      if (input.photoUri && !input.photoUri.startsWith('http')) {
        photoUrl = await replacePhoto(supabase, userId, input.photoUri);
      } else {
        photoUrl = await signedUrl(supabase, await firstPhotoPath(supabase, userId));
      }

      const profile = await this.getMyProfile();
      if (!profile) {
        throw new Error('Profile saved, but it could not be read back.');
      }
      return photoUrl ? { ...profile, photoUrl } : profile;
    },
    async getFeed() {
      const result = await supabase.rpc('get_candidate_feed', { result_limit: 30 });
      fail(result.error);
      const rows = (result.data ?? []) as FeedRow[];
      const photos = await signedUrls(
        supabase,
        rows.flatMap((row) => (row.photo_path ? [row.photo_path] : [])),
      );
      return rows.map((row) => ({
        ...mapProfile(
          row,
          row.interests ?? [],
          row.photo_path ? (photos.get(row.photo_path) ?? null) : null,
        ),
        score: row.score,
        distanceKm: asNumber(row.distance_km),
      })) satisfies Candidate[];
    },
    async swipe(candidateId, decision) {
      const write = await supabase
        .from('swipes')
        .upsert(
          { swiper_id: userId, swipee_id: candidateId, decision },
          { onConflict: 'swiper_id,swipee_id' },
        );
      fail(write.error);
      if (decision === 'pass') {
        return { matched: false, conversationId: null };
      }
      const matches = await supabase.rpc('get_my_matches');
      fail(matches.error);
      const match = ((matches.data ?? []) as MatchRow[]).find(
        (row) => row.other_user_id === candidateId,
      );
      return {
        matched: Boolean(match),
        conversationId: match ? String(match.conversation_id) : null,
      };
    },
    async getMatches() {
      const result = await supabase.rpc('get_my_matches');
      fail(result.error);
      const rows = (result.data ?? []) as MatchRow[];
      const photos = await signedUrls(
        supabase,
        rows.flatMap((row) => (row.photo_path ? [row.photo_path] : [])),
      );
      return rows.map((row): MatchSummary => ({
        matchId: String(row.match_id),
        conversationId: String(row.conversation_id),
        otherUserId: row.other_user_id,
        displayName: row.display_name,
        city: row.city,
        photoUrl: row.photo_path ? (photos.get(row.photo_path) ?? null) : null,
        createdAt: row.created_at,
      }));
    },
    async getMessages(conversationId) {
      const result = await supabase
        .from('messages')
        .select('id, conversation_id, sender_id, body, created_at')
        .eq('conversation_id', Number(conversationId))
        .order('created_at', { ascending: true })
        .limit(200);
      fail(result.error);
      return ((result.data ?? []) as MessageRow[]).map((row): ChatMessage => ({
        id: String(row.id),
        conversationId: String(row.conversation_id),
        senderId: row.sender_id,
        body: row.body,
        createdAt: row.created_at,
      }));
    },
    async sendMessage(conversationId, body) {
      const result = await supabase
        .from('messages')
        .insert({
          conversation_id: Number(conversationId),
          sender_id: userId,
          body,
        })
        .select('id, conversation_id, sender_id, body, created_at')
        .single();
      fail(result.error);
      const row = result.data as MessageRow | null;
      if (!row) {
        throw new Error('Could not send the message.');
      }
      return {
        id: String(row.id),
        conversationId: String(row.conversation_id),
        senderId: row.sender_id,
        body: row.body,
        createdAt: row.created_at,
      };
    },
    subscribeMessages(conversationId, onMessage) {
      const channel = supabase
        .channel(`messages:${conversationId}`)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'messages',
            filter: `conversation_id=eq.${conversationId}`,
          },
          (payload) => {
            const row = payload.new as {
              id: number;
              conversation_id: number;
              sender_id: string;
              body: string;
              created_at: string;
            };
            onMessage({
              id: String(row.id),
              conversationId: String(row.conversation_id),
              senderId: row.sender_id,
              body: row.body,
              createdAt: row.created_at,
            });
          },
        )
        .subscribe();
      return () => {
        void supabase.removeChannel(channel);
      };
    },
    async report(input) {
      const result = await supabase.from('reports').insert({
        reporter_id: userId,
        reported_id: input.reportedId,
        reason: input.reason,
        details: input.details,
      });
      fail(result.error);
    },
    async block(blockedId) {
      const result = await supabase
        .from('blocks')
        .upsert(
          { blocker_id: userId, blocked_id: blockedId },
          { onConflict: 'blocker_id,blocked_id' },
        );
      fail(result.error);
    },
    async unblock(blockedId) {
      const result = await supabase
        .from('blocks')
        .delete()
        .eq('blocker_id', userId)
        .eq('blocked_id', blockedId);
      fail(result.error);
    },
    async listBlocks() {
      const result = await supabase.rpc('get_my_blocks');
      fail(result.error);
      return ((result.data ?? []) as BlockRow[]).map((row): BlockedPerson => ({
        userId: row.user_id,
        displayName: row.display_name,
        createdAt: row.created_at,
      }));
    },
    async registerPush() {
      const result = await obtainPushToken();
      if (!result.token) {
        return result;
      }
      const platform = Platform.OS === 'ios' || Platform.OS === 'android' ? Platform.OS : 'web';
      const saved = await supabase
        .from('push_tokens')
        .upsert(
          { user_id: userId, token: result.token, platform },
          { onConflict: 'user_id,token' },
        );
      fail(saved.error);
      return result;
    },
  };
}
