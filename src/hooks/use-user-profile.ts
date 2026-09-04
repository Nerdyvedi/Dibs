import { useCallback } from 'react';

import { watchUserProfile } from '@/lib/users';
import type { UserProfile } from '@/types';

import { useSubscription, type Subscription } from './use-subscription';

/** The signed-in account's profile document, or null before it is created. */
export function useUserProfile(uid: string | undefined): Subscription<UserProfile | null> {
  const subscribe = useCallback(
    (onChange: (profile: UserProfile | null) => void, onError: (error: Error) => void) =>
      uid ? watchUserProfile(uid, onChange, onError) : () => {},
    [uid],
  );

  return useSubscription(uid ? subscribe : null, [uid], null);
}
