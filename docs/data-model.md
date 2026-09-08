# Data model

Firestore collections behind Common Grounds. Enforced by `firestore.rules`;
the TypeScript equivalents live in `src/types.ts`.

## `users/{uid}`

Created on sign-up. The document id is the Firebase Auth uid.

| Field | Type | Notes |
| --- | --- | --- |
| `name` | string | Display name |
| `bio` | string | Short blurb shown on the profile |
| `city` | string | Used to scope the space list |
| `role` | `'organizer' \| 'owner'` | Last used view, not a permission |
| `createdAt` | timestamp | Server timestamp |

Readable by any signed-in user — an owner needs to see who is asking for their
space. Writable only by the account itself.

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
| `spaceId` | string | |
| `spaceName` | string | Denormalized for the inbox row |
| `spaceEmoji` | string | Denormalized for the inbox row |
| `organizerId` | string | uid of the person asking |
| `organizerName` | string | Denormalized so the host's inbox is one read |
| `ownerId` | string | uid of the space owner; the only side that may set `status` |
| `ownerName` | string | Denormalized for the organizer's side |
| `participantIds` | string[] | Exactly `[organizerId, ownerId]`; what the rules check |
| `status` | `new \| pending \| approved \| declined` | |
| `request` | map | The structured ask — see below |
| `lastMessage` | string | Preview for the inbox row |
| `updatedAt` | timestamp | Inbox ordering |

`participantIds` is denormalized from the two id fields because Firestore rules
cannot do a membership test across separate fields as cheaply, and it is
frozen after creation — nobody can be added to a conversation later.

Only the host may change `status` — the rules reject a status write from the
organizer, so nobody can approve their own request.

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

## Indexes

The queries in use are single-field (`spaces` by `city`, then by `category`;
`threads` by `participantIds` array-contains, ordered by `updatedAt`).
Firestore's automatic single-field indexes cover the space queries. The thread
query needs a composite index on `participantIds` + `updatedAt`, which the
console will offer to create the first time it runs.
