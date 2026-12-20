/**
 * The invitation email: what the Dibs team sends a venue owner to invite them
 * to claim their space. Pure — no Firebase, no network, no clock — so the
 * function that sends it and the admin portal's live preview render the very
 * same HTML, and `npm test` covers it.
 *
 * The team edits the greeting name, subject and body before sending. Everything
 * they type is plain text and escaped here; the layout, the pilot promise and
 * the button are fixed, so every invitation keeps the brand and the link.
 */

import { escapeHtml, LOGO_URL, SITE_ORIGIN } from './sign-in-email.js';

/** From src/constants/discovery.ts, as in sign-in-email.js. */
const INK = '#191919';
const MUTED = '#686868';
const LINE = '#e9e9e9';
const CANVAS = '#f8f6f3';
const CORAL = '#ff6256';
const CORAL_SOFT = '#fff1ef';
const FONT =
  "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

export const INVITE_CTA = 'Explore Dibs & claim your space';

/** What the team may type, at most. */
export const INVITE_LIMITS = { name: 80, subject: 150, body: 4000 };

/** The two promises every invitation makes, whatever the body says. */
export const INVITE_PROMISES = [
  { title: 'Free during the pilot', detail: 'No fees and no commitment to join.' },
  {
    title: 'Your space, your terms',
    detail: 'You choose which events to host, when, and on what terms.',
  },
];

export function defaultInviteSubject(venueName) {
  return `An invitation for ${venueName} — Dibs`;
}

/**
 * The body the composer starts from, written from what Dibs knows of the
 * venue. Blank lines separate paragraphs.
 */
export function defaultInviteBody({ venueName, neighborhood, eventUses } = {}) {
  const where = neighborhood ? ` in ${neighborhood}` : '';
  const uses = (Array.isArray(eventUses) ? eventUses : [])
    .map((use) => String(use).trim().toLowerCase())
    .filter(Boolean)
    .slice(0, 3);
  const kinds = uses.length
    ? ` for ${uses.length > 1 ? `${uses.slice(0, -1).join(', ')} and ${uses.at(-1)}` : uses[0]}`
    : '';
  return [
    `I’m reaching out because ${venueName} stood out to us as a great space for events${where}.`,
    `Dibs helps local event organisers find spaces like yours${kinds}. ` +
      `They browse spaces on Dibs and contact you directly about hosting, so you can ` +
      `fill quieter days and reach new customers who may not have found you otherwise.`,
    `We’ve already put together a listing for ${venueName} from what’s publicly available. ` +
      `Claiming it takes a couple of minutes, and once it’s yours you can update the details and photos.`,
  ].join('\n\n');
}

function clean(value, limit) {
  return typeof value === 'string' ? value.replace(/\r\n?/g, '\n').trim().slice(0, limit + 1) : '';
}

/**
 * The editable parts, trimmed and checked. Errors are keyed by field, for the
 * composer and for the function's refusal alike.
 */
export function checkInviteMessage({ recipientName, subject, body } = {}) {
  const value = {
    recipientName: clean(recipientName, INVITE_LIMITS.name).replace(/\s+/g, ' '),
    // A subject is one line.
    subject: clean(subject, INVITE_LIMITS.subject).replace(/\s+/g, ' '),
    body: clean(body, INVITE_LIMITS.body),
  };
  const errors = {};
  if (value.recipientName.length > INVITE_LIMITS.name) {
    errors.recipientName = `Keep the name under ${INVITE_LIMITS.name} characters.`;
  }
  if (!value.subject) errors.subject = 'Add a subject.';
  else if (value.subject.length > INVITE_LIMITS.subject) {
    errors.subject = `Keep the subject under ${INVITE_LIMITS.subject} characters.`;
  }
  if (!value.body) errors.body = 'Write a message.';
  else if (value.body.length > INVITE_LIMITS.body) {
    errors.body = `Keep the message under ${INVITE_LIMITS.body} characters.`;
  }
  return { value, errors };
}

function paragraphs(body) {
  return body
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

function greeting(recipientName) {
  return recipientName ? `Hi ${recipientName},` : 'Hello,';
}

/**
 * The email itself. `link` is the venue's own invitation page; the preview
 * passes a stand-in, the function the real one.
 */
export function renderInvitationEmail({ link, venueName, recipientName = '', subject, body }) {
  const href = escapeHtml(link);
  const venue = escapeHtml(venueName);
  const heading = `Bring new events to ${venueName}`;
  const preheader = `Local event organisers are looking for spaces like ${venueName}. Free to join during the pilot.`;

  const paragraph = (text) =>
    `<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:${INK};">${escapeHtml(text).replace(/\n/g, '<br>')}</p>`;

  const promises = INVITE_PROMISES.map(
    ({ title, detail }, i) => `<tr>
                  <td valign="top" width="28" style="padding:${i ? '14px' : '0'} 0 0;">
                    <div style="width:20px;height:20px;border-radius:999px;background-color:${CORAL};color:#ffffff;font-family:${FONT};font-size:13px;line-height:20px;font-weight:700;text-align:center;">&#10003;</div>
                  </td>
                  <td valign="top" style="padding:${i ? '14px' : '0'} 0 0;font-family:${FONT};font-size:15px;line-height:1.5;color:${INK};">
                    <strong style="font-weight:700;">${escapeHtml(title)}</strong><br>
                    <span style="color:${MUTED};">${escapeHtml(detail)}</span>
                  </td>
                </tr>`,
  ).join('\n                ');

  const html = `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(subject)}</title>
<style>
  body { margin: 0; padding: 0; width: 100% !important; -webkit-text-size-adjust: 100%; }
  a { color: ${INK}; }
  @media only screen and (max-width: 600px) {
    .outer { padding: 20px 10px !important; }
    .card { padding: 28px 22px !important; }
    .button, .button td { width: 100% !important; }
    .button a { display: block !important; padding: 16px 20px !important; }
    .heading { font-size: 25px !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background-color:${CANVAS};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${escapeHtml(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${CANVAS};">
  <tr>
    <td class="outer" align="center" style="padding:40px 16px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
        <tr>
          <td class="card" style="background-color:#ffffff;border:1px solid ${LINE};border-radius:16px;padding:40px;font-family:${FONT};color:${INK};">
            <a href="${SITE_ORIGIN}" style="text-decoration:none;">
              <img src="${LOGO_URL}" width="96" height="36" alt="dibs." style="display:block;border:0;outline:none;width:96px;height:auto;margin:0 0 32px;">
            </a>
            <p style="margin:0 0 8px;font-size:12px;line-height:1.4;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:${CORAL};">An invitation for ${venue}</p>
            <h1 class="heading" style="margin:0 0 24px;font-family:${FONT};font-size:30px;line-height:1.15;font-weight:700;letter-spacing:-0.02em;color:${INK};">${escapeHtml(heading)}</h1>
            ${paragraph(greeting(recipientName))}
            ${paragraphs(body).map(paragraph).join('\n            ')}
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 28px;background-color:${CORAL_SOFT};border-radius:12px;">
              <tr>
                <td style="padding:20px 22px;">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                ${promises}
                  </table>
                </td>
              </tr>
            </table>
            <table role="presentation" cellpadding="0" cellspacing="0" border="0" class="button">
              <tr>
                <td align="center" bgcolor="${CORAL}" style="border-radius:999px;">
                  <a href="${href}" target="_blank" style="display:inline-block;padding:16px 32px;font-family:${FONT};font-size:16px;font-weight:700;line-height:1;color:#ffffff;text-decoration:none;border-radius:999px;">${escapeHtml(INVITE_CTA)}</a>
                </td>
              </tr>
            </table>
            <p style="margin:28px 0 0;font-size:16px;line-height:1.6;color:${INK};">Warm wishes,<br>The Dibs team</p>
            <p style="margin:24px 0 0;font-size:14px;line-height:1.55;color:${MUTED};">This invitation is just for ${venue}. If it reached the wrong person, you can simply ignore it.</p>
            <p style="margin:20px 0 0;padding-top:20px;border-top:1px solid ${LINE};font-size:13px;line-height:1.55;color:${MUTED};">Button not working? Paste this into your browser:<br><a href="${href}" style="color:${MUTED};word-break:break-all;">${href}</a></p>
          </td>
        </tr>
        <tr>
          <td style="padding:24px 4px 0;font-family:${FONT};font-size:12px;line-height:1.55;color:${MUTED};">
            Sent by <a href="${SITE_ORIGIN}" style="color:${MUTED};">Dibs</a>, connecting local event organisers with spaces to host them.
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`;

  const text = [
    `AN INVITATION FOR ${venueName.toUpperCase()}`,
    '',
    heading,
    '',
    greeting(recipientName),
    '',
    ...paragraphs(body).flatMap((p) => [p, '']),
    ...INVITE_PROMISES.flatMap(({ title, detail }) => [`• ${title}: ${detail}`]),
    '',
    `${INVITE_CTA}:`,
    link,
    '',
    'Warm wishes,',
    'The Dibs team',
    '',
    `This invitation is just for ${venueName}. If it reached the wrong person, you can simply ignore it.`,
    '',
    '— Dibs, godibz.com',
  ].join('\n');

  return { subject, html, text };
}
