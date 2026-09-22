import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { EVENT_STAGES, stageIndex, stagesFor } from '../types.ts';

describe('stagesFor', () => {
  it('includes the vendor steps when vendors were asked for', () => {
    const stages = stagesFor({ wantedVendors: ['catering'] });
    assert.deepEqual(stages, EVENT_STAGES);
  });

  it('leaves them out when none were', () => {
    // Two steps that can never complete make a moving tracker look stuck.
    const stages = stagesFor({});
    assert.ok(!stages.includes('vendorFound'));
    assert.ok(!stages.includes('vendorBooked'));
    assert.deepEqual(stages, ['posted', 'shortlisted', 'contacted', 'venueFixed', 'ready']);
  });

  it('treats an empty vendor list as none', () => {
    assert.deepEqual(stagesFor({ wantedVendors: [] }), stagesFor({}));
  });
});

describe('stageIndex', () => {
  it('counts a fresh event as posted', () => {
    assert.equal(stageIndex({}), 0);
  });

  it('finds the position within this event’s own stages', () => {
    // 'ready' is last, but which number that is depends on whether the vendor
    // steps are in the list at all.
    assert.equal(stageIndex({ stage: 'ready' }), 4);
    assert.equal(stageIndex({ stage: 'ready', wantedVendors: ['music'] }), 6);
  });

  it('falls back to the start for a stage this event skips', () => {
    // A vendor stage on an event that wants no vendors: indexOf would give
    // -1 and render the tracker as not started at all.
    assert.equal(stageIndex({ stage: 'vendorBooked' }), 0);
  });

  it('falls back to the start for a stage it does not recognise', () => {
    assert.equal(stageIndex({ stage: 'nonsense' as never }), 0);
  });
});
