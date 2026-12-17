import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { D, DFonts } from '@/constants/discovery';
import { isClaimed, venueMeta, type Venue } from '@/lib/venues';

import { HeartButton } from './heart-button';
import { VenuePhoto } from './venue-photo';

/**
 * One listing: its own photo, name, where and what it is, what it is used
 * for, and — only when published — its capacity, then its claim status.
 *
 * The card and the heart are siblings rather than nested, because a button
 * inside a button is invalid on the web and would also make the heart's tap
 * open the detail.
 */
export function VenueCard({
  venue,
  photoAspect,
  compact,
  onOpen,
}: {
  venue: Venue;
  photoAspect: number;
  /** The phone arrangement: smaller type, smaller heart. */
  compact: boolean;
  onOpen: (venue: Venue) => void;
}) {
  const [hovered, setHovered] = useState(false);

  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`View ${venue.name}`}
        accessibilityHint={venue.purpose_summary}
        onPress={() => onOpen(venue)}
        onHoverIn={() => setHovered(true)}
        onHoverOut={() => setHovered(false)}
        style={styles.link}>
        <VenuePhoto
          venue={venue}
          aspectRatio={photoAspect}
          zoom={hovered}
          style={compact ? styles.photoCompact : styles.photo}
        />
        <View style={[styles.body, compact && styles.bodyCompact]}>
          <Text
            role="heading"
            aria-level={3}
            style={[styles.name, compact && styles.nameCompact, hovered && styles.nameHover]}>
            {venue.name}
          </Text>
          <Text style={[styles.meta, compact && styles.metaCompact]}>{venueMeta(venue)}</Text>
          <Text style={[styles.purpose, compact && styles.purposeCompact]}>
            {venue.purpose_summary}
          </Text>
          {/* On a phone the two rarely fit on one line, so they stack
              rather than wrap with a stray divider in front of the status. */}
          <View style={[styles.foot, compact && styles.footCompact]}>
            {venue.capacity_on_card ? (
              <Text style={[styles.capacity, compact && styles.small]}>
                {venue.capacity_on_card}
              </Text>
            ) : null}
            <ClaimStatus
              venue={venue}
              divided={Boolean(venue.capacity_on_card) && !compact}
              compact={compact}
            />
          </View>
        </View>
      </Pressable>
      <HeartButton
        venue={venue}
        size={compact ? 34 : 40}
        style={[styles.heart, compact && styles.heartCompact]}
      />
    </View>
  );
}

/**
 * "Unclaimed" means the venue has not joined Dibs or started managing its
 * page. It is not a judgement on the venue, so it is stated quietly.
 */
export function ClaimStatus({
  venue,
  divided = false,
  compact = false,
}: {
  venue: Pick<Venue, 'claim_status'>;
  divided?: boolean;
  compact?: boolean;
}) {
  const claimed = isClaimed(venue);
  return (
    <Text
      accessibilityLabel={
        claimed
          ? 'Claimed: managed by the venue'
          : 'Unclaimed: not yet managed by the venue; public information only'
      }
      style={[
        styles.status,
        compact && styles.small,
        claimed && styles.statusClaimed,
        divided && styles.divided,
      ]}>
      {claimed ? 'Claimed' : 'Unclaimed'}
    </Text>
  );
}

const styles = StyleSheet.create({
  card: {
    position: 'relative',
    minWidth: 0,
    height: '100%',
  },
  link: {
    flex: 1,
    flexDirection: 'column',
    borderRadius: 14,
  },
  photo: {
    borderRadius: 14,
  },
  photoCompact: {
    borderRadius: 11,
  },
  body: {
    flex: 1,
    paddingTop: 12,
  },
  bodyCompact: {
    paddingTop: 10,
  },
  name: {
    fontFamily: DFonts.bold,
    fontSize: 17,
    lineHeight: 22,
    letterSpacing: -0.2,
    color: D.ink,
    marginBottom: 4,
  },
  nameCompact: {
    fontSize: 15,
    lineHeight: 20,
  },
  nameHover: {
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
  purpose: {
    fontFamily: DFonts.regular,
    fontSize: 15,
    lineHeight: 21,
    color: D.body,
    marginTop: 8,
  },
  purposeCompact: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 6,
  },
  foot: {
    marginTop: 'auto',
    paddingTop: 10,
    minHeight: 30,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    rowGap: 4,
  },
  footCompact: {
    paddingTop: 8,
    minHeight: 26,
    flexDirection: 'column',
    alignItems: 'flex-start',
    rowGap: 1,
  },
  capacity: {
    fontFamily: DFonts.semi,
    fontSize: 13,
    lineHeight: 18,
    color: '#343434',
    marginRight: 10,
  },
  status: {
    fontFamily: DFonts.regular,
    fontSize: 12,
    lineHeight: 18,
    color: D.faint,
  },
  statusClaimed: {
    color: '#963f34',
  },
  small: {
    fontSize: 12,
  },
  divided: {
    borderLeftWidth: 1,
    borderLeftColor: '#d9d9d9',
    paddingLeft: 9,
  },
  heart: {
    position: 'absolute',
    top: 10,
    right: 10,
  },
  heartCompact: {
    top: 8,
    right: 8,
  },
});
