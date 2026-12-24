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

/**
 * Which half of Dibs the header is serving. One account does both: organising
 * is finding a venue for an event, hosting is offering your space to one.
 * The route decides the mode, so a link or a reload always shows the right one.
 */
export type SiteMode = 'organising' | 'hosting';

/** Where the person is, for the active marker and the menu's current item. */
export type DiscoveryPlace =
  // Organising
  | 'explore'
  | 'favourites'
  | 'profile'
  | 'myEvents'
  // Hosting
  | 'events'
  | 'reservations'
  | 'listings'
  // Both
  | 'messages'
  | 'account'
  | null;

type NavItem = { place: DiscoveryPlace; glyph: string; label: string; href: Href };

const NAV: Record<SiteMode, NavItem[]> = {
  organising: [{ place: 'explore', glyph: '🏠', label: 'Explore Spaces', href: '/' }],
  hosting: [
    { place: 'events', glyph: '🎟️', label: 'Explore Events', href: '/hosting' },
    {
      place: 'reservations',
      glyph: '📅',
      label: 'My Reservations',
      href: '/hosting/reservations',
    },
    { place: 'listings', glyph: '🗂️', label: 'My Listings', href: '/hosting/listings' },
  ],
};

/** Each mode's front page: where the wordmark, and switching into it, lead. */
const HOME: Record<SiteMode, Href> = { organising: '/', hosting: '/hosting' };

/**
 * Below these widths the centre links move to a row of their own: kept at the
 * true centre, they would otherwise run into the switch and Profile on the
 * right. Hosting has three links, so it needs more room.
 */
const STACK_BELOW: Record<SiteMode, number> = { organising: 820, hosting: 1180 };

/**
 * The one header for both modes: wordmark on the left, the mode's own pages
 * in the centre, and on the right a way across to the other mode next to the
 * Profile menu. Everything private lives in that menu, which a signed-out
 * visitor sees too. On a phone the centre links drop to a row of their own.
 */
export function SiteHeader({
  mode = 'organising',
  place,
}: {
  mode?: SiteMode;
  place: DiscoveryPlace;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { gutter, isPhone, width } = useDiscoveryLayout();
  const { resetExplore } = useExploreReset();
  const stacked = width < STACK_BELOW[mode];

  /** Organising: back to the default browse — all venues, no search, top of page. */
  function goHome() {
    if (mode === 'organising') resetExplore();
    router.navigate(HOME[mode]);
  }

  function goTo(item: NavItem) {
    if (item.place === 'explore') resetExplore();
    router.navigate(item.href);
  }

  /** Same account, same session: only the navigation changes. */
  function switchMode() {
    if (mode === 'hosting') resetExplore();
    router.navigate(HOME[mode === 'hosting' ? 'organising' : 'hosting']);
  }

  const links = (
    <View
      role="navigation"
      aria-label={mode === 'hosting' ? 'Hosting navigation' : 'Main navigation'}
      style={[styles.nav, stacked && styles.navStacked, isPhone && styles.navPhone]}>
      {NAV[mode].map((item) => {
        const active = place === item.place;
        return (
          <Pressable
            key={item.label}
            accessibilityRole="link"
            accessibilityLabel={item.label}
            aria-current={active ? 'page' : undefined}
            onPress={() => goTo(item)}
            style={[styles.navLink, stacked && styles.navLinkStacked]}>
            <Text
              style={[
                styles.navText,
                isPhone && styles.navTextPhone,
                active && styles.navTextActive,
              ]}>
              <Text aria-hidden>{item.glyph} </Text>
              {item.label}
            </Text>
            <View style={[styles.underline, active && styles.underlineActive]} />
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <View style={[styles.bar, { paddingTop: insets.top }]}>
      <View
        style={[
          styles.inner,
          { paddingHorizontal: gutter, height: isPhone ? 64 : HEADER_HEIGHT },
        ]}>
        <View style={styles.side}>
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={mode === 'hosting' ? 'Dibs — Explore Events' : 'Dibs — Explore'}
            onPress={goHome}
            hitSlop={6}>
            <Wordmark compact={isPhone} />
          </Pressable>
        </View>

        {stacked ? null : links}

        <View style={[styles.side, styles.sideEnd, stacked && styles.sideEndStacked]}>
          <SwitchButton mode={mode} onPress={switchMode} />
          <ProfileMenu mode={mode} place={place} />
        </View>
      </View>

      {stacked ? <View style={{ paddingHorizontal: gutter }}>{links}</View> : null}
    </View>
  );
}

/** The way across to the other mode, worded as what it does. */
function SwitchButton({ mode, onPress }: { mode: SiteMode; onPress: () => void }) {
  const { isPhone } = useDiscoveryLayout();
  const [hovered, setHovered] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={({ pressed }) => [
        styles.switchButton,
        isPhone && styles.switchButtonPhone,
        (hovered || pressed) && styles.switchButtonActive,
      ]}>
      <Text style={[styles.switchText, isPhone && styles.switchTextPhone]} numberOfLines={1}>
        {mode === 'hosting' ? 'Switch to Organising' : 'Switch to Hosting'}
      </Text>
    </Pressable>
  );
}

/**
 * Profile: a pill that opens a small menu. Signed out it holds Sign in;
 * signed in, who you are, then — when organising — My Profile, My Events and
 * Favourites, then Messages, Account settings and Sign out. Closes on
 * selection, Escape or a click outside.
 */
function ProfileMenu({ mode, place }: { mode: SiteMode; place: DiscoveryPlace }) {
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
    const onHome = mode === 'hosting' ? place === 'events' : place === 'explore';
    if (!onHome) router.navigate(HOME[mode]);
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
                {/* Hosting's My Listings is in the header itself. */}
                {mode === 'organising' ? (
                  <>
                    <MenuItem
                      label="My Profile"
                      current={place === 'profile'}
                      onPress={() => go('/profile')}
                    />
                    <MenuItem
                      label="My Events"
                      current={place === 'myEvents'}
                      onPress={() => go('/my-events')}
                    />
                    <MenuItem
                      label="Favourites"
                      current={place === 'favourites'}
                      badge={count > 0 ? String(count) : undefined}
                      accessibilityLabel={count > 0 ? `Favourites, ${count} saved` : 'Favourites'}
                      onPress={() => go('/favourites')}
                    />
                  </>
                ) : null}
                <MenuItem
                  label="Messages"
                  current={place === 'messages'}
                  onPress={() => go(mode === 'hosting' ? '/hosting/messages' : '/messages')}
                />
                <MenuItem
                  label="Account settings"
                  current={place === 'account'}
                  onPress={() => go(mode === 'hosting' ? '/hosting/account' : '/account')}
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
  /**
   * The two ends share the leftover width equally, so the links between them
   * sit at the true centre of the bar whatever the ends hold.
   */
  side: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    flexDirection: 'row',
    alignItems: 'center',
  },
  sideEnd: {
    justifyContent: 'flex-end',
    gap: 14,
  },
  sideEndStacked: {
    flexGrow: 0,
    flexBasis: 'auto',
    gap: 8,
  },
  nav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 28,
  },
  navStacked: {
    gap: 22,
    marginTop: -4,
  },
  // Three hosting links must fit a phone; the narrowest wrap rather than clip.
  navPhone: {
    gap: 10,
    flexWrap: 'wrap',
  },
  navLink: {
    paddingTop: 12,
    paddingBottom: 6,
    alignItems: 'center',
    minHeight: 44,
    justifyContent: 'center',
  },
  navLinkStacked: {
    paddingTop: 4,
    paddingBottom: 4,
    minHeight: 40,
  },
  navText: {
    fontFamily: DFonts.medium,
    fontSize: 15,
    lineHeight: 20,
    color: D.muted,
  },
  navTextPhone: {
    fontSize: 13,
  },
  switchButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 40,
  },
  switchButtonPhone: {
    minHeight: 40,
    paddingHorizontal: 8,
  },
  switchButtonActive: {
    backgroundColor: '#f6f5f3',
  },
  switchText: {
    fontFamily: DFonts.semi,
    fontSize: 15,
    lineHeight: 20,
    color: D.ink,
  },
  switchTextPhone: {
    fontSize: 13,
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
