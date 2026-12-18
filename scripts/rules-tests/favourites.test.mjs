/**
 * Security rules for a person's own data: their profile and their private
 * favourites. Run against the Firestore emulator:
 *
 *   cd scripts/rules-tests && npm ci && npm test
 *
 * Uses its own project id so it can run alongside the other rules tests
 * without either clearing the other's data.
 */
import { readFile } from 'node:fs/promises';
import { after, before, beforeEach, describe, it } from 'node:test';

import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
} from 'firebase/firestore';

const OWNER = 'owner-1';
const OTHER = 'other-1';

let env;

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-dibs-rules-favourites',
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
    await setDoc(doc(db, 'users', OWNER), { name: 'Owner', role: 'organizer' });
    await setDoc(doc(db, 'users', OWNER, 'favourites', 'two-locals'), {
      savedAt: Timestamp.now(),
    });
  });
});

const owner = () => env.authenticatedContext(OWNER).firestore();
const other = () => env.authenticatedContext(OTHER).firestore();
const anonymous = () => env.unauthenticatedContext().firestore();

const favourite = (db, uid, venue) => doc(db, 'users', uid, 'favourites', venue);
const favourites = (db, uid) =>
  query(collection(db, 'users', uid, 'favourites'), orderBy('savedAt', 'desc'));

describe('favourites: the owner', () => {
  it('can list, save and remove their own', async () => {
    await assertSucceeds(getDocs(favourites(owner(), OWNER)));
    await assertSucceeds(
      setDoc(favourite(owner(), OWNER, 'philly-brewing'), { savedAt: serverTimestamp() }),
    );
    await assertSucceeds(deleteDoc(favourite(owner(), OWNER, 'two-locals')));
  });

  it('saving the same venue again rewrites the one document', async () => {
    await assertSucceeds(
      setDoc(favourite(owner(), OWNER, 'two-locals'), { savedAt: serverTimestamp() }),
    );
  });

  it('cannot store anything but the server time', async () => {
    await assertFails(
      setDoc(favourite(owner(), OWNER, 'philly-brewing'), {
        savedAt: serverTimestamp(),
        note: 'anything else',
      }),
    );
    await assertFails(
      setDoc(favourite(owner(), OWNER, 'philly-brewing'), {
        savedAt: Timestamp.fromMillis(0),
      }),
    );
    await assertFails(setDoc(favourite(owner(), OWNER, 'philly-brewing'), {}));
  });
});

describe('favourites: everyone else', () => {
  it('another account cannot read, list, add or remove them', async () => {
    await assertFails(getDoc(favourite(other(), OWNER, 'two-locals')));
    await assertFails(getDocs(favourites(other(), OWNER)));
    await assertFails(
      setDoc(favourite(other(), OWNER, 'philly-brewing'), { savedAt: serverTimestamp() }),
    );
    await assertFails(deleteDoc(favourite(other(), OWNER, 'two-locals')));
  });

  it('a signed-out visitor cannot touch them', async () => {
    await assertFails(getDoc(favourite(anonymous(), OWNER, 'two-locals')));
    await assertFails(getDocs(favourites(anonymous(), OWNER)));
    await assertFails(
      setDoc(favourite(anonymous(), OWNER, 'philly-brewing'), { savedAt: serverTimestamp() }),
    );
  });
});

describe('profiles', () => {
  it('cannot be deleted by a client, even the owner (the deleteAccount function does it)', async () => {
    await assertFails(deleteDoc(doc(owner(), 'users', OWNER)));
    await assertFails(deleteDoc(doc(other(), 'users', OWNER)));
  });

  it('cannot be written by anyone but the owner', async () => {
    await assertFails(setDoc(doc(other(), 'users', OWNER), { name: 'Someone else' }));
    await assertSucceeds(setDoc(doc(owner(), 'users', OWNER), { name: 'Owner' }, { merge: true }));
  });

  it('are not readable signed out', async () => {
    await assertFails(getDoc(doc(anonymous(), 'users', OWNER)));
  });
});
