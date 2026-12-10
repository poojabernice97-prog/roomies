import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button, PressableRow, Screen, Title } from '@/components/ui';
import { theme } from '@/constants/theme';
import { useSession } from '@/context/session';
import { formatBudget } from '@/lib/format';
import type { BlockedPerson } from '@/lib/types';

export default function ProfileScreen() {
  const { client, profile, email, mode, signOut } = useSession();
  const [blocks, setBlocks] = useState<BlockedPerson[]>([]);
  const [pushMessage, setPushMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!client) {
      return;
    }
    try {
      setBlocks(await client.listBlocks());
    } catch {
      setBlocks([]);
    }
  }, [client]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function register() {
    if (!client) {
      return;
    }
    setBusy(true);
    try {
      const result = await client.registerPush();
      setPushMessage(result.message);
    } catch (error) {
      setPushMessage(error instanceof Error ? error.message : 'Could not register this device.');
    } finally {
      setBusy(false);
    }
  }

  async function unblock(userId: string) {
    if (!client) {
      return;
    }
    await client.unblock(userId);
    setBlocks((current) => current.filter((person) => person.userId !== userId));
  }

  return (
    <Screen scroll clearTabs>
      <Title>{profile?.displayName ?? 'Your profile'}</Title>
      <Text style={styles.copy}>
        {mode === 'demo' ? 'Demo mode on this device. ' : ''}
        {email}
      </Text>
      {profile ? (
        <View style={styles.card}>
          <Text style={styles.line}>{profile.city}</Text>
          <Text style={styles.line}>{formatBudget(profile.budgetMin, profile.budgetMax)}</Text>
          <Text style={styles.bio}>{profile.bio || 'No bio yet.'}</Text>
        </View>
      ) : null}
      <Button
        label="Edit profile"
        variant="secondary"
        onPress={() => router.push('/edit-profile')}
      />
      <Button
        label="Register this device for notifications"
        variant="secondary"
        onPress={() => void register()}
        loading={busy}
      />
      {pushMessage ? <Text style={styles.copy}>{pushMessage}</Text> : null}
      <Text style={styles.heading}>Blocked</Text>
      {blocks.length === 0 ? <Text style={styles.copy}>You have not blocked anyone.</Text> : null}
      {blocks.map((person) => (
        <PressableRow
          key={person.userId}
          label={person.displayName}
          detail="Tap to unblock"
          onPress={() => void unblock(person.userId)}
        />
      ))}
      <Button label="Sign out" variant="ghost" onPress={() => void signOut()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  copy: {
    color: theme.muted,
    fontSize: 15,
    lineHeight: 22,
  },
  card: {
    backgroundColor: theme.card,
    borderColor: theme.line,
    borderRadius: 18,
    borderWidth: 1,
    gap: 6,
    padding: 16,
  },
  line: {
    color: theme.ink,
    fontSize: 16,
    fontWeight: '600',
  },
  bio: {
    color: theme.ink,
    fontSize: 16,
    lineHeight: 22,
  },
  heading: {
    color: theme.ink,
    fontSize: 18,
    fontWeight: '700',
    marginTop: 8,
  },
});
