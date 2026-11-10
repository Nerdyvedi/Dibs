import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { readPlanParams } from './plan-params.ts';

describe('readPlanParams', () => {
  it('reads a complete planner card', () => {
    const out = readPlanParams({
      kind: 'party',
      occasion: 'Birthday',
      near: '2040 Market St',
      lat: '39.9535',
      lng: '-75.1747',
      people: '30',
      date: '2026-11-21',
      time: '1140',
      notes: 'Lively, with food and drinks',
    });
    assert.equal(out.kind, 'party');
    assert.equal(out.title, 'Birthday');
    assert.equal(out.near, '2040 Market St');
    assert.deepEqual(out.pin, { lat: 39.9535, lng: -75.1747 });
    assert.equal(out.headcount, 30);
    assert.equal(out.date?.getFullYear(), 2026);
    assert.equal(out.date?.getMonth(), 10);
    assert.equal(out.date?.getDate(), 21);
    assert.equal(out.startMinutes, 19 * 60);
    assert.equal(out.notes, 'Lively, with food and drinks');
  });

  it('drops what does not parse', () => {
    assert.deepEqual(
      readPlanParams({
        kind: 'rave',
        lat: 'north',
        lng: '-75',
        people: '1',
        date: '2026-02-31',
        time: '9999',
      }),
      {},
    );
  });

  it('takes the first of repeated params', () => {
    assert.equal(readPlanParams({ people: ['12', '40'] }).headcount, 12);
  });
});
