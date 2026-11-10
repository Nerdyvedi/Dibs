import { useCallback, useEffect, useState } from 'react';

import {
  watchAllConciergeRequests,
  watchConciergeRequest,
  watchMyConciergeRequests,
  watchTeamNotes,
  watchTeamRoster,
  type ConciergeRequest,
  type TeamMember,
  type TeamNote,
} from '@/lib/concierge';
import { useAuth } from '@/state/auth';

import { useSubscription, type Subscription } from './use-subscription';

const NONE: never[] = [];

export function useConciergeRequest(id: string | undefined): Subscription<ConciergeRequest | null> {
  const subscribe = useCallback(
    (onChange: (request: ConciergeRequest | null) => void, onError: (error: Error) => void) =>
      id ? watchConciergeRequest(id, onChange, onError) : () => {},
    [id],
  );
  return useSubscription(id ? subscribe : null, [id], null);
}

export function useMyConciergeRequests(uid: string | undefined): Subscription<ConciergeRequest[]> {
  const subscribe = useCallback(
    (onChange: (requests: ConciergeRequest[]) => void, onError: (error: Error) => void) =>
      uid ? watchMyConciergeRequests(uid, onChange, onError) : () => {},
    [uid],
  );
  return useSubscription(uid ? subscribe : null, [uid], NONE);
}

export function useAllConciergeRequests(enabled: boolean): Subscription<ConciergeRequest[]> {
  const subscribe = useCallback(
    (onChange: (requests: ConciergeRequest[]) => void, onError: (error: Error) => void) =>
      watchAllConciergeRequests(onChange, onError),
    [],
  );
  return useSubscription(enabled ? subscribe : null, [enabled], NONE);
}

export function useTeamNotes(requestId: string | undefined, enabled: boolean): Subscription<TeamNote[]> {
  const subscribe = useCallback(
    (onChange: (notes: TeamNote[]) => void, onError: (error: Error) => void) =>
      requestId ? watchTeamNotes(requestId, onChange, onError) : () => {},
    [requestId],
  );
  return useSubscription(requestId && enabled ? subscribe : null, [requestId, enabled], NONE);
}

export function useTeamRoster(enabled: boolean): Subscription<TeamMember[]> {
  const subscribe = useCallback(
    (onChange: (members: TeamMember[]) => void, onError: (error: Error) => void) =>
      watchTeamRoster(onChange, onError),
    [],
  );
  return useSubscription(enabled ? subscribe : null, [enabled], NONE);
}

/**
 * Whether the signed-in account is on the Dibs team: the `admin` custom
 * claim, read from the ID token. This only decides what to show; the rules
 * enforce it on every read and write.
 *
 * `refresh` forces a fresh token, for someone granted access while signed in.
 */
export function useIsTeam(): { isTeam: boolean; checking: boolean; refresh: () => Promise<void> } {
  const { user } = useAuth();
  // The answer, tagged with the account and attempt it belongs to, so a stale
  // answer for a previous account is never shown.
  const [result, setResult] = useState<{ uid: string; attempt: number; isTeam: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    user
      .getIdTokenResult(attempt > 0)
      .then((token) => token.claims.admin === true)
      .catch(() => false)
      .then((isTeam) => {
        if (!cancelled) setResult({ uid: user.uid, attempt, isTeam });
      });
    return () => {
      cancelled = true;
    };
  }, [user, attempt]);

  const current = user && result?.uid === user.uid && result.attempt === attempt ? result : null;

  return {
    isTeam: current?.isTeam ?? false,
    checking: Boolean(user) && current === null,
    // Forces a fresh token, for someone granted access while signed in.
    refresh: async () => setAttempt((n) => n + 1),
  };
}
