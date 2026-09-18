/** Domain model for The Space Fix. Mirrors the Firestore shape planned for step 2. */

export type SpaceCategory = 'cafe' | 'gallery' | 'shop' | 'studio' | 'lobby' | 'backyard';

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
 * Street address. Held in a private subcollection, not on the space itself:
 * several space types are someone's home, so the exact location is shared
 * only with organizers whose request has been approved.
 */
export interface SpaceAddress {
  line1: string;
  notes: string;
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
  neighbourhood: string;
  city: string;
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
