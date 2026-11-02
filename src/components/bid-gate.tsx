import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text as RNText, View } from 'react-native';

import { Art, ArtRadii, ArtSpacing } from '@/constants/artful';
import { Fonts } from '@/constants/theme';
import type { BidderApplication } from '@/types';

/**
 * What stands where the bid box would be, for anyone who cannot bid yet.
 *
 * The auction above it is fully visible — image, price, history,
 * countdown — because the gate is on bidding, not on looking. Asking
 * someone to apply before they have seen what they would be applying
 * for gets you nobody.
 *
 * Four states, and they need genuinely different words. "Sign in" and
 * "we are reviewing you" and "we said no" are not the same message, and
 * collapsing them into one grey box is how people conclude the thing is
 * broken rather than that it is their turn to wait.
 */
export function BidGate({
  application,
  signedIn,
  lotId,
}: {
  application: BidderApplication | null;
  signedIn: boolean;
  lotId: string;
}) {
  const router = useRouter();
  const status = application?.status;

  if (status === 'requested') {
    return (
      <View style={styles.panel}>
        <RNText style={styles.title}>We’re reviewing your request</RNText>
        <RNText style={styles.body}>
          Someone here reads every one, and we’ll text the number you gave us to confirm it. You
          can keep watching this auction in the meantime — nothing closes without warning.
        </RNText>
      </View>
    );
  }

  if (status === 'declined') {
    return (
      <View style={styles.panel}>
        <RNText style={styles.title}>We couldn’t approve you to bid</RNText>
        <RNText style={styles.body}>
          You can still follow the auction. If you think this was a mistake, reply to the email we
          sent and we’ll take another look.
        </RNText>
      </View>
    );
  }

  return (
    <View style={styles.panel}>
      <RNText style={styles.title}>Bidding is invitation-only</RNText>
      <RNText style={styles.body}>
        Anyone can watch an auction here. Bidding takes a quick check first — a name, an email and
        a phone number we can reach you on — which is what keeps the numbers on this page real.
      </RNText>

      <Pressable
        accessibilityRole="button"
        onPress={() =>
          router.push(signedIn ? `/request-to-bid?lot=${lotId}` : `/sign-in?redirect=/request-to-bid`)
        }
        style={({ pressed }) => [styles.cta, pressed && styles.pressed]}>
        <RNText style={styles.ctaLabel}>
          {signedIn ? 'Request to bid' : 'Sign in to request'}
        </RNText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    gap: ArtSpacing.sm,
    padding: ArtSpacing.lg,
    borderRadius: ArtRadii.md,
    borderWidth: 1,
    borderColor: Art.lineStrong,
    backgroundColor: Art.surface,
  },
  title: { fontFamily: Fonts.bodySemiBold, fontSize: 15, color: Art.ink },
  body: { fontFamily: Fonts.body, fontSize: 13, lineHeight: 20, color: Art.inkMuted },
  cta: {
    marginTop: ArtSpacing.sm,
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: ArtRadii.sm,
    backgroundColor: Art.ink,
  },
  pressed: { opacity: 0.85 },
  ctaLabel: { fontFamily: Fonts.bodySemiBold, fontSize: 15, color: Art.onInk },
});
