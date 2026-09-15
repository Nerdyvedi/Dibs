import { useRouter } from 'expo-router';
import { useCallback } from 'react';

import { useAuth } from '@/state/auth';

/**
 * Guards an action that needs an account.
 *
 * Returns a function that runs the action when signed in, and otherwise sends
 * the person to sign in with a note of where they were. Asking at the moment
 * of the action rather than at the door means they have already seen the event
 * or the venue they are signing up for.
 */
export function useRequireAuth() {
  const router = useRouter();
  const { user } = useAuth();

  return useCallback(
    (action: () => void, returnTo?: string) => {
      if (user) {
        action();
        return;
      }
      router.push(
        returnTo ? `/sign-in?redirect=${encodeURIComponent(returnTo)}` : '/sign-in',
      );
    },
    [user, router],
  );
}
