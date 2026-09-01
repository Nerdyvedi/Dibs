/** Domain model for Common Grounds. Mirrors the Firestore shape planned for step 2. */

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

export interface Space {
  id: string;
  name: string;
  emoji: string;
  category: SpaceCategory;
  neighbourhood: string;
  city: string;
  capacity: number;
  fee: Fee;
  /** Human-readable window, e.g. "Fri–Sun eves". */
  availability: string;
  description: string;
  greatFor: string[];
  owner: Owner;
}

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
  date: string;
  time: string;
  /** Omitted for free events. */
  ticketPrice?: string;
  status: RequestStatus;
}

export interface Message {
  id: string;
  body: string;
  /** True when the signed-in user wrote it. */
  mine: boolean;
  authorName: string;
}

export interface Thread {
  id: string;
  spaceId: string;
  counterpartName: string;
  counterpartAvatar: string;
  status: RequestStatus;
  preview: string;
  dateLabel: string;
  request: SpaceRequest;
  messages: Message[];
}

export type ProfileRole = 'organizer' | 'owner';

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
  favouriteSpaceIds: string[];
}
