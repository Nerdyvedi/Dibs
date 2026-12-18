import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  accountInitials,
  accountName,
  buildContinueUrl,
  isPlausibleEmail,
  parsePendingSignIn,
  readIntentFromUrl,
  resendWait,
  safeReturnPath,
  safeVenueId,
} from './sign-in-link.ts';

describe('safeReturnPath', () => {
  it('keeps paths on this site, with their query', () => {
    assert.equal(safeReturnPath('/'), '/');
    assert.equal(safeReturnPath('/favourites'), '/favourites');
    assert.equal(safeReturnPath('/?q=meeting&venue=two-locals'), '/?q=meeting&venue=two-locals');
  });

  it('refuses anything that could leave the site', () => {
    for (const raw of [
      'https://evil.example',
      '//evil.example',
      '/\\evil.example',
      'javascript:alert(1)',
      'evil.example/path',
      '/ok\nSet-Cookie: x',
      '',
      undefined,
      42,
    ]) {
      assert.equal(safeReturnPath(raw), '/', String(raw));
    }
  });

  it('never returns to the finishing page itself', () => {
    assert.equal(safeReturnPath('/auth/finish'), '/');
    assert.equal(safeReturnPath('/auth/finish?oobCode=x'), '/');
  });
});

describe('safeVenueId', () => {
  it('accepts venue slugs only', () => {
    assert.equal(safeVenueId('1916-cobbs-creek'), '1916-cobbs-creek');
    assert.equal(safeVenueId('../users/x'), undefined);
    assert.equal(safeVenueId('Two Locals'), undefined);
    assert.equal(safeVenueId(''), undefined);
    assert.equal(safeVenueId(null), undefined);
  });
});

describe('isPlausibleEmail', () => {
  it('accepts ordinary addresses and rejects obvious mistakes', () => {
    assert.equal(isPlausibleEmail('organiser@example.com'), true);
    assert.equal(isPlausibleEmail('  organiser@example.com '), true);
    assert.equal(isPlausibleEmail('organiser@example'), false);
    assert.equal(isPlausibleEmail('organiser example.com'), false);
    assert.equal(isPlausibleEmail(''), false);
  });
});

describe('continue URL round trip', () => {
  it('carries the return path and the venue to save', () => {
    const url = buildContinueUrl('https://godibz.com', {
      returnTo: '/?venue=two-locals',
      save: 'two-locals',
    });
    assert.equal(new URL(url).pathname, '/auth/finish');
    assert.deepEqual(readIntentFromUrl(url), { returnTo: '/?venue=two-locals', save: 'two-locals' });
  });

  it('reads an intent nested in Firebase’s own continueUrl parameter', () => {
    const inner = buildContinueUrl('https://godibz.com', { returnTo: '/favourites' });
    const outer = `https://godibz.com/auth/finish?apiKey=k&oobCode=c&mode=signIn&continueUrl=${encodeURIComponent(inner)}`;
    assert.deepEqual(readIntentFromUrl(outer), { returnTo: '/favourites' });
  });

  it('drops a tampered return path or venue', () => {
    const url =
      'https://godibz.com/auth/finish?returnTo=https%3A%2F%2Fevil.example&save=..%2Fadmin';
    assert.deepEqual(readIntentFromUrl(url), { returnTo: '/' });
    assert.deepEqual(readIntentFromUrl('not a url'), { returnTo: '/' });
  });
});

describe('parsePendingSignIn', () => {
  it('reads what we wrote', () => {
    const raw = JSON.stringify({
      email: 'a@example.com',
      returnTo: '/?venue=two-locals',
      save: 'two-locals',
      sentAt: 5,
    });
    assert.deepEqual(parsePendingSignIn(raw), {
      email: 'a@example.com',
      returnTo: '/?venue=two-locals',
      save: 'two-locals',
      sentAt: 5,
    });
  });

  it('trusts nothing it did not write', () => {
    assert.equal(parsePendingSignIn(null), null);
    assert.equal(parsePendingSignIn('{not json'), null);
    assert.equal(parsePendingSignIn('"a string"'), null);
    assert.equal(parsePendingSignIn(JSON.stringify({ email: 'nope' })), null);
    assert.deepEqual(
      parsePendingSignIn(JSON.stringify({ email: 'a@example.com', returnTo: '//evil', save: 'X Y' })),
      { email: 'a@example.com', returnTo: '/', sentAt: 0 },
    );
  });
});

describe('resendWait', () => {
  it('counts down from thirty seconds and stops at zero', () => {
    assert.equal(resendWait(0, 0), 30);
    assert.equal(resendWait(0, 29_001), 1);
    assert.equal(resendWait(0, 30_000), 0);
    assert.equal(resendWait(0, 90_000), 0);
  });
});

describe('account name and initials', () => {
  it('prefers the name, then the email', () => {
    assert.equal(accountName({ displayName: 'Ada Lovelace', email: 'ada@example.com' }), 'Ada Lovelace');
    assert.equal(accountName({ displayName: '  ', email: 'ada@example.com' }), 'ada@example.com');
    assert.equal(accountName({}), 'Your account');
  });

  it('takes first and last initials, or the email’s first letter', () => {
    assert.equal(accountInitials({ displayName: 'Ada King Lovelace' }), 'AL');
    assert.equal(accountInitials({ displayName: 'ada' }), 'A');
    assert.equal(accountInitials({ email: 'zoe@example.com' }), 'Z');
    assert.equal(accountInitials({}), '?');
  });
});
