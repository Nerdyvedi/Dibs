/** The invitation email the portal composes and the function sends. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  checkInviteMessage,
  defaultInviteBody,
  defaultInviteSubject,
  gmailDraftUrl,
  INVITE_LIMITS,
  inviteFromHeader,
  CLOSING_LINE,
  renderInvitationEmail,
} from './invite-email.js';

const LINK = 'https://godibz.com/invite/abc123';

describe('the invitation email', () => {
  it('starts from the venue', () => {
    assert.equal(defaultInviteSubject('The Loft'), 'An invitation for The Loft');
    const body = defaultInviteBody({ venueName: 'The Loft' });
    assert.match(body, /We’d love to help The Loft connect/);
    assert.match(body, /I’m \[your name\], a co-founder of Dibs/);
    assert.match(body, /\n\n\[invitation link\]\n\n/);
  });

  it('reads as a personal note: the link written out, signed by the sender', () => {
    const { html, text } = renderInvitationEmail({
      link: LINK,
      venueName: 'The Loft',
      senderName: 'Emma',
      recipientName: 'Sam',
      subject: defaultInviteSubject('The Loft'),
      body: defaultInviteBody({ venueName: 'The Loft' }),
    });
    assert.match(html, new RegExp(`<a href="${LINK}"[^>]*>${LINK}</a>`));
    assert.doesNotMatch(html, /<h1|<table|<style|border-radius/);
    assert.match(html, /I’m Emma, a co-founder/);
    assert.match(html, /Best,<br>Emma<br>Co-founder, Dibs/);
    assert.match(html, /dibs-wordmark\.png/);
    assert.match(text, /^Hi Sam,\n\nI’m Emma/);
    assert.match(text, new RegExp(`review your listing here:\\n\\n${LINK}\\n\\n`));
    assert.match(text, /Best,\nEmma\nCo-founder, Dibs/);
    assert.match(text, new RegExp(`${CLOSING_LINE}\\n\\nBest,`));
    assert.ok(html.includes(`${CLOSING_LINE}</p>`));
    assert.doesNotMatch(text, /--/);
    assert.ok(!text.includes('[invitation link]'));
  });

  it('never sends without the link', () => {
    const { html, text } = renderInvitationEmail({ link: LINK, venueName: 'V', subject: 's', body: 'Just this.' });
    assert.match(html, new RegExp(`href="${LINK}"`));
    assert.match(text, new RegExp(`Just this.\\n\\n${LINK}`));
  });

  it('escapes everything the team types', () => {
    const { html } = renderInvitationEmail({
      link: LINK,
      venueName: 'Bar <script>',
      senderName: 'A <b>',
      recipientName: 'Sam & Jo',
      subject: 'Hi <b>',
      body: 'First line\nsecond line\n\n<img src=x onerror=alert(1)>',
    });
    assert.doesNotMatch(html, /<script>|<img src=x|A <b>/);
    assert.match(html, /Hi Sam &amp; Jo,/);
    assert.match(html, /First line<br>second line/);
  });

  it('greets nobody in particular without a name', () => {
    const { html } = renderInvitationEmail({ link: LINK, venueName: 'V', subject: 's', body: 'b' });
    assert.match(html, />Hello,</);
  });

  it('opens as a Gmail draft with the letter as written', () => {
    const { subject, text } = renderInvitationEmail({
      link: LINK,
      venueName: 'Bar & Grill',
      senderName: 'Vedanta',
      subject: defaultInviteSubject('Bar & Grill'),
      body: defaultInviteBody({ venueName: 'Bar & Grill' }),
    });
    const url = new URL(gmailDraftUrl({ to: 'owner+x@venue.com', subject, body: text, from: 'vedantaj@godibz.com' }));
    assert.equal(url.searchParams.get('authuser'), 'vedantaj@godibz.com');
    assert.equal(url.origin + url.pathname, 'https://mail.google.com/mail/');
    assert.equal(url.searchParams.get('view'), 'cm');
    assert.equal(url.searchParams.get('to'), 'owner+x@venue.com');
    assert.equal(url.searchParams.get('su'), 'An invitation for Bar & Grill');
    assert.equal(url.searchParams.get('body'), text);
    assert.ok(text.includes(LINK));
  });

  it('puts the sender’s name on the verified address', () => {
    assert.equal(inviteFromHeader('Alex', 'Dibs <noreply@godibz.com>'), '"Alex from Dibs" <noreply@godibz.com>');
    assert.equal(inviteFromHeader('A"<x>', 'noreply@godibz.com'), '"Ax from Dibs" <noreply@godibz.com>');
  });

  it('checks what the team typed', () => {
    const ok = checkInviteMessage({
      senderName: ' Emma ',
      recipientName: '  Sam  ',
      subject: 'Line\none',
      body: ' Hi \r\n',
    });
    assert.deepEqual(ok, {
      value: { senderName: 'Emma', recipientName: 'Sam', subject: 'Line one', body: 'Hi' },
      errors: {},
    });
    const bad = checkInviteMessage({
      recipientName: 'x'.repeat(INVITE_LIMITS.name + 1),
      subject: ' ',
      body: 'x'.repeat(INVITE_LIMITS.body + 5),
    });
    assert.deepEqual(Object.keys(bad.errors).sort(), ['body', 'recipientName', 'senderName', 'subject']);
    assert.ok(checkInviteMessage({ senderName: 'Vedanta', subject: 's', body: 'b' }).errors.senderName === undefined);
    assert.ok(checkInviteMessage({ senderName: 'Mallory', subject: 's', body: 'b' }).errors.senderName);
  });
});
