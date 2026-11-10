import { usePathname, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text as RNText, View } from 'react-native';

import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { Border, Colors, Radii, Spacing, hardShadow } from '@/constants/theme';
import { useIsWide } from '@/hooks/use-breakpoint';
import { useIsTeam } from '@/hooks/use-concierge';
import { useThreads } from '@/hooks/use-threads';
import { useUserProfile } from '@/hooks/use-user-profile';
import { useAuth } from '@/state/auth';

/** Which side of the product the header is sitting on. */
export type HeaderSide = 'organizer' | 'host';

/**
 * The promoted action, per side — and it is the same slot doing the same job
 * both times: the thing this person is not doing yet.
 *
 * Browsing venues, the ask is to offer one, because venue supply is what the
 * product is short of and the person who can fix that is already here looking
 * at somebody else's café. Running a venue, the ask is to organise something,
 * because a host who also runs events is one account rather than two — and it
 * doubles as the way back across, which the hosting side otherwise lacked.
 */
const SIDES: Record<
  HeaderSide,
  { label: string; blurb: string; href: Href; profileHref: Href }
> = {
  organizer: {
    label: 'Offer your space',
    blurb: 'A café, a gallery, a backyard, your own living room.',
    href: '/list-your-space',
    profileHref: '/profile',
  },
  host: {
    label: 'Organise your event',
    blurb: 'Need somewhere yourself? Browse spaces the way an organizer does.',
    href: '/',
    profileHref: '/host/profile',
  },
};

/**
 * Once someone has a listing, asking them to make one is noise — the useful
 * door is the one to the other half of the product. This was a card halfway
 * down their profile, which is not where anyone looks for a way across.
 */
const SWITCH_TO_HOSTING = {
  label: 'Switch to hosting',
  blurb: 'Review requests and keep your listings current.',
  href: '/host' as Href,
};

/**
 * The top-right cluster, in the shape Airbnb uses: the one thing we want to
 * advertise sits in the open, and everything else lives behind a menu.
 *
 * Signing in used to be a tab, which gave the most prominent row on the screen
 * to a chore. Nobody opens a marketplace in order to log in. It is not gone,
 * just demoted: it is in the menu, and it still interrupts anyone who tries to
 * do something that needs an account.
 */
export function HeaderActions({
  side = 'organizer',
  hideOfferLink = false,
}: {
  side?: HeaderSide;
  /** When the nav already has a "For space owners" link, the inline ask
   *  would say the same thing twice. Hosts still get "Switch to hosting". */
  hideOfferLink?: boolean;
}) {
  const router = useRouter();
  const { user, signOut } = useAuth();
  // Shown only to the team; the rules guard the console either way.
  const { isTeam } = useIsTeam();

  // Messages moved here from a tab, so the unread count moved with it. Only
  // conversations this person started as an organizer: requests to spaces
  // they host are the hosting side's work and are counted there.
  const { data: threads } = useThreads(side === 'organizer' ? user?.uid : undefined);
  const unread = threads.filter(
    (thread) => thread.organizerId === user?.uid && thread.status === 'new',
  ).length;
  const { data: profile } = useUserProfile(user?.uid);
  const isWide = useIsWide();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const { profileHref, ...ask } = SIDES[side];

  // The same signal the root layout uses to decide where the app opens, so
  // "is this person a host" has one answer across the app.
  const hosts = profile?.role === 'host' || profile?.role === 'both';
  const { label, blurb, href } =
    side === 'organizer' && hosts ? SWITCH_TO_HOSTING : ask;

  // The avatar replaced a tab with an underline, so it keeps a way of showing
  // that you are already looking at your own profile.
  const onProfile = pathname === profileHref;

  function go(href: Href) {
    setOpen(false);
    router.push(href);
  }

  return (
    <View style={styles.actions}>
      {/* On a phone this would crowd the wordmark, and it is the first item in
          the menu anyway. */}
      {isWide && !(hideOfferLink && side === 'organizer' && !hosts) && (
        <Pressable
          accessibilityRole="button"
          // Named explicitly: the accessibility tree showed this button with
          // no name at all, so a screen reader announced only "button".
          accessibilityLabel={label}
          onPress={() => router.push(href)}
          style={({ pressed }) => [styles.inlineLink, pressed && styles.pressedLink]}>
          <Text variant="label">{label}</Text>
        </Pressable>
      )}

      {/*
        Your own face, on the right, where Airbnb keeps it. It was a centre tab
        titled "Profile", which put a private destination in the row meant for
        moving between parts of the marketplace — and spent a third of that row
        on it.
      */}
      {user && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Your profile"
          accessibilityState={{ selected: onProfile }}
          onPress={() => router.push(profileHref)}
          style={({ pressed }) => [
            styles.avatarButton,
            onProfile && styles.avatarButtonActive,
            pressed && styles.pressedButton,
          ]}>
          <Avatar
            photoUrl={profile?.photoUrl}
            initial={(user.displayName?.trim() || user.email || '?').charAt(0)}
            size={36}
            tint={Colors.brand}
          />
        </Pressable>
      )}

      {/* The redesign puts signing in in the open for anyone signed out. It
          is still in the menu too, for anyone who looks there first. */}
      {!user && (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/sign-in')}
          style={({ pressed }) => [styles.signIn, pressed && styles.pressedButton]}>
          <Text variant="label" color={Colors.onInk} style={styles.signInLabel}>
            Sign in
          </Text>
        </Pressable>
      )}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={unread > 0 ? `Menu, ${unread} unread message${unread === 1 ? '' : 's'}` : 'Menu'}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.menuButton, pressed && styles.pressedButton]}>
        <RNText style={styles.burger}>☰</RNText>
        {/* So a new reply is still noticed now that Messages is not a tab. */}
        {unread > 0 && <View style={styles.unreadDot} />}
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType={isWide ? 'fade' : 'slide'}
        onRequestClose={() => setOpen(false)}>
        <View style={styles.backdrop}>
          <Pressable
            style={styles.backdropFill}
            accessibilityLabel="Close menu"
            onPress={() => setOpen(false)}
          />

          <View style={[styles.sheet, isWide ? styles.sheetWide : styles.sheetNarrow]}>
            {/*
              The promoted row, with the blurb that the plain rows do not get.
              "Offer your space" rather than "become a host": you do not need to
              be a business, and "host" implies you do — which is the assumption
              that stops a student with a big living room.
            */}
            <Pressable
              accessibilityRole="button"
              onPress={() => go(href)}
              style={({ pressed }) => [styles.promoted, pressed && styles.pressedRow]}>
              <View style={styles.promotedText}>
                <Text variant="heading">{label}</Text>
                <Text variant="caption">{blurb}</Text>
              </View>
              <RNText style={styles.promotedGlyph}>✦</RNText>
            </Pressable>

            <View style={styles.divider} />

            {/*
              On a phone the nav row has no room for these, so the menu is
              where they live. A wide screen shows them in the nav already.
            */}
            {!isWide && side === 'organizer' && (
              <>
                <Row label="Explore spaces" onPress={() => go('/spaces')} />
                <Row label="How it works" onPress={() => go('/?section=how')} />
                <Row label="For space owners" onPress={() => go('/list-your-space')} />
                <View style={styles.divider} />
              </>
            )}

            {!user && <Row label="Log in or sign up" onPress={() => go('/sign-in')} />}
            {user && side === 'organizer' && (
              <Row label="Messages" badge={unread} onPress={() => go('/messages')} />
            )}
            {user && <Row label="Your requests" onPress={() => go('/concierge')} />}
            {isTeam && <Row label="Team console" onPress={() => go('/team')} />}
            <Row label="Refer a venue" onPress={() => go('/refer')} />
            <Row label="Help centre" onPress={() => go('/help')} />

            {/*
              Last, behind a rule, and away from everything else — logging out
              is the one row here you can't undo with the back button. It used
              to be a full-width button at the bottom of your own profile,
              which is a strange thing to find while reading about yourself.
            */}
            {user && (
              <>
                <View style={styles.divider} />
                <Row
                  label="Log out"
                  onPress={() => {
                    setOpen(false);
                    signOut();
                  }}
                />
              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

function Row({ label, badge, onPress }: { label: string; badge?: number; onPress: () => void }) {
  const count = badge && badge > 0 ? badge : 0;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={count ? `${label}, ${count} unread` : label}
      onPress={onPress}
      style={({ pressed }) => [styles.row, styles.rowWithBadge, pressed && styles.pressedRow]}>
      <Text variant="body">{label}</Text>
      {count > 0 && (
        <View style={styles.rowBadge}>
          <Text variant="label" color={Colors.onInk} style={styles.rowBadgeText}>
            {count > 99 ? '99+' : String(count)}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  signIn: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.md,
    backgroundColor: Colors.ink,
  },
  signInLabel: {
    fontSize: 15,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  inlineLink: {
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: Radii.pill,
  },
  pressedLink: {
    backgroundColor: Colors.brandSoft,
  },
  // The Avatar draws its own outline, so this only has to hold it and make
  // room for the active ring.
  avatarButton: {
    borderRadius: Radii.pill,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  avatarButtonActive: {
    borderColor: Colors.ink,
  },
  menuButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radii.pill,
    borderWidth: Border.width,
    borderColor: Border.color,
    backgroundColor: Colors.surface,
    ...hardShadow(2),
  },
  pressedButton: {
    transform: [{ translateX: 1 }, { translateY: 1 }],
    boxShadow: `1px 1px 0px ${Colors.ink}`,
  },
  burger: {
    fontSize: 17,
    lineHeight: 20,
    color: Colors.ink,
  },
  unreadDot: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 10,
    height: 10,
    borderRadius: Radii.pill,
    backgroundColor: Colors.accent,
    borderWidth: 2,
    borderColor: Colors.surface,
  },
  rowWithBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowBadge: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radii.pill,
    backgroundColor: Colors.accent,
  },
  rowBadgeText: {
    fontSize: 12,
    lineHeight: 16,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(28, 25, 23, 0.35)',
  },
  backdropFill: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  sheet: {
    backgroundColor: Colors.background,
    borderWidth: Border.width,
    borderColor: Border.color,
    paddingVertical: Spacing.sm,
    ...hardShadow(4),
  },
  // A dropdown near the button that opened it, roughly where it appears.
  sheetWide: {
    position: 'absolute',
    top: 72,
    right: Spacing.xl,
    width: 320,
    borderRadius: Radii.lg,
  },
  // No room to anchor anything on a phone, so it arrives from the bottom.
  sheetNarrow: {
    marginTop: 'auto',
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
    paddingBottom: Spacing.xl,
  },
  promoted: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
  },
  promotedText: {
    flex: 1,
    gap: 2,
  },
  promotedGlyph: {
    fontSize: 19,
    color: Colors.brand,
  },
  row: {
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
  },
  pressedRow: {
    backgroundColor: Colors.brandSoft,
  },
  divider: {
    height: 1,
    marginVertical: Spacing.sm,
    marginHorizontal: Spacing.lg,
    backgroundColor: '#E5DED4',
  },
});
