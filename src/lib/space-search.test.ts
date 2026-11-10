import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Space, SpaceCategory } from '@/types';

import { matchesSearch, POPULAR_CHIPS } from './space-search.ts';

const LABELS = {
  cafe: 'Café',
  gallery: 'Gallery',
  studio: 'Studio',
} as Record<SpaceCategory, string>;

function space(overrides: Partial<Space>): Space {
  return {
    id: 'x',
    name: 'Somewhere',
    emoji: '📍',
    photos: [],
    category: 'cafe',
    categories: ['cafe'],
    neighbourhood: 'Fishtown',
    city: 'Philadelphia',
    capacity: 20,
    fee: { model: 'free' },
    availability: { days: [], slots: [] },
    description: '',
    greatFor: [],
    bookedDates: [],
    ownerId: 'owner',
    owner: { id: 'owner', name: 'Host', avatarEmoji: '🙂', title: '', joined: '', vibes: [] },
    ...overrides,
  };
}

describe('matchesSearch', () => {
  const rivet = space({
    name: 'Rivet Café & Gallery',
    categories: ['cafe', 'gallery'],
    description: 'A neighborhood café that hangs local art.',
    greatFor: ['book club'],
  });

  it('matches everything on an empty query', () => {
    assert.equal(matchesSearch(rivet, '   ', LABELS), true);
  });

  it('ignores case and accents', () => {
    assert.equal(matchesSearch(rivet, 'CAFE', LABELS), true);
  });

  it('finds a secondary category', () => {
    assert.equal(matchesSearch(space({ categories: ['cafe', 'gallery'] }), 'gallery', LABELS), true);
  });

  it('requires every word', () => {
    assert.equal(matchesSearch(rivet, 'gallery fishtown', LABELS), true);
    assert.equal(matchesSearch(rivet, 'gallery kensington', LABELS), false);
  });

  it('searches the great-for tags', () => {
    assert.equal(matchesSearch(rivet, 'book club', LABELS), true);
  });
});

describe('POPULAR_CHIPS', () => {
  it('only starts kinds the planning flow understands', () => {
    const kinds = new Set(['party', 'meeting', 'workshop', 'other']);
    for (const chip of POPULAR_CHIPS) assert.ok(kinds.has(chip.kind), chip.label);
  });
});
