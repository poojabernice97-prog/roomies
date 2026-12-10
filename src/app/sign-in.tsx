import { Link } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';

import { Button, ErrorText, Field, Screen, Subtitle, Title } from '@/components/ui';
import { theme } from '@/constants/theme';
import { useSession } from '@/context/session';

export default function SignInScreen() {
  const { signIn } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await signIn(email, password);
    } catch (signInError) {
      setError(signInError instanceof Error ? signInError.message : 'Could not sign in.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen scroll>
      <Title>Welcome back</Title>
      <Subtitle>Sign in with the email you used to create your Roomies account.</Subtitle>
      <Field
        label="Email"
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />
      <Field label="Password" secureTextEntry value={password} onChangeText={setPassword} />
      <ErrorText>{error}</ErrorText>
      <Button label="Sign in" onPress={() => void submit()} loading={busy} />
      <Link href="/sign-up">
        <Text style={{ color: theme.accent, fontWeight: '700' }}>Need an account?</Text>
      </Link>
    </Screen>
  );
}
