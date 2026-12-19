/**
 * Security rules for venue owner onboarding. The ownership rules themselves
 * live in the functions (functions/onboarding.test.js); what these prove is
 * that a client cannot go around them — no direct claim, no direct edit, no
 * reading anyone's invitation, and no forged welcome.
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
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';

const OWNER = 'owner-1';
const OTHER = 'other-1';

let env;

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-dibs-rules-onboarding',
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
    await setDoc(doc(db, 'listings', 'two-locals'), {
      venueId: 'two-locals',
      ownerId: OWNER,
      name: 'Two Locals',
      photos: [],
    });
    await setDoc(doc(db, 'invitations', 'invite-1'), {
      venueId: 'mural-city',
      email: 'owner@example.com',
      token: 'secret-token',
      status: 'pending',
    });
    await setDoc(doc(db, 'users', OWNER, 'notifications', 'welcome'), {
      kind: 'welcome',
      venueId: 'two-locals',
      createdAt: Timestamp.now(),
      dismissedAt: null,
    });
    await setDoc(doc(db, 'mail', `welcome-${OWNER}`), { to: 'owner@example.com', status: 'sent' });
    await setDoc(doc(db, 'analytics_events', 'e1'), { name: 'space_claimed' });
    await setDoc(doc(db, 'venues', 'two-locals'), { name: 'Two Locals', origin: 'catalogue' });
  });
});

const owner = () =>
  env.authenticatedContext(OWNER, { email: 'owner@example.com', email_verified: true }).firestore();
const other = () => env.authenticatedContext(OTHER).firestore();
const team = () => env.authenticatedContext('team-1', { admin: true }).firestore();
const anonymous = () => env.unauthenticatedContext().firestore();

describe('listings', () => {
  it('are public to read, one at a time and as a list', async () => {
    await assertSucceeds(getDoc(doc(anonymous(), 'listings', 'two-locals')));
    await assertSucceeds(getDocs(collection(anonymous(), 'listings')));
    await assertSucceeds(
      getDocs(query(collection(owner(), 'listings'), where('ownerId', '==', OWNER))),
    );
  });

  it('cannot be claimed by writing one, even with a verified email', async () => {
    await assertFails(
      setDoc(doc(owner(), 'listings', 'mural-city'), { venueId: 'mural-city', ownerId: OWNER }),
    );
    await assertFails(
      setDoc(doc(other(), 'listings', 'mural-city'), { venueId: 'mural-city', ownerId: OTHER }),
    );
  });

  it('cannot be edited, reassigned or deleted directly — not even by the owner', async () => {
    await assertFails(updateDoc(doc(owner(), 'listings', 'two-locals'), { name: 'New name' }));
    await assertFails(updateDoc(doc(other(), 'listings', 'two-locals'), { ownerId: OTHER }));
    await assertFails(deleteDoc(doc(owner(), 'listings', 'two-locals')));
    await assertFails(updateDoc(doc(team(), 'listings', 'two-locals'), { ownerId: OTHER }));
  });
});

describe('venue records', () => {
  it('are public to read', async () => {
    await assertSucceeds(getDoc(doc(anonymous(), 'venues', 'two-locals')));
    await assertSucceeds(getDocs(collection(anonymous(), 'venues')));
  });

  it('are written only by the admin portal’s function — not even by the team', async () => {
    for (const db of [anonymous(), owner(), other(), team()]) {
      await assertFails(setDoc(doc(db, 'venues', 'new-venue'), { name: 'Made up' }));
      await assertFails(updateDoc(doc(db, 'venues', 'two-locals'), { name: 'Renamed' }));
      await assertFails(deleteDoc(doc(db, 'venues', 'two-locals')));
    }
  });
});

describe('the audit log', () => {
  it('is closed to every client, the team included', async () => {
    for (const db of [anonymous(), owner(), other(), team()]) {
      await assertFails(getDocs(collection(db, 'audit_logs')));
      await assertFails(setDoc(doc(db, 'audit_logs', 'forged'), { action: 'venue.create' }));
    }
  });
});

describe('invitations, analytics and mail', () => {
  it('are hidden from everyone but the team', async () => {
    for (const db of [anonymous(), owner(), other()]) {
      await assertFails(getDoc(doc(db, 'invitations', 'invite-1')));
      await assertFails(getDocs(collection(db, 'invitations')));
      await assertFails(getDoc(doc(db, 'analytics_events', 'e1')));
      await assertFails(getDoc(doc(db, 'mail', `welcome-${OWNER}`)));
    }
    await assertSucceeds(getDocs(collection(team(), 'invitations')));
    await assertSucceeds(getDoc(doc(team(), 'analytics_events', 'e1')));
  });

  it('are written only by the functions', async () => {
    for (const db of [anonymous(), owner(), team()]) {
      await assertFails(
        setDoc(doc(db, 'invitations', 'invite-2'), { venueId: 'x', status: 'pending' }),
      );
      await assertFails(updateDoc(doc(db, 'invitations', 'invite-1'), { status: 'redeemed' }));
      await assertFails(setDoc(doc(db, 'analytics_events', 'e2'), { name: 'space_claimed' }));
      await assertFails(setDoc(doc(db, 'mail', 'm'), { to: 'x@example.com' }));
    }
  });
});

describe('notifications', () => {
  const welcome = (db, uid = OWNER) => doc(db, 'users', uid, 'notifications', 'welcome');

  it('the person can read and dismiss their own', async () => {
    await assertSucceeds(getDoc(welcome(owner())));
    await assertSucceeds(updateDoc(welcome(owner()), { dismissedAt: serverTimestamp() }));
  });

  it('cannot be rewritten, created or read by anyone else', async () => {
    await assertFails(updateDoc(welcome(owner()), { venueId: 'mural-city' }));
    await assertFails(updateDoc(welcome(owner()), { dismissedAt: Timestamp.fromMillis(0) }));
    await assertFails(
      setDoc(doc(owner(), 'users', OWNER, 'notifications', 'fake'), { kind: 'welcome' }),
    );
    await assertFails(deleteDoc(welcome(owner())));
    await assertFails(getDoc(welcome(other())));
    await assertFails(getDoc(welcome(anonymous())));
  });
});
