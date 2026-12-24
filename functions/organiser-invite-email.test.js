/** The organiser invitation email the portal composes and the function sends. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  BUTTON_PLACEHOLDER,
  DEFAULT_ORGANISER_SUBJECT,
  defaultOrganiserBody,
  firstName,
  ORGANISER_INVITE_URL,
  renderOrganiserInvitationEmail,
} from './organiser-invite-email.js';

const URL = 'https://godibz.com/invite/organiser';

function render(overrides = {}) {
  return renderOrganiserInvitationEmail({
    senderName: 'Emma',
    recipientName: 'Sam Lee',
    subject: DEFAULT_ORGANISER_SUBJECT,
    body: defaultOrganiserBody(),
    ...overrides,
  });
}

describe('the organiser invitation email', () => {
  it('always points at the one public invitation page', () => {
    assert.equal(ORGANISER_INVITE_URL, URL);
    const { html, text } = render();
    assert.match(html, new RegExp(`href="${URL}"`));
    assert.match(text, new RegExp(`Discover Dibs: ${URL}`));
  });

  it('starts from the agreed copy', () => {
    assert.equal(DEFAULT_ORGANISER_SUBJECT, 'Let’s find a space for your next event');
    const body = defaultOrganiserBody();
    assert.match(body, /^We’re building Dibs to make finding a venue/);
    assert.match(body, /small group of event organisers in Philadelphia/);
    assert.match(body, /\n\n\[Discover Dibs\]\n\nIt’s completely free to join\.$/);
  });

  it('greets by first name and signs as the co-founder, with the logo', () => {
    const { html, text } = render();
    assert.match(html, /<p[^>]*>Hi Sam,<\/p>/);
    assert.match(html, /Best,<br>Emma<br>Co-founder, Dibs/);
    assert.match(html, /dibs-wordmark\.png/);
    assert.match(text, /^Hi Sam,\n/);
    assert.match(text, /Best,\nEmma\nCo-founder, Dibs/);
  });

  it('greets without a name when none is given', () => {
    assert.match(render({ recipientName: '  ' }).text, /^Hi there,/);
    assert.equal(firstName(' Ada  Lovelace '), 'Ada');
  });

  it('renders [Discover Dibs] on its own as a button', () => {
    const { html } = render();
    assert.match(html, /<table role="presentation"[\s\S]*>Discover Dibs<\/a><\/td><\/tr><\/table>/);
    assert.doesNotMatch(html, /\[Discover Dibs\]/);
  });

  it('adds the button when the placeholder is removed', () => {
    const { html } = render({ body: 'Just a short note.' });
    assert.match(html, /Just a short note\.<\/p>\n<table role="presentation"/);
  });

  it('fills the name placeholders', () => {
    const { text } = render({ body: 'Hello [First Name], it’s [Sender Name].\n\n[Discover Dibs]' });
    assert.match(text, /Hello Sam, it’s Emma\./);
  });

  it('escapes whatever the team typed', () => {
    const { html } = render({
      recipientName: '<b>Sam</b>',
      subject: '<script>x</script>',
      body: 'A <img src=x onerror=alert(1)> note\n\n' + BUTTON_PLACEHOLDER,
    });
    assert.doesNotMatch(html, /<script>|<img src=x|<b>Sam/);
    assert.match(html, /&lt;img src=x/);
  });
});
