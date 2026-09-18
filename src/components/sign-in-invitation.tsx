import { useRouter } from 'expo-router';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Colors, MaxFormWidth, Spacing } from '@/constants/theme';
import { StyleSheet } from 'react-native';

/** What the account tab shows before there is an account. */
export function SignInInvitation() {
  const router = useRouter();

  return (
    <Screen scroll maxWidth={MaxFormWidth} contentStyle={styles.screen}>
      <Text variant="display">The Space Fix ✦</Text>
      <Text variant="body" color={Colors.inkMuted} style={styles.intro}>
        Browse everything without an account. You’ll need one to ask a venue for a date, or to
        list a space of your own.
      </Text>

      <Card style={styles.card}>
        <Text variant="heading">With an account you can</Text>
        <Text variant="body" color={Colors.inkMuted} style={styles.line}>
          ✉️ Ask a café, gallery or backyard for a date
        </Text>
        <Text variant="body" color={Colors.inkMuted}>
          🗓 Agree a date and publish the event
        </Text>
        <Text variant="body" color={Colors.inkMuted}>
          🏠 List a space of your own
        </Text>

        <Button
          label="Continue with Google"
          style={styles.cta}
          onPress={() => router.push('/sign-in')}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xl,
  },
  intro: {
    marginTop: Spacing.sm,
  },
  card: {
    marginTop: Spacing.xl,
    gap: Spacing.sm,
  },
  line: {
    marginTop: Spacing.sm,
  },
  cta: {
    marginTop: Spacing.lg,
  },
});
