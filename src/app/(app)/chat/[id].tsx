import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { SafetySheet } from '@/components/safety-sheet';
import { Button } from '@/components/ui';
import { theme } from '@/constants/theme';
import { useSession } from '@/context/session';
import type { ReportReason } from '@/lib/options';
import type { ChatMessage } from '@/lib/types';

export default function ChatScreen() {
  const { id, name, otherUserId } = useLocalSearchParams<{
    id: string;
    name?: string;
    otherUserId?: string;
  }>();
  const { client, userId } = useSession();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [safetyOpen, setSafetyOpen] = useState(false);
  const conversationId = typeof id === 'string' ? id : '';
  const title = typeof name === 'string' && name.length > 0 ? name : 'Chat';
  const otherId = typeof otherUserId === 'string' ? otherUserId : '';

  useEffect(() => {
    if (!client || !conversationId) {
      return;
    }
    let active = true;
    client
      .getMessages(conversationId)
      .then((rows) => {
        if (active) {
          setMessages(rows);
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : 'Could not load messages.');
        }
      });
    const unsubscribe = client.subscribeMessages(conversationId, (message) => {
      setMessages((current) =>
        current.some((existing) => existing.id === message.id) ? current : [...current, message],
      );
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [client, conversationId]);

  async function send() {
    const body = draft.trim();
    if (!client || !body) {
      return;
    }
    setDraft('');
    try {
      const message = await client.sendMessage(conversationId, body);
      setMessages((current) =>
        current.some((existing) => existing.id === message.id) ? current : [...current, message],
      );
      setError(null);
    } catch (sendError) {
      setDraft(body);
      setError(sendError instanceof Error ? sendError.message : 'Message was not sent.');
    }
  }

  async function report(reason: ReportReason, details: string) {
    if (!client || !otherId) {
      return;
    }
    await client.report({ reportedId: otherId, reason, details });
  }

  async function block() {
    if (!client || !otherId) {
      return;
    }
    await client.block(otherId);
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={80}
    >
      <Stack.Screen
        options={{
          title,
          headerRight: () => (
            <Text onPress={() => setSafetyOpen(true)} style={styles.safety}>
              Safety
            </Text>
          ),
        }}
      />
      <FlatList
        data={messages}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={styles.empty}>Say hello. Messages update live once you are connected.</Text>
        }
        renderItem={({ item }) => {
          const mine = item.senderId === userId;
          return (
            <View style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
              <Text style={[styles.body, mine && styles.mineText]}>{item.body}</Text>
            </View>
          );
        }}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <View style={styles.composer}>
        <TextInput
          accessibilityLabel="Message"
          value={draft}
          onChangeText={setDraft}
          placeholder="Write a message"
          placeholderTextColor={theme.muted}
          style={styles.input}
        />
        <Button label="Send" onPress={() => void send()} />
      </View>
      <SafetySheet
        visible={safetyOpen}
        name={title}
        onClose={() => setSafetyOpen(false)}
        onReport={report}
        onBlock={block}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: theme.background,
    flex: 1,
  },
  list: {
    gap: 8,
    padding: 16,
  },
  empty: {
    color: theme.muted,
    fontSize: 15,
    lineHeight: 22,
  },
  bubble: {
    borderRadius: 18,
    maxWidth: '80%',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  mine: {
    alignSelf: 'flex-end',
    backgroundColor: theme.accent,
  },
  theirs: {
    alignSelf: 'flex-start',
    backgroundColor: theme.card,
    borderColor: theme.line,
    borderWidth: 1,
  },
  body: {
    color: theme.ink,
    fontSize: 16,
    lineHeight: 22,
  },
  mineText: {
    color: theme.onAccent,
  },
  composer: {
    gap: 8,
    padding: 12,
  },
  input: {
    backgroundColor: theme.card,
    borderColor: theme.line,
    borderRadius: 14,
    borderWidth: 1,
    color: theme.ink,
    fontSize: 16,
    minHeight: 48,
    paddingHorizontal: 14,
  },
  error: {
    color: theme.danger,
    paddingHorizontal: 16,
  },
  safety: {
    color: theme.accent,
    fontWeight: '700',
  },
});
