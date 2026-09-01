import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

import { PROFILE } from '@/data/mock';

type FavouritesValue = {
  favouriteIds: string[];
  isFavourite: (spaceId: string) => boolean;
  toggleFavourite: (spaceId: string) => void;
};

const FavouritesContext = createContext<FavouritesValue | null>(null);

/**
 * In-memory favourites. Step 3 swaps the state for a Firestore subcollection
 * on the signed-in user; the consumer API stays the same.
 */
export function FavouritesProvider({ children }: { children: ReactNode }) {
  const [favouriteIds, setFavouriteIds] = useState<string[]>(PROFILE.favouriteSpaceIds);

  const toggleFavourite = useCallback((spaceId: string) => {
    setFavouriteIds((current) =>
      current.includes(spaceId)
        ? current.filter((id) => id !== spaceId)
        : [...current, spaceId],
    );
  }, []);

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
