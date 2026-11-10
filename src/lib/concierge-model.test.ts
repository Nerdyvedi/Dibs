import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { draftProblems, draftToFields, todayISO, type ConciergeDraft } from './concierge-model.ts';

const NOW = new Date(2026, 10, 10); // 10 Nov 2026

function draft(overrides: Partial<ConciergeDraft> = {}): ConciergeDraft {
  return {
    kind: 'party',
    occasion: 'Birthday',
    nearLabel: '',
    headcount: 30,
    dateISO: '2026-11-21',
    startMinutes: null,
    notes: '',
    ...overrides,
  };
}

describe('draftProblems', () => {
  it('accepts the minimum: what, how many, when', () => {
    assert.deepEqual(draftProblems(draft(), NOW), []);
  });

  it('lists what is missing, in card order', () => {
    assert.deepEqual(
      draftProblems(draft({ kind: null, occasion: '', headcount: null, dateISO: null }), NOW),
      ['occasion', 'people', 'date'],
    );
  });

  it('rejects headcounts outside 2–400', () => {
    assert.deepEqual(draftProblems(draft({ headcount: 1 }), NOW), ['people']);
    assert.deepEqual(draftProblems(draft({ headcount: 401 }), NOW), ['people']);
    assert.deepEqual(draftProblems(draft({ headcount: 2.5 }), NOW), ['people']);
  });

  it('rejects past and impossible dates but allows today', () => {
    assert.deepEqual(draftProblems(draft({ dateISO: '2026-11-09' }), NOW), ['date']);
    assert.deepEqual(draftProblems(draft({ dateISO: '2026-02-31' }), NOW), ['date']);
    assert.deepEqual(draftProblems(draft({ dateISO: '2026-11-10' }), NOW), []);
  });
});

describe('draftToFields', () => {
  it('leaves out empty optional fields', () => {
    assert.deepEqual(draftToFields(draft()), {
      kind: 'party',
      occasion: 'Birthday',
      headcount: 30,
      dateISO: '2026-11-21',
    });
  });

  it('keeps a pin only alongside a place name', () => {
    const withPlace = draftToFields(draft({ nearLabel: ' 2040 Market St ', nearLat: 39.95, nearLng: -75.17 }));
    assert.equal(withPlace.nearLabel, '2040 Market St');
    assert.equal(withPlace.nearLat, 39.95);
    assert.equal('nearLat' in draftToFields(draft({ nearLat: 39.95, nearLng: -75.17 })), false);
  });

  it('keeps a midnight start time', () => {
    assert.equal(draftToFields(draft({ startMinutes: 0 })).startMinutes, 0);
  });
});

describe('todayISO', () => {
  it('pads month and day', () => {
    assert.equal(todayISO(new Date(2026, 0, 5)), '2026-01-05');
  });
});
