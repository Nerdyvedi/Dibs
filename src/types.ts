/** Domain model for Dibs. Mirrors the Firestore shape planned for step 2. */

/**
 * The kinds of place an event can happen in.
 *
 * Wider than a venue directory would be, because supply here is not only
 * businesses: a backyard and a living room are as much a venue as a bar. The
 * list grew when it turned out most parties happen in restaurants, bars and
 * outdoors, none of which it originally had.
 */
export type SpaceCategory =
  | 'cafe'
  | 'restaurant'
  | 'bar'
  | 'gallery'
  | 'shop'
  | 'studio'
  | 'hall'
  | 'rooftop'
  | 'warehouse'
  | 'lobby'
  | 'backyard'
  | 'openSpace';

/**
 * The three financial arrangements a space can offer. Collapsing money talk
 * into exactly three options is what removes most of the back-and-forth
 * between organizers and owners.
 */
export type FeeModel = 'free' | 'revShare' | 'flat';

export interface Fee {
  model: FeeModel;
  /** Dollar amount for `flat`, percentage to the space for `revShare`. */
  amount?: number;
}

export interface Owner {
  id: string;
  name: string;
  avatarEmoji: string;
  /** e.g. "Owner, La Petite Tasse". */
  title: string;
  joined: string;
  vibes: string[];
}

export type Weekday = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

export type TimeSlot = 'morning' | 'afternoon' | 'evening';

/**
 * When a space is free, structured rather than free text so organizers can
 * filter by it and a request can be checked against it.
 */
export interface Availability {
  days: Weekday[];
  slots: TimeSlot[];
}

/**
 * What someone is organizing, asked first because it is the question they
 * arrive with — and because the answer narrows everything after it.
 *
 * Four options rather than a taxonomy: a party and a workshop want different
 * rooms, and anything finer is a guess we have no evidence for yet.
 */
export type EventKind = 'party' | 'meeting' | 'workshop' | 'other';

/**
 * The kinds of help an organizer can ask for alongside a room.
 *
 * A provisional list. Its real job right now is evidence: what people ask for
 * is what tells us which vendors are worth recruiting, and guessing that from
 * an empty marketplace is how you end up with a directory nobody wanted.
 */
export type VendorKind =
  | 'catering'
  | 'photography'
  | 'music'
  | 'av'
  | 'furniture'
  | 'other';

/** A point on the map. Used for the pin a host drops on their own door. */
export interface LatLng {
  lat: number;
  lng: number;
}

/**
 * How much of the place an event actually gets.
 *
 * The single most useful thing to know before booking, and the thing hosts
 * never think to mention. Most café events are "we'll put you in the back
 * while we stay open", which is fine for a craft night and wrong for a
 * reading — and an organizer who finds that out on the day has been misled by
 * a listing that told the truth about everything else.
 */
export type Exclusivity = 'whole' | 'room' | 'corner';

/**
 * Street address. Held in a private subcollection, not on the space itself:
 * several space types are someone's home, so the exact location is shared
 * only with organizers whose request has been approved.
 *
 * Split into parts rather than one blob because a blob cannot be checked. An
 * address missing its number is the difference between an organizer finding
 * the door and standing on the wrong block.
 */
export interface SpaceAddress {
  /** Number and street, e.g. "4823 Baltimore Ave". */
  line1: string;
  /** Suite, floor, unit — often how you actually get in. */
  line2?: string;
  postalCode?: string;
  /** How to find the door: which entrance, which buzzer, round the back. */
  notes: string;
  /**
   * The pin the host dropped on their own door. As private as the rest of
   * this document — a coordinate to the fifth decimal *is* the address, so it
   * lives here rather than on the public listing, and never leaves our
   * database. Absent until someone places it.
   */
  lat?: number;
  lng?: number;
}

export interface Space {
  id: string;
  name: string;
  emoji: string;
  /**
   * Photo download URLs, first one being the cover. Empty listings fall back
   * to the emoji tile.
   */
  photos: string[];
  category: SpaceCategory;
  /**
   * Absent on listings written before this was asked. Left absent rather than
   * defaulted: guessing "corner" would libel a backyard, guessing "whole"
   * would promise a café it cannot keep.
   */
  exclusivity?: Exclusivity;
  neighbourhood: string;
  city: string;
  /**
   * Roughly where this is, rounded to two decimal places — about a kilometre.
   * Public, so an organizer can ask for somewhere near campus and have that
   * mean something.
   *
   * Deliberately blunt. The exact pin lives in the private address document
   * because for a living room or a backyard it *is* someone's home address;
   * two decimals says "this part of town" and cannot say which door. Absent on
   * listings created before a pin was asked for.
   */
  approxLat?: number;
  approxLng?: number;
  capacity: number;
  fee: Fee;
  availability: Availability;
  description: string;
  greatFor: string[];
  /**
   * ISO dates already taken, written by the host on approval.
   *
   * This has to live on the listing rather than be derived from threads: a
   * conversation is readable only by its two participants, so an organizer
   * checking whether the 22nd is free cannot see anyone else's request. Only
   * the date is public — not who booked it or what for.
   */
  bookedDates: string[];
  /** uid of the account that controls this listing. */
  ownerId: string;
  /** Denormalized so a card can show the owner without a second read. */
  owner: Owner;
}

/**
 * A space as it is submitted before Firestore assigns ids and timestamps.
 * Photos are excluded: they are uploaded separately and written by
 * setSpacePhotos, since a new listing has no id to store them under until it
 * exists.
 */
export type SpaceDraft = Omit<Space, 'id' | 'ownerId' | 'owner' | 'photos' | 'bookedDates'>;

export type RequestStatus = 'new' | 'pending' | 'approved' | 'declined';

/**
 * A structured ask attached to the top of a thread. Sending the details as a
 * form rather than prose is what keeps organizers from re-explaining the same
 * event to every owner they contact.
 */
export interface SpaceRequest {
  id: string;
  title: string;
  description: string;
  headcount: string;
  /** Display form, e.g. "Sat, March 22". */
  date: string;
  /** YYYY-MM-DD, so a booking can be sorted or compared without parsing prose. */
  dateISO?: string;
  time: string;
  /** Omitted for free events. */
  ticketPrice?: string;
  status: RequestStatus;
}

export interface Message {
  id: string;
  body: string;
  authorId: string;
  authorName: string;
  sentAt: Date | null;
}

export interface Thread {
  id: string;
  spaceId: string;
  spaceName: string;
  spaceEmoji: string;
  organizerId: string;
  organizerName: string;
  ownerId: string;
  ownerName: string;
  /**
   * Exactly [organizerId, ownerId]. Denormalized because the security rules
   * and the inbox query both need a single array-contains check.
   */
  participantIds: string[];
  status: RequestStatus;
  request: SpaceRequest;
  /** Preview line for the inbox row. */
  lastMessage: string;
  /**
   * Copied onto the thread when the host approves, so the organizer can see
   * where to actually go. Absent until then.
   */
  address?: string;
  /** Set once the organizer publishes this agreement as an event. */
  eventId?: string;
  updatedAt: Date | null;
}

/** Which side of a thread the signed-in user is on. */
export type ThreadSide = 'organizer' | 'owner';

export function counterpartOf(
  thread: Thread,
  uid: string,
): { uid: string; name: string; side: ThreadSide } {
  return uid === thread.ownerId
    ? { uid: thread.organizerId, name: thread.organizerName, side: 'owner' }
    : { uid: thread.ownerId, name: thread.ownerName, side: 'organizer' };
}

/**
 * Whether an event is listed publicly or reachable only by invitation. A
 * private book club and a public gallery opening are the same object; this is
 * the one field between them.
 */
export type EventVisibility = 'public' | 'invite';

/**
 * How far along organising an event is.
 *
 * Advanced by whoever is doing the organising, not by the app — this is a
 * concierge pipeline, and every step is a human having done something. It is
 * stored rather than derived for exactly that reason: "reached out to hosts"
 * is a fact about the world that no amount of reading the database reveals.
 */
export type EventStage =
  | 'posted'
  | 'shortlisted'
  | 'contacted'
  | 'venueFixed'
  | 'vendorFound'
  | 'vendorBooked'
  | 'ready';

/** Every stage, in the order they happen. */
export const EVENT_STAGES: EventStage[] = [
  'posted',
  'shortlisted',
  'contacted',
  'venueFixed',
  'vendorFound',
  'vendorBooked',
  'ready',
];

const VENDOR_STAGES: EventStage[] = ['vendorFound', 'vendorBooked'];

/**
 * The stages this particular event goes through.
 *
 * An event that asked for no vendors never has a vendor found, and showing it
 * two steps it will never complete makes the whole tracker look stuck.
 */
export function stagesFor(event: { wantedVendors?: VendorKind[] }): EventStage[] {
  const wantsVendors = (event.wantedVendors?.length ?? 0) > 0;
  return EVENT_STAGES.filter((stage) => wantsVendors || !VENDOR_STAGES.includes(stage));
}

/** How far along, as a position in that event's own list of stages. */
export function stageIndex(event: {
  stage?: EventStage;
  wantedVendors?: VendorKind[];
}): number {
  const stages = stagesFor(event);
  const found = stages.indexOf(event.stage ?? 'posted');
  // An unknown or skipped stage counts as the beginning rather than as -1,
  // which would render the whole tracker as not started.
  return found === -1 ? 0 : found;
}

/** What an event still needs, for the badge on a listing or a profile. */
export type EventStatus = 'confirmed' | 'needsHost' | 'needsHostAndVendors';

/**
 * Derived rather than stored.
 *
 * A status field can disagree with the thing it describes — an event marked
 * "confirmed" with no venue attached is a bug that outlives whoever wrote it.
 * Reading it from what is actually there cannot drift.
 */
export function eventStatus(event: {
  venueId?: string;
  wantedVendors?: VendorKind[];
}): EventStatus {
  if (event.venueId) return 'confirmed';
  return (event.wantedVendors?.length ?? 0) > 0 ? 'needsHostAndVendors' : 'needsHost';
}

export interface SpaceEvent {
  id: string;
  title: string;
  description: string;

  organizerId: string;
  organizerName: string;

  /**
   * Absent when an organizer uses a space of their own. The two transactions
   * are decoupled on purpose: publishing an event does not require having
   * booked its venue here.
   */
  venueId?: string;
  venueName?: string;
  neighbourhood: string;
  city: string;

  /** Display form, e.g. "Sat, March 22". */
  date: string;
  /** YYYY-MM-DD, for sorting and for "what's on this week". */
  dateISO: string;
  time: string;

  /**
   * Start and length, kept alongside the display string in `time`.
   *
   * Structured because a host has to answer the actual window — "evenings"
   * was not something anyone could say yes or no to. Minutes since midnight,
   * so the arithmetic has no timezone in it.
   */
  startMinutes?: number;
  durationHours?: number;

  /** What is being organized, which decides what kind of room suits it. */
  kind?: EventKind;

  /**
   * Where the organizer wants it, for an event that has no venue yet. The
   * label is what they typed; the coordinates are what "near here" is measured
   * from. Coarse on purpose — see Space.approxLat.
   */
  nearLabel?: string;
  nearLat?: number;
  nearLng?: number;

  /**
   * The kinds of place that would suit. Empty or absent means no preference —
   * which is different from wanting all of them, and reads that way to a host
   * deciding whether an event is for their room.
   */
  wantedCategories?: SpaceCategory[];

  /** Help wanted besides a room. Absent or empty means none asked for. */
  wantedVendors?: VendorKind[];

  /** How far along organising it is. Absent means freshly posted. */
  stage?: EventStage;

  /**
   * The figure the organizer and host agreed on, not the venue's physical
   * limit. Caps claiming.
   */
  capacity: number;
  ticketPrice?: string;
  visibility: EventVisibility;

  photoUrl?: string;
  /** The conversation this came out of, when it came from one. */
  threadId?: string;
  createdAt: Date | null;
}

/** An event as submitted, before Firestore assigns an id. */
export type EventDraft = Omit<SpaceEvent, 'id' | 'createdAt'>;

/** One attendee holding a place. The document id is their uid. */
export interface Claim {
  uid: string;
  name: string;
  claimedAt: Date | null;
}

export type ProfileRole = 'organizer' | 'owner';

/**
 * Which side of the product someone uses. `both` is common and expected — a
 * café owner who also runs events is one account, not two.
 *
 * This decides where the app opens, nothing more. Authorization always comes
 * from ownership of the document being touched.
 */
export type UserRole = 'organizer' | 'host' | 'both';

export interface UserProfile {
  uid: string;
  name: string;
  /** Written by the person; empty until they fill it in. */
  bio: string;
  /** Uploaded portrait. Absent until they add one; the initial stands in. */
  photoUrl?: string;
  /** Handle only, stored without the @ or any URL wrapping. */
  instagram: string;
  /** Download URLs for photos of events this person has run. */
  eventPhotos: string[];
  role: UserRole;
  city: string;
  joinedAt: Date | null;
}

export interface UpcomingEvent {
  id: string;
  title: string;
  spaceName: string;
  date: string;
}

export interface Profile {
  name: string;
  bio: string;
  city: string;
  stats: {
    eventsOrganized: number;
    totalAttendees: number;
    spacesUsed: number;
  };
  upcoming: UpcomingEvent[];
}

/* ------------------------------------------------------------------ *
 * Auctions
 *
 * An artist selling by DM names a price into a void: one buyer, no
 * reference, no competition, and you learn you were wrong by being
 * ghosted or by selling in ten seconds. An auction is the fix because
 * it is many buyers at once — the price is discovered rather than
 * guessed.
 *
 * Dibs runs the bidding and nothing else. When a lot closes the artist
 * and the winner get a thread, and the artist takes payment the way
 * they already do. Holding the money would mean Stripe Connect, KYC on
 * every artist, chargebacks and 1099-Ks — a financial-services product
 * bolted to a marketplace that does not need one yet.
 * ------------------------------------------------------------------ */

/**
 * Every amount here is an integer count of cents.
 *
 * Never a float. `0.1 + 0.2` is a rounding error in most languages and a
 * disputed sale in this one, and an auction is nothing but repeated
 * arithmetic on money.
 */
export type Cents = number;

/**
 * A single work up for sale.
 *
 * The highest bid is cached on the lot as well as living in the bids
 * subcollection. That duplication is deliberate: a card needs the
 * current price without reading every bid, and the security rules need
 * something to compare an incoming bid against. The cache is kept
 * honest by `highestBidId` — the rules only accept a new high that
 * points at a bid document that actually exists and actually says that
 * number, so nobody can park a lot at a million dollars to grief it.
 */
export interface Lot {
  id: string;
  artistId: string;
  artistName: string;

  title: string;
  description: string;
  /** "Oil on canvas", "Risograph print". Free text; artists describe work better than a taxonomy does. */
  medium: string;
  /** "24 × 36 in". Free text for the same reason, and because framing counts. */
  dimensions: string;
  /** Download URLs, first one being the cover. A lot with no photo is unsellable. */
  photos: string[];

  city: string;

  /** The lowest first bid that will be accepted. */
  startingCents: Cents;
  /** How much each bid must clear the last one by. Stops penny-laddering. */
  incrementCents: Cents;
  /**
   * Below this, the artist is not obliged to sell. Optional, and never
   * shown to bidders — a visible reserve is just a higher starting
   * price, and it tells everyone what the artist privately hopes for.
   * Whether a reserve *exists* is public; the number is not.
   */
  reserveCents?: Cents;

  /** When bidding closes. Moves later if a late bid triggers an extension. */
  endsAt: Date | null;

  /** Cached top of the bids subcollection. Zero until somebody bids. */
  highestCents: Cents;
  highestBidId?: string;
  highestBidderId?: string;
  highestBidderName?: string;
  bidCount: number;

  /**
   * Approval and settlement. Absent on lots written before listings
   * needed approving, which are treated as `live`.
   */
  state?: LotState;
  settlement?: Settlement;

  /** How the buyer takes it away, and where the money goes. */
  fulfilment?: Fulfilment;
  payTo?: PayTo;

  /** Set once the closing thread between artist and winner exists. */
  threadId?: string;
  createdAt: Date | null;
}

/** A lot as submitted, before Firestore assigns an id. */
export type LotDraft = Omit<
  Lot,
  | 'id'
  | 'artistId'
  | 'artistName'
  | 'photos'
  | 'highestCents'
  | 'bidCount'
  | 'createdAt'
  | 'state'
  | 'settlement'
>;

/**
 * Where a lot has got to, as decided by people rather than by a clock.
 *
 * Stored, unlike `lotStatus`, and for the same reason `EventStage` is:
 * approval and payment are facts about the world that no amount of
 * reading the database reveals. Nothing here can be derived — whether
 * we approved a listing, and whether an artist says they were paid, are
 * things somebody has to tell us.
 *
 *   pending          submitted, waiting for us to look at it
 *   live             approved; bidding runs until endsAt
 *   rejected         we declined to list it
 *   awaitingPayment  closed with a winner, who has 24 hours
 *   sold             the artist confirmed the money arrived
 *   unsold           no bids, reserve not met, or everyone defaulted
 */
export type LotState = 'pending' | 'live' | 'rejected' | 'awaitingPayment' | 'sold' | 'unsold';

/**
 * Who owes money, and until when.
 *
 * `passedOver` is the point of this record. When a winner does not pay,
 * their bid is void and the next-highest bidder gets the chance at
 * their own final bid — so settlement has to remember who has already
 * had their turn, or the cascade would offer the same person the work
 * twice.
 */
export interface Settlement {
  winnerId: string;
  winnerName: string;
  amountCents: Cents;
  /** 24 hours from the moment the offer passed to them. Absent until set. */
  dueAt: Date | null;
  /** uids that defaulted, oldest first. */
  passedOver: string[];
}

/** How the buyer gets the work. Asked once, at listing time. */
export interface Fulfilment {
  pickup: boolean;
  shipping: boolean;
  /** Where to collect, what postage costs, who pays it. */
  notes: string;
}

/**
 * Where to send the money.
 *
 * On the lot rather than the profile so the winner can be shown it
 * without a second read, and so an artist can use a different handle
 * for a different piece without editing their account.
 */
export interface PayTo {
  venmo?: string;
  paypal?: string;
}

/**
 * Permission to bid.
 *
 * Bidding is invitation-only even though the auction is public, which
 * is what makes a non-binding win survivable: anyone can watch and
 * share, but a bid costs a real identity we have seen. Approval is
 * manual for now — the point of the beta is to find out whether people
 * bid at all, not to automate vetting nobody has done yet.
 *
 * Held at /bidders/{uid}. Contains an email and a phone number, so it
 * is readable only by its owner and by us — never by the world, unlike
 * the lots themselves.
 */
export type BidderStatus = 'requested' | 'approved' | 'declined';

export interface BidderApplication {
  uid: string;
  name: string;
  email: string;
  phone: string;
  status: BidderStatus;
  requestedAt: Date | null;
}

/**
 * Whether bidding is actually open right now.
 *
 * Both halves matter and neither implies the other: a lot can be
 * approved and finished, or unapproved and nowhere near its deadline.
 */
export function biddingOpen(
  lot: { state?: LotState; endsAt: Date | null },
  now: Date = new Date(),
): boolean {
  const state = lot.state ?? 'live';
  return state === 'live' && lot.endsAt != null && now < lot.endsAt;
}

/** How long a winner has to pay the artist before their bid is void. */
export const PAYMENT_WINDOW_HOURS = 24;

export function paymentDeadline(from: Date = new Date()): Date {
  return new Date(from.getTime() + PAYMENT_WINDOW_HOURS * 60 * 60 * 1000);
}

export interface Bid {
  id: string;
  bidderId: string;
  bidderName: string;
  amountCents: Cents;
  placedAt: Date | null;
}

/**
 * Where a lot has got to.
 *
 * Derived from the clock and the bids rather than stored, for the same
 * reason as `eventStatus`: a stored status can disagree with the thing
 * it describes, and "sold" on a lot nobody bid on is a bug that outlives
 * whoever wrote it.
 */
export type LotStatus = 'open' | 'sold' | 'reserveNotMet' | 'unsold';

export function lotStatus(lot: Lot, now: Date = new Date()): LotStatus {
  if (!lot.endsAt || now < lot.endsAt) return 'open';
  if (lot.bidCount === 0) return 'unsold';
  if (lot.reserveCents != null && lot.highestCents < lot.reserveCents) return 'reserveNotMet';
  return 'sold';
}

/**
 * The smallest bid this lot will accept right now.
 *
 * Shown to the bidder and enforced in the rules. The two have to agree,
 * or people get told their bid was too low by a number nobody displayed.
 */
export function minimumBidCents(
  lot: Pick<Lot, 'startingCents' | 'bidCount' | 'highestCents'>,
): Cents {
  return lot.bidCount === 0 ? lot.startingCents : lot.highestCents + incrementFor(lot.highestCents);
}

/**
 * The bid ladder: how much a bid must clear the last one by.
 *
 * Fixed per price band rather than a percentage, which is what auction
 * houses mean by a fixed increment. A flat percentage is wrong at both
 * ends — 5% of $20 is pennies and invites a hundred bids, 5% of $5,000
 * is a $250 jump that ends the bidding early. Bands keep the step
 * meaningful without making it frightening.
 *
 * $200 takes a $10 step, so the next bid is $210, which is the example
 * in the spec.
 *
 * Mirrored in firestore.rules. The two have to agree or a bidder is
 * refused by a number no screen ever showed them.
 */
export function incrementFor(currentCents: Cents): Cents {
  if (currentCents < 10_000) return 500; // under $100 → $5
  if (currentCents < 50_000) return 1_000; // under $500 → $10
  if (currentCents < 100_000) return 2_500; // under $1,000 → $25
  if (currentCents < 500_000) return 5_000; // under $5,000 → $50
  return 10_000; // $100
}

/**
 * How long a late bid pushes the close back by.
 *
 * Without this, the winning move is to bid in the last second — which
 * is not price discovery, it is a reflex test, and it teaches everyone
 * else not to bother bidding early. Any bid inside the final window
 * moves the end, so the auction only closes once a bid has gone
 * unanswered for this long.
 *
 * Mirrored in firestore.rules, which caps how far a client may push it.
 */
export const SNIPE_WINDOW_MINUTES = 2;

/** The end time a bid placed now should produce. */
export function extendedEnd(endsAt: Date, now: Date = new Date()): Date {
  const windowMs = SNIPE_WINDOW_MINUTES * 60 * 1000;
  const wouldEndWithin = endsAt.getTime() - now.getTime() <= windowMs;
  return wouldEndWithin ? new Date(now.getTime() + windowMs) : endsAt;
}
