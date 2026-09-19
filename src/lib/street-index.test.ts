import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  matchStreets,
  parseAddressInput,
  suggestLocalAddresses,
  tidyCase,
} from './street-index.ts';

/**
 * The first tests in this project, on the piece that earned them: address
 * lookup shipped twice and was wrong both times, in ways that were only found
 * by someone typing an address and telling us.
 *
 * All of it is pure — text in, text out — so it is the cheap end of testing
 * and covers the bugs that actually happened.
 */

describe('parseAddressInput', () => {
  it('splits a house number from its street', () => {
    assert.deepEqual(parseAddressInput('2040 Market St'), {
      houseNumber: '2040',
      street: 'MARKET ST',
    });
  });

  it('keeps numbered streets as streets', () => {
    // The trap: "4TH ST" is a street name, not house number 4 on "TH ST".
    assert.deepEqual(parseAddressInput('S 4th St'), {
      houseNumber: '',
      street: 'S 4TH ST',
    });
  });

  it('accepts a street with no number yet', () => {
    assert.deepEqual(parseAddressInput('baltimore'), {
      houseNumber: '',
      street: 'BALTIMORE',
    });
  });

  it('accepts a number with no street yet', () => {
    assert.deepEqual(parseAddressInput('2040'), { houseNumber: '2040', street: '' });
  });

  it('is unbothered by spacing and case', () => {
    assert.deepEqual(parseAddressInput('  4823   baltimore   ave '), {
      houseNumber: '4823',
      street: 'BALTIMORE AVE',
    });
  });
});

describe('matchStreets', () => {
  it('finds a street from a short prefix', () => {
    assert.ok(matchStreets('mark').includes('MARKET ST'));
  });

  it('finds a street from its full name', () => {
    assert.ok(matchStreets('baltimore ave').includes('BALTIMORE AVE'));
  });

  it('keeps the direction, which is part of the street', () => {
    // S 4TH ST and N 4TH ST are a mile apart; offering the wrong one sends
    // somebody to the wrong end of the city.
    assert.ok(matchStreets('s 4th').includes('S 4TH ST'));
  });

  it('ranks the plainest match first', () => {
    assert.equal(matchStreets('market')[0], 'MARKET ST');
  });

  it('returns nothing for a street that does not exist', () => {
    assert.deepEqual(matchStreets('zzzznotastreet'), []);
  });

  it('waits for more than one character', () => {
    assert.deepEqual(matchStreets('m'), []);
  });

  it('respects the limit', () => {
    assert.ok(matchStreets('a', 3).length <= 3);
  });
});

describe('suggestLocalAddresses', () => {
  it('offers 2040 Market St from a partial street', () => {
    // The reported bug, exactly: this address is real, is in the city's
    // register, and never once appeared in the suggestions.
    const labels = suggestLocalAddresses('2040 mark').map((s) => s.label);
    assert.ok(labels.includes('2040 Market St'), `got ${JSON.stringify(labels)}`);
  });

  it('still offers it once the street is typed in full', () => {
    const labels = suggestLocalAddresses('2040 market st').map((s) => s.label);
    assert.ok(labels.includes('2040 Market St'), `got ${JSON.stringify(labels)}`);
  });

  it('offers 4823 Baltimore Ave, which the old provider could find', () => {
    const labels = suggestLocalAddresses('4823 balt').map((s) => s.label);
    assert.ok(labels.includes('4823 Baltimore Ave'), `got ${JSON.stringify(labels)}`);
  });

  it('suggests streets alone when no number has been typed', () => {
    // Used to return nothing at all, because every result without a house
    // number was thrown away.
    const labels = suggestLocalAddresses('baltimore ave').map((s) => s.label);
    assert.ok(labels.includes('Baltimore Ave'), `got ${JSON.stringify(labels)}`);
  });

  it('sends the city its own uppercase form, and shows a readable one', () => {
    const [first] = suggestLocalAddresses('2040 market st');
    assert.equal(first.query, '2040 MARKET ST');
    assert.equal(first.label, '2040 Market St');
  });

  it('offers nothing for a bare house number', () => {
    assert.deepEqual(suggestLocalAddresses('2040'), []);
  });
});

describe('tidyCase', () => {
  it('turns the register’s shouting into something readable', () => {
    assert.equal(tidyCase('4823 BALTIMORE AVE'), '4823 Baltimore Ave');
  });

  it('leaves ordinals alone', () => {
    // Title casing would make this "760 S 4Th St".
    assert.equal(tidyCase('760 S 4TH ST'), '760 S 4th St');
  });
});
