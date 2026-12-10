import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Button, Screen, Subtitle, Title } from '@/components/ui';
import { theme } from '@/constants/theme';
import { useSession } from '@/context/session';

export default function WelcomeScreen() {
  const { configured, enterDemo } = useSession();

  return (
    <Screen scroll>
      <View style={styles.hero}>
        <Text style={styles.mark}>Roomies</Text>
        <Title>Find someone you can actually live with.</Title>
        <Subtitle>
          Match on budget, move-in date, neighborhood, and the habits that matter once the lease is
          signed.
        </Subtitle>
      </View>
      {configured ? (
        <View style={styles.actions}>
          <Button label="Create an account" onPress={() => router.push('/sign-up')} />
          <Button label="Sign in" variant="secondary" onPress={() => router.push('/sign-in')} />
        </View>
      ) : (
        <View style={styles.note}>
          <Text style={styles.noteTitle}>Supabase is not connected yet</Text>
          <Text style={styles.noteBody}>
            Copy .env.example to .env and add your project URL and anon key. Until then, you can
            walk the app with sample roommates on this device.
          </Text>
        </View>
      )}
      <Button
        label="Preview with sample roommates"
        variant={configured ? 'ghost' : 'primary'}
        onPress={() => void enterDemo()}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    gap: 12,
    paddingTop: 24,
  },
  mark: {
    color: theme.accent,
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  actions: {
    gap: 10,
  },
  note: {
    backgroundColor: theme.card,
    borderColor: theme.line,
    borderRadius: 18,
    borderWidth: 1,
    gap: 6,
    padding: 16,
  },
  noteTitle: {
    color: theme.ink,
    fontSize: 16,
    fontWeight: '700',
  },
  noteBody: {
    color: theme.muted,
    fontSize: 15,
    lineHeight: 22,
  },
});
