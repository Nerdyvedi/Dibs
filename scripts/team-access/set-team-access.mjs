/**
 * Grants or revokes Dibs team access by setting the `admin` custom claim.
 *
 *   node set-team-access.mjs grant  person@example.com
 *   node set-team-access.mjs revoke person@example.com
 *   node set-team-access.mjs list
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

const [action, email] = process.argv.slice(2);

function fail(message) {
  console.error(`Error: ${message}`);
  process.exit(1);
}

if (!['grant', 'revoke', 'list'].includes(action)) {
  fail('usage: set-team-access.mjs grant|revoke <email>  or  set-team-access.mjs list');
}
if (action !== 'list' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email ?? '')) {
  fail('give the email address the person signs in to Dibs with.');
}

initializeApp({ credential: applicationDefault(), projectId: process.env.GCLOUD_PROJECT });
const auth = getAuth();

if (action === 'list') {
  let count = 0;
  let pageToken;
  do {
    const page = await auth.listUsers(1000, pageToken);
    for (const user of page.users) {
      if (user.customClaims?.admin === true) {
        console.log(user.email ?? '(no email)');
        count += 1;
      }
    }
    pageToken = page.pageToken;
  } while (pageToken);
  console.log(`${count} team member${count === 1 ? '' : 's'}.`);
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
