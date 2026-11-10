/**
 * Security rules for concierge requests, their internal notes, and the team
 * roster. Run against the Firestore emulator:
 *
 *   cd scripts/rules-tests && npm ci && npm test
 *
 * (The emulator needs Java. CI runs this on every pull request.)
 */
import { readFile } from 'node:fs/promises';
import { after, before, beforeEach, describe, it } from 'node:test';

import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';

const ORGANIZER = 'organizer-1';
const STRANGER = 'stranger-1';
const TEAM = 'team-1';
const LEFT_TEAM = 'former-team-1';

let env;

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-dibs-rules',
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
    await setDoc(doc(db, 'team', TEAM), { name: 'Team Member', email: 'team@example.com' });
    await setDoc(doc(db, 'concierge_requests', 'existing'), {
      organizerId: ORGANIZER,
      organizerName: 'Olivia',
      kind: 'party',
      occasion: 'Birthday',
      headcount: 30,
      dateISO: '2026-11-21',
      status: 'submitted',
    });
    await setDoc(doc(db, 'concierge_requests', 'booked'), {
      organizerId: ORGANIZER,
      organizerName: 'Olivia',
      kind: 'party',
      occasion: 'Birthday',
      headcount: 30,
      dateISO: '2026-11-21',
      status: 'booked',
    });
    await setDoc(doc(db, 'concierge_requests', 'assigned-to-leaver'), {
      organizerId: ORGANIZER,
      organizerName: 'Olivia',
      kind: 'party',
      occasion: 'Birthday',
      headcount: 30,
      dateISO: '2026-11-21',
      status: 'planning',
      assigneeId: LEFT_TEAM,
      assigneeName: 'Gone',
    });
  });
});

function organizer() {
  return env.authenticatedContext(ORGANIZER, { email: 'olivia@example.com' }).firestore();
}
function stranger() {
  return env.authenticatedContext(STRANGER).firestore();
}
function team() {
  return env.authenticatedContext(TEAM, { admin: true }).firestore();
}
function anonymous() {
  return env.unauthenticatedContext().firestore();
}

function newRequest(overrides = {}) {
  return {
    organizerId: ORGANIZER,
    organizerName: 'Olivia',
    organizerEmail: 'olivia@example.com',
    kind: 'party',
    occasion: 'Birthday',
    headcount: 30,
    dateISO: '2026-11-21',
    nearLabel: '2040 Market St',
    nearLat: 39.95,
    nearLng: -75.17,
    startMinutes: 1140,
    notes: 'Lively, with food and drinks',
    status: 'submitted',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    statusChangedAt: serverTimestamp(),
    ...overrides,
  };
}

const stamp = () => ({ updatedAt: serverTimestamp(), statusChangedAt: serverTimestamp() });

describe('creating a request', () => {
  it('lets an organizer submit their own', async () => {
    await assertSucceeds(addDoc(collection(organizer(), 'concierge_requests'), newRequest()));
  });

  it('accepts the minimum fields', async () => {
    const { nearLabel, nearLat, nearLng, startMinutes, notes, organizerEmail, ...minimum } = newRequest();
    await assertSucceeds(addDoc(collection(organizer(), 'concierge_requests'), minimum));
  });

  it('refuses a request filed as someone else', async () => {
    await assertFails(addDoc(collection(stranger(), 'concierge_requests'), newRequest()));
  });

  it('refuses signed-out visitors', async () => {
    await assertFails(addDoc(collection(anonymous(), 'concierge_requests'), newRequest()));
  });

  it('refuses an email that is not the account’s own', async () => {
    await assertFails(
      addDoc(collection(organizer(), 'concierge_requests'), newRequest({ organizerEmail: 'x@evil.com' })),
    );
  });

  it('refuses to start past "submitted" or pre-assigned', async () => {
    await assertFails(addDoc(collection(organizer(), 'concierge_requests'), newRequest({ status: 'booked' })));
    await assertFails(
      addDoc(collection(organizer(), 'concierge_requests'), newRequest({ assigneeId: TEAM })),
    );
  });

  it('refuses out-of-range or malformed answers', async () => {
    const db = organizer();
    for (const bad of [
      { headcount: 1 },
      { headcount: 401 },
      { headcount: 2.5 },
      { kind: 'rave' },
      { occasion: '' },
      { dateISO: '21/11/2026' },
      { startMinutes: 1440 },
      { notes: 'x'.repeat(2001) },
      { nearLat: 91 },
    ]) {
      await assertFails(addDoc(collection(db, 'concierge_requests'), newRequest(bad)));
    }
  });

  it('refuses client-chosen timestamps', async () => {
    await assertFails(
      addDoc(collection(organizer(), 'concierge_requests'), newRequest({ createdAt: new Date(0) })),
    );
  });
});

describe('reading requests', () => {
  it('lets the organizer and the team read, nobody else', async () => {
    await assertSucceeds(getDoc(doc(organizer(), 'concierge_requests', 'existing')));
    await assertSucceeds(getDoc(doc(team(), 'concierge_requests', 'existing')));
    await assertFails(getDoc(doc(stranger(), 'concierge_requests', 'existing')));
    await assertFails(getDoc(doc(anonymous(), 'concierge_requests', 'existing')));
  });

  it('lets an organizer list only their own', async () => {
    const db = organizer();
    await assertSucceeds(getDocs(query(collection(db, 'concierge_requests'), where('organizerId', '==', ORGANIZER))));
    await assertFails(getDocs(collection(db, 'concierge_requests')));
  });

  it('lets the team list everything', async () => {
    await assertSucceeds(getDocs(collection(team(), 'concierge_requests')));
  });
});

describe('team updates', () => {
  it('can move the status and assign a team member', async () => {
    await assertSucceeds(
      updateDoc(doc(team(), 'concierge_requests', 'existing'), {
        status: 'planning',
        assigneeId: TEAM,
        assigneeName: 'Team Member',
        ...stamp(),
      }),
    );
  });

  it('cannot assign someone who is not on the team', async () => {
    await assertFails(
      updateDoc(doc(team(), 'concierge_requests', 'existing'), {
        assigneeId: STRANGER,
        assigneeName: 'Stranger',
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it('can still move a request assigned to someone who left', async () => {
    await assertSucceeds(
      updateDoc(doc(team(), 'concierge_requests', 'assigned-to-leaver'), { status: 'awaiting_decision', ...stamp() }),
    );
  });

  it('cannot rewrite the organizer’s answers', async () => {
    await assertFails(
      updateDoc(doc(team(), 'concierge_requests', 'existing'), { headcount: 300, updatedAt: serverTimestamp() }),
    );
  });

  it('must stamp a status change and use a known status', async () => {
    await assertFails(
      updateDoc(doc(team(), 'concierge_requests', 'existing'), { status: 'planning', updatedAt: serverTimestamp() }),
    );
    await assertFails(updateDoc(doc(team(), 'concierge_requests', 'existing'), { status: 'lost', ...stamp() }));
  });

  it('is not available to a non-team account', async () => {
    await assertFails(updateDoc(doc(stranger(), 'concierge_requests', 'existing'), { status: 'planning', ...stamp() }));
  });
});

describe('organizer updates', () => {
  it('can close their own request', async () => {
    await assertSucceeds(updateDoc(doc(organizer(), 'concierge_requests', 'existing'), { status: 'closed', ...stamp() }));
  });

  it('cannot close a booked request or set any other status', async () => {
    await assertFails(updateDoc(doc(organizer(), 'concierge_requests', 'booked'), { status: 'closed', ...stamp() }));
    await assertFails(updateDoc(doc(organizer(), 'concierge_requests', 'existing'), { status: 'booked', ...stamp() }));
  });

  it('cannot assign themselves a team member', async () => {
    await assertFails(
      updateDoc(doc(organizer(), 'concierge_requests', 'existing'), { assigneeId: TEAM, updatedAt: serverTimestamp() }),
    );
  });
});

describe('internal notes', () => {
  const note = (overrides = {}) => ({
    authorId: TEAM,
    authorName: 'Team Member',
    text: 'Called the venue, waiting to hear back.',
    createdAt: serverTimestamp(),
    ...overrides,
  });

  it('the team can write and read them', async () => {
    const db = team();
    await assertSucceeds(addDoc(collection(db, 'concierge_requests', 'existing', 'notes'), note()));
    await assertSucceeds(getDocs(collection(db, 'concierge_requests', 'existing', 'notes')));
  });

  it('the organizer can neither read nor write them', async () => {
    const db = organizer();
    await assertFails(getDocs(collection(db, 'concierge_requests', 'existing', 'notes')));
    await assertFails(
      addDoc(collection(db, 'concierge_requests', 'existing', 'notes'), note({ authorId: ORGANIZER })),
    );
  });

  it('cannot be signed as someone else, or edited later', async () => {
    const db = team();
    await assertFails(addDoc(collection(db, 'concierge_requests', 'existing', 'notes'), note({ authorId: 'other' })));
    const ref = await addDoc(collection(db, 'concierge_requests', 'existing', 'notes'), note());
    await assertFails(updateDoc(ref, { text: 'Rewritten' }));
  });
});

describe('team roster', () => {
  it('is readable by the team only, and writable by no client', async () => {
    await assertSucceeds(getDoc(doc(team(), 'team', TEAM)));
    await assertFails(getDoc(doc(organizer(), 'team', TEAM)));
    await assertFails(setDoc(doc(team(), 'team', STRANGER), { name: 'Sneaky' }));
  });
});
