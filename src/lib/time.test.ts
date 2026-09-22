import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { formatDuration, formatTime, formatWindow } from './time.ts';

describe('formatTime', () => {
  it('reads as a clock, not as minutes', () => {
    assert.equal(formatTime(8 * 60), '8am');
    assert.equal(formatTime(12 * 60), '12pm');
    assert.equal(formatTime(18 * 60 + 30), '6:30pm');
  });

  it('calls midnight 12am rather than 0am', () => {
    assert.equal(formatTime(0), '12am');
  });
});

describe('formatDuration', () => {
  it('keeps the singular singular', () => {
    assert.equal(formatDuration(1), '1 hour');
  });

  it('writes halves as halves', () => {
    // "1.5 hours" is how a database says it, not how a person does.
    assert.equal(formatDuration(1.5), '1½ hours');
  });

  it('handles whole hours', () => {
    assert.equal(formatDuration(3), '3 hours');
  });
});

describe('formatWindow', () => {
  it('turns a start and a length into the window itself', () => {
    assert.equal(formatWindow(19 * 60, 3), '7pm – 10pm');
  });

  it('wraps past midnight instead of running off the clock', () => {
    // The bug this exists to prevent: 11pm plus three hours rendering as a
    // time of day that does not exist.
    assert.equal(formatWindow(23 * 60, 3), '11pm – 2am');
  });

  it('carries half hours through', () => {
    assert.equal(formatWindow(18 * 60 + 30, 1.5), '6:30pm – 8pm');
  });
});
