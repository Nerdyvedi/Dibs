import { Stack } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { PageNav } from '@/components/page-nav';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Colors, MaxFormWidth, Spacing } from '@/constants/theme';

/** A plain reading page: About, Contact, Privacy, Terms. */
export function InfoPage({
  title,
  lede,
  children,
}: {
  title: string;
  lede?: string;
  children?: ReactNode;
}) {
  return (
    <Screen scroll maxWidth={MaxFormWidth} contentStyle={styles.screen}>
      <Stack.Screen options={{ title }} />
      <PageNav />
      <Text variant="display" style={styles.title}>
        {title}
      </Text>
      {lede ? (
        <Text variant="body" color={Colors.inkMuted}>
          {lede}
        </Text>
      ) : null}
      <View style={styles.body}>{children}</View>
    </Screen>
  );
}

/** A paragraph inside an InfoPage. */
export function Para({ children }: { children: ReactNode }) {
  return <Text variant="body">{children}</Text>;
}

const styles = StyleSheet.create({
  screen: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    gap: Spacing.md,
  },
  title: {
    marginTop: Spacing.md,
  },
  body: {
    gap: Spacing.md,
    marginTop: Spacing.md,
  },
});
