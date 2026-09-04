import { useCallback } from 'react';

import { watchSpace, watchSpaces, watchSpacesByOwner } from '@/lib/spaces';
import type { Space } from '@/types';

import { useSubscription, type Subscription } from './use-subscription';

const NO_SPACES: Space[] = [];

/** Every listing in a city. */
export function useSpaces(city: string): Subscription<Space[]> {
  const subscribe = useCallback(
    (onChange: (spaces: Space[], fromCache?: boolean) => void, onError: (error: Error) => void) =>
      watchSpaces(city, onChange, onError),
    [city],
  );

  return useSubscription(subscribe, [city], NO_SPACES);
}

/** A single listing, or null once we know it isn't there. */
export function useSpace(spaceId: string | undefined): Subscription<Space | null> {
  const subscribe = useCallback(
    (onChange: (space: Space | null) => void, onError: (error: Error) => void) =>
      spaceId ? watchSpace(spaceId, onChange, onError) : () => {},
    [spaceId],
  );

  return useSubscription(spaceId ? subscribe : null, [spaceId], null);
}

/** The listings a host controls. */
export function useMySpaces(uid: string | undefined): Subscription<Space[]> {
  const subscribe = useCallback(
    (onChange: (spaces: Space[]) => void, onError: (error: Error) => void) =>
      uid ? watchSpacesByOwner(uid, onChange, onError) : () => {},
    [uid],
  );

  return useSubscription(uid ? subscribe : null, [uid], NO_SPACES);
}
