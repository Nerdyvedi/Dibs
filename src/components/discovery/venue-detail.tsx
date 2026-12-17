import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';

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

import { buttonStyles } from './buttons';
import { DialogShell } from './dialog-shell';
import { ExternalLink } from './external-link';
import { HeartButton } from './heart-button';
import { ClaimStatus } from './venue-card';
import { VenuePhoto } from './venue-photo';

/**
 * Everything public about one venue, over the page it was opened from.
 *
 * For an unclaimed venue — all of them, today — the contact section is the
 * venue's own public business details. There is no Message button and no
 * claim button: messaging needs a venue that has joined Dibs, and claiming
 * is by private invitation only.
 */
export function VenueDetail({ venue, onClose }: { venue: Venue | null; onClose: () => void }) {
  const { width } = useWindowDimensions();
  const isPhone = width < BP.phone;

  return (
    <DialogShell
      visible={venue !== null}
      onClose={onClose}
      accessibilityLabel={venue?.name ?? 'Venue'}
      padded={false}>
      {venue ? <DetailBody venue={venue} isPhone={isPhone} /> : null}
    </DialogShell>
  );
}

function DetailBody({ venue, isPhone }: { venue: Venue; isPhone: boolean }) {
  const email = publicEmail(venue);
  const enquiryUrl = distinctEnquiryUrl(venue);
  const uses = venue.advertised_event_uses;

  return (
    <View>
      <VenuePhoto venue={venue} aspectRatio={isPhone ? 1.5 : 1.75} />

      <View style={isPhone ? styles.contentPhone : styles.content}>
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

        <View style={styles.capacityRow}>
          <Text style={styles.capacityLabel}>Capacity</Text>
          <Text style={styles.capacityValue}>{venue.capacity ?? 'Ask the venue'}</Text>
        </View>
        <Text style={styles.capacityNote}>
          {venue.capacity_attribution ??
            'We don’t have a reliable capacity figure for this listing.'}
        </Text>

        {isClaimed(venue) ? null : (
          <View style={styles.contact}>
            <Text role="heading" aria-level={3} style={styles.contactTitle}>
              Contact the venue directly
            </Text>
            <Text style={styles.contactExplanation}>
              This venue has not joined Dibs yet. Use its public contact information below to check
              availability, costs and event requirements.
            </Text>

            <ContactRow label="Address">
              <ExternalLink
                href={mapsHref(venue.address)}
                accessibilityLabel={`${venue.address}, open in Google Maps`}>
                <Text style={styles.linkText}>{venue.address}</Text>
              </ExternalLink>
            </ContactRow>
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
        )}

        <Text style={styles.sourceLine}>
          Public information checked {formatCheckedOn(venue.checked_on)} against the{' '}
          <ExternalInlineLink href={venue.source}>venue website</ExternalInlineLink>. Event
          arrangements are subject to venue confirmation.
        </Text>
        {venue.photo_source && venue.photo_credit ? (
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
