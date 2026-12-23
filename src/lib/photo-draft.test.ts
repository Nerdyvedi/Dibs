import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { makeCover, movePhoto, removePhoto, replacePhoto } from './listing-model.ts';
import {
  commitDraft,
  draftChanged,
  draftFromImages,
  localPhoto,
  pendingCount,
  pickedFileProblem,
  uploadFailureMessage,
} from './photo-draft.ts';
import type { VenueImage } from './venues.ts';

const a: VenueImage = { kind: 'upload', path: 'listings/u/v/a.jpg', url: 'https://x/a' };
const b: VenueImage = { kind: 'upload', path: 'listings/u/v/b.jpg', url: 'https://x/b' };
const ref: VenueImage = { kind: 'reference' };

describe('pickedFileProblem', () => {
  it('accepts common photo types', () => {
    for (const mimeType of ['image/jpeg', 'image/png', 'image/webp', 'image/heic']) {
      assert.equal(pickedFileProblem({ uri: 'x', mimeType }), null);
    }
  });

  it('refuses something that is not a photo', () => {
    assert.match(pickedFileProblem({ uri: 'x', mimeType: 'application/pdf', fileName: 'menu.pdf' }) ?? '', /menu\.pdf/);
    assert.notEqual(pickedFileProblem({ uri: 'x', mimeType: 'image/gif' }), null);
  });

  it('falls back to the file name when the type is unknown', () => {
    assert.equal(pickedFileProblem({ uri: 'x', fileName: 'room.JPG' }), null);
    assert.notEqual(pickedFileProblem({ uri: 'x', fileName: 'room.txt' }), null);
    assert.equal(pickedFileProblem({ uri: 'x' }), null);
  });

  it('refuses a very large original', () => {
    assert.match(
      pickedFileProblem({ uri: 'x', mimeType: 'image/jpeg', fileSize: 30 * 1024 * 1024 }) ?? '',
      /25 MB/,
    );
  });
});

describe('draft photos', () => {
  it('is unchanged until something moves', () => {
    const draft = draftFromImages([a, b]);
    assert.equal(draftChanged(draft, [a, b]), false);
    assert.equal(draftChanged(movePhoto(draft, 0, 1), [a, b]), true);
    assert.equal(draftChanged(makeCover(draft, 1), [a, b]), true);
    assert.equal(draftChanged(removePhoto(draft, 0), [a, b]), true);
  });

  it('counts a picked file as a change', () => {
    const draft = [...draftFromImages([a]), localPhoto('blob:1')];
    assert.equal(draftChanged(draft, [a]), true);
    assert.equal(pendingCount(draft), 1);
  });

  it('gives every picked file its own key, even the same file twice', () => {
    assert.notEqual(localPhoto('blob:1').key, localPhoto('blob:1').key);
  });

  it('keeps the reference photo', () => {
    assert.equal(draftChanged(draftFromImages([ref, a]), [ref, a]), false);
  });
});

describe('commitDraft', () => {
  it('uploads waiting files in gallery order', async () => {
    const draft = [localPhoto('one'), ...draftFromImages([a]), localPhoto('two')];
    const uploaded: string[] = [];
    const result = await commitDraft(draft, async (uri) => {
      uploaded.push(uri);
      return { kind: 'upload', path: `p/${uri}.jpg`, url: `https://x/${uri}` };
    });
    assert.deepEqual(uploaded, ['one', 'two']);
    assert.deepEqual(
      result.images?.map((image) => (image.kind === 'upload' ? image.path : 'reference')),
      ['p/one.jpg', a.path, 'p/two.jpg'],
    );
    assert.equal(pendingCount(result.draft), 0);
  });

  it('saves nothing if an upload fails, and keeps what did upload', async () => {
    const draft = [localPhoto('ok'), localPhoto('bad')];
    const result = await commitDraft(draft, async (uri) => {
      if (uri === 'bad') throw new Error('Too large.');
      return { kind: 'upload', path: 'p/ok.jpg', url: 'https://x/ok' };
    });
    assert.equal(result.images, null);
    assert.equal(result.failed, 1);
    assert.equal(result.draft[0].state, 'saved');
    assert.equal(result.draft[1].state, 'local');
    assert.match(uploadFailureMessage(result.failed, result.lastError), /One photo.*Too large/);
  });

  it('replacing a photo swaps it for a waiting file in the same place', () => {
    const draft = replacePhoto(draftFromImages([a, b]), 0, localPhoto('new'));
    assert.equal(draft[0].state, 'local');
    assert.equal(draft[1].key, b.path);
  });
});
