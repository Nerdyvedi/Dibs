import { useMemo } from 'react';

import { VENUES } from '@/data/venues';
import { admin, type Claim, type InvitationRow, type VenuesResponse } from '@/lib/admin';
import { mergeCatalogue } from '@/lib/venue-records';
import type { Venue } from '@/lib/venues';

import { useAdminData, type Loaded } from './ui';

export type AdminVenue = Venue & {
  claim: Claim | null;
  /** The invitation that still works, if there is one. */
  liveInvite: InvitationRow | null;
  enquiryCount: number;
  eventCount: number;
};

/**
 * Every venue as the team keeps it — archived ones included — with who has
 * claimed it, its live invitation, and how much interest it has had. The
 * catalogue is merged exactly as the public site merges it.
 */
export function useAdminVenues(): Loaded<VenuesResponse> & { venues: AdminVenue[] } {
  const loaded = useAdminData(() => admin.venues());
  const venues = useMemo(() => {
    const data = loaded.data;
    if (!data) return [];
    const claims = new Map(data.claims.map((claim) => [claim.venueId, claim]));
    const live = new Map(
      data.invitations.filter((i) => i.status === 'pending').map((i) => [i.venueId, i]),
    );
    const count = (rows: { venueId: string | null }[], id: string) =>
      rows.filter((row) => row.venueId === id).length;
    return mergeCatalogue(VENUES, data.records, { includeArchived: true }).map(
      (venue): AdminVenue => ({
        ...venue,
        claim_status: claims.has(venue.id) ? 'claimed' : 'unclaimed',
        claim: claims.get(venue.id) ?? null,
        liveInvite: live.get(venue.id) ?? null,
        enquiryCount: count(data.enquiries, venue.id),
        eventCount: count(data.events, venue.id),
      }),
    );
  }, [loaded.data]);
  return { ...loaded, venues };
}
