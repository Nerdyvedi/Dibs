import type { User } from 'firebase/auth';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  Dimensions,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { D, DFonts, DISCOVERY_MAX_WIDTH, HEADER_HEIGHT, useDiscoveryLayout } from '@/constants/discovery';
import { accountName } from '@/lib/sign-in-link';
import { useAuth } from '@/state/auth';
import { useExploreReset, useNotify, useSignInPrompt } from '@/state/discovery';
import { useFavourites } from '@/state/favourites';

import { AccountAvatar } from './account-avatar';
import { Wordmark } from './wordmark';

/** Where the person is, for the active marker and the menu's current item. */
export type DiscoveryPlace = 'explore' | 'favourites' | 'messages' | 'account' | null;

/**
 * The organiser header: wordmark on the left, Explore and Profile on the
 * right. Everything private lives in the Profile menu, which a signed-out
 * visitor sees too. There is no top-level Favourites or Messages link.
 */
export function SiteHeader({ place }: { place: DiscoveryPlace }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { gutter, isPhone } = useDiscoveryLayout();
  const { resetExplore } = useExploreReset();

  /** Back to the default browse: all ten venues, no search, top of page. */
  function goExplore() {
    resetExplore();
    router.navigate('/');
  }

  return (
    <View style={[styles.bar, { paddingTop: insets.top }]}>
      <View
        style={[
          styles.inner,
          { paddingHorizontal: gutter, height: isPhone ? 64 : HEADER_HEIGHT },
        ]}>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="Dibs — Explore"
          onPress={goExplore}
          hitSlop={6}>
          <Wordmark compact={isPhone} />
        </Pressable>

        <View role="navigation" aria-label="Main navigation" style={styles.nav}>
          <Pressable
            accessibilityRole="link"
            aria-current={place === 'explore' ? 'page' : undefined}
            onPress={goExplore}
            style={styles.navLink}>
            <Text style={[styles.navText, place === 'explore' && styles.navTextActive]}>
              Explore
            </Text>
            <View style={[styles.underline, place === 'explore' && styles.underlineActive]} />
          </Pressable>
          <ProfileMenu place={place} />
        </View>
      </View>
    </View>
  );
}

/**
 * Profile: a pill that opens a small menu. Signed out it holds Sign in;
 * signed in, who you are, then Favourites, Messages, Account settings and
 * Sign out. Closes on selection, Escape or a click outside.
 */
function ProfileMenu({ place }: { place: DiscoveryPlace }) {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const { favouriteIds } = useFavourites();
  const requestSignIn = useSignInPrompt();
  const notify = useNotify();
  const { width: windowWidth } = useWindowDimensions();
  const { isPhone } = useDiscoveryLayout();

  const button = useRef<View>(null);
  const [anchor, setAnchor] = useState<{ top: number; right: number } | null>(null);
  const open = anchor !== null;

  function openMenu() {
    button.current?.measureInWindow((x, y, width, height) => {
      setAnchor({ top: y + height + 10, right: Math.max(windowWidth - (x + width), 8) });
    });
  }

  function close({ refocus = true } = {}) {
    setAnchor(null);
    if (refocus) {
      // Back to the control that opened it, for keyboard users.
      requestAnimationFrame(() => button.current?.focus?.());
    }
  }

  // The window can resize under an open menu; closing is simpler than chasing
  // the button to its new position.
  useEffect(() => {
    if (!open) return;
    const subscription = Dimensions.addEventListener('change', () => setAnchor(null));
    return () => subscription.remove();
  }, [open]);

  function go(href: Href) {
    close({ refocus: false });
    router.push(href);
  }

  /**
   * Leaves any private page first, so nothing of this account stays on
   * screen; favourites and other private state are dropped with the session.
   */
  async function signOutNow() {
    close({ refocus: false });
    if (place !== 'explore') router.navigate('/');
    try {
      await signOut();
      notify('Signed out');
    } catch {
      notify('Couldn’t sign out. Try again.');
    }
  }

  const count = favouriteIds.length;

  return (
    <View>
      <Pressable
        ref={button}
        accessibilityRole="button"
        accessibilityLabel="Profile"
        aria-haspopup="menu"
        aria-expanded={open}
        onPress={() => (open ? close() : openMenu())}
        style={({ pressed }) => [
          styles.profileButton,
          isPhone && styles.profileButtonPhone,
          (open || pressed) && styles.profileButtonActive,
        ]}>
        <AvatarIcon small={isPhone} />
        <Text style={[styles.profileText, isPhone && styles.profileTextPhone]}>Profile</Text>
        <View style={styles.chevron} />
      </Pressable>

      <Modal visible={open} transparent animationType="none" onRequestClose={() => close()}>
        {/* A click outside closes; Escape and the button do the same. */}
        <Pressable
          style={StyleSheet.absoluteFill}
          aria-hidden
          focusable={false}
          tabIndex={-1}
          onPress={() => close()}
        />
        {anchor && (
          <View
            role="menu"
            aria-label="Profile"
            style={[styles.menu, user && styles.menuSignedIn, anchor]}>
            {user ? (
              <>
                <Identity user={user} />
                <View style={styles.divider} />
                <MenuItem
                  label="Favourites"
                  current={place === 'favourites'}
                  badge={count > 0 ? String(count) : undefined}
                  accessibilityLabel={count > 0 ? `Favourites, ${count} saved` : 'Favourites'}
                  onPress={() => go('/favourites')}
                />
                <MenuItem
                  label="Messages"
                  current={place === 'messages'}
                  onPress={() => go('/messages')}
                />
                <MenuItem
                  label="Account settings"
                  current={place === 'account'}
                  onPress={() => go('/account')}
                />
                <View style={styles.divider} />
                <MenuItem label="Sign out" onPress={signOutNow} />
              </>
            ) : (
              <MenuItem
                label="Sign in"
                onPress={() => {
                  close({ refocus: false });
                  requestSignIn({ title: 'Sign in to Dibs' });
                }}
              />
            )}
          </View>
        )}
      </Modal>
    </View>
  );
}

/** Who is signed in: photo and name, not a control. */
function Identity({ user }: { user: User }) {
  const name = accountName(user);
  return (
    <View style={styles.identity}>
      <AccountAvatar account={user} size={32} />
      <View style={styles.identityText}>
        <Text style={styles.identityName} numberOfLines={1}>
          {name}
        </Text>
        {user.email && user.email !== name ? (
          <Text style={styles.identityEmail} numberOfLines={1}>
            {user.email}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

function MenuItem({
  label,
  badge,
  current,
  accessibilityLabel,
  onPress,
}: {
  label: string;
  badge?: string;
  current?: boolean;
  accessibilityLabel?: string;
  onPress: () => void;
}) {
  const [hovered, setHovered] = useState(false);
  return (
    <Pressable
      role="menuitem"
      accessibilityLabel={accessibilityLabel ?? label}
      aria-current={current ? 'page' : undefined}
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={({ pressed }) => [
        styles.menuItem,
        (hovered || pressed || current) && styles.menuItemActive,
      ]}>
      <Text style={styles.menuText}>{label}</Text>
      {badge ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/** A generic person outline, drawn rather than an image or an emoji. */
function AvatarIcon({ small }: { small?: boolean }) {
  return (
    <View style={[styles.avatar, small && styles.avatarSmall]} aria-hidden>
      <View style={[styles.avatarHead, small && styles.avatarHeadSmall]} />
      <View style={[styles.avatarBody, small && styles.avatarBodySmall]} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: D.line,
    zIndex: 10,
  },
  inner: {
    width: '100%',
    maxWidth: DISCOVERY_MAX_WIDTH,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 22,
  },
  nav: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 25,
  },
  navLink: {
    paddingTop: 12,
    paddingBottom: 6,
    alignItems: 'center',
    minHeight: 44,
    justifyContent: 'center',
  },
  navText: {
    fontFamily: DFonts.medium,
    fontSize: 15,
    lineHeight: 20,
    color: D.muted,
  },
  navTextActive: {
    fontFamily: DFonts.semi,
    color: D.ink,
  },
  underline: {
    width: 20,
    height: 2,
    borderRadius: 2,
    marginTop: 4,
    backgroundColor: 'transparent',
  },
  underlineActive: {
    backgroundColor: D.coral,
  },
  profileButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 44,
    paddingVertical: 7,
    paddingLeft: 8,
    paddingRight: 13,
    borderRadius: 40,
    borderWidth: 1,
    borderColor: '#dcdbd9',
    backgroundColor: '#fff',
  },
  profileButtonPhone: {
    gap: 7,
    minHeight: 40,
    paddingVertical: 5,
    paddingLeft: 6,
    paddingRight: 10,
  },
  profileButtonActive: {
    borderColor: '#aaa',
    backgroundColor: '#f7f7f6',
  },
  profileText: {
    fontFamily: DFonts.semi,
    fontSize: 15,
    lineHeight: 20,
    color: D.ink,
  },
  profileTextPhone: {
    fontSize: 13,
  },
  chevron: {
    width: 7,
    height: 7,
    marginTop: -4,
    marginHorizontal: 1,
    borderRightWidth: 1.5,
    borderBottomWidth: 1.5,
    borderColor: '#656565',
    transform: [{ rotate: '45deg' }],
  },
  avatar: {
    width: 29,
    height: 29,
    borderRadius: 15,
    backgroundColor: '#f1f0ee',
  },
  avatarSmall: {
    width: 25,
    height: 25,
  },
  avatarHead: {
    position: 'absolute',
    top: 6,
    left: 10,
    width: 9,
    height: 9,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#474747',
  },
  avatarHeadSmall: {
    top: 5,
    left: 8,
  },
  avatarBody: {
    position: 'absolute',
    top: 16,
    left: 7,
    width: 15,
    height: 7,
    borderWidth: 1.5,
    borderBottomWidth: 0,
    borderColor: '#474747',
    borderTopLeftRadius: 9,
    borderTopRightRadius: 9,
    borderBottomLeftRadius: 4,
    borderBottomRightRadius: 4,
  },
  avatarBodySmall: {
    top: 14,
    left: 5,
  },
  menu: {
    position: Platform.OS === 'web' ? ('fixed' as 'absolute') : 'absolute',
    width: 206,
    padding: 7,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e1df',
    backgroundColor: '#fff',
    boxShadow: '0px 8px 30px rgba(0, 0, 0, 0.13)',
  },
  /** Room for a name and an email address. */
  menuSignedIn: {
    width: 248,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 7,
  },
  menuItemActive: {
    backgroundColor: '#f6f5f3',
  },
  menuText: {
    fontFamily: DFonts.semi,
    fontSize: 14,
    lineHeight: 20,
    color: D.ink,
  },
  badge: {
    minWidth: 20,
    paddingHorizontal: 6,
    borderRadius: 10,
    backgroundColor: D.favBadgeBg,
    alignItems: 'center',
  },
  badgeText: {
    fontFamily: DFonts.semi,
    fontSize: 12,
    lineHeight: 18,
    color: D.favBadgeInk,
  },
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  identityText: {
    flex: 1,
    minWidth: 0,
  },
  identityName: {
    fontFamily: DFonts.semi,
    fontSize: 14,
    lineHeight: 19,
    color: D.ink,
  },
  identityEmail: {
    fontFamily: DFonts.regular,
    fontSize: 12,
    lineHeight: 17,
    color: D.muted,
  },
  divider: {
    height: 1,
    marginVertical: 5,
    marginHorizontal: 2,
    backgroundColor: '#ecebe9',
  },
});
