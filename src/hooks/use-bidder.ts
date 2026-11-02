import { useCallback } from 'react';

import { watchBidder, watchBidderQueue } from '@/lib/bidders';
import type { BidderApplication, BidderStatus } from '@/types';

import { useSubscription, type Subscription } from './use-subscription';

const NO_APPLICATIONS: BidderApplication[] = [];

/** This person's standing, or null if they have never applied. */
export function useBidder(uid: string | undefined): Subscription<BidderApplication | null> {
  const subscribe = useCallback(
    (onChange: (application: BidderApplication | null) => void, onError: (error: Error) => void) =>
      uid ? watchBidder(uid, onChange, onError) : () => {},
    [uid],
  );

  return useSubscription(uid ? subscribe : null, [uid], null);
}

/** The approval queue. Readable only by an admin; everyone else gets an error. */
export function useBidderQueue(
  status: BidderStatus,
  enabled: boolean,
): Subscription<BidderApplication[]> {
  const subscribe = useCallback(
    (onChange: (applications: BidderApplication[]) => void, onError: (error: Error) => void) =>
      watchBidderQueue(status, onChange, onError),
    [status],
  );

  return useSubscription(enabled ? subscribe : null, [status, enabled], NO_APPLICATIONS);
}
