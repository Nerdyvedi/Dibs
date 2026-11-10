/**
 * Grants or revokes Dibs team access by setting the `admin` custom claim.
 *
 *   node set-team-access.mjs grant  person@example.com
 *   node set-team-access.mjs revoke person@example.com
 *   node set-team-access.mjs list
 *   node set-team-access.mjs sync
 *
 * Alongside the claim, it keeps the team roster (Firestore `team/{uid}`, name
 * and email) so requests can be assigned by name. Grant adds the person,
 * revoke removes them, and sync rebuilds the roster from whoever actually
 * holds the claim. The database is FIRESTORE_DATABASE (default "default",
 * the app's named database).
 *
 * Credentials come from GOOGLE_APPLICATION_CREDENTIALS (a service-account
 * key file) and the project from GCLOUD_PROJECT. In CI both are set by the
 * "Team access" workflow from the existing deploy secret; nobody handles the
 * key directly.
 *
 * The person must have signed in to Dibs once, so their account exists.
 * A grant takes effect the next time their ID token refreshes (within the
 * hour, or at once if they sign out and in). A revoke also ends their
 * sessions, so access stops at their next request rather than an hour later.
 */
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

const [action, email] = process.argv.slice(2);

function fail(message) {
  console.error(`Error: ${message}`);
  process.exit(1);
}

const NEEDS_EMAIL = ['grant', 'revoke'];
if (![...NEEDS_EMAIL, 'list', 'sync'].includes(action)) {
  fail('usage: set-team-access.mjs grant|revoke <email>  or  set-team-access.mjs list|sync');
}
if (NEEDS_EMAIL.includes(action) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email ?? '')) {
  fail('give the email address the person signs in to Dibs with.');
}

const app = initializeApp({ credential: applicationDefault(), projectId: process.env.GCLOUD_PROJECT });
const auth = getAuth(app);
const roster = getFirestore(app, process.env.FIRESTORE_DATABASE || 'default').collection('team');

function rosterEntry(user) {
  return {
    name: user.displayName?.trim() || user.email || 'Team member',
    email: user.email ?? null,
    updatedAt: FieldValue.serverTimestamp(),
  };
}

/** Everyone who holds the claim, across every page of users. */
async function teamMembers() {
  const members = [];
  let pageToken;
  do {
    const page = await auth.listUsers(1000, pageToken);
    members.push(...page.users.filter((user) => user.customClaims?.admin === true));
    pageToken = page.pageToken;
  } while (pageToken);
  return members;
}

if (action === 'list') {
  const members = await teamMembers();
  for (const member of members) console.log(member.email ?? '(no email)');
  console.log(`${members.length} team member${members.length === 1 ? '' : 's'}.`);
  process.exit(0);
}

if (action === 'sync') {
  const members = await teamMembers();
  const keep = new Set(members.map((member) => member.uid));
  for (const member of members) await roster.doc(member.uid).set(rosterEntry(member));
  const stale = (await roster.get()).docs.filter((entry) => !keep.has(entry.id));
  for (const entry of stale) await entry.ref.delete();
  console.log(`Roster synced: ${members.length} on the team, ${stale.length} removed.`);
  process.exit(0);
}

let user;
try {
  user = await auth.getUserByEmail(email);
} catch (error) {
  if (error?.code === 'auth/user-not-found') {
    fail(`no Dibs account for ${email}. They need to sign in to Dibs once first.`);
  }
  throw error;
}

// Keep any other claims the account has; only `admin` is ours to change.
const claims = { ...(user.customClaims ?? {}) };
if (action === 'grant') {
  claims.admin = true;
} else {
  delete claims.admin;
}

await auth.setCustomUserClaims(user.uid, claims);

if (action === 'grant') {
  await roster.doc(user.uid).set(rosterEntry(user));
} else {
  await roster.doc(user.uid).delete();
}

if (action === 'revoke') {
  // Without this, a revoked member keeps access until their current ID token
  // expires, up to an hour.
  await auth.revokeRefreshTokens(user.uid);
}

console.log(
  action === 'grant'
    ? `Granted team access to ${email}. It applies after their next sign-in or within the hour.`
    : `Revoked team access from ${email} and signed them out everywhere.`,
);
