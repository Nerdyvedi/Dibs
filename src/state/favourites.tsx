import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

import { useSubscription } from '@/hooks/use-subscription';
import { setFavourite, watchFavourites } from '@/lib/favourites';
import { useAuth } from '@/state/auth';

type FavouritesValue = {
  favouriteIds: string[];
  isFavourite: (spaceId: string) => boolean;
  toggleFavourite: (spaceId: string) => void;
};

const FavouritesContext = createContext<FavouritesValue | null>(null);

const NO_FAVOURITES: string[] = [];

/** Saved spaces, backed by the signed-in user's favourites subcollection. */
export function FavouritesProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const uid = user?.uid;

  const subscribe = useCallback(
    (onChange: (ids: string[]) => void, onError: (error: Error) => void) =>
      uid ? watchFavourites(uid, onChange, onError) : () => {},
    [uid],
  );

  const { data: saved } = useSubscription(uid ? subscribe : null, [uid], NO_FAVOURITES);

  // Applied on top of the server list so a tap registers immediately rather
  // than waiting for the write to round-trip.
  const [pending, setPending] = useState<Record<string, boolean>>({});

  const favouriteIds = useMemo(() => {
    const ids = new Set(saved);
    for (const [spaceId, favourited] of Object.entries(pending)) {
      if (favourited) ids.add(spaceId);
      else ids.delete(spaceId);
    }
    return [...ids];
  }, [saved, pending]);

  const toggleFavourite = useCallback(
    (spaceId: string) => {
      if (!uid) return;

      const next = !favouriteIds.includes(spaceId);
      setPending((current) => ({ ...current, [spaceId]: next }));

      setFavourite(uid, spaceId, next).catch(() => {
        // Roll back so the heart matches what was actually stored.
        setPending((current) => {
          const { [spaceId]: _discarded, ...rest } = current;
          return rest;
        });
      });
    },
    [uid, favouriteIds],
  );

  const value = useMemo<FavouritesValue>(
    () => ({
      favouriteIds,
      isFavourite: (spaceId) => favouriteIds.includes(spaceId),
      toggleFavourite,
    }),
    [favouriteIds, toggleFavourite],
  );

  return <FavouritesContext.Provider value={value}>{children}</FavouritesContext.Provider>;
}

export function useFavourites(): FavouritesValue {
  const value = useContext(FavouritesContext);
  if (!value) {
    throw new Error('useFavourites must be used inside a FavouritesProvider');
  }
  return value;
}
