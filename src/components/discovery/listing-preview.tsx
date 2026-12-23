import { useVenues } from '@/hooks/use-listings';

import { VenueDetail } from './venue-detail';

/**
 * A host's own listing as organisers see it, opened over the hosting page
 * they are on. Showing it here rather than on Explore keeps them in hosting:
 * only the header's switch changes sides.
 *
 * Mount it only while a listing is open, so the venue catalogue is watched
 * only then.
 */
export function ListingPreview({ venueId, onClose }: { venueId: string; onClose: () => void }) {
  const venues = useVenues();
  const venue = venues.find((item) => item.id === venueId) ?? null;
  return <VenueDetail venue={venue} onClose={onClose} />;
}
