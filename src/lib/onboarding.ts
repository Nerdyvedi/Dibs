import { httpsCallable } from 'firebase/functions';

import { getFunctionsInstance } from '@/lib/firebase';
import { toFailure, type Failure, type InviteSummary } from '@/lib/invite-model';
import type { DraftChanges } from '@/lib/listing-model';
import { writePendingSignIn } from '@/lib/pending-sign-in';
import type { VenueImage } from '@/lib/venues';

/**
 * The onboarding functions, as the app calls them. Every one of these is
 * checked on the server (functions/onboarding.js); nothing here decides
 * anything.
 *
 * Each throws an OnboardingFailure carrying the server's reason and its
 * message, which is written to be shown as it is.
 */
export class OnboardingFailure extends Error implements Failure {
  reason: Failure['reason'];
  fieldErrors?: Record<string, string>;

  constructor(failure: Failure) {
    super(failure.message);
    this.reason = failure.reason;
    this.fieldErrors = failure.fieldErrors;
  }
}

async function call<Req, Res>(name: string, data: Req): Promise<Res> {
  try {
    const result = await httpsCallable<Req, Res>(getFunctionsInstance(), name)(data);
    return result.data;
  } catch (error) {
    throw new OnboardingFailure(toFailure(error));
  }
}

/** Which space a link is for and whether it still works; records the view. */
export function getInvitation(
  token: string,
  context: 'invite' | 'preview',
): Promise<InviteSummary> {
  return call('getInvitation', { token, context });
}

/** Funnel steps only the browser sees. Never throws: analytics must not block anyone. */
export function trackInvitation(
  token: string,
  event: 'claim_your_space_clicked' | 'claim_started',
) {
  void call('trackInvitation', { token, event }).catch(() => undefined);
}

/**
 * Asks the server to email a one-time link to `email`, which it does only if
 * that is the invited address. Remembers the address in this browser, as an
 * ordinary sign-in link does, so opening the link here asks nothing more.
 */
export async function sendClaimVerification(token: string, email: string): Promise<void> {
  const address = email.trim();
  await call('sendClaimVerification', { token, email: address });
  writePendingSignIn({
    email: address,
    returnTo: `/invite/${token}?step=complete`,
    sentAt: Date.now(),
  });
}

export type ClaimResult = {
  venueId: string;
  alreadyClaimed: boolean;
  welcomeEmail: 'sent' | 'skipped' | 'failed';
};

/** Claims the space for the signed-in, verified account. Safe to retry. */
export function claimSpace(token: string): Promise<ClaimResult> {
  return call('claimSpace', { token });
}

/** Saves an owner's changes; the server checks they own it. */
export function updateListing(
  venueId: string,
  changes: DraftChanges & { photos?: VenueImage[] },
): Promise<{ changed: string[] }> {
  return call('updateListing', { venueId, changes });
}

/**
 * Publishes a venue the host added themselves. The server checks the draft
 * is theirs and complete; calling it again returns the same listing.
 */
export function publishListing(
  venueId: string,
): Promise<{ venueId: string; alreadyPublished: boolean }> {
  return call('publishListing', { venueId });
}

// ——— The Dibs team ——————————————————————————————————————————

export type InvitationSeed = {
  name: string;
  displayType: string;
  neighborhood: string;
  purposeSummary: string;
  description: string;
  address: string;
  capacity: string;
  phone: string;
  email: string;
  website: string;
  eventUses: string[];
  hasReferencePhoto: boolean;
};

export function createInvitation(input: {
  venueId: string;
  email: string;
  seed: InvitationSeed;
  expiresInDays?: number;
}): Promise<{ inviteId: string; token: string }> {
  return call('createInvitation', input);
}

export function revokeInvitation(inviteId: string): Promise<{ revoked: boolean }> {
  return call('revokeInvitation', { inviteId });
}

export function regenerateInvitation(
  inviteId: string,
  email?: string,
): Promise<{ inviteId: string; token: string }> {
  return call('regenerateInvitation', { inviteId, ...(email ? { email } : {}) });
}
