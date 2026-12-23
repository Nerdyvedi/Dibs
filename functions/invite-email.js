/**
 * The invitation email: what a Dibs co-founder sends a venue owner to invite
 * them to claim their space. Pure — no Firebase, no network, no clock — so the
 * function that sends it and the admin portal's live preview render the very
 * same email, and `npm test` covers it.
 *
 * It is written to read like a personal note, not a newsletter: plain
 * paragraphs, the link written out in full, a closing line that tells the
 * owner how to say no, and a short signature with a small logo. No headline, banner, cards or button — mail
 * providers file those under promotions, and owners skim past them.
 *
 * The team picks which co-founder signs it, and edits the greeting name,
 * subject and body before sending.
 * Everything they type is plain text and escaped here. In the body,
 * [invitation link] stands for the venue's link and [your name] for the
 * sender's; if the link placeholder is removed, the link still goes after the
 * last paragraph, so no invitation is ever sent without it.
 */

import { escapeHtml, LOGO_URL, SITE_ORIGIN } from './sign-in-email.js';

/** From src/constants/discovery.ts, as in sign-in-email.js. */
const INK = '#191919';
const MUTED = '#686868';
const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

/**
 * Dibs' postal address, which commercial email must carry (CAN-SPAM). Shown
 * in the footer when set; the composer warns while it is empty.
 */
export const DIBS_MAILING_ADDRESS = '';

/**
 * The co-founders an invitation can come from, and the mailbox each sends
 * from: the Gmail draft opens in it, and replies to a noreply send reach it.
 */
export const INVITE_SENDERS = [
  { name: 'Emma', email: 'emma.s.shleifer@gmail.com' },
  { name: 'Vedanta', email: 'vedantaj@godibz.com' },
];

export function inviteSender(name) {
  return INVITE_SENDERS.find((sender) => sender.name === name) ?? null;
}

export const SENDER_TITLE = 'Co-founder, Dibs';

/** What the body may say in place of the link and the sender's name. */
export const LINK_PLACEHOLDER = '[invitation link]';
export const NAME_PLACEHOLDER = '[your name]';

/** What the team may type, at most. */
export const INVITE_LIMITS = { name: 80, subject: 150, body: 4000 };

export function defaultInviteSubject(venueName) {
  return `An invitation for ${venueName}`;
}

/** The body the composer starts from. Blank lines separate paragraphs. */
export function defaultInviteBody({ venueName } = {}) {
  return [
    `I’m ${NAME_PLACEHOLDER}, a co-founder of Dibs. We’re building a platform to connect Philadelphia’s venues with local event organisers.`,
    `These organisers bring their own communities, whether it’s a book club, a networking group or a creative workshop. ` +
      `We’d love to help ${venueName} connect with them and introduce your space to new customers.`,
    `We’ve prepared a listing for your venue. You can learn more about Dibs and review your listing here:`,
    LINK_PLACEHOLDER,
    `It’s free to join our Philadelphia pilot, and you decide which events to host and on what terms.`,
    `Would love to hear your thoughts!`,
  ].join('\n\n');
}

/**
 * Always the last paragraph, in the sender's voice: the way to opt out of
 * hearing from us again, without an unsubscribe footer.
 */
export const CLOSING_LINE =
  'If now’s not the right time, no worries — just reply and let me know and I won’t follow up.';

function clean(value, limit) {
  return typeof value === 'string' ? value.replace(/\r\n?/g, '\n').trim().slice(0, limit + 1) : '';
}

/** One line, and nothing that could break out of a From header. */
function oneLine(value, limit) {
  return clean(value, limit).replace(/["<>\\]/g, '').replace(/\s+/g, ' ');
}

/**
 * The editable parts, trimmed and checked. Errors are keyed by field, for the
 * composer and for the function's refusal alike.
 */
export function checkInviteMessage({ senderName, recipientName, subject, body } = {}) {
  const value = {
    senderName: oneLine(senderName, INVITE_LIMITS.name),
    recipientName: clean(recipientName, INVITE_LIMITS.name).replace(/\s+/g, ' '),
    // A subject is one line.
    subject: clean(subject, INVITE_LIMITS.subject).replace(/\s+/g, ' '),
    body: clean(body, INVITE_LIMITS.body),
  };
  const errors = {};
  if (!inviteSender(value.senderName)) {
    errors.senderName = `Choose who it’s from: ${INVITE_SENDERS.map((s) => s.name).join(' or ')}.`;
  }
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

/**
 * The From header for a send: the sender's name on Dibs' verified address,
 * so the inbox shows a person rather than a brand.
 */
export function inviteFromHeader(senderName, from) {
  const address = /<([^>]+)>/.exec(from)?.[1] ?? from;
  const name = oneLine(senderName, INVITE_LIMITS.name);
  return name ? `"${name} from Dibs" <${address}>` : from;
}

/**
 * Gmail's compose window with the letter filled in, as plain text. Mail from
 * the co-founder's own mailbox reaches Primary, where the same letter sent
 * through Resend lands in Promotions. `from` asks Gmail for that account,
 * if it is signed in to this browser.
 */
export function gmailDraftUrl({ to, subject, body, from }) {
  const query = [
    ...(from ? [['authuser', from]] : []),
    ['view', 'cm'],
    ['fs', '1'],
    ['to', to],
    ['su', subject],
    ['body', body],
  ]
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join('&');
  return `https://mail.google.com/mail/?${query}`;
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

const LINK_TOKEN = /\[invitation link\]/gi;
const NAME_TOKEN = /\[your name\]/gi;

/**
 * The email itself. `link` is the venue's own invitation page; the preview
 * passes a stand-in, the function the real one.
 */
export function renderInvitationEmail({
  link,
  venueName,
  senderName = '',
  recipientName = '',
  subject,
  body,
}) {
  const sender = senderName || 'The Dibs team';
  const withName = body.replace(NAME_TOKEN, () => senderName || NAME_PLACEHOLDER);
  const parts = paragraphs(withName);
  if (!LINK_TOKEN.test(withName)) parts.push(LINK_PLACEHOLDER);
  LINK_TOKEN.lastIndex = 0;
  parts.push(CLOSING_LINE);

  const anchor = `<a href="${escapeHtml(link)}" style="color:#1a56c4;text-decoration:underline;word-break:break-all;">${escapeHtml(link)}</a>`;
  const p = (inner, extra = '') =>
    `<p style="margin:0 0 16px;${extra}">${inner}</p>`;
  const bodyHtml = parts
    .map((text) =>
      p(
        text
          .split(LINK_TOKEN)
          .map((piece) => escapeHtml(piece).replace(/\n/g, '<br>'))
          .join(anchor),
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
    ...parts.flatMap((part) => [part.replace(LINK_TOKEN, () => link), '']),
    'Best,',
    sender,
    SENDER_TITLE,
    ...(DIBS_MAILING_ADDRESS ? ['', '--', `Dibs · ${DIBS_MAILING_ADDRESS}`] : []),
  ].join('\n');

  return { subject, html, text };
}
