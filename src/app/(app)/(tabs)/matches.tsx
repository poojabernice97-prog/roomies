import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { PressableRow, Screen, Title } from '@/components/ui';
import { theme } from '@/constants/theme';
import { useSession } from '@/context/session';
import type { MatchSummary } from '@/lib/types';

export default function MatchesScreen() {
  const { client } = useSession();
  const [matches, setMatches] = useState<MatchSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!client) {
      return;
    }
    setLoading(true);
    try {
      setMatches(await client.getMatches());
      setError(null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load matches.');
    } finally {
      setLoading(false);
    }
  }, [client]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return (
    <Screen scroll clearTabs>
      <Title>Matches</Title>
      <Text style={styles.copy}>
        A match happens when you both like each other. Then you can talk.
      </Text>
      {loading ? <ActivityIndicator color={theme.accent} /> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {!loading && matches.length === 0 ? (
        <Text style={styles.copy}>No matches yet. Likes stay private until they are mutual.</Text>
      ) : null}
      <View style={styles.list}>
        {matches.map((match) => (
          <PressableRow
            key={match.conversationId}
            label={match.displayName}
            detail={match.city ?? 'Open chat'}
            onPress={() =>
              router.push({
                pathname: '/chat/[id]',
                params: {
                  id: match.conversationId,
                  name: match.displayName,
                  otherUserId: match.otherUserId,
                },
              })
            }
          />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  copy: {
    color: theme.muted,
    fontSize: 16,
    lineHeight: 22,
  },
  error: {
    color: theme.danger,
  },
  list: {
    gap: 10,
  },
});
