import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { D, DFonts } from '@/constants/discovery';
import type { UserProfile } from '@/types';

import { OrganiserAvatar } from './organiser-avatar';

/**
 * One organiser in Discover Organisers: who they are, a line about what they
 * run, and how many events they have published. The whole card opens their
 * profile page.
 */
export function OrganiserCard({
  profile,
  eventCount,
  compact,
  onOpen,
}: {
  profile: UserProfile;
  eventCount: number;
  compact: boolean;
  onOpen: (profile: UserProfile) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const events = `${eventCount} published event${eventCount === 1 ? '' : 's'}`;

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`View ${profile.name}’s profile`}
      accessibilityHint={events}
      onPress={() => onOpen(profile)}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={({ pressed }) => [
        styles.card,
        compact && styles.cardCompact,
        (hovered || pressed) && styles.cardActive,
      ]}>
      <View style={styles.top}>
        <OrganiserAvatar name={profile.name} photoUrl={profile.photoUrl} size={compact ? 52 : 60} />
        <View style={styles.identity}>
          <Text
            role="heading"
            aria-level={3}
            numberOfLines={1}
            style={[styles.name, hovered && styles.nameHover]}>
            {profile.name}
          </Text>
          <Text style={styles.count}>{events}</Text>
        </View>
      </View>
      {profile.bio ? (
        <Text style={styles.bio} numberOfLines={3}>
          {profile.bio}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    height: '100%',
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: D.line,
    backgroundColor: '#fff',
    gap: 14,
  },
  cardCompact: {
    padding: 16,
    gap: 12,
  },
  cardActive: {
    borderColor: '#cfcecc',
    boxShadow: '0px 6px 22px rgba(0, 0, 0, 0.07)',
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  identity: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  name: {
    fontFamily: DFonts.bold,
    fontSize: 17,
    lineHeight: 22,
    letterSpacing: -0.2,
    color: D.ink,
  },
  nameHover: {
    textDecorationLine: 'underline',
  },
  count: {
    fontFamily: DFonts.medium,
    fontSize: 13,
    lineHeight: 18,
    color: D.muted,
  },
  bio: {
    fontFamily: DFonts.regular,
    fontSize: 15,
    lineHeight: 21,
    color: D.body,
  },
});
