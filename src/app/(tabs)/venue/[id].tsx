import { Redirect, useLocalSearchParams, type Href } from 'expo-router';

import { venuePath } from '@/lib/venues';

/**
 * /venue/:id was the venue page's first address, opened by a host's "View
 * listing". It moved to /spaces/:venueId; this keeps those links working.
 */
export default function OldVenueAddress() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Redirect href={venuePath(id) as Href} />;
}
