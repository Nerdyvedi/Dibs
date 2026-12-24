import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { BP, D, DFonts } from '@/constants/discovery';
import { hostingLines } from '@/lib/new-venue-model';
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
import { VenueGallery } from './venue-gallery';

/**
 * Opened from a valid invitation for this venue: the owner previewing the
 * listing Dibs made for them, with the way to claim it.
 */
export type ClaimOffer = {
  onClaim: () => void;
  /** The claim form, once started; it replaces the listing on the page. */
  form: React.ReactNode | null;
};

/**
 * A host's listing over the hosting page, in the native app only, where
 * there are no browser tabs to open the venue page in (see ListingPreview).
 * Everywhere else a venue opens on its own page, /spaces/[venueId].
 */
export function VenueDetail({ venue, onClose }: { venue: Venue | null; onClose: () => void }) {
  const { width } = useWindowDimensions();
  // Wider than the other dialogs from tablet up, so the cover and its
  // gallery can sit side by side.
  const maxWidth = width >= BP.medium ? 880 : 540;

  return (
    <DialogShell
      visible={venue !== null}
      onClose={onClose}
      accessibilityLabel={venue?.name ?? 'Venue'}
      maxWidth={maxWidth}
      padded={false}>
      {venue ? <VenueListing venue={venue} layout="dialog" claim={null} /> : null}
    </DialogShell>
  );
}

/**
 * A venue page's column, on both sides: wide enough for the photo mosaic;
 * past it, lines of text get too long.
 */
export const VENUE_PAGE_WIDTH = 1120;

/**
 * The listing itself — photos, then what the venue is and how to reach it —
 * without anything around it.
 *
 * In a dialog it is one column. On the venue page (/spaces/[venueId]) the
 * photos sit inside the page's margins, and from tablet width up the contact
 * details move into a card beside the description rather than below it.
 */
export function VenueListing({
  venue,
  layout,
  claim,
  preview = false,
}: {
  venue: Venue;
  layout: 'dialog' | 'page';
  claim: ClaimOffer | null;
  /** A host's own unpublished venue, as organisers will see it: nothing to save yet. */
  preview?: boolean;
}) {
  const { width } = useWindowDimensions();
  const isPhone = width < BP.phone;
  const onPage = layout === 'page';
  const twoColumn = onPage && width >= BP.medium;
  const claimed = isClaimed(venue);

  return (
    <View>
      <VenueGallery venue={venue} variant={layout} />

      <View
        style={
          onPage
            ? twoColumn
              ? styles.pageColumns
              : styles.pageStack
            : isPhone
              ? styles.contentPhone
              : styles.content
        }>
        <View style={twoColumn ? styles.mainColumn : undefined}>
          {claim && !claimed ? <ClaimBox claim={claim} /> : null}
          <Summary
            venue={venue}
            isPhone={isPhone}
            headingLevel={onPage && !preview ? 1 : 2}
            preview={preview}
          />
        </View>
        <View style={twoColumn ? styles.contactCard : undefined}>
          <Contact venue={venue} isPhone={isPhone} carded={twoColumn} />
        </View>
      </View>
    </View>
  );
}

function ClaimBox({ claim }: { claim: ClaimOffer }) {
  return (
    <View style={styles.claimBox} role="region" aria-label="Claim this space">
      <Text role="heading" aria-level={3} style={styles.claimTitle}>
        Is this your space?
      </Text>
      <Text style={styles.claimBody}>
        We’ve made this listing from public information. Claim it to update the details and photos,
        and start hearing from event organisers.
      </Text>
      <DButton label="Claim this space" onPress={claim.onClaim} style={styles.claimButton} />
    </View>
  );
}

/** Name, favourite, what the venue is for, the events and amenities, capacity. */
function Summary({
  venue,
  isPhone,
  headingLevel,
  preview,
}: {
  venue: Venue;
  isPhone: boolean;
  headingLevel: 1 | 2;
  preview: boolean;
}) {
  const uses = venue.advertised_event_uses;
  return (
    <>
      <View style={styles.heading}>
        <View style={styles.headingText}>
          <Text
            role="heading"
            aria-level={headingLevel}
            style={[styles.name, isPhone && styles.namePhone]}>
            {venue.name}
          </Text>
          <Text style={styles.meta}>{venueMeta(venue)}</Text>
          <View style={styles.statusRow}>
            <ClaimStatus venue={venue} />
          </View>
        </View>
        {preview ? null : (
          <HeartButton venue={venue} variant="inline" size={isPhone ? 38 : 40} />
        )}
      </View>

      <Text style={styles.purpose}>{venue.purpose_summary}</Text>
      <Text style={styles.paragraph}>{venue.detail}</Text>

      {uses.length > 0 ? <Chips title="Events you can enquire about" items={uses} /> : null}
      {venue.amenities && venue.amenities.length > 0 ? (
        <Chips title="What the space offers" items={venue.amenities} />
      ) : null}

      <View style={styles.capacityRow}>
        <Text style={styles.capacityLabel}>Capacity</Text>
        <Text style={styles.capacityValue}>{venue.capacity ?? 'Ask the venue'}</Text>
      </View>
      <Text style={styles.capacityNote}>
        {venue.capacity_attribution ?? 'We don’t have a reliable capacity figure for this listing.'}
      </Text>

      {venue.hosting ? <HostingDetails hosting={venue.hosting} /> : null}
    </>
  );
}

/** How the host likes to run events, when they said: only the parts they filled in. */
function HostingDetails({ hosting }: { hosting: NonNullable<Venue['hosting']> }) {
  const lines = hostingLines(hosting);
  if (lines.length === 0 && !hosting.notes) return null;
  return (
    <View style={styles.hosting} role="region" aria-label="Hosting details">
      <Text role="heading" aria-level={3} style={styles.h3}>
        Hosting details
      </Text>
      {lines.map((line) => (
        <View key={line.label} style={styles.hostingRow}>
          <Text style={styles.capacityLabel}>{line.label}</Text>
          <Text style={styles.capacityValue}>{line.value}</Text>
        </View>
      ))}
      {hosting.notes ? <Text style={styles.hostingNotes}>{hosting.notes}</Text> : null}
    </View>
  );
}

function Chips({ title, items }: { title: string; items: string[] }) {
  return (
    <View style={styles.uses}>
      <Text role="heading" aria-level={3} style={styles.h3}>
        {title}
      </Text>
      <View role="list" style={styles.chips}>
        {items.map((item) => (
          <View key={item} role="listitem" style={styles.chip}>
            <Text style={styles.chipText}>{item}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/**
 * How to reach the venue, and where the listing's details came from. In a
 * card (`carded`) it drops the rule above it, the card's border doing that job.
 */
function Contact({ venue, isPhone, carded }: { venue: Venue; isPhone: boolean; carded: boolean }) {
  const email = publicEmail(venue);
  const enquiryUrl = distinctEnquiryUrl(venue);
  const claimed = isClaimed(venue);
  // Side by side only where there is room: a phone, or a full-width section.
  const spreadActions = isPhone || !carded;

  return (
    <>
      <View style={carded ? undefined : styles.contact} role="region" aria-label="Contact">
        <Text role="heading" aria-level={carded ? 2 : 3} style={styles.contactTitle}>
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

        <View style={[styles.actions, carded && !isPhone && styles.actionsStacked]}>
          {venue.website ? (
            <ExternalLink
              href={venue.website}
              style={[
                buttonStyles.base,
                buttonStyles.secondary,
                styles.action,
                spreadActions && isPhone && styles.actionPhone,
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
                spreadActions && isPhone && styles.actionPhone,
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
    </>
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
  pageStack: {
    paddingTop: 20,
  },
  pageColumns: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 48,
    paddingTop: 24,
  },
  mainColumn: {
    flex: 1,
    minWidth: 0,
  },
  contactCard: {
    width: 360,
    flexShrink: 0,
    marginTop: 10,
    padding: 24,
    borderWidth: 1,
    borderColor: D.line,
    borderRadius: 16,
    boxShadow: '0px 6px 20px rgba(0, 0, 0, 0.06)',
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
  hosting: {
    marginBottom: 18,
  },
  hostingRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 14,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: D.line,
  },
  hostingNotes: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: D.line,
    fontFamily: DFonts.regular,
    fontSize: 14,
    lineHeight: 21,
    color: D.ink,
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
  actionsStacked: {
    flexDirection: 'column',
    alignItems: 'stretch',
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
