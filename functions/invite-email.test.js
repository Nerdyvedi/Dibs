/** The invitation email the portal composes and the function sends. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  checkInviteMessage,
  defaultInviteBody,
  defaultInviteSubject,
  INVITE_CTA,
  INVITE_LIMITS,
  renderInvitationEmail,
} from './invite-email.js';

const LINK = 'https://godibz.com/invite/abc123';

describe('the invitation email', () => {
  it('starts from the venue', () => {
    assert.equal(defaultInviteSubject('The Loft'), 'An invitation for The Loft — Dibs');
    const body = defaultInviteBody({
      venueName: 'The Loft',
      neighborhood: 'Shoreditch',
      eventUses: ['Supper clubs', 'Workshops', 'Launches'],
    });
    assert.match(body, /The Loft/);
    assert.match(body, /in Shoreditch/);
    assert.match(body, /for supper clubs, workshops and launches/);
    assert.match(defaultInviteBody({ venueName: 'The Loft' }), /great space for events\./);
  });

  it('escapes everything the team types and keeps the link and promises', () => {
    const { html, text } = renderInvitationEmail({
      link: LINK,
      venueName: 'Bar <script>',
      recipientName: 'Sam & Jo',
      subject: 'Hi <b>',
      body: 'First line\nsecond line\n\n<img src=x onerror=alert(1)>',
    });
    assert.doesNotMatch(html, /<script>|<img src=x/);
    assert.match(html, /Bar &lt;script&gt;/);
    assert.match(html, /Hi Sam &amp; Jo,/);
    assert.match(html, /First line<br>second line/);
    assert.match(html, new RegExp(`href="${LINK}"`));
    assert.match(html, /Explore Dibs &amp; claim your space/);
    assert.match(html, /Free during the pilot/);
    assert.match(html, /Your space, your terms/);
    assert.match(text, new RegExp(`${INVITE_CTA}:\\n${LINK}`));
  });

  it('greets nobody in particular without a name', () => {
    const { html } = renderInvitationEmail({ link: LINK, venueName: 'V', subject: 's', body: 'b' });
    assert.match(html, />Hello,</);
  });

  it('checks what the team typed', () => {
    const ok = checkInviteMessage({ recipientName: '  Sam  ', subject: 'Line\none', body: ' Hi \r\n' });
    assert.deepEqual(ok, { value: { recipientName: 'Sam', subject: 'Line one', body: 'Hi' }, errors: {} });
    const bad = checkInviteMessage({
      recipientName: 'x'.repeat(INVITE_LIMITS.name + 1),
      subject: ' ',
      body: 'x'.repeat(INVITE_LIMITS.body + 5),
    });
    assert.deepEqual(Object.keys(bad.errors).sort(), ['body', 'recipientName', 'subject']);
  });
});
