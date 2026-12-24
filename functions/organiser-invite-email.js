/**
 * The organiser invitation email: what a Dibs co-founder sends an event
 * organiser to invite them to the Philadelphia pilot. Pure — no Firebase, no
 * network, no clock — so the function that sends it and the admin portal's
 * live preview render the very same email, and `npm test` covers it.
 *
 * Unlike a venue invitation there is nothing to claim, so every email carries
 * the same public link, /invite/organiser, and no token. It shares the venue
 * invitation's senders, limits, checks and signature (invite-email.js); what
 * differs is the copy and one button, [Discover Dibs], in place of the link
 * written out.
 *
 * Everything the team types is plain text and escaped here. In the body,
 * [Discover Dibs] stands for the button, [First Name] for the recipient's first
 * name and [Sender Name] for the sender's. If the button placeholder is
 * removed, the button still goes after the last paragraph, so no invitation is
 * ever sent without the link.
 */

import { DIBS_MAILING_ADDRESS, SENDER_TITLE } from './invite-email.js';
import { escapeHtml, LOGO_URL, SITE_ORIGIN } from './sign-in-email.js';

/** From src/constants/discovery.ts, as in sign-in-email.js. */
const INK = '#191919';
const MUTED = '#686868';
const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

/** The one address every organiser invitation points at. */
export const ORGANISER_INVITE_URL = `${SITE_ORIGIN}/invite/organiser`;

/** What the body may say in place of the button and the two names. */
export const BUTTON_PLACEHOLDER = '[Discover Dibs]';
export const FIRST_NAME_PLACEHOLDER = '[First Name]';
export const SENDER_PLACEHOLDER = '[Sender Name]';
export const BUTTON_LABEL = 'Discover Dibs';

export const DEFAULT_ORGANISER_SUBJECT = 'Let’s find a space for your next event';

/** The body the composer starts from. Blank lines separate paragraphs. */
export function defaultOrganiserBody() {
  return [
    `We’re building Dibs to make finding a venue for your events easier.`,
    `Instead of spending hours searching for spaces, negotiating and following up, Dibs helps you connect with venue owners who are interested in hosting events like yours.`,
    `We’re inviting a small group of event organisers in Philadelphia to join our pilot, and we’d love to have you on board.`,
    BUTTON_PLACEHOLDER,
    `It’s completely free to join.`,
  ].join('\n\n');
}

/** The first word of the name the team typed: "Sam Lee" is greeted as Sam. */
export function firstName(recipientName) {
  return typeof recipientName === 'string' ? (recipientName.trim().split(/\s+/)[0] ?? '') : '';
}

function greeting(recipientName) {
  const first = firstName(recipientName);
  return first ? `Hi ${first},` : 'Hi there,';
}

function paragraphs(body) {
  return body
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

const BUTTON_TOKEN = /\[discover dibs\]/gi;
const HAS_BUTTON = /\[discover dibs\]/i;
const FIRST_TOKEN = /\[first name\]/gi;
const SENDER_TOKEN = /\[sender name\]/gi;

/**
 * The email itself. The link is always ORGANISER_INVITE_URL; it is a
 * parameter only so a test can see it go where it is told.
 */
export function renderOrganiserInvitationEmail({
  link = ORGANISER_INVITE_URL,
  senderName = '',
  recipientName = '',
  subject,
  body,
}) {
  const sender = senderName || 'The Dibs team';
  const first = firstName(recipientName);
  const filled = body
    .replace(FIRST_TOKEN, () => first || 'there')
    .replace(SENDER_TOKEN, () => senderName || SENDER_PLACEHOLDER);
  const parts = paragraphs(filled);
  // A paragraph that is only the placeholder becomes the button; anywhere
  // else in a sentence, the placeholder becomes a plain link.
  if (!parts.some((part) => HAS_BUTTON.test(part))) parts.push(BUTTON_PLACEHOLDER);
  const isButton = (part) => part.replace(BUTTON_TOKEN, '').trim() === '';

  const href = escapeHtml(link);
  const button = `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 24px;"><tr><td style="border-radius:9px;background-color:${INK};"><a href="${href}" style="display:inline-block;padding:13px 24px;font-family:${FONT};font-size:15px;font-weight:600;line-height:1;color:#ffffff;text-decoration:none;border-radius:9px;">${escapeHtml(BUTTON_LABEL)}</a></td></tr></table>`;
  const inline = `<a href="${href}" style="color:#1a56c4;text-decoration:underline;">${escapeHtml(BUTTON_LABEL)}</a>`;
  const p = (inner, extra = '') => `<p style="margin:0 0 16px;${extra}">${inner}</p>`;
  const bodyHtml = parts
    .map((part) =>
      isButton(part)
        ? button
        : p(
            part
              .split(BUTTON_TOKEN)
              .map((piece) => escapeHtml(piece).replace(/\n/g, '<br>'))
              .join(inline),
          ),
    )
    .join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#ffffff;">
<div style="max-width:600px;padding:24px 20px;font-family:${FONT};font-size:15px;line-height:1.6;color:${INK};-webkit-text-size-adjust:100%;">
${p(escapeHtml(greeting(recipientName)))}
${bodyHtml}
${p(`Best,<br>${escapeHtml(sender)}<br>${escapeHtml(SENDER_TITLE)}`, 'margin-bottom:12px;')}
<a href="${SITE_ORIGIN}"><img src="${LOGO_URL}" width="56" alt="Dibs" style="display:block;width:56px;height:auto;border:0;"></a>
${DIBS_MAILING_ADDRESS ? `<p style="margin:32px 0 0;font-size:12px;line-height:1.5;color:${MUTED};">Dibs · ${escapeHtml(DIBS_MAILING_ADDRESS)}</p>
` : ''}</div>
</body>
</html>`;

  const text = [
    greeting(recipientName),
    '',
    ...parts.flatMap((part) => [
      isButton(part) ? `${BUTTON_LABEL}: ${link}` : part.replace(BUTTON_TOKEN, () => link),
      '',
    ]),
    'Best,',
    sender,
    SENDER_TITLE,
    ...(DIBS_MAILING_ADDRESS ? ['', '--', `Dibs · ${DIBS_MAILING_ADDRESS}`] : []),
  ].join('\n');

  return { subject, html, text };
}
