import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text as RNText, View } from 'react-native';

import { Art, ArtMaxWidth, ArtRadii, ArtSpacing } from '@/constants/artful';
import { Fonts } from '@/constants/theme';
import { useBidder } from '@/hooks/use-bidder';
import { useMyLots } from '@/hooks/use-lots';
import { formatCents } from '@/lib/money';
import { useAuth } from '@/state/auth';
import { lotStatus, type Lot } from '@/types';

/**
 * Your account.
 *
 * Replaces the Dibs profile on this build, which was the wrong product
 * entirely — it showed events you were organising, under an avatar that
 * belongs to an auction house.
 *
 * Two questions, which are the only two anybody opens this page with:
 * may I bid yet, and what has happened to the work I submitted.
 */
export default function AccountScreen() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const { data: application } = useBidder(user?.uid);
  const { data: lots } = useMyLots(user?.uid);

  if (!user) {
    return (
      <View style={styles.centred}>
        <RNText style={styles.body}>You’re signed out.</RNText>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/sign-in')}
          style={({ pressed }) => [styles.primary, pressed && styles.pressed]}>
          <RNText style={styles.primaryLabel}>Sign in</RNText>
        </Pressable>
      </View>
    );
  }

  const standing =
    application?.status === 'approved'
      ? { title: 'You can bid', body: 'The bid box is on every open lot.' }
      : application?.status === 'requested'
        ? { title: 'We’re reviewing your request', body: 'We’ll text the number you gave us.' }
        : application?.status === 'declined'
          ? { title: 'Not approved to bid', body: 'You can still watch any auction here.' }
          : { title: 'You haven’t asked to bid yet', body: 'Bidding here is invitation-only.' };

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}>
      <Pressable accessibilityRole="button" hitSlop={8} onPress={() => router.replace('/')}>
        <RNText style={styles.back}>← Back</RNText>
      </Pressable>

      <RNText style={styles.title}>{user.displayName?.trim() || 'Your account'}</RNText>
      {user.email ? <RNText style={styles.body}>{user.email}</RNText> : null}

      <View style={styles.panel}>
        <RNText style={styles.panelTitle}>{standing.title}</RNText>
        <RNText style={styles.body}>{standing.body}</RNText>
        {application == null ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/request-to-bid')}
            style={({ pressed }) => [styles.primary, pressed && styles.pressed]}>
            <RNText style={styles.primaryLabel}>Request to bid</RNText>
          </Pressable>
        ) : null}
      </View>

      <RNText style={styles.sectionTitle}>Work you’ve listed</RNText>
      {lots.length === 0 ? (
        <RNText style={styles.body}>Nothing yet.</RNText>
      ) : (
        lots.map((lot) => <MyLotRow key={lot.id} lot={lot} onPress={() => router.push(`/lot/${lot.id}`)} />)
      )}

      <Pressable
        accessibilityRole="button"
        onPress={() => signOut()}
        style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}>
        <RNText style={styles.secondaryLabel}>Sign out</RNText>
      </Pressable>
    </ScrollView>
  );
}

/** State in words, not a colour. "Pending" alone tells an artist nothing. */
function describe(lot: Lot): string {
  switch (lot.state) {
    case 'pending':
      return 'Waiting for us to review it';
    case 'rejected':
      return 'Not listed';
    case 'awaitingPayment':
      return 'Won — waiting for the buyer to pay';
    case 'sold':
      return `Sold for ${formatCents(lot.highestCents)}`;
    case 'unsold':
      return 'Closed without a sale';
    default:
      return lotStatus(lot) === 'open'
        ? `Live — ${lot.bidCount} bid${lot.bidCount === 1 ? '' : 's'}`
        : 'Closed';
  }
}

function MyLotRow({ lot, onPress }: { lot: Lot; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <RNText style={styles.rowTitle}>{lot.title}</RNText>
      <RNText style={styles.rowLine}>{describe(lot)}</RNText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Art.background },
  content: {
    width: '100%',
    maxWidth: ArtMaxWidth,
    alignSelf: 'center',
    padding: ArtSpacing.xl,
    gap: ArtSpacing.md,
  },
  centred: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: ArtSpacing.lg,
    padding: ArtSpacing.xl,
    backgroundColor: Art.background,
  },
  back: { fontFamily: Fonts.body, fontSize: 14, color: Art.inkMuted },
  title: { fontFamily: Fonts.displayBold, fontSize: 34, color: Art.ink },
  body: { fontFamily: Fonts.body, fontSize: 15, lineHeight: 23, color: Art.inkMuted },
  panel: {
    marginTop: ArtSpacing.lg,
    padding: ArtSpacing.lg,
    gap: ArtSpacing.sm,
    borderRadius: ArtRadii.md,
    borderWidth: 1,
    borderColor: Art.line,
    backgroundColor: Art.surface,
  },
  panelTitle: { fontFamily: Fonts.bodySemiBold, fontSize: 16, color: Art.ink },
  sectionTitle: {
    marginTop: ArtSpacing.xl,
    fontFamily: Fonts.bodySemiBold,
    fontSize: 17,
    color: Art.ink,
  },
  row: {
    padding: ArtSpacing.lg,
    gap: 2,
    borderRadius: ArtRadii.md,
    borderWidth: 1,
    borderColor: Art.line,
    backgroundColor: Art.surface,
  },
  rowTitle: { fontFamily: Fonts.bodySemiBold, fontSize: 15, color: Art.ink },
  rowLine: { fontFamily: Fonts.body, fontSize: 13, color: Art.inkMuted },
  primary: {
    marginTop: ArtSpacing.sm,
    alignSelf: 'flex-start',
    paddingVertical: 12,
    paddingHorizontal: ArtSpacing.xl,
    borderRadius: ArtRadii.sm,
    backgroundColor: Art.ink,
  },
  primaryLabel: { fontFamily: Fonts.bodySemiBold, fontSize: 15, color: Art.onInk },
  secondary: {
    marginTop: ArtSpacing.xxl,
    alignSelf: 'flex-start',
    paddingVertical: 12,
    paddingHorizontal: ArtSpacing.xl,
    borderRadius: ArtRadii.sm,
    borderWidth: 1,
    borderColor: Art.lineStrong,
    backgroundColor: Art.surface,
  },
  secondaryLabel: { fontFamily: Fonts.bodySemiBold, fontSize: 15, color: Art.ink },
  pressed: { opacity: 0.85 },
});
