import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { formatCents, parseDollarsToCents } from './money.ts';
import {
  PAYMENT_WINDOW_HOURS,
  SNIPE_WINDOW_MINUTES,
  biddingOpen,
  extendedEnd,
  incrementFor,
  lotStatus,
  minimumBidCents,
  paymentDeadline,
} from '../types.ts';
import type { Lot } from '../types.ts';

function lot(overrides: Partial<Lot> = {}): Lot {
  return {
    id: 'lot1',
    artistId: 'artist1',
    artistName: 'Rae',
    title: 'Untitled',
    description: '',
    medium: 'Oil on canvas',
    dimensions: '24 × 36 in',
    photos: [],
    city: 'Philadelphia',
    startingCents: 5000,
    incrementCents: 1000,
    endsAt: new Date('2026-01-01T00:00:00Z'),
    highestCents: 0,
    bidCount: 0,
    createdAt: null,
    ...overrides,
  };
}

describe('formatCents', () => {
  it('drops the cents on whole dollars', () => {
    // "$120.00" reads like a receipt; a bid is an offer.
    assert.equal(formatCents(12000), '$120');
  });

  it('keeps them when there are any', () => {
    assert.equal(formatCents(12050), '$120.50');
    assert.equal(formatCents(12005), '$120.05');
  });

  it('groups thousands', () => {
    assert.equal(formatCents(120000), '$1,200');
    assert.equal(formatCents(100000000), '$1,000,000');
  });

  it('handles nothing and sub-dollar amounts', () => {
    assert.equal(formatCents(0), '$0');
    assert.equal(formatCents(5), '$0.05');
  });
});

describe('parseDollarsToCents', () => {
  it('reads money the way people type it', () => {
    assert.equal(parseDollarsToCents('120'), 12000);
    assert.equal(parseDollarsToCents('$120'), 12000);
    assert.equal(parseDollarsToCents('$1,200.50'), 120050);
    assert.equal(parseDollarsToCents('  120  '), 12000);
  });

  it('pads a single decimal place', () => {
    // "120.5" is a hundred and twenty dollars fifty, not fifty cents.
    assert.equal(parseDollarsToCents('120.5'), 12050);
  });

  it('refuses what it cannot read', () => {
    assert.equal(parseDollarsToCents(''), null);
    assert.equal(parseDollarsToCents('abc'), null);
    assert.equal(parseDollarsToCents('-20'), null);
    assert.equal(parseDollarsToCents('12.'), null);
  });

  it('refuses rather than rounds a third decimal', () => {
    // Turning 120.999 into $121 invents a bid nobody placed.
    assert.equal(parseDollarsToCents('120.999'), null);
  });

  it('round-trips through formatCents', () => {
    for (const cents of [0, 5, 12000, 12050, 120000]) {
      assert.equal(parseDollarsToCents(formatCents(cents)), cents);
    }
  });
});

describe('minimumBidCents', () => {
  it('is the starting price while nobody has bid', () => {
    assert.equal(minimumBidCents(lot()), 5000);
  });

  it('clears the current high by the ladder step for its band', () => {
    // $50 is under $100, so the step is $5 — not the lot's stored
    // increment, which the ladder replaced.
    assert.equal(minimumBidCents(lot({ bidCount: 1, highestCents: 5000 })), 5500);
  });

  it('ignores a stale cache when the count says nobody has bid', () => {
    assert.equal(minimumBidCents(lot({ bidCount: 0, highestCents: 9999 })), 5000);
  });
});

describe('lotStatus', () => {
  const ends = new Date('2026-01-01T00:00:00Z');
  const before = new Date('2025-12-31T23:00:00Z');
  const after = new Date('2026-01-01T01:00:00Z');

  it('is open until the clock says otherwise', () => {
    assert.equal(lotStatus(lot({ endsAt: ends }), before), 'open');
  });

  it('is unsold when it closed with no bids', () => {
    assert.equal(lotStatus(lot({ endsAt: ends }), after), 'unsold');
  });

  it('is sold when the top bid cleared the reserve', () => {
    const closed = lot({ endsAt: ends, bidCount: 2, highestCents: 20000, reserveCents: 15000 });
    assert.equal(lotStatus(closed, after), 'sold');
  });

  it('counts exactly meeting the reserve as sold', () => {
    const closed = lot({ endsAt: ends, bidCount: 1, highestCents: 15000, reserveCents: 15000 });
    assert.equal(lotStatus(closed, after), 'sold');
  });

  it('separates a short reserve from no bids at all', () => {
    // The artist owes nothing in either case, but one of them is an
    // offer worth a conversation and the other is silence.
    const short = lot({ endsAt: ends, bidCount: 3, highestCents: 9000, reserveCents: 15000 });
    assert.equal(lotStatus(short, after), 'reserveNotMet');
  });

  it('sells with no reserve set, at whatever it reached', () => {
    assert.equal(lotStatus(lot({ endsAt: ends, bidCount: 1, highestCents: 100 }), after), 'sold');
  });
});

describe('extendedEnd', () => {
  const ends = new Date('2026-01-01T00:00:00Z');

  it('leaves an unhurried auction alone', () => {
    const now = new Date('2025-12-31T23:00:00Z');
    assert.equal(extendedEnd(ends, now).getTime(), ends.getTime());
  });

  it('pushes the close out when a bid lands in the window', () => {
    const now = new Date('2025-12-31T23:59:00Z');
    const extended = extendedEnd(ends, now);
    assert.equal(extended.getTime(), now.getTime() + SNIPE_WINDOW_MINUTES * 60 * 1000);
    assert.ok(extended > ends);
  });

  it('is a no-op exactly on the boundary', () => {
    // A bid at precisely the window edge extends to now + the window,
    // which is the end it already had. It must not come out earlier.
    const now = new Date(ends.getTime() - SNIPE_WINDOW_MINUTES * 60 * 1000);
    assert.equal(extendedEnd(ends, now).getTime(), ends.getTime());
  });

  it('never pulls the close in, even after it has passed', () => {
    // placeBid and the rules both refuse a closed lot before this is
    // reached, but a function that can shorten an auction is a trap.
    const now = new Date('2026-01-01T00:10:00Z');
    assert.ok(extendedEnd(ends, now) >= ends);
  });
});

describe('biddingOpen', () => {
  const ends = new Date('2026-01-01T00:00:00Z');
  const before = new Date('2025-12-31T23:00:00Z');
  const after = new Date('2026-01-01T01:00:00Z');

  it('needs the listing approved as well as the clock running', () => {
    assert.equal(biddingOpen({ state: 'live', endsAt: ends }, before), true);
    assert.equal(biddingOpen({ state: 'pending', endsAt: ends }, before), false);
    assert.equal(biddingOpen({ state: 'rejected', endsAt: ends }, before), false);
  });

  it('is closed once the deadline passes, however approved', () => {
    assert.equal(biddingOpen({ state: 'live', endsAt: ends }, after), false);
  });

  it('is closed in every settled state', () => {
    for (const state of ['awaitingPayment', 'sold', 'unsold'] as const) {
      assert.equal(biddingOpen({ state, endsAt: ends }, before), false);
    }
  });

  it('treats a lot written before approval existed as live', () => {
    // Back-compat: absent state must not silently close older lots.
    assert.equal(biddingOpen({ endsAt: ends }, before), true);
  });

  it('is closed with no deadline at all', () => {
    assert.equal(biddingOpen({ state: 'live', endsAt: null }, before), false);
  });
});

describe('paymentDeadline', () => {
  it('is 24 hours out', () => {
    const from = new Date('2026-01-01T00:00:00Z');
    assert.equal(paymentDeadline(from).toISOString(), '2026-01-02T00:00:00.000Z');
    assert.equal(PAYMENT_WINDOW_HOURS, 24);
  });
});

describe('the anti-snipe window', () => {
  it('is two minutes, as the spec says', () => {
    assert.equal(SNIPE_WINDOW_MINUTES, 2);
  });
});

describe('incrementFor', () => {
  it('gives the spec’s own example: $200 takes a $10 step', () => {
    assert.equal(incrementFor(20000), 1000);
    assert.equal(minimumBidCents({ startingCents: 100, bidCount: 1, highestCents: 20000 }), 21000);
  });

  it('keeps the step meaningful at the bottom without being pennies', () => {
    assert.equal(incrementFor(0), 500);
    assert.equal(incrementFor(9999), 500);
  });

  it('steps up at each band edge', () => {
    assert.equal(incrementFor(10000), 1000);
    assert.equal(incrementFor(50000), 2500);
    assert.equal(incrementFor(100000), 5000);
    assert.equal(incrementFor(500000), 10000);
  });

  it('never lets the step outgrow the bid', () => {
    // A step larger than the lot itself would make the next bid absurd.
    for (const cents of [1000, 25000, 75000, 250000, 1000000]) {
      assert.ok(incrementFor(cents) < cents);
    }
  });
});
