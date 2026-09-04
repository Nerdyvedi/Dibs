import { useEffect, useState } from 'react';

export type Subscription<T> = {
  data: T;
  loading: boolean;
  /** Presentable message; Firestore's own errors are not. */
  error: string | null;
  /**
   * True when the result came from the local cache rather than the server.
   * Firestore resolves listeners from cache when the backend is unreachable,
   * so an empty result is ambiguous — "nothing exists" and "cannot connect"
   * look identical without this.
   */
  fromCache: boolean;
};

function toMessage(error: Error): string {
  if (error.message.includes('permission-denied')) {
    return 'You don’t have access to this. Check that the Firestore rules are published.';
  }
  if (error.message.includes('index')) {
    return 'Firestore needs an index for this query. The console link in the terminal creates it.';
  }
  return 'Couldn’t load this. Check your connection and try again.';
}

/**
 * Wraps a Firestore onSnapshot subscription in loading/error state.
 *
 * `subscribe` is called whenever `deps` change, and its unsubscribe function
 * runs on cleanup — so a screen never keeps a listener open after it stops
 * caring about the result.
 */
export function useSubscription<T>(
  subscribe:
    | ((
        onChange: (value: T, fromCache?: boolean) => void,
        onError: (error: Error) => void,
      ) => () => void)
    | null,
  deps: readonly unknown[],
  initial: T,
): Subscription<T> {
  const [data, setData] = useState<T>(initial);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fromCache, setFromCache] = useState(false);

  useEffect(() => {
    if (!subscribe) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    const unsubscribe = subscribe(
      (value, cached = false) => {
        setData(value);
        setFromCache(cached);
        setLoading(false);
      },
      (subscriptionError) => {
        setError(toMessage(subscriptionError));
        setLoading(false);
      },
    );

    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { data, loading, error, fromCache };
}
