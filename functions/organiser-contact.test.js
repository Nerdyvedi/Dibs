/** A space owner messaging an organiser from their profile. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  ContactError,
  contactOrganiser,
  MESSAGE_MAX,
  profileThreadId,
  renderOrganiserEnquiryEmail,
} from './organiser-contact.js';

const NOW = new Date('2026-12-24T12:00:00Z');

/** Just enough of Firestore: transactions read before they write. */
function memoryStore(seed = {}) {
  const docs = new Map(Object.entries(seed).map(([k, v]) => [k, structuredClone(v)]));
  return {
    docs,
    async runTransaction(fn) {
      const writes = [];
      const tx = {
        get: async (path) => {
          if (writes.length) throw new Error('read after write');
          return structuredClone(docs.get(path)) ?? null;
        },
        set: (path, data) => writes.push(() => docs.set(path, structuredClone(data))),
        update: (path, data) =>
          writes.push(() => docs.set(path, { ...docs.get(path), ...structuredClone(data) })),
      };
      const result = await fn(tx);
      writes.forEach((apply) => apply());
      return result;
    },
  };
}

const seed = () => ({
  'listings/host-abc': { ownerId: 'owner1', name: 'Two Locals' },
  'listings/host-other': { ownerId: 'someone-else', name: 'Elsewhere' },
  'users/owner1': { name: 'Sam' },
  'users/org1': { name: 'Emma', discoverable: true },
  'users/org2': { name: 'Hidden', discoverable: false },
  'users/org3': { name: 'Legacy' },
});

const send = (store, overrides = {}) =>
  contactOrganiser(store, {
    uid: 'owner1',
    organiserId: 'org1',
    venueId: 'host-abc',
    message: '  We’d love to host your next night.  ',
    messageId: 'm1',
    now: NOW,
    ...overrides,
  });

async function rejects(promise, reason) {
  await assert.rejects(promise, (error) => error instanceof ContactError && error.reason === reason);
}

describe('contactOrganiser', () => {
  it('opens a profile thread with no event and the first message', async () => {
    const store = memoryStore(seed());
    const result = await send(store);
    const id = profileThreadId('host-abc', 'owner1', 'org1');
    assert.equal(result.threadId, id);
    assert.equal(result.created, true);

    const thread = store.docs.get(`threads/${id}`);
    assert.equal(thread.origin, 'profile');
    assert.equal(thread.request, undefined);
    assert.deepEqual(thread.participantIds, ['org1', 'owner1']);
    assert.equal(thread.organizerId, 'org1');
    assert.equal(thread.ownerId, 'owner1');
    assert.equal(thread.spaceName, 'Two Locals');
    assert.equal(thread.ownerName, 'Sam');
    assert.equal(thread.lastMessage, 'We’d love to host your next night.');

    const message = store.docs.get(`threads/${id}/messages/m1`);
    assert.equal(message.authorId, 'owner1');
    assert.equal(message.body, 'We’d love to host your next night.');
  });

  it('refuses organisers who have not opted in, including old profiles', async () => {
    await rejects(send(memoryStore(seed()), { organiserId: 'org2' }), 'forbidden');
    await rejects(send(memoryStore(seed()), { organiserId: 'org3' }), 'forbidden');
    await rejects(send(memoryStore(seed()), { organiserId: 'nobody' }), 'not-found');
  });

  it('only lets an owner write on behalf of their own space', async () => {
    await rejects(send(memoryStore(seed()), { venueId: 'host-other' }), 'forbidden');
    await rejects(send(memoryStore(seed()), { venueId: 'host-missing' }), 'forbidden');
  });

  it('checks who is asking and what they wrote', async () => {
    await rejects(send(memoryStore(seed()), { uid: undefined }), 'unauthenticated');
    await rejects(send(memoryStore(seed()), { organiserId: 'owner1' }), 'invalid-input');
    await rejects(send(memoryStore(seed()), { message: '   ' }), 'invalid-input');
    await rejects(
      send(memoryStore(seed()), { message: 'x'.repeat(MESSAGE_MAX + 1) }),
      'invalid-input',
    );
    await rejects(send(memoryStore(seed()), { organiserId: '../users/x' }), 'invalid-input');
  });

  it('continues an existing conversation even after discovery is turned off', async () => {
    const store = memoryStore(seed());
    await send(store);
    store.docs.set('users/org1', { name: 'Emma', discoverable: false });
    const again = await send(store, { message: 'Following up', messageId: 'm2' });
    assert.equal(again.created, false);
    const thread = store.docs.get(`threads/${again.threadId}`);
    assert.equal(thread.lastMessage, 'Following up');
    assert.ok(store.docs.get(`threads/${again.threadId}/messages/m2`));
  });
});

describe('renderOrganiserEnquiryEmail', () => {
  it('escapes the owner’s words and links to messages', () => {
    const { subject, html, text } = renderOrganiserEnquiryEmail({
      ownerName: 'Sam',
      spaceName: 'Two Locals',
      organiserName: 'Emma',
      message: '<script>hi</script>',
      origin: 'https://godibz.com',
    });
    assert.match(subject, /Sam from Two Locals/);
    assert.ok(!html.includes('<script>hi'));
    assert.ok(html.includes('https://godibz.com/messages'));
    assert.ok(text.includes('<script>hi</script>'));
  });
});
