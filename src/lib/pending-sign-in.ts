import { parsePendingSignIn, type PendingSignIn } from './sign-in-link';

/**
 * The email-link sign-in we are waiting on, kept in this browser so the link
 * can finish without asking for the email again. Web only: elsewhere there is
 * no storage and email-link sign-in is not offered.
 */
const KEY = 'dibs.pendingSignIn';

function storage(): Storage | null {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    // Storage can be blocked outright (private modes, strict settings).
    return null;
  }
}

export function readPendingSignIn(): PendingSignIn | null {
  return parsePendingSignIn(storage()?.getItem(KEY) ?? null);
}

export function writePendingSignIn(pending: PendingSignIn): void {
  try {
    storage()?.setItem(KEY, JSON.stringify(pending));
  } catch {
    // Without storage the link still works; it just asks for the email again.
  }
}

export function clearPendingSignIn(): void {
  try {
    storage()?.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
}
