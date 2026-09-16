import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Colors, MaxFormWidth, Spacing } from '@/constants/theme';
import { isFirebaseConfigured } from '@/lib/firebase';
import { useAuth } from '@/state/auth';

type Mode = 'signIn' | 'signUp';

export default function SignInScreen() {
  const { signIn, signUp } = useAuth();
  const router = useRouter();
  // Where to go once signed in — the event or venue they came from.
  const { redirect } = useLocalSearchParams<{ redirect?: string }>();
  const [mode, setMode] = useState<Mode>('signIn');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const isSignUp = mode === 'signUp';

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      if (isSignUp) {
        await signUp(name, email, password);
      } else {
        await signIn(email, password);
      }
      if (redirect) {
        router.replace(redirect as never);
      }
      // Otherwise the root layout decides where to land.
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  if (!isFirebaseConfigured) {
    return (
      <Screen maxWidth={MaxFormWidth} contentStyle={styles.screen}>
        <Stack.Screen options={{ headerShown: false }} />
        <Card>
          <Text variant="title">Firebase isn’t configured</Text>
          <Text variant="body" color={Colors.inkMuted} style={styles.gap}>
            Create a .env.local file with your Firebase project config, then restart the dev
            server. The steps are in docs/firebase-setup.md.
          </Text>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen maxWidth={MaxFormWidth} contentStyle={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Text variant="display">The Space Fix ✦</Text>
        <Text variant="body" color={Colors.inkMuted} style={styles.gap}>
          {isSignUp
            ? 'Create an account to start booking spaces.'
            : 'Sign in to pick up where you left off.'}
        </Text>

        <Card style={styles.card}>
          {isSignUp && (
            <Field
              label="Name"
              value={name}
              onChangeText={setName}
              placeholder="Jo"
              autoCapitalize="words"
              autoComplete="name"
            />
          )}
          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            inputMode="email"
          />
          <Field
            label="Password"
            value={password}
            onChangeText={setPassword}
            placeholder="At least 6 characters"
            autoCapitalize="none"
            autoComplete={isSignUp ? 'new-password' : 'current-password'}
            secureTextEntry
            onSubmitEditing={submit}
          />

          {error && (
            <Text variant="label" color={Colors.accent}>
              {error}
            </Text>
          )}

          {busy ? (
            <ActivityIndicator color={Colors.ink} style={styles.spinner} />
          ) : (
            <Button label={isSignUp ? 'Create account' : 'Sign in'} onPress={submit} />
          )}
        </Card>

        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setMode(isSignUp ? 'signIn' : 'signUp');
            setError(null);
          }}
          style={styles.switch}>
          <Text variant="label" color={Colors.eyebrow}>
            {isSignUp ? 'Already have an account? Sign in' : 'New here? Create an account'}
          </Text>
        </Pressable>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
  },
  gap: {
    marginTop: Spacing.sm,
  },
  card: {
    marginTop: Spacing.xl,
    gap: Spacing.lg,
  },
  spinner: {
    paddingVertical: Spacing.md,
  },
  switch: {
    alignSelf: 'center',
    marginTop: Spacing.xl,
    padding: Spacing.sm,
  },
});
