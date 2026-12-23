import { Platform } from 'react-native';

import { useVenues } from '@/hooks/use-listings';

import { VenueDetail } from './venue-detail';

/** A host's View listing page: the venue page, kept on the hosting side. */
export function hostingListingPath(venueId: string): string {
  return `/hosting/listing/${encodeURIComponent(venueId)}`;
}

/**
 * Opens a host's own listing in a new browser tab, as organisers see it,
 * leaving the hosting tab where it was. It opens on the hosting side's copy
 * of the venue page (/hosting/listing/…), filling the window, so the new tab
 * stays in hosting too.
 *
 * Only the web has tabs: elsewhere this returns false and the caller shows
 * the listing over the page instead, with ListingPreview.
 */
export function openListingInNewTab(venueId: string): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
  window.open(hostingListingPath(venueId), '_blank', 'noopener');
  return true;
}

/**
 * A host's own listing as organisers see it, opened over the hosting page
 * they are on, where there are no browser tabs to open it in. Showing it here
 * rather than on Explore keeps them in hosting: only the header's switch
 * changes sides.
 *
 * Mount it only while a listing is open, so the venue catalogue is watched
 * only then.
 */
export function ListingPreview({ venueId, onClose }: { venueId: string; onClose: () => void }) {
  const venues = useVenues();
  const venue = venues.find((item) => item.id === venueId) ?? null;
  return <VenueDetail venue={venue} onClose={onClose} />;
}
