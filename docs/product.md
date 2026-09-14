# Dibs — product notes

Airbnb for events. A working document: what we're building, what exists, what
doesn't, and the decisions still open. Updated as they get settled.

## The idea in one line

Someone with nothing to do on Thursday opens Dibs and finds something worth
going to — and the thing they find exists because we made it easy for someone
to put it on.

## Three sides, not two

The name collision is worth fixing before it confuses us in code and in
conversation. The CTO roadmap and this codebase both use "host", for different
people.

| This doc | Roadmap term | Codebase term (today) | Who they are |
| --- | --- | --- | --- |
| **Attendee** | Attendee / user | *(doesn't exist)* | Wants something to do Thursday |
| **Organizer** | Host | `organizer` | Runs the book club, the plant swap |
| **Venue** | Venue | `host` / `owner` | The café that lends its back room |

The codebase calls a venue owner a "host" because it started as a
venue-matching product. The roadmap calls the *event* runner a host. Renaming
the code is worth doing before more of it accumulates, but it's a refactor, not
a product decision — see open questions.

## What the marketplace actually is

Two transactions chained together:

1. **Organizer ↔ Venue** — an organizer needs somewhere to hold a thing. This
   is the whole of Common Grounds, and it's built.
2. **Attendee ↔ Event** — a person claims a place at something happening near
   them. This is the Dibs "moment", and none of it exists yet.

The second is the consumer product and the North Star. The first is where the
supply comes from, and it's the harder one to fake.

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

## What doesn't exist

In rough order of how much it blocks:

1. **`Event`** — a public, claimable thing with a time, a place, a capacity and
   a price. Today an approved request is an event in all but name, but it's
   private to two accounts. Nothing else can be built until this exists.
2. **`Attendee` / `Booking`** — claiming a place, and the count of who's coming
3. **Payments** — tickets, venue fees, payouts. Stripe Connect territory,
   deliberately deferred
4. **Ingestion** — the Partiful/Luma/Eventbrite research, automated
5. **Reviews, ranking, recommendations** — the roadmap's later stack
6. **Location as infrastructure** — radius and travel time. Firestore does geo
   badly; see open questions

## The sequencing question

Two credible orders, and they imply different products:

**A. Consumer first.** Ingest events that already exist, ship discovery and
claiming, prove people open Dibs when bored. Fast to a demo, and the roadmap's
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
- **Attendee accounts.** Does claiming require signing up? Friction versus
  knowing who is coming.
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

North Star: **successful Dibs per active user per month** — discovered,
claimed, attended.

Until there are attendees, the leading indicators are supply-side: venues
listed, requests sent, approval rate, and the share of requests that become
real events.
