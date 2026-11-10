import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { requestTitle, requestWhen, StatusBadge, StatusSteps } from '@/components/concierge-status';
import { PageNav } from '@/components/page-nav';
import { Card } from '@/components/ui/card';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Colors, MaxFormWidth, Spacing } from '@/constants/theme';
import { useConciergeRequest } from '@/hooks/use-concierge';
import { closeConciergeRequest } from '@/lib/concierge';
import { STATUS_BLURBS } from '@/lib/concierge-model';
import { useAuth } from '@/state/auth';

/**
 * One concierge request, as its organizer sees it: where it stands, what
 * happens next, and what they asked for. Updates live as the team works.
 */
export default function ConciergeRequestScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user, initializing, signInWithGoogle } = useAuth();
  const { data: request, loading, error } = useConciergeRequest(user ? id : undefined);
  const [closing, setClosing] = useState(false);
  const [closeError, setCloseError] = useState<string | null>(null);

  async function close() {
    if (!request) return;
    setClosing(true);
    setCloseError(null);
    try {
      await closeConciergeRequest(request.id);
    } catch {
      setCloseError('Couldn’t close the request. Try again.');
    } finally {
      setClosing(false);
    }
  }

  return (
    <Screen scroll maxWidth={MaxFormWidth} contentStyle={styles.screen}>
      <Stack.Screen options={{ title: 'Your request' }} />
      <PageNav fallback="/concierge" />

      {initializing || (user && loading) ? (
        <ActivityIndicator color={Colors.ink} style={styles.loading} />
      ) : !user ? (
        <Card style={styles.card}>
          <Text variant="heading">Sign in to see this request</Text>
          <Pressable accessibilityRole="button" onPress={() => void signInWithGoogle()}>
            <Text variant="bodyStrong" color={Colors.eyebrow}>
              Sign in with Google →
            </Text>
          </Pressable>
        </Card>
      ) : error || !request ? (
        <Card style={styles.card}>
          <Text variant="heading">We couldn’t find this request</Text>
          <Text variant="body" color={Colors.inkMuted}>
            It may belong to a different account.
          </Text>
        </Card>
      ) : (
        <>
          <StatusBadge status={request.status} />
          <Text variant="display">{requestTitle(request)}</Text>
          <Text variant="body" color={Colors.inkMuted}>
            {STATUS_BLURBS[request.status]}
          </Text>

          {request.status !== 'closed' && <StatusSteps status={request.status} />}

          <Card style={styles.card}>
            <Detail label="When" value={requestWhen(request)} />
            {request.nearLabel ? <Detail label="Near" value={request.nearLabel} /> : null}
            {request.notes ? <Detail label="Anything else" value={request.notes} /> : null}
            {request.assigneeName ? <Detail label="Your planner" value={request.assigneeName} /> : null}
          </Card>

          {request.status !== 'booked' && request.status !== 'closed' && (
            <Pressable
              accessibilityRole="button"
              disabled={closing}
              onPress={close}
              style={styles.closeLink}>
              <Text variant="label" color={Colors.inkMuted}>
                {closing ? 'Closing…' : 'No longer need this? Close the request'}
              </Text>
            </Pressable>
          )}
          {closeError && (
            <Text variant="label" color={Colors.eyebrow}>
              {closeError}
            </Text>
          )}

          <Pressable accessibilityRole="link" onPress={() => router.push('/concierge')}>
            <Text variant="label" color={Colors.eyebrow}>
              All your requests →
            </Text>
          </Pressable>
        </>
      )}
    </Screen>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detail}>
      <Text variant="eyebrow" color={Colors.inkFaint}>
        {label}
      </Text>
      <Text variant="body">{value}</Text>
    </View>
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
  card: {
    gap: Spacing.md,
    marginTop: Spacing.sm,
  },
  detail: {
    gap: 2,
  },
  closeLink: {
    alignSelf: 'flex-start',
    paddingVertical: Spacing.sm,
  },
});
