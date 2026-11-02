import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { formatRemaining, isUrgent } from './countdown.ts';

const now = new Date('2026-01-01T00:00:00Z');
const inFuture = (ms: number) => new Date(now.getTime() + ms);

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

describe('formatRemaining', () => {
  it('says so once it is over', () => {
    assert.equal(formatRemaining(inFuture(-1), now), 'Ended');
    assert.equal(formatRemaining(now, now), 'Ended');
  });

  it('counts days out, with hours', () => {
    assert.equal(formatRemaining(inFuture(2 * DAY + 4 * HOUR), now), '2d 4h left');
  });

  it('drops a zero unit rather than printing it', () => {
    assert.equal(formatRemaining(inFuture(3 * DAY), now), '3d left');
    assert.equal(formatRemaining(inFuture(5 * HOUR), now), '5h left');
  });

  it('switches to hours and minutes inside a day', () => {
    assert.equal(formatRemaining(inFuture(23 * HOUR + 59 * MINUTE), now), '23h 59m left');
  });

  it('shows seconds in the last hour, where they matter', () => {
    assert.equal(formatRemaining(inFuture(4 * MINUTE + 32 * SECOND), now), '4m 32s left');
  });

  it('is seconds only in the final minute', () => {
    assert.equal(formatRemaining(inFuture(9 * SECOND), now), '9s left');
  });

  it('does not round a nearly-expired lot up to a minute', () => {
    // "1m left" on something with eight hundred milliseconds to run is a
    // lie told to the one person still deciding whether to bid.
    assert.equal(formatRemaining(inFuture(800), now), '0s left');
  });
});

describe('isUrgent', () => {
  it('is true only inside the last hour', () => {
    assert.equal(isUrgent(inFuture(59 * MINUTE), now), true);
    assert.equal(isUrgent(inFuture(HOUR + MINUTE), now), false);
  });

  it('is false once ended, so a finished lot stops ticking', () => {
    assert.equal(isUrgent(inFuture(-1), now), false);
  });
});
