# Data model

Firestore collections behind The Space Fix. Enforced by `firestore.rules`;
the TypeScript equivalents live in `src/types.ts`.

## One account, three actors

An organizer, a venue host and an audience member are the same kind of
account. Nothing in the rules keys off a role — permission always comes from
owning the document being touched — so the same person can run events, lend a
room and go to other people's things without switching accounts.

What differs is which documents they own and which they read.

| | Organizer | Venue host | Audience |
| --- | --- | --- | --- |
| **Owns** | `events` they created | `spaces` they listed | their `claims` |
| **Creates** | threads (requests), events, invitations | offers *(planned)* | claims, follows, saved events |
| **Reads privately** | their threads, their events' guest lists | their threads, their listings' addresses | events they claimed |
| **Is read as** | a public profile: bio, handle, past-event photos | a name and blurb denormalized onto the listing | a name on a guest list |
| **Identified by** | `event.organizerId`, `thread.organizerId` | `space.ownerId`, `thread.ownerId` | `claims/{uid}` |

`users.role` records which half of the app someone last used so the app opens
in the right place. It grants nothing.

## What the public can see

Browsing does not require an account; claiming a place does. That splits every
collection into what an anonymous visitor may read and what needs a session.

| Data | Signed out | Why |
| --- | --- | --- |
| Venue listings | **Read** | A café's listing is marketing. Gating it means a link into the app shows a wall. |
| Venue photos | **Read** | A listing without its photo is worse than no listing. |
| Public events | **Read** | The shared link is the growth loop; it has to work for someone who has never heard of The Space Fix. |
| Invite-only events | **Read with the id** | Unlisted rather than secret, the same as an unlisted video. Never returned by a query. |
| Guest lists | No | Who is going to a party is not public information, even when the party is. |
| Profiles | No | Bio, handle and past-event photos are for people in the marketplace, not for scraping. |
| Threads and messages | No | Private to their two participants, as before. |
| Street addresses | No | Shared with an organizer on approval, never listed. |

The rule of thumb: **anything an organizer publishes in order to be found is
public; anything about a person is not.**

## `users/{uid}`

Created on sign-up. The document id is the Firebase Auth uid.

| Field | Type | Notes |
| --- | --- | --- |
| `name` | string | Display name; required on the organiser profile |
| `bio` | string | "About me" on the organiser profile (optional, ≤ 1000) |
| `photoUrl` | string | Profile photo; `''` once removed, so Google sign-in does not restore it |
| `instagram` | string | Handle only, no `@` or URL (optional) |
| `city` | string | Used to scope the space list; shown as Philadelphia when empty |
| `discoverable` | boolean | Opted in to Discover Organisers; absent reads as `false` |
| `role` | `'organizer' \| 'owner'` | Last used view, not a permission |
| `createdAt` | timestamp | Server timestamp |

One profile is readable by any signed-in user — an owner needs to see who is
asking for their space, and anyone can open an organiser's page from one of
their events. A *list* of profiles is allowed only for queries filtered on
`discoverable == true` (Discover Organisers), so organisers who have not opted
in cannot be enumerated. Writable only by the account itself, with each
profile field checked for type and size. No email address is stored here.

`role` is a UI preference, not an authorization boundary. Both roles are the
same account, and permissions come from ownership of the documents in
question.

### `users/{uid}/favourites/{spaceId}`

Private to the user. One empty document per saved space, keyed by space id, so
a save is a single write and a check is a single read.

| Field | Type |
| --- | --- |
| `savedAt` | timestamp |

## `spaces/{spaceId}`

Listings. Document ids are readable slugs (`the-paper-crane`) so the seed can
be re-run without creating duplicates.

| Field | Type | Notes |
| --- | --- | --- |
| `name` | string | |
| `emoji` | string | Fallback tile shown when there is no photo |
| `photoUrl` | string | Download URL of the cover photo; absent until one is uploaded |
| `category` | `cafe \| gallery \| shop \| studio \| lobby \| backyard` | Drives the tint and the filter |
| `neighbourhood` | string | |
| `city` | string | |
| `capacity` | number | |
| `fee` | map | `{ model: 'free' \| 'revShare' \| 'flat', amount?: number }` |
| `availability` | map | `{ days: Weekday[], slots: TimeSlot[] }` — structured so it can be filtered |
| `description` | string | |
| `greatFor` | string[] | |
| `photos` | string[] | Download URLs, first is the cover |
| `bookedDates` | string[] | ISO dates taken by an approved booking |
| `ownerId` | string | uid of the owner; controls write access |
| `owner` | map | Denormalized `{ name, avatarEmoji, title, joined, vibes }` |

Availability is structured rather than free text so organizers can filter by
"Saturday evening" and so a request can be checked against it. It is rendered
back into a phrase like "Fri–Sun eves" for display. Listings written before
this change stored a string; those are parsed on read.

### `spaces/{spaceId}/private/address`

| Field | Type |
| --- | --- |
| `line1` | string |
| `notes` | string |

Readable and writable only by the host. Several space types are someone's
home, so the exact location is never on the public listing — browsing shows
the neighbourhood, and the address is copied onto a thread when the host
approves that organizer's request.

`owner` is duplicated onto the space on purpose. The list and detail screens
always show the owner alongside the space, and denormalizing avoids an extra
read per card.

Readable by any signed-in user. Writable only by `ownerId`.

`bookedDates` has to live here rather than be derived from threads. A thread is
readable only by its two participants, so an organizer checking whether a date
is free cannot see anyone else's request. Only the date is published — not who
booked it, or what for. The host writes it when approving, which their
ownership of the listing already authorizes.

## `threads/{threadId}`

One conversation about one space, between exactly two people.

| Field | Type | Notes |
| --- | --- | --- |
| `origin` | `'request' \| 'profile'` | Absent means `request`. `profile`: a space owner wrote first |
| `spaceId` | string | A `spaces` id, or for a profile enquiry a `listings` id |
| `spaceName` | string | Denormalized for the inbox row |
| `spaceEmoji` | string | Denormalized for the inbox row |
| `organizerId` | string | uid of the person asking |
| `organizerName` | string | Denormalized so the host's inbox is one read |
| `ownerId` | string | uid of the space owner; the only side that may set `status` |
| `ownerName` | string | Denormalized for the organizer's side |
| `participantIds` | string[] | Exactly `[organizerId, ownerId]`; what the rules check |
| `status` | `new \| pending \| approved \| declined` | |
| `request` | map | The structured ask — see below. Absent on a profile enquiry |
| `lastMessage` | string | Preview for the inbox row |
| `updatedAt` | timestamp | Inbox ordering |

`participantIds` is denormalized from the two id fields because Firestore rules
cannot do a membership test across separate fields as cheaply, and it is
frozen after creation — nobody can be added to a conversation later.

Only the host may change `status` — the rules reject a status write from the
organizer, so nobody can approve their own request.

Clients may only open a thread as its organiser. A **profile enquiry**
(`origin: 'profile'`) — a space owner messaging a discoverable organiser from
their profile, with no event — is created only by the `contactOrganiser`
function, which checks that the caller owns the listing named in `spaceId` and
that the organiser has `discoverable == true`, then writes the thread and the
first message and emails the organiser. Its id is
`profile_{venueId}_{ownerId}_{organizerId}`, so writing again from the same
space continues the same conversation. Turning discovery off blocks new
enquiries only; existing conversations carry on as normal.

The `request` map:

| Field | Type |
| --- | --- |
| `title` | string |
| `description` | string |
| `headcount` | string |
| `date` | string |
| `time` | string |
| `ticketPrice` | string (optional) |

The request is stored as structured fields rather than as free text so an
owner can decide from the summary card without reading the thread, and so
organizers never re-type the same details for each space they approach.

### `threads/{threadId}/messages/{messageId}`

| Field | Type |
| --- | --- |
| `authorId` | string |
| `body` | string |
| `sentAt` | timestamp |

Append-only. Participants can read and add; no one can edit or delete. Keeping
an agreement about a date and a price immutable matters more here than letting
someone tidy up a typo.

## Venue owner onboarding

The ten discovery listings ship in the bundle (`src/data/venues.json`), all
unclaimed. An owner claims one by private invitation; from then on the listing
organisers see is the owner's, kept in Firestore and laid over the bundled one
(`applyListing` in `src/lib/listing-model.ts`).

The flow, and where each check lives:

1. The team creates an invitation at `/team/invitations` for one unclaimed
   space and one email address (`createInvitation`, admin claim required).
2. The owner opens `/invite/{token}`, then the space's own listing
   (`/spaces/{id}?invite={token}`), which shows **Claim this space** only when
   the server confirms the invitation is live and for that venue.
3. They enter their address. `sendClaimVerification` refuses any address but
   the invited one, then emails a Firebase email sign-in link (one-time,
   expiring) through Resend. Opening it signs in to the existing account for
   that address or creates one.
4. The link returns to `/invite/{token}?step=complete`, which calls
   `claimSpace`. In one transaction it checks the invitation, that the
   account's **verified** email is the invited one and that nobody owns the
   space, then creates the listing, marks the invitation redeemed, and queues
   the welcome notification and email. Retrying as the same account returns
   the same result and writes nothing.
5. The owner lands in hosting mode on My Listings, and edits through
   `updateListing`, which checks ownership on every save.

Switching to hosting mode grants nothing: claiming needs a live invitation and
a verified address, and editing needs ownership of the listing.

The rules live in `functions/onboarding.js` (tested by
`functions/onboarding.test.js`); `functions/index.js` wraps them as callables.

### `invitations/{inviteId}`

The id is a hash of the token, so the id is safe to log and to put in
analytics, and a claim can read the invitation inside a transaction.

| Field | Type | Notes |
| --- | --- | --- |
| `venueId` | string | Which space |
| `email` | string | The authorised address, lower case |
| `token` | string | The secret in the link; kept so the team can copy it again |
| `status` | `pending \| redeemed \| revoked` | "Expired" is worked out from `expiresAt` |
| `seed` | map | The listing as Dibs had it when invited; the owner's copy starts from it |
| `createdAt`, `createdBy`, `expiresAt` | | |
| `redeemedAt`, `redeemedBy` | | Set by the claim |
| `revokedAt`, `revokedBy`, `supersededBy`, `replaces` | | Revoking and regenerating |
| `sends` | map[] | The invitation emails sent from the admin portal, last 20: `{ to, name, sender, subject, status, at, by, providerId? }` (`sender` is the co-founder name the email was signed with). `status` is `sent` (accepted by Resend), `failed`, `logged` under the emulators, or `drafted` (opened as a Gmail draft in the sender's own mailbox; whether it was then sent isn't known). Never the body or the link |
| `lastSend` | map | The latest of `sends` |

Team-only to read; written only by the functions.

### `listings/{venueId}`

A claimed space. Public to read; **no client writes at all** — created by
`claimSpace`, changed by `updateListing`.

| Field | Type | Notes |
| --- | --- | --- |
| `ownerId` | string | Who claimed it; never changes |
| `inviteId`, `claimedAt`, `updatedAt` | | |
| `name`, `displayType`, `neighborhood`, `purposeSummary`, `description` | string | |
| `address`, `capacity`, `phone`, `email`, `website` | string | Empty when the owner clears them |
| `amenities`, `eventUses` | string[] | |
| `photos` | map[] | Ordered, cover first: `{ kind: 'reference' }` (the bundled photo) or `{ kind: 'upload', path, url }` |
| `referenceAvailable` | boolean | Whether the bundled photo may be in the gallery |

Uploads go to Storage at `listings/{ownerUid}/{venueId}/{name}.jpg`. The
storage rules let only that uid write there; `updateListing` accepts only
photos under the caller's own folder for that venue, with the bucket's own
download URL, and deletes files that drop out of the gallery.

## Hosts adding their own space

A signed-in host can also add a venue without an invitation, from **Add
another space** on My Listings (`/hosting/new`, five steps). Nobody approves
it and nothing is claimed: the host owns it from the start.

1. The page picks the venue id up front (`host-` and 12 random characters,
   a form no bundled venue uses) so photos can upload straight away, to the
   same `listings/{uid}/{venueId}/` folder Edit listing uses.
2. Progress saves itself to `listing_drafts/{venueId}` as the host types. A
   draft is private to its author (Firestore rules), never public, and never
   merged into Explore.
3. **Publish venue** calls `publishListing`, which in one transaction checks
   the draft is the caller's and complete (at least one photo, all of them the
   host's own uploads for this venue), creates `listings/{venueId}` with
   `origin: 'host'` and the caller as owner, and marks the draft published.
   Retrying returns the same listing, so repeated clicks publish once.
4. `mergeListings` adds `origin: 'host'` listings to the catalogue, so the
   venue appears on Explore and in My Listings and is edited through
   `updateListing` like any other.

The logic is `publishHostListing` in `functions/onboarding.js`; the form's
copy of the same checks is `src/lib/new-venue-model.ts`.

### `listing_drafts/{venueId}`

| Field | Type | Notes |
| --- | --- | --- |
| `ownerId` | string | The author; cannot change |
| `status` | `draft \| published` | Only `publishListing` sets `published`; a published draft is frozen |
| `step` | number | Where the host was, to resume there |
| `name`, `venueType`, `street`, `line2`, `city`, `state`, `zip` | string | Step 1 |
| `description`, `maxCapacity`, `seatedCapacity` | string | Step 2 |
| `eventTypes`, `amenities` | string[] | Labels, which become the listing's `eventUses` and `amenities` |
| `photos` | map[] | Uploads only, cover first |
| `food`, `drinks`, `pricing` | string[] | Option keys, step 4 |
| `arrangement`, `notes`, `contactEmail` | string | Step 4 |
| `createdAt`, `updatedAt`, `publishedAt` | timestamp | |

A published host listing adds to the `listings` fields above: `origin:
'host'`, `venueType`, `addressParts`, `maxCapacity`, `seatedCapacity`,
`hosting` (`{ food, drinks, arrangement, pricing, notes }`, shown on the
venue page as Hosting details) and `publishedAt`. Its `neighborhood` comes
from the ZIP code, its one-line summary from the description, and its
enquiry email from step 4 or else the account's verified address.

### `users/{uid}/notifications/{id}`

The persistent welcome (`welcome`, one per account however many spaces it
claims). Written by `claimSpace`; the person can read theirs and set
`dismissedAt`, nothing else.

### `mail/welcome-{uid}`

The welcome email, at most once per account: `pending → sending → sent` (or
`failed`, retried on the next claim call, up to five attempts). Team-only.

### `mail/invite-{hash}`

One attempt to send an invitation email, keyed by a hash of the random send
key the admin composer makes per attempt, so repeated clicks or a retried
request send once: `sending → sent | logged | failed`, with a two-minute
lease. A finished attempt keeps its result, which a repeat returns. Team-only.

### `analytics_events/{id}`

The onboarding funnel: `invitation_created`, `invitation_viewed`,
`claim_your_space_clicked`, `space_preview_viewed`, `claim_started`,
`verification_email_sent`, `email_verified`, `space_claimed`,
`listing_updated`. Each holds `name`, `at` and ids (`inviteId`, `venueId`,
`uid`) — never a token, an address or a link. `listing_updated` lists which
fields changed, not their values. Written by the functions only; team-only to
read.

## The admin portal

`/admin`, served at admin.godibz.com. Everything it reads and writes goes
through the `adminApi` function, which checks the admin allowlist on every
request; see `docs/firebase-setup.md`. It reuses the collections above —
`invitations` through the same `onboarding.js` transactions, so an invitation
is still consumed only by a successful `claimSpace` — and adds two.

### `venues/{venueId}`

Dibs' own record of a venue: one the team created (`origin: 'admin'`), or the
team's corrections to a bundled listing (`origin: 'catalogue'`). Laid over the
bundled catalogue field by field (`mergeCatalogue` in
`src/lib/venue-records.ts`), before owners' listings are laid over that.

| Field | Type | Notes |
| --- | --- | --- |
| `origin` | `admin \| catalogue` | Only `admin` records add a venue |
| `archived` | boolean | Hidden from the public site; the portal still lists it |
| the listing fields | | Same names and limits as `listings`; only those the team set |
| `photos` | map[] | `{ kind: 'reference' }` or `{ kind: 'upload', path, url }`, uploads under `venue-photos/{venueId}/` |
| `createdAt`, `updatedAt` | timestamp | |

Public to read, holding nothing the listing doesn't show. No client writes,
the team included.

### `audit_logs/{id}`

One administrative action: `action` (`venue.create`, `venue.update`,
`venue.archive`, `venue.restore`, `venue.photo_upload`, `invitation.create`,
`invitation.revoke`, `invitation.regenerate`, `invitation.email`,
`organiser_invitation.email`, `account.suspend`, `account.reactivate`), `actorUid`, `actorEmail`, `targetType`, `targetId`,
`summary`, optional `details` (which fields changed, never their values or a
link) and `at`. Written by `adminApi` only; closed to every client.

### `organiser_invitations/{id}`

One email inviting an event organiser to the pilot, sent from Organisers in
the admin portal. Every one links to the same public page,
`/invite/organiser`, so there is no token: the record is the send itself —
`to`, `name`, `sender`, `subject`, `status` (`sent`, `failed` or `logged`),
`existingAccount` (whether that address already had an account), `by` and
`at`. The id is a hash of the composer's send key, so a retried request
updates its own record. Written by `adminApi` only; closed to every client.

## Indexes

The queries in use are single-field (`spaces` by `city`, then by `category`;
`threads` by `participantIds` array-contains, ordered by `updatedAt`).
Firestore's automatic single-field indexes cover the space queries. The thread
query needs a composite index on `participantIds` + `updatedAt`, which the
console will offer to create the first time it runs.
