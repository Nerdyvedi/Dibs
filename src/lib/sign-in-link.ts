/**
 * Pure helpers for passwordless email sign-in: where to send someone back to,
 * what they were doing when they were asked to sign in, and how to show who
 * is signed in. No Firebase and no browser APIs here, so all of it is tested
 * with `npm test`.
 */

/** What a sign-in link resumes once it has been opened. */
export type SignInIntent = {
  /** A same-site path to return to, e.g. "/?venue=two-locals". */
  returnTo: string;
  /** A venue to save to favourites after sign-in. */
  save?: string;
};

/** The last link we sent from this browser. */
export type PendingSignIn = SignInIntent & {
  email: string;
  sentAt: number;
};

const FALLBACK = '/';

/**
 * Only a path on this site. Anything else — another origin, a protocol-
 * relative "//host", a backslash trick, a javascript: URL — falls back to the
 * homepage, so a sign-in link can never be used to send someone elsewhere.
 */
export function safeReturnPath(raw: unknown): string {
  if (typeof raw !== 'string') return FALLBACK;
  const path = raw.trim();
  if (!path.startsWith('/')) return FALLBACK;
  if (path.startsWith('//') || path.startsWith('/\\')) return FALLBACK;
  // Control characters and backslashes have no business in a path of ours.
  if (/[\u0000-\u001f\\]/.test(path)) return FALLBACK;
  // The finishing page itself would loop.
  if (path === '/auth/finish' || path.startsWith('/auth/finish?')) return FALLBACK;
  if (path.length > 512) return FALLBACK;
  return path;
}

/** Venue ids are slugs; anything else is ignored rather than written. */
export function safeVenueId(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  return /^[a-z0-9][a-z0-9-]{0,79}$/.test(raw) ? raw : undefined;
}

/** A sanity check before asking Firebase; Firebase has the final say. */
export function isPlausibleEmail(raw: string): boolean {
  const email = raw.trim();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/**
 * The URL the emailed link lands on. The intent travels in it as well as in
 * this browser's storage, so a link opened on another device still knows
 * where to go and what to save.
 */
export function buildContinueUrl(origin: string, intent: SignInIntent): string {
  const url = new URL('/auth/finish', origin);
  url.searchParams.set('returnTo', safeReturnPath(intent.returnTo));
  const save = safeVenueId(intent.save);
  if (save) url.searchParams.set('save', save);
  return url.toString();
}

/**
 * Reads the intent back from the URL a link opened. Firebase may hand our
 * continue URL back as-is or nested in its own `continueUrl` parameter, so
 * both are checked.
 */
export function readIntentFromUrl(href: string): SignInIntent {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return { returnTo: FALLBACK };
  }

  let params = url.searchParams;
  if (!params.has('returnTo')) {
    const nested = params.get('continueUrl');
    if (nested) {
      try {
        params = new URL(nested).searchParams;
      } catch {
        // Not a URL; fall through with the outer params.
      }
    }
  }

  const save = safeVenueId(params.get('save') ?? undefined);
  return { returnTo: safeReturnPath(params.get('returnTo')), ...(save ? { save } : {}) };
}

/** Storage holds a string anyone could have edited; trust none of it. */
export function parsePendingSignIn(raw: string | null): PendingSignIn | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object') return null;
    const record = value as Record<string, unknown>;
    if (typeof record.email !== 'string' || !isPlausibleEmail(record.email)) return null;
    const save = safeVenueId(record.save);
    return {
      email: record.email.trim(),
      returnTo: safeReturnPath(record.returnTo),
      sentAt: typeof record.sentAt === 'number' ? record.sentAt : 0,
      ...(save ? { save } : {}),
    };
  } catch {
    return null;
  }
}

/** Seconds until another link may be sent, never negative. */
export function resendWait(sentAt: number, now: number, cooldownSeconds = 30): number {
  return Math.max(0, Math.ceil((sentAt + cooldownSeconds * 1000 - now) / 1000));
}

/** The name to show for an account: its name, else its email. */
export function accountName(account: { displayName?: string | null; email?: string | null }): string {
  const name = account.displayName?.trim();
  if (name) return name;
  const email = account.email?.trim();
  return email || 'Your account';
}

/** One or two letters for an avatar without a photo. */
export function accountInitials(account: {
  displayName?: string | null;
  email?: string | null;
}): string {
  const name = account.displayName?.trim();
  if (name) {
    const words = name.split(/\s+/).filter(Boolean);
    const letters = words.length > 1 ? words[0][0] + words[words.length - 1][0] : words[0][0];
    return letters.toUpperCase();
  }
  const email = account.email?.trim();
  return email ? email[0].toUpperCase() : '?';
}
