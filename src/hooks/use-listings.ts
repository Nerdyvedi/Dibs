import { useCallback, useMemo } from 'react';

import { VENUES } from '@/data/venues';
import { isFirebaseConfigured } from '@/lib/firebase';
import { mergeListings, type Listing } from '@/lib/listing-model';
import {
  watchListing,
  watchListings,
  watchVenueRecords,
  watchMyListings,
  watchInvitations,
  watchNotifications,
  type Invitation,
  type PortalNotification,
} from '@/lib/listings';
import { watchMyDrafts, type SavedDraft } from '@/lib/venue-drafts';
import { mergeCatalogue, type VenueRecord } from '@/lib/venue-records';
import type { Venue } from '@/lib/venues';

import { useSubscription, type Subscription } from './use-subscription';

const NO_LISTINGS: Listing[] = [];
const NO_RECORDS: VenueRecord[] = [];
const NO_NOTIFICATIONS: PortalNotification[] = [];

/**
 * Every venue as organisers should see it: the bundled research listings
 * with the Dibs team's records laid over them (corrections, new venues,
 * archived ones taken off), then each claimed one replaced by what its owner
 * has written. Until those arrive — or if they never do — the bundled ones
 * show, so browsing never waits on the network.
 */
export function useVenues(): Venue[] {
  return useVenueCatalogue().venues;
}

/**
 * The same venues, and whether the records and owners' listings are still
 * arriving. A page about one venue waits on `loading` before saying it does
 * not exist, since a venue added by the team is not among the bundled ones.
 */
export function useVenueCatalogue(): { venues: Venue[]; loading: boolean } {
  const subscribe = useCallback(
    (onChange: (listings: Listing[]) => void, onError: (error: Error) => void) =>
      watchListings(onChange, onError),
    [],
  );
  const { data: listings, loading: listingsLoading } = useSubscription(
    isFirebaseConfigured ? subscribe : null,
    [],
    NO_LISTINGS,
  );
  const subscribeRecords = useCallback(
    (onChange: (records: VenueRecord[]) => void, onError: (error: Error) => void) =>
      watchVenueRecords(onChange, onError),
    [],
  );
  const { data: records, loading: recordsLoading } = useSubscription(
    isFirebaseConfigured ? subscribeRecords : null,
    [],
    NO_RECORDS,
  );
  const venues = useMemo(
    () => mergeListings(mergeCatalogue(VENUES, records), listings),
    [records, listings],
  );
  return { venues, loading: listingsLoading || recordsLoading };
}

/** The listings this account owns. */
export function useMyListings(uid: string | undefined): Subscription<Listing[]> {
  const subscribe = useCallback(
    (onChange: (listings: Listing[]) => void, onError: (error: Error) => void) =>
      uid ? watchMyListings(uid, onChange, onError) : () => {},
    [uid],
  );
  return useSubscription(uid ? subscribe : null, [uid], NO_LISTINGS);
}

export function useListing(venueId: string | undefined): Subscription<Listing | null> {
  const subscribe = useCallback(
    (onChange: (listing: Listing | null) => void, onError: (error: Error) => void) =>
      venueId ? watchListing(venueId, onChange, onError) : () => {},
    [venueId],
  );
  return useSubscription(venueId ? subscribe : null, [venueId], null);
}

/** Undismissed notifications for the signed-in account. */
export function useNotifications(uid: string | undefined): Subscription<PortalNotification[]> {
  const subscribe = useCallback(
    (onChange: (items: PortalNotification[]) => void, onError: (error: Error) => void) =>
      uid ? watchNotifications(uid, onChange, onError) : () => {},
    [uid],
  );
  return useSubscription(uid ? subscribe : null, [uid], NO_NOTIFICATIONS);
}

const NO_INVITATIONS: Invitation[] = [];

/** Every invitation, for the team tool. */
export function useInvitations(enabled: boolean): Subscription<Invitation[]> {
  const subscribe = useCallback(
    (onChange: (items: Invitation[]) => void, onError: (error: Error) => void) =>
      watchInvitations(onChange, onError),
    [],
  );
  return useSubscription(enabled ? subscribe : null, [enabled], NO_INVITATIONS);
}

const NO_DRAFTS: SavedDraft[] = [];

/** The venues this host has started adding and not yet published. */
export function useMyDrafts(uid: string | undefined): Subscription<SavedDraft[]> {
  const subscribe = useCallback(
    (onChange: (drafts: SavedDraft[]) => void, onError: (error: Error) => void) =>
      uid ? watchMyDrafts(uid, onChange, onError) : () => {},
    [uid],
  );
  return useSubscription(uid ? subscribe : null, [uid], NO_DRAFTS);
}
