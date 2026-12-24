/**
 * The two onboarding emails: the link that proves an invited owner holds the
 * invited address, and the welcome once their space is claimed. Same look as
 * the sign-in email in sign-in-email.js; pure, so `npm test` covers them.
 */

import { escapeHtml, LOGO_URL, SITE_ORIGIN } from './sign-in-email.js';

/** From src/constants/discovery.ts, as in sign-in-email.js. */
const INK = '#191919';
const MUTED = '#686868';
const LINE = '#e9e9e9';
const CANVAS = '#f8f6f3';
const CORAL = '#ff6256';
const FONT =
  "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

/** The welcome message, word for word, in the portal and in the email. */
export const WELCOME = {
  title: 'Welcome to Dibs!',
  thanks: 'Thanks for joining us.',
  body:
    'Event organisers can now reach out to you to host their events at your space. ' +
    'You can discuss their requirements, negotiate the terms and accept only the events ' +
    'that make sense for you.',
  control: 'You’re always in control.',
  cta: 'Manage my space',
};

export const MY_LISTINGS_PATH = '/hosting/listings';

/**
 * One white card on the warm canvas: logo, heading, paragraphs, one button,
 * then small print. Every string is escaped here, so callers pass plain text.
 */
export function renderCard({ title, preheader, paragraphs, button, fineprint, footer }) {
  const href = escapeHtml(button.href);
  const body = paragraphs
    .map(
      (p) =>
        `<p style="margin:0 0 16px;font-size:16px;line-height:1.55;color:${INK};">${
          p.html ?? escapeHtml(p)
        }</p>`,
    )
    .join('\n            ');

  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(title)}</title>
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
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${escapeHtml(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${CANVAS};">
  <tr>
    <td align="center" style="padding:40px 16px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
        <tr>
          <td class="card" style="background-color:#ffffff;border:1px solid ${LINE};border-radius:16px;padding:40px;font-family:${FONT};color:${INK};">
            <a href="${SITE_ORIGIN}" style="text-decoration:none;">
              <img src="${LOGO_URL}" width="96" height="36" alt="dibs." style="display:block;border:0;outline:none;width:96px;height:auto;margin:0 0 32px;">
            </a>
            <h1 class="heading" style="margin:0 0 12px;font-family:${FONT};font-size:28px;line-height:1.2;font-weight:700;letter-spacing:-0.02em;color:${INK};">${escapeHtml(title)}</h1>
            ${body}
            <table role="presentation" cellpadding="0" cellspacing="0" border="0" class="button" style="margin-top:12px;">
              <tr>
                <td align="center" bgcolor="${CORAL}" style="border-radius:999px;">
                  <a href="${href}" target="_blank" style="display:inline-block;padding:15px 32px;font-family:${FONT};font-size:16px;font-weight:700;line-height:1;color:#ffffff;text-decoration:none;border-radius:999px;">${escapeHtml(button.label)}</a>
                </td>
              </tr>
            </table>
            ${
              fineprint
                ? `<p style="margin:28px 0 0;font-size:14px;line-height:1.55;color:${MUTED};">${escapeHtml(fineprint)}</p>`
                : ''
            }
            <p style="margin:20px 0 0;padding-top:20px;border-top:1px solid ${LINE};font-size:13px;line-height:1.55;color:${MUTED};">Button not working? Paste this into your browser:<br><a href="${href}" style="color:${MUTED};word-break:break-all;">${href}</a></p>
          </td>
        </tr>
        <tr>
          <td style="padding:24px 4px 0;font-family:${FONT};font-size:12px;line-height:1.55;color:${MUTED};">
            ${escapeHtml(footer)}
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`;
}

/**
 * The one-time link that confirms the address and claims the space. Like the
 * sign-in email, the link is the credential: it is escaped, never logged.
 */
export function renderClaimVerificationEmail({ link, email, venueName }) {
  const subject = `Confirm your email to claim ${venueName}`;
  const html = renderCard({
    title: 'Confirm your email',
    preheader: `One tap to claim ${venueName} on Dibs. The link works once and expires soon.`,
    paragraphs: [
      {
        html: `Tap the button below to confirm <strong style="font-weight:600;">${escapeHtml(
          email,
        )}</strong> and claim <strong style="font-weight:600;">${escapeHtml(venueName)}</strong> on Dibs.`,
      },
      'You decide which events you accept, and nothing is booked without your say-so.',
    ],
    button: { href: link, label: 'Confirm and claim' },
    fineprint:
      'This link works once and expires soon. If you weren’t expecting it, you can ignore this email. Never forward it: whoever opens it can claim your space.',
    footer: 'Sent by Dibs because someone asked to claim a space with this address.',
  });

  const text = [
    'Confirm your email',
    '',
    `Open this link to confirm ${email} and claim ${venueName} on Dibs:`,
    '',
    link,
    '',
    'You decide which events you accept, and nothing is booked without your say-so.',
    '',
    'This link works once and expires soon. If you weren’t expecting it, you can',
    'ignore this email. Never forward it: whoever opens it can claim your space.',
    '',
    '— Dibs, godibz.com',
  ].join('\n');

  return { subject, html, text };
}

/** The welcome, the same words as the portal, with a link to My Listings. */
export function renderWelcomeEmail({ origin = SITE_ORIGIN } = {}) {
  const href = `${origin}${MY_LISTINGS_PATH}`;
  const html = renderCard({
    title: WELCOME.title,
    preheader: `${WELCOME.thanks} ${WELCOME.control}`,
    paragraphs: [
      WELCOME.thanks,
      WELCOME.body,
      { html: `<strong style="font-weight:600;">${escapeHtml(WELCOME.control)}</strong>` },
    ],
    button: { href, label: WELCOME.cta },
    footer: 'Sent by Dibs because you claimed a space on Dibs.',
  });
  const text = [
    WELCOME.title,
    '',
    WELCOME.thanks,
    '',
    WELCOME.body,
    '',
    WELCOME.control,
    '',
    `${WELCOME.cta}: ${href}`,
    '',
    '— Dibs, godibz.com',
  ].join('\n');
  return { subject: WELCOME.title, html, text };
}
