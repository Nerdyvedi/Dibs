/**
 * Security rules for organiser profiles and discovery: who can read a
 * profile, who can list them, who can edit one, and that the space's side can
 * never open a conversation from the client. Run against the Firestore
 * emulator:
 *
 *   cd scripts/rules-tests && npm ci && npm test
 */
import { readFile } from 'node:fs/promises';
import { after, before, beforeEach, describe, it } from 'node:test';

import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, getDocs, query, setDoc, updateDoc, where } from 'firebase/firestore';

const ORGANISER = 'organiser-1';
const HIDDEN = 'organiser-2';
const OWNER = 'owner-1';

let env;

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-dibs-rules-organisers',
    firestore: { rules: await readFile(new URL('../../firestore.rules', import.meta.url), 'utf8') },
  });
});

after(async () => {
  await env?.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, 'users', ORGANISER), { name: 'Emma', discoverable: true });
    await setDoc(doc(db, 'users', HIDDEN), { name: 'Hidden' });
    await setDoc(doc(db, 'users', OWNER), { name: 'Sam', role: 'host' });
  });
});

const as = (uid) => env.authenticatedContext(uid).firestore();
const anonymous = () => env.unauthenticatedContext().firestore();

describe('organiser profiles', () => {
  it('any signed-in person can open one profile, discoverable or not', async () => {
    await assertSucceeds(getDoc(doc(as(OWNER), 'users', HIDDEN)));
    await assertSucceeds(getDoc(doc(as(OWNER), 'users', ORGANISER)));
    await assertFails(getDoc(doc(anonymous(), 'users', ORGANISER)));
  });

  it('lists only discoverable profiles, and only to someone signed in', async () => {
    const discoverable = query(collection(as(OWNER), 'users'), where('discoverable', '==', true));
    const found = await assertSucceeds(getDocs(discoverable));
    assert(found.docs.map((d) => d.id).join() === ORGANISER);

    await assertFails(getDocs(collection(as(OWNER), 'users')));
    await assertFails(
      getDocs(query(collection(anonymous(), 'users'), where('discoverable', '==', true))),
    );
  });

  it('only the owner can edit a profile, with fields of the right shape', async () => {
    await assertSucceeds(
      updateDoc(doc(as(ORGANISER), 'users', ORGANISER), { bio: 'Supper clubs', discoverable: false }),
    );
    await assertFails(updateDoc(doc(as(OWNER), 'users', ORGANISER), { bio: 'Hijacked' }));
    await assertFails(updateDoc(doc(as(ORGANISER), 'users', ORGANISER), { discoverable: 'yes' }));
    await assertFails(updateDoc(doc(as(ORGANISER), 'users', ORGANISER), { bio: 'x'.repeat(1001) }));
    await assertFails(updateDoc(doc(as(ORGANISER), 'users', ORGANISER), { admin: true }));
  });
});

describe('profile conversations', () => {
  it('a space owner cannot open a conversation from the client', async () => {
    await assertFails(
      setDoc(doc(as(OWNER), 'threads', 'profile_x'), {
        origin: 'profile',
        organizerId: ORGANISER,
        ownerId: OWNER,
        participantIds: [ORGANISER, OWNER],
        status: 'new',
      }),
    );
  });

  it('an organiser cannot label their own request as a profile enquiry', async () => {
    await assertFails(
      setDoc(doc(as(ORGANISER), 'threads', 't1'), {
        origin: 'profile',
        organizerId: ORGANISER,
        ownerId: OWNER,
        participantIds: [ORGANISER, OWNER],
        status: 'new',
      }),
    );
    await assertSucceeds(
      setDoc(doc(as(ORGANISER), 'threads', 't2'), {
        origin: 'request',
        organizerId: ORGANISER,
        ownerId: OWNER,
        participantIds: [ORGANISER, OWNER],
        status: 'new',
      }),
    );
  });

  it('both sides keep messaging an existing profile conversation', async () => {
    await env.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), 'threads', 'profile_t'), {
        origin: 'profile',
        organizerId: ORGANISER,
        ownerId: OWNER,
        participantIds: [ORGANISER, OWNER],
        status: 'new',
      });
    });
    await assertSucceeds(
      setDoc(doc(as(ORGANISER), 'threads', 'profile_t', 'messages', 'm1'), {
        body: 'Hello!',
        authorId: ORGANISER,
      }),
    );
    await assertSucceeds(
      updateDoc(doc(as(OWNER), 'threads', 'profile_t'), { lastMessage: 'Hi' }),
    );
    await assertFails(
      updateDoc(doc(as(ORGANISER), 'threads', 'profile_t'), { origin: 'request' }),
    );
  });
});

function assert(condition) {
  if (!condition) throw new Error('assertion failed');
}
