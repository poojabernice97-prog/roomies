import type {
  GuestFrequency,
  Lifestyle,
  PetPreference,
  SleepSchedule,
  SmokingPreference,
} from '@/lib/compatibility';
import type { ReportReason } from '@/lib/options';

export type Housing = 'have_room' | 'need_room' | 'either';
export type SwipeDecision = 'like' | 'pass';

export type Profile = Lifestyle & {
  id: string;
  displayName: string;
  bio: string;
  neighborhood: string;
  housing: Housing | null;
  onboardingComplete: boolean;
  photoUrl: string | null;
};

export type Candidate = Profile & {
  score: number;
  distanceKm: number | null;
  /** Demo-only signal that this person already liked the viewer. */
  likedYou?: boolean;
};

export type ProfileInput = {
  displayName: string;
  bio: string;
  budgetMin: number;
  budgetMax: number;
  moveInDate: string;
  city: string;
  neighborhood: string;
  latitude: number | null;
  longitude: number | null;
  cleanliness: number;
  sleepSchedule: SleepSchedule;
  noiseLevel: number;
  guests: GuestFrequency;
  pets: PetPreference;
  smoking: SmokingPreference;
  housing: Housing;
  interests: string[];
  photoUri: string | null;
};

export type MatchSummary = {
  matchId: string;
  conversationId: string;
  otherUserId: string;
  displayName: string;
  city: string | null;
  photoUrl: string | null;
  createdAt: string;
};

export type ChatMessage = {
  id: string;
  conversationId: string;
  senderId: string;
  body: string;
  createdAt: string;
};

export type BlockedPerson = {
  userId: string;
  displayName: string;
  createdAt: string;
};

export type ReportInput = {
  reportedId: string;
  reason: ReportReason;
  details: string;
};

export type PushRegistration = {
  token: string | null;
  message: string;
};

export type RoomiesClient = {
  getMyProfile(): Promise<Profile | null>;
  saveProfile(input: ProfileInput): Promise<Profile>;
  getFeed(): Promise<Candidate[]>;
  swipe(
    candidateId: string,
    decision: SwipeDecision,
  ): Promise<{ matched: boolean; conversationId: string | null }>;
  getMatches(): Promise<MatchSummary[]>;
  getMessages(conversationId: string): Promise<ChatMessage[]>;
  sendMessage(conversationId: string, body: string): Promise<ChatMessage>;
  subscribeMessages(conversationId: string, onMessage: (message: ChatMessage) => void): () => void;
  report(input: ReportInput): Promise<void>;
  block(userId: string): Promise<void>;
  unblock(userId: string): Promise<void>;
  listBlocks(): Promise<BlockedPerson[]>;
  registerPush(): Promise<PushRegistration>;
};
