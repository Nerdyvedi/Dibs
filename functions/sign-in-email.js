/**
 * The pure half of the branded sign-in email: which continue URLs we will put
 * in a link, how the link Firebase generates is pointed straight at our own
 * page, and the email itself. No Firebase, no network and no clock here, so
 * all of it is tested by `npm test` at the repository root.
 *
 * The sending half — rate limits, the Admin SDK and Resend — is in index.js.
 */

/** The live site. Links built anywhere else fall back to this origin. */
export const SITE_ORIGIN = 'https://godibz.com';

/**
 * Hosted beside the site, in public/email, so email clients can fetch it. The
 * PNG has a white ground, so it sits inside the white card, not on the canvas.
 */
export const LOGO_URL = `${SITE_ORIGIN}/email/dibs-wordmark.png`;

export const SUBJECT = 'Sign in to Dibs';

/**
 * The internal admin portal. Unlinked from the site; signing in there is the
 * same passwordless email link, and what it may do is decided by the admin
 * allowlist on the server, not by which address it is served from.
 */
export const ADMIN_ORIGIN = 'https://admin.godibz.com';

/**
 * Origins a sign-in link may return to. Firebase checks the continue URL
 * against Authorized domains as well; this is the first fence, not the only
 * one, and it means a request can never ask us to mail a link to somewhere
 * else.
 */
const ALLOWED_ORIGINS = new Set([
  ADMIN_ORIGIN,
  'https://godibz.com',
  'https://www.godibz.com',
  'https://thespacefix.com',
  'https://dibs-80a24.web.app',
  'https://dibs-80a24.firebaseapp.com',
]);

/** Pull-request previews: dibs-80a24--pr12-abc123.web.app. */
const PREVIEW_ORIGIN = /^https:\/\/dibs-80a24--[a-z0-9-]{1,60}\.web\.app$/;
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/;

export function isAllowedOrigin(origin) {
  return ALLOWED_ORIGINS.has(origin) || PREVIEW_ORIGIN.test(origin) || LOCAL_ORIGIN.test(origin);
}

/** Same checks as safeReturnPath in src/lib/sign-in-link.ts; keep in step. */
export function safeReturnPath(raw) {
  if (typeof raw !== 'string') return '/';
  const path = raw.trim();
  if (!path.startsWith('/')) return '/';
  if (path.startsWith('//') || path.startsWith('/\\')) return '/';
  if (/[\u0000-\u001f\\]/.test(path)) return '/';
  if (path === '/auth/finish' || path.startsWith('/auth/finish?')) return '/';
  if (path.length > 512) return '/';
  return path;
}

/** Same as safeVenueId in src/lib/sign-in-link.ts. */
export function safeVenueId(raw) {
  if (typeof raw !== 'string') return undefined;
  return /^[a-z0-9][a-z0-9-]{0,79}$/.test(raw) ? raw : undefined;
}

/** Same as isPlausibleEmail in src/lib/sign-in-link.ts. */
export function normaliseEmail(raw) {
  if (typeof raw !== 'string') return null;
  const email = raw.trim();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email;
}

/**
 * Rebuilds the continue URL the client sent from parts we have checked, so
 * nothing the client wrote reaches the email unexamined. Null when the origin
 * or path is not ours.
 */
export function sanitiseContinueUrl(raw) {
  if (typeof raw !== 'string' || raw.length > 2048) return null;
  let url;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (!isAllowedOrigin(url.origin) || url.pathname !== '/auth/finish') return null;

  const clean = new URL('/auth/finish', url.origin);
  clean.searchParams.set('returnTo', safeReturnPath(url.searchParams.get('returnTo')));
  const save = safeVenueId(url.searchParams.get('save') ?? undefined);
  if (save) clean.searchParams.set('save', save);
  return clean.toString();
}

/**
 * Firebase generates a link to its own action handler on
 * <project>.firebaseapp.com, which then redirects to our continue URL with the
 * one-time code attached. We attach the code ourselves and link to our page
 * directly — what Firebase calls a custom action handler — so the address in
 * the email is godibz.com rather than the internal project name, and there is
 * one hop fewer.
 *
 * /auth/finish already accepts exactly this shape: isSignInWithEmailLink looks
 * for mode=signIn and an oobCode, and readIntentFromUrl reads returnTo from
 * the top level. Anything unexpected returns Firebase's link unchanged.
 */
export function directSignInLink(generated, continueUrl) {
  let source;
  let target;
  try {
    source = new URL(generated);
    target = new URL(continueUrl);
  } catch {
    return generated;
  }
  const params = source.searchParams;
  if (params.get('mode') !== 'signIn' || !params.get('oobCode')) return generated;

  for (const key of ['apiKey', 'oobCode', 'mode', 'lang', 'tenantId']) {
    const value = params.get(key);
    if (value) target.searchParams.set(key, value);
  }
  return target.toString();
}

/** Escapes text for HTML element content and quoted attribute values. */
export function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** From src/constants/discovery.ts. */
const INK = '#191919';
const MUTED = '#686868';
const LINE = '#e9e9e9';
const CANVAS = '#f8f6f3';
const CORAL = '#ff6256';
const FONT =
  "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

/**
 * The sign-in email, as HTML and plain text. Table layout and inline styles
 * because that is what Outlook and Gmail render reliably; one fluid 560px
 * column so it reads the same on a phone. The link and the address are the
 * only inputs and both are escaped.
 */
export function renderSignInEmail({ link, email }) {
  const href = escapeHtml(link);
  const to = escapeHtml(email);
  const preheader = 'Your link to sign in to Dibs. It works once and expires soon.';

  const html = `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${SUBJECT}</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap" rel="stylesheet">
<style>
  body { margin: 0; padding: 0; width: 100% !important; -webkit-text-size-adjust: 100%; }
  a { color: ${INK}; }
  @media only screen and (max-width: 600px) {
    .card { padding: 32px 24px !important; }
    .button a { display: block !important; }
    .heading { font-size: 24px !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background-color:${CANVAS};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${preheader}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${CANVAS};">
  <tr>
    <td align="center" style="padding:40px 16px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
        <tr>
          <td class="card" style="background-color:#ffffff;border:1px solid ${LINE};border-radius:16px;padding:40px;font-family:${FONT};color:${INK};">
            <a href="${SITE_ORIGIN}" style="text-decoration:none;">
              <img src="${LOGO_URL}" width="96" height="36" alt="dibs." style="display:block;border:0;outline:none;width:96px;height:auto;margin:0 0 32px;">
            </a>
            <h1 class="heading" style="margin:0 0 12px;font-family:${FONT};font-size:28px;line-height:1.2;font-weight:700;letter-spacing:-0.02em;color:${INK};">Sign in to Dibs</h1>
            <p style="margin:0 0 28px;font-size:16px;line-height:1.55;color:${INK};">Tap the button below to sign in as <strong style="font-weight:600;">${to}</strong>. No password needed.</p>
            <table role="presentation" cellpadding="0" cellspacing="0" border="0" class="button">
              <tr>
                <td align="center" bgcolor="${CORAL}" style="border-radius:999px;">
                  <a href="${href}" target="_blank" style="display:inline-block;padding:15px 32px;font-family:${FONT};font-size:16px;font-weight:700;line-height:1;color:#ffffff;text-decoration:none;border-radius:999px;">Sign in to Dibs</a>
                </td>
              </tr>
            </table>
            <p style="margin:28px 0 0;font-size:14px;line-height:1.55;color:${MUTED};">This link signs you in once and expires soon. If you didn’t ask to sign in, you can ignore this email: nobody can get into your account without it. Never forward it.</p>
            <p style="margin:20px 0 0;padding-top:20px;border-top:1px solid ${LINE};font-size:13px;line-height:1.55;color:${MUTED};">Button not working? Paste this into your browser:<br><a href="${href}" style="color:${MUTED};word-break:break-all;">${href}</a></p>
          </td>
        </tr>
        <tr>
          <td style="padding:24px 4px 0;font-family:${FONT};font-size:12px;line-height:1.55;color:${MUTED};">
            Sent by <a href="${SITE_ORIGIN}" style="color:${MUTED};">Dibs</a> because someone asked to sign in with this address.
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`;

  const text = [
    'Sign in to Dibs',
    '',
    `Open this link to sign in as ${email}. No password needed.`,
    '',
    link,
    '',
    'This link signs you in once and expires soon. If you didn’t ask to sign in,',
    'you can ignore this email: nobody can get into your account without it.',
    'Never forward it.',
    '',
    '— Dibs, godibz.com',
  ].join('\n');

  return { subject: SUBJECT, html, text };
}

/**
 * Sliding-window limits. Per address so nobody can flood one inbox, per
 * client IP so nobody can spray many inboxes from one place.
 */
export const LIMITS = {
  email: { windowSeconds: 60 * 60, max: 5, minGapSeconds: 30 },
  ip: { windowSeconds: 60 * 60, max: 20, minGapSeconds: 0 },
};

/**
 * Given the send times already recorded for a key (ms), decides whether
 * another send is allowed now and returns the times to store. Times outside
 * the window are dropped, so the stored list never grows past `max`.
 */
export function checkRateLimit(previous, now, limit) {
  const since = now - limit.windowSeconds * 1000;
  const recent = (Array.isArray(previous) ? previous : [])
    .filter((t) => typeof t === 'number' && t > since && t <= now)
    .sort((a, b) => a - b);

  const last = recent[recent.length - 1];
  if (recent.length >= limit.max) return { allowed: false, times: recent };
  if (last !== undefined && now - last < limit.minGapSeconds * 1000) {
    return { allowed: false, times: recent };
  }
  return { allowed: true, times: [...recent, now] };
}
