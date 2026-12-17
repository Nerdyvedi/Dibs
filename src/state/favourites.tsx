import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { useSubscription } from '@/hooks/use-subscription';
import { setFavourite, watchFavourites } from '@/lib/favourites';
import { useAuth } from '@/state/auth';

/** Told how a save or removal actually ended, for discreet feedback. */
export type FavouriteCallbacks = {
  onDone?: (favourited: boolean) => void;
  onError?: (favourited: boolean) => void;
};

type FavouritesValue = {
  /** Most recently saved first. */
  favouriteIds: string[];
  /** True until the signed-in account's list has loaded the first time. */
  loading: boolean;
  error: string | null;
  isFavourite: (spaceId: string) => boolean;
  toggleFavourite: (spaceId: string, callbacks?: FavouriteCallbacks) => void;
};

const FavouritesContext = createContext<FavouritesValue | null>(null);

const NO_FAVOURITES: string[] = [];
const NO_OVERRIDES: Record<string, boolean> = {};

/** Saved spaces, backed by the signed-in user's favourites subcollection. */
export function FavouritesProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const uid = user?.uid;

  const subscribe = useCallback(
    (onChange: (ids: string[]) => void, onError: (error: Error) => void) =>
      uid ? watchFavourites(uid, onChange, onError) : () => {},
    [uid],
  );

  const {
    data: saved,
    loading,
    error,
  } = useSubscription(uid ? subscribe : null, [uid], NO_FAVOURITES);

  // Applied on top of the server list so a tap registers immediately rather
  // than waiting for the write to round-trip. Tagged with the account they
  // were made on: another account's unconfirmed taps must never show on this
  // one's hearts, so after a sign-out or switch they simply stop applying.
  const [overrides, setOverrides] = useState<{
    uid: string | undefined;
    map: Record<string, boolean>;
  }>({ uid, map: {} });
  const pending = useMemo(
    () => (overrides.uid === uid ? overrides.map : NO_OVERRIDES),
    [overrides, uid],
  );
  const setPending = useCallback(
    (update: (current: Record<string, boolean>) => Record<string, boolean>) =>
      setOverrides((current) => ({
        uid,
        map: update(current.uid === uid ? current.map : NO_OVERRIDES),
      })),
    [uid],
  );

  const favouriteIds = useMemo(() => {
    const added = Object.entries(pending)
      .filter(([spaceId, favourited]) => favourited && !saved.includes(spaceId))
      .map(([spaceId]) => spaceId);
    const kept = saved.filter((spaceId) => pending[spaceId] !== false);
    // A save still in flight is the newest, so it goes first.
    return [...added, ...kept];
  }, [saved, pending]);

  const toggleFavourite = useCallback(
    (spaceId: string, callbacks?: FavouriteCallbacks) => {
      if (!uid) return;

      const next = !favouriteIds.includes(spaceId);
      setPending((current) => ({ ...current, [spaceId]: next }));

      // Either way the override is spent: on success the snapshot already has
      // the write, and on failure the heart goes back to what was stored.
      // Leaving it would hide a later change made on another device.
      const settle = () =>
        setPending((current) => {
          const { [spaceId]: _discarded, ...rest } = current;
          return rest;
        });

      setFavourite(uid, spaceId, next)
        .then(() => {
          settle();
          callbacks?.onDone?.(next);
        })
        .catch(() => {
          settle();
          callbacks?.onError?.(next);
        });
    },
    [uid, favouriteIds, setPending],
  );

  const value = useMemo<FavouritesValue>(
    () => ({
      favouriteIds,
      loading: Boolean(uid) && loading,
      error: uid ? error : null,
      isFavourite: (spaceId) => favouriteIds.includes(spaceId),
      toggleFavourite,
    }),
    [favouriteIds, uid, loading, error, toggleFavourite],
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
