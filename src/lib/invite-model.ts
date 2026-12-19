/**
 * The pure half of the invitation flow: links, and turning the functions'
 * refusals into something a page can act on. No Firebase here; the calls
 * themselves are in onboarding.ts.
 */

/** What the invitation page learns about a link. Mirrors describeInvitation. */
export type InviteState = 'pending' | 'redeemed' | 'revoked' | 'expired' | 'invalid';

export type InviteSummary = {
  state: InviteState;
  inviteId?: string;
  venueId?: string;
  venueName?: string;
  emailHint?: string;
  redeemedByYou?: boolean;
};

/** Why a function said no; see REASON_CODES in functions/index.js. */
export type FailureReason =
  | 'invalid'
  | 'revoked'
  | 'expired'
  | 'claimed'
  | 'already-invited'
  | 'wrong-email'
  | 'unverified'
  | 'notOwner'
  | 'noListing'
  | 'invalid-input'
  | 'unauthenticated'
  | 'forbidden'
  | 'rate-limited'
  | 'unavailable'
  | 'unknown';

export type Failure = {
  reason: FailureReason;
  message: string;
  fieldErrors?: Record<string, string>;
};

/** Tokens are 43 URL-safe characters; anything else is not worth asking about. */
export function isInviteToken(raw: unknown): raw is string {
  return typeof raw === 'string' && /^[A-Za-z0-9_-]{32,64}$/.test(raw);
}

export function invitePath(token: string): string {
  return `/invite/${token}`;
}

export function invitationLink(origin: string, token: string): string {
  return `${origin.replace(/\/$/, '')}${invitePath(token)}`;
}

/** The space's own listing page, carrying the invitation with it. */
export function previewPath(venueId: string, token: string): string {
  return `/?venue=${encodeURIComponent(venueId)}&invite=${encodeURIComponent(token)}`;
}

/** Where the verification link returns to, to finish the claim. */
export function completePath(token: string): string {
  return `${invitePath(token)}?step=complete`;
}

const FALLBACK = 'Something went wrong. Try again in a moment.';

/**
 * A callable's error as a Failure. The functions write their messages to be
 * shown as they are and put the reason in `details`; transport failures have
 * neither, so they get messages of their own.
 */
export function toFailure(error: unknown): Failure {
  const record = (error && typeof error === 'object' ? error : {}) as {
    code?: unknown;
    message?: unknown;
    details?: unknown;
  };
  const code = typeof record.code === 'string' ? record.code : '';
  const details = (record.details && typeof record.details === 'object' ? record.details : {}) as {
    reason?: unknown;
    fieldErrors?: unknown;
  };
  // The Functions SDK appends the HTTP status — "… [403]" — to every message.
  const raw = typeof record.message === 'string' ? record.message.replace(/\s*\[\d+\]$/, '') : '';
  const message = raw || FALLBACK;

  if (typeof details.reason === 'string') {
    return {
      reason: details.reason as FailureReason,
      message,
      ...(details.fieldErrors && typeof details.fieldErrors === 'object'
        ? { fieldErrors: details.fieldErrors as Record<string, string> }
        : {}),
    };
  }
  if (code === 'functions/resource-exhausted') return { reason: 'rate-limited', message };
  if (code === 'functions/unavailable' || code === 'functions/deadline-exceeded') {
    return {
      reason: 'unavailable',
      message:
        code === 'functions/unavailable' && message !== 'unavailable'
          ? message
          : 'Couldn’t connect. Check your connection and try again.',
    };
  }
  if (code === 'functions/unauthenticated') {
    return {
      reason: 'unauthenticated',
      message: 'Your session has ended. Verify your email again.',
    };
  }
  // With no reason, the SDK's message is just the code — "internal",
  // "not-found" — which is what a dropped connection, a blocked request or
  // a function that isn't reachable all look like. Never show that.
  if (code.startsWith('functions/') && /^[a-z-]+$/.test(message)) {
    return {
      reason: 'unavailable',
      message: 'We couldn’t reach Dibs just now. Check your connection and try again.',
    };
  }
  return { reason: 'unknown', message };
}

/** What the invitation page says for a link that no longer works. */
export function deadInviteCopy(state: InviteState): { title: string; body: string } | null {
  switch (state) {
    case 'invalid':
      return {
        title: 'This invitation link isn’t valid',
        body: 'Check that you opened the whole link from your invitation email. If it still doesn’t work, reply to that email and we’ll send a new one.',
      };
    case 'revoked':
      return {
        title: 'This invitation has been withdrawn',
        body: 'It may have been replaced by a newer link. Check your inbox for a more recent invitation, or reply to the email and we’ll help.',
      };
    case 'expired':
      return {
        title: 'This invitation has expired',
        body: 'Invitations work for a limited time. Reply to your invitation email and we’ll send you a fresh link.',
      };
    case 'redeemed':
      return {
        title: 'This space has already been claimed',
        body: 'If you claimed it, sign in with the email address you used to manage it. If you didn’t, reply to your invitation email and we’ll look into it.',
      };
    default:
      return null;
  }
}
