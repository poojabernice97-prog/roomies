import AsyncStorage from '@react-native-async-storage/async-storage';

import type { ChatMessage, Profile, ReportInput, SwipeDecision } from '@/lib/types';

const STORAGE_KEY = 'roomies.demo.v1';

export const DEMO_USER_ID = 'demo-viewer';

export type DemoRecord = {
  active: boolean;
  profile: Profile | null;
  swipes: { candidateId: string; decision: SwipeDecision }[];
  messages: ChatMessage[];
  blocks: { userId: string; createdAt: string }[];
  reports: ReportInput[];
};

const emptyRecord = (): DemoRecord => ({
  active: false,
  profile: null,
  swipes: [],
  messages: [],
  blocks: [],
  reports: [],
});

let memory: DemoRecord | null = null;
const listeners = new Map<string, Set<(message: ChatMessage) => void>>();

export async function loadDemo(): Promise<DemoRecord> {
  if (memory) {
    return memory;
  }
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    memory = raw ? (JSON.parse(raw) as DemoRecord) : emptyRecord();
  } catch {
    memory = emptyRecord();
  }
  return memory;
}

export async function saveDemo(next: DemoRecord): Promise<void> {
  memory = next;
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
}

export async function clearDemo(): Promise<void> {
  memory = emptyRecord();
  listeners.clear();
  await AsyncStorage.removeItem(STORAGE_KEY);
}

export function subscribeDemoMessages(
  conversationId: string,
  listener: (message: ChatMessage) => void,
): () => void {
  const current = listeners.get(conversationId) ?? new Set();
  current.add(listener);
  listeners.set(conversationId, current);
  return () => {
    current.delete(listener);
  };
}

export function publishDemoMessage(message: ChatMessage): void {
  listeners.get(message.conversationId)?.forEach((listener) => listener(message));
}
