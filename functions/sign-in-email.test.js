import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  checkRateLimit,
  directSignInLink,
  escapeHtml,
  normaliseEmail,
  renderSignInEmail,
  sanitiseContinueUrl,
} from './sign-in-email.js';

describe('sanitiseContinueUrl', () => {
  it('keeps our finishing page on our origins, rebuilt from checked parts', () => {
    assert.equal(
      sanitiseContinueUrl('https://godibz.com/auth/finish?returnTo=%2F%3Fvenue%3Dtwo-locals&save=two-locals'),
      'https://godibz.com/auth/finish?returnTo=%2F%3Fvenue%3Dtwo-locals&save=two-locals',
    );
    assert.equal(
      sanitiseContinueUrl('http://localhost:8081/auth/finish?returnTo=/favourites&extra=1'),
      'http://localhost:8081/auth/finish?returnTo=%2Ffavourites',
    );
    assert.ok(sanitiseContinueUrl('https://dibs-80a24--pr12-abc123.web.app/auth/finish'));
  });

  it('refuses other origins and other paths', () => {
    for (const raw of [
      'https://evil.example/auth/finish',
      'https://godibz.com.evil.example/auth/finish',
      'http://godibz.com/auth/finish',
      'https://godibz.com/elsewhere',
      'javascript:alert(1)',
      'not a url',
      undefined,
      42,
    ]) {
      assert.equal(sanitiseContinueUrl(raw), null, String(raw));
    }
  });

  it('drops a tampered return path or venue', () => {
    assert.equal(
      sanitiseContinueUrl('https://godibz.com/auth/finish?returnTo=//evil.example&save=../x'),
      'https://godibz.com/auth/finish?returnTo=%2F',
    );
  });
});

describe('directSignInLink', () => {
  const continueUrl = 'https://godibz.com/auth/finish?returnTo=%2Ffavourites';
  const generated =
    'https://common-grounds-8eaeb.firebaseapp.com/__/auth/action?apiKey=KEY&mode=signIn&oobCode=CODE&continueUrl=' +
    encodeURIComponent(continueUrl) +
    '&lang=en';

  it('points the link at our page with the one-time code attached', () => {
    const url = new URL(directSignInLink(generated, continueUrl));
    assert.equal(url.origin, 'https://godibz.com');
    assert.equal(url.pathname, '/auth/finish');
    assert.equal(url.searchParams.get('returnTo'), '/favourites');
    assert.equal(url.searchParams.get('mode'), 'signIn');
    assert.equal(url.searchParams.get('oobCode'), 'CODE');
    assert.equal(url.searchParams.get('apiKey'), 'KEY');
  });

  it('leaves anything unexpected as Firebase made it', () => {
    const other = 'https://x.firebaseapp.com/__/auth/action?mode=resetPassword&oobCode=C';
    assert.equal(directSignInLink(other, continueUrl), other);
    assert.equal(directSignInLink('nonsense', continueUrl), 'nonsense');
  });
});

describe('normaliseEmail', () => {
  it('trims good addresses and refuses the rest', () => {
    assert.equal(normaliseEmail('  a@example.com '), 'a@example.com');
    assert.equal(normaliseEmail('a@example'), null);
    assert.equal(normaliseEmail(`${'a'.repeat(250)}@example.com`), null);
    assert.equal(normaliseEmail({}), null);
  });
});

describe('renderSignInEmail', () => {
  it('has the subject, the button and the security notice', () => {
    const { subject, html, text } = renderSignInEmail({
      link: 'https://godibz.com/auth/finish?mode=signIn&oobCode=C&returnTo=%2F',
      email: 'a@example.com',
    });
    assert.equal(subject, 'Sign in to Dibs');
    assert.match(html, /href="https:\/\/godibz\.com\/auth\/finish\?mode=signIn&amp;oobCode=C&amp;returnTo=%2F"/);
    assert.match(html, />Sign in to Dibs<\/a>/);
    assert.match(html, /didn’t ask to sign in/);
    assert.match(html, /email\/dibs-wordmark\.png/);
    assert.match(text, /oobCode=C/);
  });

  it('escapes what it is given', () => {
    const { html } = renderSignInEmail({ link: 'https://godibz.com/"><script>', email: '<b>@x.co' });
    assert.doesNotMatch(html, /<script>/);
    assert.doesNotMatch(html, /<b>@x\.co/);
    assert.equal(escapeHtml(`<a href="x">'&`), '&lt;a href=&quot;x&quot;&gt;&#39;&amp;');
  });
});

describe('checkRateLimit', () => {
  const limit = { windowSeconds: 3600, max: 3, minGapSeconds: 30 };

  it('allows up to the limit, spaced out, then refuses', () => {
    let times = [];
    let now = 1_000_000;
    for (let i = 0; i < 3; i++) {
      const result = checkRateLimit(times, now, limit);
      assert.equal(result.allowed, true);
      times = result.times;
      now += 60_000;
    }
    assert.equal(checkRateLimit(times, now, limit).allowed, false);
  });

  it('refuses a second send inside the gap', () => {
    assert.equal(checkRateLimit([1_000_000], 1_010_000, limit).allowed, false);
  });

  it('forgets sends outside the window, and junk', () => {
    const result = checkRateLimit([1, 2, 3, 'x', null], 10_000_000, limit);
    assert.equal(result.allowed, true);
    assert.deepEqual(result.times, [10_000_000]);
  });
});
