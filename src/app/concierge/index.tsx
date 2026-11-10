import { Stack, useRouter } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { requestTitle, requestWhen, StatusBadge } from '@/components/concierge-status';
import { PageNav } from '@/components/page-nav';
import { Card } from '@/components/ui/card';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Colors, MaxFormWidth, Spacing } from '@/constants/theme';
import { useMyConciergeRequests } from '@/hooks/use-concierge';
import { useAuth } from '@/state/auth';

/** Everything an organizer has asked the Dibs team to plan, newest first. */
export default function MyConciergeRequestsScreen() {
  const router = useRouter();
  const { user, initializing, signInWithGoogle } = useAuth();
  const { data: requests, loading, error } = useMyConciergeRequests(user?.uid);

  return (
    <Screen scroll maxWidth={MaxFormWidth} contentStyle={styles.screen}>
      <Stack.Screen options={{ title: 'Your requests' }} />
      <PageNav />
      <Text variant="display">Your requests</Text>

      {initializing || (user && loading) ? (
        <ActivityIndicator color={Colors.ink} style={styles.loading} />
      ) : !user ? (
        <Pressable accessibilityRole="button" onPress={() => void signInWithGoogle()}>
          <Text variant="bodyStrong" color={Colors.eyebrow}>
            Sign in to see your requests →
          </Text>
        </Pressable>
      ) : error ? (
        <Text variant="body" color={Colors.eyebrow}>
          {error}
        </Text>
      ) : requests.length === 0 ? (
        <View style={styles.empty}>
          <Text variant="body" color={Colors.inkMuted}>
            Nothing yet. Tell Dibs what you’re planning on the homepage and it will show up here.
          </Text>
          <Pressable accessibilityRole="link" onPress={() => router.push('/')}>
            <Text variant="bodyStrong" color={Colors.eyebrow}>
              Plan an event →
            </Text>
          </Pressable>
        </View>
      ) : (
        requests.map((request) => (
          <Card key={request.id} style={styles.card} onPress={() => router.push(`/concierge/${request.id}`)}>
            <StatusBadge status={request.status} />
            <Text variant="heading">{requestTitle(request)}</Text>
            <Text variant="caption">{requestWhen(request)}</Text>
          </Card>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    gap: Spacing.md,
  },
  loading: {
    marginTop: Spacing.xxl,
  },
  empty: {
    gap: Spacing.sm,
  },
  card: {
    gap: Spacing.xs,
  },
});
