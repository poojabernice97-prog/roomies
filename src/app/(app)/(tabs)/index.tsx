import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { CandidateCard } from '@/components/candidate-card';
import { SafetySheet } from '@/components/safety-sheet';
import { Button, Screen } from '@/components/ui';
import { theme } from '@/constants/theme';
import { useSession } from '@/context/session';
import type { Candidate } from '@/lib/types';
import type { ReportReason } from '@/lib/options';

export default function FeedScreen() {
  const { client, profile, mode } = useSession();
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [safetyFor, setSafetyFor] = useState<Candidate | null>(null);
  const [acting, setActing] = useState(false);
  const [matchPrompt, setMatchPrompt] = useState<{ name: string; conversationId: string } | null>(
    null,
  );

  const load = useCallback(async () => {
    if (!client) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setCandidates(await client.getFeed());
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load roommates.');
    } finally {
      setLoading(false);
    }
  }, [client]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const current = candidates[0];

  async function swipe(decision: 'like' | 'pass') {
    if (!client || !current) {
      return;
    }
    setActing(true);
    try {
      const result = await client.swipe(current.id, decision);
      setCandidates((existing) => existing.filter((person) => person.id !== current.id));
      if (result.matched && result.conversationId) {
        setMatchPrompt({ name: current.displayName, conversationId: result.conversationId });
      }
    } catch (swipeError) {
      setError(swipeError instanceof Error ? swipeError.message : 'Could not save that swipe.');
    } finally {
      setActing(false);
    }
  }

  async function report(reason: ReportReason, details: string) {
    if (!client || !safetyFor) {
      return;
    }
    await client.report({ reportedId: safetyFor.id, reason, details });
  }

  async function block() {
    if (!client || !safetyFor) {
      return;
    }
    const blockedId = safetyFor.id;
    await client.block(blockedId);
    setCandidates((existing) => existing.filter((person) => person.id !== blockedId));
  }

  return (
    <Screen clearTabs>
      <View style={styles.page}>
        <Text style={styles.kicker}>{mode === 'demo' ? 'Sample roommates' : 'Near you'}</Text>
        {matchPrompt ? (
          <View style={styles.matchBanner}>
            <Text style={styles.matchTitle}>You matched with {matchPrompt.name}</Text>
            <Text style={styles.matchBody}>Say hello and figure out the lease.</Text>
            <Button
              label="Say hello"
              onPress={() =>
                router.push({
                  pathname: '/chat/[id]',
                  params: { id: matchPrompt.conversationId, name: matchPrompt.name },
                })
              }
            />
            <Button label="Keep looking" variant="ghost" onPress={() => setMatchPrompt(null)} />
          </View>
        ) : null}
        {loading ? <ActivityIndicator color={theme.accent} style={styles.loader} /> : null}
        {!loading && error ? <Text style={styles.error}>{error}</Text> : null}
        {!loading && !error && current && profile ? (
          <CandidateCard
            viewer={profile}
            candidate={current}
            onSafety={() => setSafetyFor(current)}
          />
        ) : null}
        {!loading && !error && !current ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>You are caught up</Text>
            <Text style={styles.emptyBody}>
              New roommates show up here once they finish their profile. Passed people stay hidden.
            </Text>
          </View>
        ) : null}
        <View style={styles.actions}>
          <View style={styles.action}>
            <Button
              label="Pass"
              variant="secondary"
              disabled={!current || acting}
              onPress={() => void swipe('pass')}
            />
          </View>
          <View style={styles.action}>
            <Button label="Like" disabled={!current || acting} onPress={() => void swipe('like')} />
          </View>
        </View>
      </View>
      <SafetySheet
        visible={safetyFor !== null}
        name={safetyFor?.displayName ?? 'this person'}
        onClose={() => setSafetyFor(null)}
        onReport={report}
        onBlock={block}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    gap: 16,
    padding: 20,
    paddingBottom: 12,
  },
  kicker: {
    color: theme.accent,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  loader: {
    marginTop: 40,
  },
  error: {
    color: theme.danger,
  },
  empty: {
    backgroundColor: theme.card,
    borderColor: theme.line,
    borderRadius: 24,
    borderWidth: 1,
    gap: 8,
    padding: 20,
  },
  emptyTitle: {
    color: theme.ink,
    fontSize: 24,
    fontWeight: '700',
  },
  emptyBody: {
    color: theme.muted,
    fontSize: 16,
    lineHeight: 22,
  },
  matchBanner: {
    backgroundColor: theme.card,
    borderColor: theme.line,
    borderRadius: 20,
    borderWidth: 1,
    gap: 8,
    padding: 16,
  },
  matchTitle: {
    color: theme.ink,
    fontSize: 18,
    fontWeight: '700',
  },
  matchBody: {
    color: theme.muted,
    fontSize: 15,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 'auto',
  },
  action: {
    flex: 1,
  },
});
