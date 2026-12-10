import { compatibilityScore, haversineKm, type Lifestyle } from '@/lib/compatibility';
import { loadDemo, publishDemoMessage, saveDemo, subscribeDemoMessages } from '@/lib/demoStore';
import { obtainPushToken } from '@/lib/push';
import { SAMPLE_PROFILES } from '@/lib/sampleProfiles';
import type { ChatMessage, MatchSummary, Profile, ProfileInput, RoomiesClient } from '@/lib/types';

function lifestyleOf(profile: Profile): Lifestyle {
  return {
    budgetMin: profile.budgetMin,
    budgetMax: profile.budgetMax,
    moveInDate: profile.moveInDate,
    city: profile.city,
    latitude: profile.latitude,
    longitude: profile.longitude,
    cleanliness: profile.cleanliness,
    sleepSchedule: profile.sleepSchedule,
    noiseLevel: profile.noiseLevel,
    guests: profile.guests,
    pets: profile.pets,
    smoking: profile.smoking,
    interests: profile.interests,
  };
}

function profileFromInput(id: string, input: ProfileInput, existingPhoto: string | null): Profile {
  const photoUrl =
    input.photoUri && !input.photoUri.startsWith('http') ? input.photoUri : existingPhoto;
  return {
    id,
    displayName: input.displayName,
    bio: input.bio,
    budgetMin: input.budgetMin,
    budgetMax: input.budgetMax,
    moveInDate: input.moveInDate,
    city: input.city,
    neighborhood: input.neighborhood,
    latitude: input.latitude,
    longitude: input.longitude,
    cleanliness: input.cleanliness,
    sleepSchedule: input.sleepSchedule,
    noiseLevel: input.noiseLevel,
    guests: input.guests,
    pets: input.pets,
    smoking: input.smoking,
    housing: input.housing,
    interests: input.interests,
    onboardingComplete: true,
    photoUrl: input.photoUri?.startsWith('http') ? existingPhoto : photoUrl,
  };
}

export function createDemoApi(userId: string): RoomiesClient {
  return {
    async getMyProfile() {
      const record = await loadDemo();
      return record.profile;
    },
    async saveProfile(input) {
      const record = await loadDemo();
      const profile = profileFromInput(userId, input, record.profile?.photoUrl ?? null);
      if (input.photoUri && !input.photoUri.startsWith('http')) {
        profile.photoUrl = input.photoUri;
      }
      await saveDemo({ ...record, active: true, profile });
      return profile;
    },
    async getFeed() {
      const record = await loadDemo();
      if (!record.profile) {
        return [];
      }
      const viewer = lifestyleOf(record.profile);
      const swiped = new Set(record.swipes.map((swipe) => swipe.candidateId));
      const blocked = new Set(record.blocks.map((block) => block.userId));
      return SAMPLE_PROFILES.filter((person) => !swiped.has(person.id) && !blocked.has(person.id))
        .map((person) => {
          const score = compatibilityScore(viewer, lifestyleOf(person)).total;
          const distanceKm =
            record.profile?.latitude != null &&
            record.profile.longitude != null &&
            person.latitude != null &&
            person.longitude != null
              ? haversineKm(
                  record.profile.latitude,
                  record.profile.longitude,
                  person.latitude,
                  person.longitude,
                )
              : null;
          return { ...person, score, distanceKm };
        })
        .sort(
          (left, right) =>
            right.score - left.score || left.displayName.localeCompare(right.displayName),
        );
    },
    async swipe(candidateId, decision) {
      const record = await loadDemo();
      const candidate = SAMPLE_PROFILES.find((person) => person.id === candidateId);
      if (!candidate) {
        throw new Error('That person is no longer available.');
      }
      const swipes = record.swipes.filter((swipe) => swipe.candidateId !== candidateId);
      swipes.push({ candidateId, decision });
      await saveDemo({ ...record, swipes });
      const matched = decision === 'like' && candidate.likedYou === true;
      return {
        matched,
        conversationId: matched ? `demo-${candidateId}` : null,
      };
    },
    async getMatches() {
      const record = await loadDemo();
      const blocked = new Set(record.blocks.map((block) => block.userId));
      return record.swipes
        .filter((swipe) => swipe.decision === 'like')
        .map((swipe) => SAMPLE_PROFILES.find((person) => person.id === swipe.candidateId))
        .filter((person): person is (typeof SAMPLE_PROFILES)[number] => Boolean(person?.likedYou))
        .filter((person) => !blocked.has(person.id))
        .map((person): MatchSummary => ({
          matchId: `demo-match-${person.id}`,
          conversationId: `demo-${person.id}`,
          otherUserId: person.id,
          displayName: person.displayName,
          city: person.city,
          photoUrl: person.photoUrl,
          createdAt: new Date().toISOString(),
        }));
    },
    async getMessages(conversationId) {
      const record = await loadDemo();
      return record.messages.filter((message) => message.conversationId === conversationId);
    },
    async sendMessage(conversationId, body) {
      const record = await loadDemo();
      const message: ChatMessage = {
        id: `demo-msg-${Date.now()}`,
        conversationId,
        senderId: userId,
        body,
        createdAt: new Date().toISOString(),
      };
      await saveDemo({ ...record, messages: [...record.messages, message] });
      publishDemoMessage(message);
      return message;
    },
    subscribeMessages(conversationId, onMessage) {
      return subscribeDemoMessages(conversationId, onMessage);
    },
    async report(input) {
      const record = await loadDemo();
      await saveDemo({ ...record, reports: [...record.reports, input] });
    },
    async block(userIdToBlock) {
      const record = await loadDemo();
      if (record.blocks.some((block) => block.userId === userIdToBlock)) {
        return;
      }
      await saveDemo({
        ...record,
        blocks: [...record.blocks, { userId: userIdToBlock, createdAt: new Date().toISOString() }],
      });
    },
    async unblock(userIdToUnblock) {
      const record = await loadDemo();
      await saveDemo({
        ...record,
        blocks: record.blocks.filter((block) => block.userId !== userIdToUnblock),
      });
    },
    async listBlocks() {
      const record = await loadDemo();
      return record.blocks.map((block) => ({
        userId: block.userId,
        displayName:
          SAMPLE_PROFILES.find((person) => person.id === block.userId)?.displayName ?? 'Roommate',
        createdAt: block.createdAt,
      }));
    },
    async registerPush() {
      const result = await obtainPushToken();
      if (!result.token) {
        return result;
      }
      return {
        token: result.token,
        message:
          'Demo mode saved the permission check on this device. Connect Supabase to store the token.',
      };
    },
  };
}
