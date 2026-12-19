import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { BP, D, DFonts } from '@/constants/discovery';
import {
  distinctEnquiryUrl,
  formatCheckedOn,
  isClaimed,
  mapsHref,
  publicEmail,
  telHref,
  venueMeta,
  type Venue,
} from '@/lib/venues';

import { buttonStyles, DButton } from './buttons';
import { DialogShell } from './dialog-shell';
import { ExternalLink } from './external-link';
import { HeartButton } from './heart-button';
import { ClaimStatus } from './venue-card';
import { VenuePhoto } from './venue-photo';

/**
 * Opened from a valid invitation for this venue: the owner previewing the
 * listing Dibs made for them, with the way to claim it.
 */
export type ClaimOffer = {
  onClaim: () => void;
  /** The claim form, once started; it replaces the listing in the dialog. */
  form: React.ReactNode | null;
};

/**
 * Everything public about one venue, over the page it was opened from.
 *
 * For an unclaimed venue the contact section is the venue's own public
 * business details. There is no Message button, and the claim button appears
 * only for someone who arrived through a valid invitation for this venue —
 * claiming is by private invitation only, never by browsing or by switching
 * to hosting.
 */
export function VenueDetail({
  venue,
  onClose,
  claim,
}: {
  venue: Venue | null;
  onClose: () => void;
  claim?: ClaimOffer | null;
}) {
  const { width } = useWindowDimensions();
  const isPhone = width < BP.phone;

  return (
    <DialogShell
      visible={venue !== null}
      onClose={onClose}
      accessibilityLabel={venue?.name ?? 'Venue'}
      padded={false}>
      {venue && claim?.form ? (
        claim.form
      ) : venue ? (
        <DetailBody venue={venue} isPhone={isPhone} claim={claim ?? null} />
      ) : null}
    </DialogShell>
  );
}

function DetailBody({
  venue,
  isPhone,
  claim,
}: {
  venue: Venue;
  isPhone: boolean;
  claim: ClaimOffer | null;
}) {
  const email = publicEmail(venue);
  const enquiryUrl = distinctEnquiryUrl(venue);
  const uses = venue.advertised_event_uses;
  const claimed = isClaimed(venue);
  const morePhotos = venue.gallery?.slice(1) ?? [];

  return (
    <View>
      <VenuePhoto venue={venue} aspectRatio={isPhone ? 1.5 : 1.75} />

      {morePhotos.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          accessibilityLabel="More photos"
          contentContainerStyle={[styles.gallery, isPhone && styles.galleryPhone]}>
          {morePhotos.map((image) => (
            <VenuePhoto
              key={image.kind === 'upload' ? image.path : 'reference'}
              venue={venue}
              image={image}
              aspectRatio={4 / 3}
              style={styles.galleryItem}
            />
          ))}
        </ScrollView>
      ) : null}

      <View style={isPhone ? styles.contentPhone : styles.content}>
        {claim && !claimed ? (
          <View style={styles.claimBox} role="region" aria-label="Claim this space">
            <Text role="heading" aria-level={3} style={styles.claimTitle}>
              Is this your space?
            </Text>
            <Text style={styles.claimBody}>
              We’ve made this listing from public information. Claim it to update the details and
              photos, and start hearing from event organisers.
            </Text>
            <DButton label="Claim this space" onPress={claim.onClaim} style={styles.claimButton} />
          </View>
        ) : null}

        <View style={styles.heading}>
          <View style={styles.headingText}>
            <Text role="heading" aria-level={2} style={[styles.name, isPhone && styles.namePhone]}>
              {venue.name}
            </Text>
            <Text style={styles.meta}>{venueMeta(venue)}</Text>
            <View style={styles.statusRow}>
              <ClaimStatus venue={venue} />
            </View>
          </View>
          <HeartButton venue={venue} variant="inline" size={isPhone ? 38 : 40} />
        </View>

        <Text style={styles.purpose}>{venue.purpose_summary}</Text>
        <Text style={styles.paragraph}>{venue.detail}</Text>

        {uses.length > 0 ? (
          <View style={styles.uses}>
            <Text role="heading" aria-level={3} style={styles.h3}>
              Events you can enquire about
            </Text>
            <View role="list" style={styles.chips}>
              {uses.map((use) => (
                <View key={use} role="listitem" style={styles.chip}>
                  <Text style={styles.chipText}>{use}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        {venue.amenities && venue.amenities.length > 0 ? (
          <View style={styles.uses}>
            <Text role="heading" aria-level={3} style={styles.h3}>
              What the space offers
            </Text>
            <View role="list" style={styles.chips}>
              {venue.amenities.map((amenity) => (
                <View key={amenity} role="listitem" style={styles.chip}>
                  <Text style={styles.chipText}>{amenity}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        <View style={styles.capacityRow}>
          <Text style={styles.capacityLabel}>Capacity</Text>
          <Text style={styles.capacityValue}>{venue.capacity ?? 'Ask the venue'}</Text>
        </View>
        <Text style={styles.capacityNote}>
          {venue.capacity_attribution ??
            'We don’t have a reliable capacity figure for this listing.'}
        </Text>

        <View style={styles.contact}>
          <Text role="heading" aria-level={3} style={styles.contactTitle}>
            {claimed ? 'Contact the venue' : 'Contact the venue directly'}
          </Text>
          <Text style={styles.contactExplanation}>
            {claimed
              ? 'This venue manages its own listing on Dibs. Get in touch to check availability, costs and event requirements.'
              : 'This venue has not joined Dibs yet. Use its public contact information below to check availability, costs and event requirements.'}
          </Text>

          {venue.address ? (
            <ContactRow label="Address">
              <ExternalLink
                href={mapsHref(venue.address)}
                accessibilityLabel={`${venue.address}, open in Google Maps`}>
                <Text style={styles.linkText}>{venue.address}</Text>
              </ExternalLink>
            </ContactRow>
          ) : null}
          {venue.phone ? (
            <ContactRow label="Phone">
              <ExternalLink href={telHref(venue.phone)}>
                <Text style={styles.linkText}>{venue.phone}</Text>
              </ExternalLink>
            </ContactRow>
          ) : null}
          {email ? (
            <ContactRow label="Email">
              <ExternalLink href={`mailto:${email}`}>
                <Text style={styles.linkText}>{email}</Text>
              </ExternalLink>
            </ContactRow>
          ) : null}

          <View style={styles.actions}>
            {venue.website ? (
              <ExternalLink
                href={venue.website}
                style={[
                  buttonStyles.base,
                  buttonStyles.secondary,
                  styles.action,
                  isPhone && styles.actionPhone,
                ]}>
                <Text style={[buttonStyles.label, isPhone && styles.actionLabelPhone]}>
                  Venue website
                </Text>
              </ExternalLink>
            ) : null}
            {enquiryUrl ? (
              <ExternalLink
                href={enquiryUrl}
                style={[
                  buttonStyles.base,
                  buttonStyles.primary,
                  styles.action,
                  isPhone && styles.actionPhone,
                ]}>
                <Text
                  style={[
                    buttonStyles.label,
                    buttonStyles.labelPrimary,
                    isPhone && styles.actionLabelPhone,
                  ]}>
                  Event inquiry site
                </Text>
              </ExternalLink>
            ) : null}
          </View>
        </View>

        {claimed ? (
          <Text style={styles.sourceLine}>
            Listing details provided by the venue. Event arrangements are subject to venue
            confirmation.
          </Text>
        ) : (
          <Text style={styles.sourceLine}>
            Public information checked {formatCheckedOn(venue.checked_on)} against the{' '}
            <ExternalInlineLink href={venue.source}>venue website</ExternalInlineLink>. Event
            arrangements are subject to venue confirmation.
          </Text>
        )}
        {venue.gallery === undefined && venue.photo_source && venue.photo_credit ? (
          <ExternalLink href={venue.photo_source} style={styles.credit}>
            <Text style={styles.creditText}>Reference photograph: {venue.photo_credit}</Text>
          </ExternalLink>
        ) : null}
      </View>
    </View>
  );
}

function ContactRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.contactRow}>
      <Text style={styles.contactLabel}>{label}</Text>
      {children}
    </View>
  );
}

/** A link inside a sentence. */
function ExternalInlineLink({ href, children }: { href: string; children: string }) {
  return (
    <ExternalLink href={href} inline>
      <Text style={[styles.sourceText, styles.underlined]}>{children}</Text>
    </ExternalLink>
  );
}

const styles = StyleSheet.create({
  gallery: {
    gap: 8,
    paddingHorizontal: 30,
    paddingTop: 10,
  },
  galleryPhone: {
    paddingHorizontal: 22,
  },
  galleryItem: {
    width: 132,
    borderRadius: 8,
  },
  claimBox: {
    marginBottom: 20,
    padding: 18,
    borderRadius: 12,
    backgroundColor: D.favBadgeBg,
    borderWidth: 1,
    borderColor: '#ffd9d3',
  },
  claimTitle: {
    fontFamily: DFonts.bold,
    fontSize: 18,
    lineHeight: 24,
    color: D.ink,
  },
  claimBody: {
    marginTop: 6,
    fontFamily: DFonts.regular,
    fontSize: 15,
    lineHeight: 22,
    color: D.ink,
  },
  claimButton: {
    marginTop: 14,
    alignSelf: 'flex-start',
  },
  content: {
    padding: 30,
    paddingTop: 24,
  },
  contentPhone: {
    padding: 22,
    paddingTop: 20,
  },
  heading: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  headingText: {
    flex: 1,
    minWidth: 0,
  },
  name: {
    fontFamily: DFonts.bold,
    fontSize: 28,
    lineHeight: 33,
    letterSpacing: -1,
    color: D.ink,
    marginTop: 10,
  },
  namePhone: {
    fontSize: 24,
    lineHeight: 29,
  },
  meta: {
    fontFamily: DFonts.regular,
    fontSize: 16,
    lineHeight: 23,
    color: D.muted,
    marginTop: 8,
  },
  statusRow: {
    marginTop: 14,
  },
  purpose: {
    fontFamily: DFonts.semi,
    fontSize: 16,
    lineHeight: 25,
    color: '#202020',
    marginTop: 17,
  },
  paragraph: {
    fontFamily: DFonts.regular,
    fontSize: 16,
    lineHeight: 25,
    color: D.ink,
    marginTop: 12,
  },
  uses: {
    marginTop: 23,
    marginBottom: 16,
  },
  h3: {
    fontFamily: DFonts.semi,
    fontSize: 16,
    lineHeight: 22,
    color: D.ink,
    marginBottom: 9,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  chip: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 7,
    backgroundColor: D.soft,
  },
  chipText: {
    fontFamily: DFonts.semi,
    fontSize: 13,
    lineHeight: 18,
    color: '#393939',
  },
  capacityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
    marginTop: 18,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: D.line,
  },
  capacityLabel: {
    fontFamily: DFonts.semi,
    fontSize: 14,
    color: D.ink,
  },
  capacityValue: {
    flexShrink: 1,
    textAlign: 'right',
    fontFamily: DFonts.regular,
    fontSize: 14,
    color: D.ink,
  },
  capacityNote: {
    fontFamily: DFonts.regular,
    fontSize: 13,
    lineHeight: 19,
    color: '#6e6e6e',
    marginBottom: 18,
  },
  contact: {
    borderTopWidth: 1,
    borderTopColor: D.line,
    paddingTop: 18,
    marginTop: 2,
  },
  contactTitle: {
    fontFamily: DFonts.bold,
    fontSize: 17,
    lineHeight: 23,
    color: D.ink,
    marginBottom: 8,
  },
  contactExplanation: {
    fontFamily: DFonts.regular,
    fontSize: 14,
    lineHeight: 21,
    color: '#5c5c5c',
    marginBottom: 17,
  },
  contactRow: {
    marginBottom: 16,
  },
  contactLabel: {
    fontFamily: DFonts.medium,
    fontSize: 13,
    lineHeight: 18,
    color: '#5e5e5e',
    marginBottom: 4,
  },
  linkText: {
    fontFamily: DFonts.regular,
    fontSize: 16,
    lineHeight: 23,
    color: D.ink,
    textDecorationLine: 'underline',
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginVertical: 16,
  },
  action: {
    flexGrow: 0,
  },
  actionPhone: {
    flexGrow: 1,
    flexBasis: 0,
    minWidth: 140,
  },
  actionLabelPhone: {
    fontSize: 14,
  },
  sourceLine: {
    fontFamily: DFonts.regular,
    fontSize: 12,
    lineHeight: 18,
    color: D.muted,
    marginTop: 8,
  },
  sourceText: {
    fontFamily: DFonts.regular,
    fontSize: 12,
    lineHeight: 18,
    color: D.muted,
  },
  underlined: {
    textDecorationLine: 'underline',
  },
  credit: {
    alignSelf: 'flex-start',
    marginTop: 8,
  },
  creditText: {
    fontFamily: DFonts.regular,
    fontSize: 12,
    lineHeight: 18,
    color: D.muted,
  },
});
