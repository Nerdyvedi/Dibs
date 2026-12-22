# Firebase setup

One-time steps to point the app at a Firebase project.

## 1. Create the project

1. Go to the [Firebase console](https://console.firebase.google.com/) and create
   a project (name it `dibs` or similar). Analytics is optional and
   not used by the app.
2. In the project, click the **Web** icon (`</>`) to register a web app. Name it
   `The Space Fix`. Skip Firebase Hosting.
3. Copy the config values shown on the next screen.

The Firebase JS SDK is used rather than React Native Firebase, because the JS
SDK runs in Expo Go and needs no native build.

## 2. Add the config locally

Create a file named `.env.local` in the project root:

```
EXPO_PUBLIC_FIREBASE_API_KEY=...
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=thespacefix.com
EXPO_PUBLIC_FIREBASE_PROJECT_ID=your-project
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=your-project.firebasestorage.app
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
EXPO_PUBLIC_FIREBASE_APP_ID=1:...:web:...
```

Every value comes from the console except `AUTH_DOMAIN`, which the console
reports as `<project>.firebaseapp.com`. We override it on purpose — see
[serving the sign-in helper from our own domain](#serving-the-sign-in-helper-from-our-own-domain).

If the console shows your database with a name other than `(default)` —
including one literally called `default` — add its id as well:

```
EXPO_PUBLIC_FIREBASE_DB_ID=default
```

Firestore's implicit default database is addressed as `(default)`, and the SDK
assumes it. A named database is a different database; asking for the wrong one
fails with an unhelpful `NOT_FOUND` on every read and write.

`.env.local` is gitignored. These values are not secrets — Firebase web config
is visible in any client bundle, and access is enforced by security rules, not
by hiding the config. They stay out of the repo because they differ per
environment.

`EXPO_PUBLIC_` variables are inlined at build time, so **restart the dev
server** after creating or changing this file.

## 3. Enable Authentication

In the console: **Authentication → Get started → Sign-in method**, and enable
two providers:

- **Google** — the only way into the app. It asks for a project support email;
  your own is fine.
- **Email/Password** — not offered anywhere in the app, and deliberately
  enabled anyway, because `npm run seed` and `npm run diagnose` sign in with it.
  Turning it off breaks both scripts. Turn on **Email link (passwordless
  sign-in)** under it as well; the sign-in dialog offers it.

**Project settings → General → Public-facing name**: set it to **Dibs**. It is
the name Google's consent screen and any Firebase-sent email show.

Then **Authentication → Settings → Authorized domains**. `localhost` and
`<project>.firebaseapp.com` are there by default; the custom domain is not.
Sign-in from an unlisted domain fails with `auth/unauthorized-domain` no matter
how correct the code is, so add `thespacefix.com`.

### The brand is on one domain and auth is on another, deliberately

The app is Dibs and is served from `godibz.com`. `authDomain` still points at
`thespacefix.com`, and every console setting below — authorized domains, the
OAuth redirect URI — is still registered against that name. That is a choice,
not drift: moving the auth domain costs a second OAuth redirect URI, another
round of console edits, and a window where sign-in is broken, and it buys only
the wording on Google's consent screen.

Two consequences to keep in mind:

- Google's consent screen asks people to continue to **thespacefix.com**. Sign
  in works; it just names a domain a Dibs user has never seen. Worth fixing
  before showing this to venues who do not know you.
- **`thespacefix.com` has to stay registered.** Sign-in routes through its
  `/__/auth/handler`, so letting the domain lapse breaks sign-in on Dibs
  entirely. It is not a spare domain any more; it is load-bearing.

To move it: point `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN` at `godibz.com`, add
`https://godibz.com/__/auth/handler` to the OAuth web client, and make sure
`godibz.com` is in Authorized domains. Then the rest of this section applies to
that name instead.

### Serving the sign-in helper from our own domain

By default `authDomain` is `<project>.firebaseapp.com`, which has two costs:
Google's consent screen asks the person to "continue to
common-grounds-8eaeb.firebaseapp.com" — someone else's project, as far as a
café owner can tell — and the sign-in helper is then a third-party origin, so
`signInWithRedirect` breaks under the storage partitioning that Safari 16.1+,
Firefox 109+ and Chrome M115+ all now apply. Popups survive that; redirects do
not, which closes off the fallback we would want on mobile Safari.

Firebase Hosting serves the helper at `/__/auth/*` on **every** domain attached
to the project, including the custom one, so the fix is to point `authDomain`
at the domain that already serves the app:

```
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=thespacefix.com
```

It has to be the app's own domain, not a subdomain like `auth.thespacefix.com`.
A subdomain is a different origin, so it would still be third-party storage —
it would fix the wording on the consent screen and none of the rest, while
costing a DNS record and a certificate.

Two things have to be true before that value goes live, or sign-in fails with
`redirect_uri_mismatch`:

1. **Google Cloud console → APIs & Services → Credentials**, open the OAuth
   2.0 Web client Firebase created, and add
   `https://thespacefix.com/__/auth/handler` to **Authorized redirect URIs**.
   The trailing `/__/auth/handler` matters.
2. `thespacefix.com` is in Authorized domains, per above.

### The sign-in email

Firebase's own sign-in email comes from `noreply@<project>.firebaseapp.com`
and can only be lightly edited, so we send our own. The `sendSignInEmail`
function (in `functions/index.js`) generates the one-time link with the Admin
SDK and sends a branded email through [Resend](https://resend.com) from
`Dibs <noreply@godibz.com>`. The template is in `functions/sign-in-email.js`;
its logo is served from `public/email/dibs-wordmark.png`.

One-time setup, and all of it before the function first deploys — a missing
secret fails the deploy, which stops the site deploying too:

1. **Resend → Domains → Add domain** `godibz.com`, and add the records it shows
   at the DNS provider: an SPF `TXT` and an `MX` on the `send` subdomain, and
   a DKIM `TXT` at `resend._domainkey`. Add a DMARC record if there is none:
   `TXT _dmarc.godibz.com "v=DMARC1; p=none;"`. Wait for **Verified**.
2. In that domain's settings, turn **click tracking off** (open tracking too).
   Click tracking rewrites every link through Resend's servers, which would
   put each sign-in link in a third party's logs and change its address.
3. **Resend → API keys**: a key with *Sending access* restricted to
   `godibz.com`. Store it as a secret, never in the repo:

   ```bash
   npx firebase-tools functions:secrets:set RESEND_API_KEY
   ```

4. The CI service account deploys functions, and a function with a secret
   needs it to read the secret and grant the runtime access: give it
   **Secret Manager Admin** (`roles/secretmanager.admin`) in Google Cloud
   console → IAM.
5. Optional: a Firestore **TTL policy** on collection group `signInThrottle`,
   field `expireAt`, so rate-limit records delete themselves. They are tiny
   and keyed by hashes, so this is housekeeping only.

Rate limits: five emails an hour per address (at least 30 seconds apart) and
twenty an hour per IP. The link itself is never returned to the browser,
logged or stored.

The link in the email goes straight to `/auth/finish` on our own domain with
Firebase's one-time code attached, rather than through Firebase's action
handler on `firebaseapp.com`. With the Auth emulator configured, the app
falls back to Firebase's own send, and the emulator prints the link.

### Venue owner onboarding

The invitation flow (see `docs/data-model.md`) needs nothing new to set up:
its functions use the same `RESEND_API_KEY` secret and sender as the sign-in
email, and its rules ship with the others. Two things to know:

- The welcome email links to `/hosting/listings` on the site the owner
  claimed from; invitation links are built from the page the team generated
  them on, so generate them on the live site.
- Invitation links depend on the Hosting rewrite for `/invite/*` in
  `firebase.json`: the static export has a single `invite/[token].html` page.
- To give someone the team tool at `/team/invitations`, grant them team
  access as for the concierge console.

### The admin portal (admin.godibz.com)

An internal portal at `/admin` in the same build (`src/app/admin`), linked
from nowhere on the public site. Every screen talks to one callable,
`adminApi` (`functions/index.js`, rules in `functions/admin.js`), which checks
the caller's **verified** email against an allowlist on every request before
it reads anything. Frontend hiding decides nothing; neither does the `admin`
custom claim the team tool uses.

Before the first deploy that includes it, once:

1. **The allowlist.** At most two addresses, comma-separated. More than two,
   or none, closes the portal to everyone.

   ```bash
   npx firebase-tools functions:secrets:set ADMIN_EMAILS
   ```

   The functions deploy fails while this secret is missing, so set it before
   merging. Changing the list is the same command; redeploy functions after.
2. **The address.** Hosting → the `dibs-80a24` site → *Add custom domain* →
   `admin.godibz.com`, and add the DNS records it asks for. It serves the same
   build; on that host the app opens `/admin`, and invitation links it makes
   point at `godibz.com`.
3. **Sign-in.** Authentication → Settings → Authorized domains → add
   `admin.godibz.com`. (`functions/sign-in-email.js` already allows it as a
   continue URL.)

Signing in is the existing passwordless email link. Anyone can receive one —
that is the public sign-in — but only an allowlisted, verified address gets
anything from `adminApi`. Suspending an account disables it in Auth and
revokes its refresh tokens; admins cannot be suspended from the portal.

Locally, the Functions emulator reads the allowlist from
`functions/.secret.local` (git-ignored):

```
ADMIN_EMAILS=admin@dibs.test,second@dibs.test
RESEND_WEBHOOK_SECRET=whsec_bG9jYWwtb25seS1ub3QtYS1yZWFsLXNlY3JldA==
```

#### Delivery status for invitation emails

"Sent" in the Invitations table only means Resend accepted the email. Resend
reports what happened next through webhooks, to the `resendWebhook` function
(`functions/index.js`), which records it on the send (see `invitations` in
`docs/data-model.md`); the table then shows **Delivered**, **Bounced**,
**Marked as spam** or **Delayed** in place of "Sent". The function believes
nothing until the request's Svix signature checks out against the endpoint's
signing secret. Reports about sign-in emails, which share the Resend account,
are acknowledged and dropped.

Before the first deploy that includes it, once:

1. **The secret first.** The deploy fails while it is missing, and the
   endpoint's signing secret only exists once the endpoint does — so set a
   placeholder, deploy, then replace it:

   ```bash
   npx firebase-tools functions:secrets:set RESEND_WEBHOOK_SECRET
   ```

   Until the real one is set every webhook is refused with a 401 and nothing
   is recorded; Resend retries for a while, so reports sent meanwhile may
   still arrive.
2. **Resend → Webhooks → Add endpoint.** The URL is the function's own:
   `https://us-central1-common-grounds-8eaeb.cloudfunctions.net/resendWebhook`
   (the deploy prints it). Events: `email.delivered`, `email.bounced`,
   `email.complained` and `email.delivery_delayed`; others are ignored.
3. Copy the endpoint's **signing secret** (`whsec_…`), set it with the
   command above, and redeploy functions so the new version is read.
4. Resend's **Send test** on the endpoint should get a `204` back. A `401`
   means the secret doesn't match.

Emails sent before this was deployed never get a status beyond "Sent". Under
the emulators nothing is sent, so nothing is reported; to try the endpoint
locally, sign a sample payload with the `.secret.local` value above.

## 4. Create the Firestore database

**Firestore Database → Create database**. Choose a region close to your users
(`nam5` covers the US). Start in **production mode** — the rules in
`firestore.rules` replace the defaults.

## 5. Publish the security rules

Paste the contents of `firestore.rules` into **Firestore Database → Rules** and
publish, or deploy with the Firebase CLI:

```bash
npx firebase-tools deploy --only firestore:rules
```

## 6. Enable Cloud Storage for photos

**Build → Storage → Get started**. Accept the default bucket, choose the same
region as Firestore.

Then open the **Rules** tab there and replace the contents with
`storage.rules` from the repo, and publish. Listing photos are stored at
`spaces/{ownerId}/{spaceId}/cover.jpg`; the rules allow a host to write only
under their own uid, cap uploads at 5MB and require an image content type.

Without this step, choosing a photo works but saving the listing fails on
upload.

## 7. Seed the space listings

With `.env.local` in place:

```bash
npm run seed
```

This writes the Philadelphia spaces in `scripts/seed-data.mjs` to the `spaces`
collection. It is safe to re-run: each space has a stable document id, so
re-seeding overwrites rather than duplicating.

The seed writes with the client SDK, so it needs a signed-in user whose uid is
listed as an admin in `firestore.rules`. Pass credentials as environment
variables:

```bash
SEED_EMAIL=you@example.com SEED_PASSWORD=... npm run seed
```

Create that account first via the app's sign-up screen, then copy its uid from
**Authentication → Users** into the `isAdmin()` function in `firestore.rules`
and publish the rules again.

## 7. Deploying the web app

The web build is hosted on Firebase Hosting, in the same project as the
database, so there is one console and one set of credentials.

```bash
npx firebase-tools login
npm run deploy
```

`npm run deploy` exports the web build and pushes `dist/` to Hosting. The
config lives in `firebase.json`; `cleanUrls` matters, because the static export
writes one HTML file per route and typed URLs would otherwise 404.

### Custom domain

**Hosting → Add custom domain**, then add the DNS records Firebase gives you at
your registrar. Certificates are issued automatically and take up to 24 hours.

### One step that is easy to miss

**Authentication → Settings → Authorized domains → Add domain.**

Firebase Auth refuses sign-in from any origin not on that list. The
`*.web.app` and `*.firebaseapp.com` domains are there by default; a custom
domain is not, and sign-in will fail on it with `auth/unauthorized-domain`
until it is added.

## 8. Automatic deploys

Merging to `main` builds and deploys; pull requests get their own preview URL
that expires after a week. The workflows are in `.github/workflows`.

Two things have to exist in the GitHub repository first.

### A service account, as a secret

```bash
npx firebase-tools init hosting:github
```

It creates a service account with deploy permission and stores it as a
repository secret. When it offers to write workflow files, decline — the ones
in `.github/workflows` already do the job, including the build-time
configuration it doesn't know about.

Then rename the secret it creates to **`FIREBASE_SERVICE_ACCOUNT`** under
**Settings → Secrets and variables → Actions**, or edit the workflows to match
the name it chose.

### The Firebase config, as repository variables

`EXPO_PUBLIC_*` values are inlined into the bundle at build time, so the
runner needs them — without them it deploys a bundle that cannot reach
Firebase at all.

Under **Settings → Secrets and variables → Actions → Variables**, add the same
seven names that are in `.env.local`:

```
EXPO_PUBLIC_FIREBASE_API_KEY
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN
EXPO_PUBLIC_FIREBASE_PROJECT_ID
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID
EXPO_PUBLIC_FIREBASE_APP_ID
EXPO_PUBLIC_FIREBASE_DB_ID
```

Variables rather than secrets: these identify the project and ship in every
client bundle. Access is controlled by the security rules, not by hiding them,
and secrets would be masked in the logs for no benefit.

### Rules deploy with the site

The Deploy workflow publishes `firestore.rules` and `storage.rules` on every
push to `main`, after the build succeeds and before the site goes out.

They were manual for a while, on the reasoning that a rules change can lock
everybody out and deserves watching. That reasoning was wrong in practice, and
in a specific way worth recording: the failure it actually produced was not a
bad rules change, it was **no** rules change. The `questions` collection
shipped and stayed broken with permission denied, because publishing was
something a person had to remember after the fact. Code and rules drifting
apart is the likelier accident, and a merge is exactly when they should move
together.

Rules go out *before* hosting, because our changes are additive and a bundle
that reads a new collection must not arrive ahead of the rules permitting it.
For a change that instead *removes* an allowance, deploy in the other order by
hand — publish the site first, then the rules — or the live bundle will be
denied for the length of one deploy.

Pull requests deliberately do not deploy rules. Rules are project-wide, with no
per-channel copy, so a preview build publishing them would apply an unreviewed
branch's rules to the live site.

`npm run deploy:rules` stays for emergencies, which mostly means rolling back
faster than a revert-and-redeploy cycle:

```bash
npm run deploy:rules
```

The account created by `firebase init hosting:github` only gets hosting
permissions, so the CI service account needs two roles granted once in Google
Cloud console → IAM:

| Role | Why |
| --- | --- |
| **Firebase Rules Admin** (`roles/firebaserules.admin`) | Publishing rulesets. |
| **Cloud Storage for Firebase Viewer** (`roles/firebasestorage.viewer`) | The CLI reads the project's default bucket before deploying storage rules, even when `firebase.json` names the bucket. Read-only is enough. |

Only `firestore:rules` is published automatically. Storage rules are not, and
the reason is worth knowing because everything looks correct: the bucket
exists and holds our files, but Firebase has no *default bucket* registered
for the project. Asked directly the API says so plainly:

```
GET firebasestorage.googleapis.com/v1alpha/projects/common-grounds-8eaeb/defaultBucket
404 {"error":{"code":404,"message":"Requested entity was not found."}}
```

A Cloud Storage bucket and a Firebase default-bucket registration are separate
things. The client SDK never needs the second — the bucket name comes from
config — which is why uploads work fine. The CLI does need it, and cannot
deploy storage rules without it. Completing **Get Started** under Storage in
the Firebase console registers it; after that, add `,storage` back to the
deploy step.

Viewer rather than admin on the second one: the deploy only needs to *look up*
the bucket. Writing the storage ruleset is a `firebaserules.*` operation, which
the first role already covers.

## Running the whole backend locally

To try onboarding (or anything else) end to end without touching the live
project, run every service on your machine with the Firebase emulators. They
need Java 21 or later on `PATH` (or `JAVA_HOME` set).

```bash
npm run emulators      # Auth, Firestore, Functions and Storage, as project demo-dibs
npm run web:emulated   # the web app, pointed at those emulators
```

- The emulators run as `demo-dibs`, a demo project that can never reach a
  real one. The app pins that project id itself in emulator mode, because
  `.env.local` would otherwise override it.
- Nothing is emailed. Sign-in links appear in the Auth emulator's output, and
  the onboarding emails (claim verification, welcome) are written to the
  Functions log, links included.
- Data lives only as long as the emulators run. The emulator UI at
  http://127.0.0.1:4000 shows it.
- To use the team tools, give a signed-in test account the `admin` claim in
  the emulator UI (Authentication → edit user → custom claims
  `{"admin": true}`), then press **Check again** on the team page.
