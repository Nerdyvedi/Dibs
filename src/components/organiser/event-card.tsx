import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { D, DFonts } from '@/constants/discovery';
import { EVENT_STATUS_LABELS } from '@/data/mock';
import { eventStatus, type SpaceEvent } from '@/types';

import { OrganiserAvatar } from './organiser-avatar';

/** "Mar" and "22" from an ISO date, for the tile on a card with no photo. */
function dateTile(dateISO: string): { month: string; day: string } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateISO);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return {
    month: date.toLocaleDateString('en-US', { month: 'short' }),
    day: String(date.getDate()),
  };
}

/** Where it is, or where the organiser would like it to be. */
function eventPlace(event: SpaceEvent): string {
  if (event.venueName) {
    return event.neighbourhood ? `${event.venueName}, ${event.neighbourhood}` : event.venueName;
  }
  if (event.nearLabel) return `Near ${event.nearLabel}`;
  return event.city || 'Philadelphia';
}

/**
 * One published event, in the Explore card's shape: picture, then title,
 * when and where, then what it still needs. The organiser row underneath is
 * a separate link, a sibling of the card's own rather than nested inside it,
 * because a link inside a link is invalid on the web.
 */
export function EventCard({
  event,
  compact,
  onOpen,
  organiser,
  onOpenOrganiser,
  badge,
}: {
  event: SpaceEvent;
  compact: boolean;
  onOpen: (event: SpaceEvent) => void;
  /** Shown with a link to their profile; left out on the organiser's own page. */
  organiser?: { name: string; photoUrl?: string };
  onOpenOrganiser?: () => void;
  /** A private note for the organiser themselves, such as "Invite only". */
  badge?: string;
}) {
  const [hovered, setHovered] = useState(false);
  const tile = dateTile(event.dateISO);
  const status = eventStatus(event);

  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`View ${event.title}`}
        onPress={() => onOpen(event)}
        onHoverIn={() => setHovered(true)}
        onHoverOut={() => setHovered(false)}
        style={styles.link}>
        <View style={[styles.photo, compact && styles.photoCompact]}>
          {event.photoUrl ? (
            <Image
              source={{ uri: event.photoUrl }}
              style={[StyleSheet.absoluteFill, hovered && styles.zoom]}
              contentFit="cover"
              transition={150}
              accessibilityIgnoresInvertColors
            />
          ) : (
            <View style={styles.placeholder} aria-hidden>
              {tile ? (
                <>
                  <Text style={styles.tileMonth}>{tile.month}</Text>
                  <Text style={[styles.tileDay, compact && styles.tileDayCompact]}>{tile.day}</Text>
                </>
              ) : (
                <Text style={styles.tileDay}>🎟️</Text>
              )}
            </View>
          )}
          {badge ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{badge}</Text>
            </View>
          ) : null}
        </View>

        <View style={[styles.body, compact && styles.bodyCompact]}>
          <Text style={[styles.meta, compact && styles.metaCompact]} numberOfLines={1}>
            {[event.date, event.time].filter(Boolean).join(' · ')}
          </Text>
          <Text
            role="heading"
            aria-level={3}
            numberOfLines={2}
            style={[styles.title, compact && styles.titleCompact, hovered && styles.titleHover]}>
            {event.title}
          </Text>
          <Text style={[styles.meta, compact && styles.metaCompact]} numberOfLines={1}>
            {eventPlace(event)}
          </Text>
          <Text style={[styles.status, status === 'confirmed' && styles.statusConfirmed]}>
            {EVENT_STATUS_LABELS[status]}
          </Text>
        </View>
      </Pressable>

      {organiser && onOpenOrganiser ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`View ${organiser.name}’s profile`}
          onPress={onOpenOrganiser}
          hitSlop={4}
          style={({ pressed }) => [styles.organiser, pressed && styles.pressed]}>
          <OrganiserAvatar name={organiser.name} photoUrl={organiser.photoUrl} size={24} />
          <Text style={styles.organiserName} numberOfLines={1}>
            {organiser.name}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    minWidth: 0,
    height: '100%',
  },
  link: {
    flex: 1,
    borderRadius: 14,
  },
  photo: {
    aspectRatio: 1.38,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: D.soft,
  },
  photoCompact: {
    aspectRatio: 1.24,
    borderRadius: 11,
  },
  zoom: {
    transform: [{ scale: 1.03 }],
  },
  placeholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: D.hero,
  },
  tileMonth: {
    fontFamily: DFonts.semi,
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: D.coral,
  },
  tileDay: {
    fontFamily: DFonts.bold,
    fontSize: 40,
    lineHeight: 46,
    letterSpacing: -1,
    color: D.ink,
  },
  tileDayCompact: {
    fontSize: 32,
    lineHeight: 38,
  },
  badge: {
    position: 'absolute',
    top: 10,
    left: 10,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 20,
    backgroundColor: '#fff',
    boxShadow: '0px 1px 6px rgba(0, 0, 0, 0.12)',
  },
  badgeText: {
    fontFamily: DFonts.semi,
    fontSize: 12,
    lineHeight: 17,
    color: D.ink,
  },
  body: {
    paddingTop: 12,
    gap: 3,
  },
  bodyCompact: {
    paddingTop: 10,
  },
  title: {
    fontFamily: DFonts.bold,
    fontSize: 17,
    lineHeight: 22,
    letterSpacing: -0.2,
    color: D.ink,
  },
  titleCompact: {
    fontSize: 15,
    lineHeight: 20,
  },
  titleHover: {
    textDecorationLine: 'underline',
  },
  meta: {
    fontFamily: DFonts.medium,
    fontSize: 13,
    lineHeight: 19,
    color: '#696969',
  },
  metaCompact: {
    fontSize: 12,
    lineHeight: 17,
  },
  status: {
    marginTop: 4,
    fontFamily: DFonts.regular,
    fontSize: 12,
    lineHeight: 18,
    color: D.faint,
  },
  statusConfirmed: {
    color: '#963f34',
  },
  organiser: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    alignSelf: 'flex-start',
    maxWidth: '100%',
  },
  organiserName: {
    flexShrink: 1,
    fontFamily: DFonts.semi,
    fontSize: 13,
    lineHeight: 18,
    color: D.ink,
  },
  pressed: {
    opacity: 0.7,
  },
});
