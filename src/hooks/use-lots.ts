import { useCallback, useEffect, useState } from 'react';

import { isUrgent } from '@/lib/countdown';
import { watchBids, watchLot, watchLots, watchLotsByArtist } from '@/lib/lots';
import type { Bid, Lot } from '@/types';

import { useSubscription, type Subscription } from './use-subscription';

const NO_LOTS: Lot[] = [];
const NO_BIDS: Bid[] = [];

/** Everything up for auction in a city. */
export function useLots(city: string): Subscription<Lot[]> {
  const subscribe = useCallback(
    (onChange: (lots: Lot[], fromCache?: boolean) => void, onError: (error: Error) => void) =>
      watchLots(city, onChange, onError),
    [city],
  );

  return useSubscription(subscribe, [city], NO_LOTS);
}

export function useLot(lotId: string | undefined): Subscription<Lot | null> {
  const subscribe = useCallback(
    (onChange: (lot: Lot | null) => void, onError: (error: Error) => void) =>
      lotId ? watchLot(lotId, onChange, onError) : () => {},
    [lotId],
  );

  return useSubscription(lotId ? subscribe : null, [lotId], null);
}

/** The bidding history. Live, because watching it move is half the point. */
export function useBids(lotId: string | undefined): Subscription<Bid[]> {
  const subscribe = useCallback(
    (onChange: (bids: Bid[]) => void, onError: (error: Error) => void) =>
      lotId ? watchBids(lotId, onChange, onError) : () => {},
    [lotId],
  );

  return useSubscription(lotId ? subscribe : null, [lotId], NO_BIDS);
}

/** What one artist has listed. */
export function useMyLots(uid: string | undefined): Subscription<Lot[]> {
  const subscribe = useCallback(
    (onChange: (lots: Lot[]) => void, onError: (error: Error) => void) =>
      uid ? watchLotsByArtist(uid, onChange, onError) : () => {},
    [uid],
  );

  return useSubscription(uid ? subscribe : null, [uid], NO_LOTS);
}

/**
 * A clock that re-renders the countdown.
 *
 * Firestore tells us when the *data* changes; nothing tells us when time
 * passes, so a lot that ends in four minutes would sit there saying so
 * until something else happened to the screen.
 *
 * The interval tightens to a second only inside the final hour. Ticking
 * a three-day countdown sixty times a minute redraws a number that has
 * not moved, on every card in the list.
 */
/**
 * A clock for a list, where no single lot owns the deadline.
 *
 * The browse screen sorts open lots above finished ones, which is a
 * decision about the current time — without this it is made once at
 * mount, and a lot that closes while somebody is reading the page keeps
 * its place among the live ones.
 *
 * Half a minute, not a second: nothing on a list of cards changes
 * meaningfully faster than that, and `useNow` already tightens to
 * seconds on the individual lot where it matters.
 */
export function useListClock(): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  return now;
}

export function useNow(endsAt: Date | null | undefined): Date {
  const [now, setNow] = useState(() => new Date());

  const urgent = endsAt ? isUrgent(endsAt, now) : false;
  const ended = endsAt ? endsAt.getTime() <= now.getTime() : true;

  useEffect(() => {
    if (ended) return;
    const id = setInterval(() => setNow(new Date()), urgent ? 1000 : 30_000);
    return () => clearInterval(id);
  }, [urgent, ended]);

  return now;
}
