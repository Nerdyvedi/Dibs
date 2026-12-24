import { useCallback } from 'react';

import { watchPublishedEventCounts, watchPublishedEventsByOrganizer } from '@/lib/events';
import { watchDiscoverableOrganisers } from '@/lib/users';
import type { SpaceEvent, UserProfile } from '@/types';

import { useSubscription, type Subscription } from './use-subscription';

const NO_PROFILES: UserProfile[] = [];
const NO_EVENTS: SpaceEvent[] = [];
const NO_COUNTS: Record<string, number> = {};

/** Organisers who have opted in to being found. Signed-in only. */
export function useDiscoverableOrganisers(enabled: boolean): Subscription<UserProfile[]> {
  const subscribe = useCallback(
    (onChange: (profiles: UserProfile[]) => void, onError: (error: Error) => void) =>
      watchDiscoverableOrganisers(onChange, onError),
    [],
  );
  return useSubscription(enabled ? subscribe : null, [enabled], NO_PROFILES);
}

/** Public events per organiser uid. */
export function usePublishedEventCounts(enabled: boolean): Subscription<Record<string, number>> {
  const subscribe = useCallback(
    (onChange: (counts: Record<string, number>) => void, onError: (error: Error) => void) =>
      watchPublishedEventCounts(onChange, onError),
    [],
  );
  return useSubscription(enabled ? subscribe : null, [enabled], NO_COUNTS);
}

/** One organiser's public events, for their profile. */
export function usePublishedEvents(organizerId: string | undefined): Subscription<SpaceEvent[]> {
  const subscribe = useCallback(
    (onChange: (events: SpaceEvent[]) => void, onError: (error: Error) => void) =>
      organizerId ? watchPublishedEventsByOrganizer(organizerId, onChange, onError) : () => {},
    [organizerId],
  );
  return useSubscription(organizerId ? subscribe : null, [organizerId], NO_EVENTS);
}
