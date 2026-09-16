# The Space Fix — product notes

Airbnb for events. A working document: what we're building, what exists, what
doesn't, and the decisions still open. Updated as they get settled.

## The idea in one line

An organizer with something to run finds a place to run it in, in days rather
than months.

## Settled: this is a venue-finding product

The primary user is the **event organizer**, and the primary job is **finding
and booking a space**. The audience is not the priority.

That decision resolves most of the open questions below, and it means:

- **The front door is venues**, not an events feed.
- **Events are an output, not the product.** Publishing an agreed booking is
  useful — it gives the organizer a page to share — but discovery, claiming and
  following are not what we are building.
- **Success is bookings**, not attendance. The number that matters is how many
  organizers found a space and actually held something in it.
- **Supply is the work.** More venues, better matched, with real availability.

The risk to watch, stated once: a venue-booking tool is used once a month and
has no reason to be opened in between. Retention lives with whoever has a
recurring need — which is why recurring organizers, not one-off ones, are the
users worth keeping.

## Three actors

| Actor | Also called | What they do |
| --- | --- | --- |
| **Organizer** | influencer, creator | Runs the event. Approaches venues, publishes the event, invites an audience. |
| **Host** | venue, space owner | Lists the café, bookshop or backyard. Approves requests — and can approach organizers directly. |
| **Audience** | attendee | Joins public events, or events they've been invited to. |

"Influencer" is the archetype worth designing for — someone with a following to
fill a room — but not every organizer is one. A book club runner with twelve
regulars is the same actor with a smaller reach, so the role is called
organizer and the influencer is the shape of the best case.

Note the codebase currently calls a venue owner `host` and an event runner
`organizer`, which matches this table. The CTO roadmap uses "host" for the
event runner instead. Ours is the one to keep; just be careful reading theirs.

## Four flows, not two

1. **Organizer → Host.** "Can I use your back room on the 22nd?" Built.
2. **Host → Organizer.** "We're empty on Tuesdays — want it?" *Not built, and
   this is the one that activates dead supply.* A café with a quiet week has no
   way to go looking, and a listing that sits unvisited teaches the host
   nothing.
3. **Organizer → Audience.** Publish the event, invite people to it. Not built.
4. **Audience → Event.** Discover something nearby and claim a place. Not
   built. This is the The Space Fix moment and the North Star.

Flows 1 and 2 are the supply engine. Flows 3 and 4 are the consumer product.
The same event object sits in the middle of all four.

## Settled decisions

- **The host sets the ceiling; the organizer can only go under it.** The
  maximum is stated on the venue listing, and an event held there can never
  exceed it. Within that, the organizer and host agree a number for the
  specific event — an organizer may want fifteen in a room that holds
  twenty-four — and the organizer can lower it afterwards but never raise it.
  Enforced in the security rules, not just the interface.
- **The host sees the attendee count.** They are lending the room; how many
  people are actually coming is their business.
- **The host does not approve individual attendees.** They vet the organizer,
  not the guest list. Revisit if a home-backyard host ever asks for it.
- **Attendees have accounts.** They need somewhere for their own past events,
  the ones they're interested in, and the organizers they follow.

## Scarcity is the product

The name is the mechanic. Places are limited, and when they are gone they are
gone — that is what makes someone claim a place on Thursday instead of
half-deciding and forgetting.

It follows that:

- **Remaining places are the headline**, not a detail. "4 left of 20", not
  "capacity 20".
- **Full means closed.** No overflow, no "join anyway". A room holds what it
  holds, and the promise to the host is that the agreed number is the number.
- **Giving up a place returns it** to whoever wants it next.
- **A waitlist is tempting and should wait.** It softens the scarcity that
  makes the thing work, and it is only worth building once events reliably
  fill.

### Known limitation

Claiming cannot yet be exactly enforced at the boundary. The count is the size
of the claims collection, and Firestore rules cannot count a collection — so
two people claiming the last place at the same moment can both succeed. The fix
is a transactioned counter or a Cloud Function, and it matters the first time
an event actually fills. Until then the interface prevents it and the race
window is milliseconds wide.

## Events are public or invited

Visibility is a property of the event, not a separate kind of thing:

- **Public** — appears in discovery, anyone can claim a place up to capacity
- **Invite-only** — reachable by link or invitation, never listed

Both need the same object: a time, a place, a capacity, a price, an organizer.
A private book club and a public gallery opening differ by one field.

## What exists today

Built, working against real Firestore:

- **Accounts** — email/password, persistent sessions, public profiles with a
  bio, an Instagram handle and photos of past events
- **Venues** — listings with photos, capacity, three fee models, structured
  availability (days + times of day), private street addresses
- **Discovery over venues** — category, neighbourhood and day/time filters
- **Requests** — structured asks (headcount, date, time, ticket price), sent
  from a calendar that only offers days the venue opens
- **Approval** — venue approves, address is revealed to that organizer, and the
  date is marked taken on the listing
- **Messaging** — live, both sides, with the request pinned above it
- **Two areas** — browsing and hosting, one account

The trust groundwork the roadmap asks for on day one is largely in place:
ownership-based rules, private addresses, verifiable shared history between two
accounts rather than self-reported reputation.

## The attendee is not just a ticket holder

An attendee account carries three things, and the third is the one that
compounds:

- **Past events** — what they went to
- **Interested** — events saved for later, the same shape as saved venues
- **Following** — organizers whose events they want to hear about

Following is a real asset. It turns an influencer's audience into something the
platform holds rather than something that lives on Instagram, and it gives
discovery a signal that is not proximity or category: *the people you follow
are running these three things this month*. It also makes the pitch to an
influencer concrete — bring your audience once, keep reaching them.

It cuts the other way too: an organizer with followers is far easier for a host
to say yes to, and that number is visible on a profile a host is already
looking at.

## What doesn't exist

In rough order of how much it blocks:

1. **`Event`** — a thing with a time, a place, a capacity, a price and a
   visibility. Today an approved request is an event in all but name, but it's
   private to two accounts. Nothing else can be built until this exists.
2. **`Attendee` / `Booking`** — claiming a place, and the count of who's coming
3. **Invitations** — an organizer bringing their own audience, by link or
   directly
4. **Following** — the audience-to-organizer graph, and the feed it feeds
5. **Interested** — events saved for later
6. **An organizer directory** — so a host can find someone to fill a quiet
   Tuesday. The profiles already hold what a host would judge on: past event
   photos, an Instagram handle, a bio, shared history.
7. **Offers** — the mirror of a request, sent by a host. Same conversation
   model, opposite direction: the card at the top of the thread says "we have
   the 22nd free" rather than "can I have the 22nd".
8. **Payments** — tickets, venue fees, payouts. Stripe Connect territory,
   deliberately deferred
9. **Ingestion** — the Partiful/Luma/Eventbrite research, automated
10. **Reviews, ranking, recommendations** — the roadmap's later stack
11. **Location as infrastructure** — radius and travel time. Firestore does geo
   badly; see open questions

## The sequencing question

Two credible orders, and they imply different products:

**A. Consumer first.** Ingest events that already exist, ship discovery and
claiming, prove people open The Space Fix when bored. Fast to a demo, and the roadmap's
own ordering. The risk: the inventory isn't ours, everyone can scrape Partiful,
and there's nothing an attendee can't get elsewhere.

**B. Supply first.** Keep making it easy for organizers to find venues, then
publish what comes out of it. Slower to a consumer demo, but the events are
ones that would not otherwise exist — which is the only inventory a competitor
cannot copy.

We have B built and A not started. The cheapest test of A is publishing the
events B already produces.

## Open questions

- **Does an approved request auto-publish an event, or is publishing a separate
  deliberate step?** Auto is fewer taps; deliberate lets an organizer keep a
  private event private, which some book clubs will want.
- **Can an event exist without a venue booked through us?** Almost certainly
  yes — an organizer with their own space should still be able to publish. That
  makes `venueId` optional and decouples the two transactions.
- **What an invite link shows before signup.** Attendees have accounts, but a
  link that demands one before showing what the event even is will lose most of
  the people it reaches. Read first, sign up to claim.
- **Terminology refactor.** Rename `owner`/`host` in the codebase to match
  attendee / organizer / venue, before more code hardens around it.
- **Geo.** Firestore has no radius query; it needs geohashing or a move to
  Postgres + PostGIS, which the roadmap assumes. Not urgent while we're one
  city and a neighbourhood filter is enough — but it decides the backend.
- **Recurring events.** The roadmap models `EventOccurrence` separately. A
  monthly book club is the common case, so this is probably right from the
  start.

## Principles we're holding to

From the roadmap, and consistent with how this has been built:

- One city. Philadelphia. Density over breadth.
- Supply before scale — a consumer marketplace with no inventory is dead.
- Concierge before automation — curate by hand until the repetition is obvious.
- Web before native — the web app is the product right now.
- Boring stack, observable, fast to change.

## What to measure

North Star: **bookings that happen** — requests that a host approved and that
became a real event, per month.

Leading indicators, in the order they break:

- Venues listed, and how many are within walking distance of campus
- Requests sent per active organizer
- Approval rate, and time to first reply
- Repeat rate: organizers who book a second time
