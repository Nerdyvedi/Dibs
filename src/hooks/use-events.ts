import { useCallback } from 'react';

import {
  watchClaims,
  watchEvent,
  watchEventsByOrganizer,
  watchPublicEvents,
} from '@/lib/events';
import type { Claim, SpaceEvent } from '@/types';

import { useSubscription, type Subscription } from './use-subscription';

const NO_EVENTS: SpaceEvent[] = [];
const NO_CLAIMS: Claim[] = [];

/** What's on in a city, soonest first. */
export function usePublicEvents(city: string): Subscription<SpaceEvent[]> {
  const subscribe = useCallback(
    (onChange: (events: SpaceEvent[]) => void, onError: (error: Error) => void) =>
      watchPublicEvents(city, onChange, onError),
    [city],
  );

  return useSubscription(subscribe, [city], NO_EVENTS);
}

export function useEvent(eventId: string | undefined): Subscription<SpaceEvent | null> {
  const subscribe = useCallback(
    (onChange: (event: SpaceEvent | null) => void, onError: (error: Error) => void) =>
      eventId ? watchEvent(eventId, onChange, onError) : () => {},
    [eventId],
  );

  return useSubscription(eventId ? subscribe : null, [eventId], null);
}

export function useOrganizerEvents(organizerId: string | undefined): Subscription<SpaceEvent[]> {
  const subscribe = useCallback(
    (onChange: (events: SpaceEvent[]) => void, onError: (error: Error) => void) =>
      organizerId ? watchEventsByOrganizer(organizerId, onChange, onError) : () => {},
    [organizerId],
  );

  return useSubscription(organizerId ? subscribe : null, [organizerId], NO_EVENTS);
}

/** Who is coming. The length of this is the count of places taken. */
export function useClaims(eventId: string | undefined): Subscription<Claim[]> {
  const subscribe = useCallback(
    (onChange: (claims: Claim[]) => void, onError: (error: Error) => void) =>
      eventId ? watchClaims(eventId, onChange, onError) : () => {},
    [eventId],
  );

  return useSubscription(eventId ? subscribe : null, [eventId], NO_CLAIMS);
}
