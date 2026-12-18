import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { D, DFonts, useDiscoveryLayout } from '@/constants/discovery';

import { Wordmark } from './wordmark';

/**
 * A quiet, single-column page for the moments around signing in: the
 * /sign-in page and the page an emailed link opens. The wordmark leads home.
 */
export function AuthPage({
  title,
  body,
  children,
}: {
  title: string;
  body?: string;
  children?: ReactNode;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { gutter, isPhone } = useDiscoveryLayout();

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={[
        styles.content,
        { paddingHorizontal: gutter, paddingTop: insets.top + (isPhone ? 20 : 40) },
      ]}
      keyboardShouldPersistTaps="handled">
      <View role="main" style={styles.column}>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="Dibs — Explore"
          onPress={() => router.replace('/')}
          hitSlop={6}
          style={styles.wordmark}>
          <Wordmark compact={isPhone} />
        </Pressable>

        <Text role="heading" aria-level={1} style={[styles.title, isPhone && styles.titlePhone]}>
          {title}
        </Text>
        {body ? <Text style={styles.body}>{body}</Text> : null}
        {children}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: D.page,
  },
  content: {
    flexGrow: 1,
    paddingBottom: 48,
  },
  column: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
  },
  wordmark: {
    alignSelf: 'flex-start',
    marginBottom: 36,
  },
  title: {
    fontFamily: DFonts.bold,
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -1.2,
    color: D.ink,
  },
  titlePhone: {
    fontSize: 26,
    lineHeight: 31,
    letterSpacing: -0.9,
  },
  body: {
    marginTop: 10,
    fontFamily: DFonts.regular,
    fontSize: 16,
    lineHeight: 24,
    color: D.ink,
  },
});
