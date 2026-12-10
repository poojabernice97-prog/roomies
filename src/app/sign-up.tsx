import { Link } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';

import { Button, ErrorText, Field, Screen, Subtitle, Title } from '@/components/ui';
import { theme } from '@/constants/theme';
import { useSession } from '@/context/session';

export default function SignUpScreen() {
  const { signUp } = useSession();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (displayName.trim().length < 1) {
      setError('Add your name.');
      return;
    }
    if (password.length < 6) {
      setError('Use at least 6 characters for the password.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await signUp(email, password, displayName);
    } catch (signUpError) {
      setError(
        signUpError instanceof Error ? signUpError.message : 'Could not create the account.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen scroll>
      <Title>Create your account</Title>
      <Subtitle>Email and a password are enough to start. You will fill in the rest next.</Subtitle>
      <Field label="Name" value={displayName} onChangeText={setDisplayName} />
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
      <Button label="Create account" onPress={() => void submit()} loading={busy} />
      <Link href="/sign-in">
        <Text style={{ color: theme.accent, fontWeight: '700' }}>Already have an account?</Text>
      </Link>
    </Screen>
  );
}
