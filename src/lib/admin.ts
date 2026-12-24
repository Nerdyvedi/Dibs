import { httpsCallable } from 'firebase/functions';
import { Platform } from 'react-native';

import { venuePhoto } from '@/data/venues';
import { getFunctionsInstance } from '@/lib/firebase';
import { toFailure, type Failure } from '@/lib/invite-model';
import type { InvitationSeed } from '@/lib/onboarding';
import { compressPhoto } from '@/lib/photos';
import type { VenueRecord, VenueRecordFields } from '@/lib/venue-records';
import type { Venue, VenueImage } from '@/lib/venues';

/**
 * The admin portal's one door to the backend: the adminApi function, which
 * checks the caller's verified email against the admin allowlist on every
 * request. Nothing here decides who may do what; the portal's screens only
 * show what the function answers.
 */

export class AdminFailure extends Error implements Failure {
  reason: Failure['reason'];
  fieldErrors?: Record<string, string>;

  constructor(failure: Failure) {
    super(failure.message);
    this.reason = failure.reason;
    this.fieldErrors = failure.fieldErrors;
  }
}

export async function adminCall<Res>(action: string, data: Record<string, unknown> = {}): Promise<Res> {
  try {
    const call = httpsCallable<Record<string, unknown>, Res>(getFunctionsInstance(), 'adminApi', {
      timeout: 60_000,
    });
    return (await call({ ...data, action })).data;
  } catch (error) {
    throw new AdminFailure(toFailure(error));
  }
}

// ——— Where things are ————————————————————————————————————————

export const ADMIN_HOST = 'admin.godibz.com';
const PUBLIC_ORIGIN = 'https://godibz.com';

/** True when the page is served from the admin portal's own address. */
export function isAdminHost(): boolean {
  return Platform.OS === 'web' && typeof window !== 'undefined'
    ? window.location.hostname === ADMIN_HOST
    : false;
}

/**
 * The public site, for previews: godibz.com from the admin portal's address,
 * otherwise this origin (localhost and preview channels serve both).
 */
export function publicSiteOrigin(): string {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return PUBLIC_ORIGIN;
  return isAdminHost() ? PUBLIC_ORIGIN : window.location.origin;
}

export function publicVenueUrl(venueId: string): string {
  return `${publicSiteOrigin()}/?venue=${encodeURIComponent(venueId)}`;
}

// ——— What the function answers ————————————————————————————————

export type InvitationStatus = 'pending' | 'redeemed' | 'revoked' | 'expired' | 'invalid';

export type InvitationRow = {
  id: string;
  venueId: string;
  venueName: string;
  email: string;
  status: InvitationStatus;
  createdAt: number | null;
  expiresAt: number | null;
  redeemedAt: number | null;
  revokedAt: number | null;
  supersededBy: string | null;
  replaces: string | null;
  link: string | null;
  /** The most recent invitation email, if one was sent from the portal. */
  lastSend: InvitationSend | null;
  sendCount: number;
};

/** sent: accepted by the mail provider; logged: written to the emulator log. */
export type SendStatus = 'sent' | 'failed' | 'logged' | 'drafted';

export type InvitationSend = {
  to: string;
  name: string;
  sender: string;
  subject: string;
  status: SendStatus;
  at: number | null;
};

export type SendInvitationResult = {
  inviteId: string;
  link: string;
  to: string;
  status: SendStatus;
  sentAt: number;
  repeated?: boolean;
};

export const SEND_LABELS: Record<SendStatus, string> = {
  sent: 'Sent',
  failed: 'Not sent',
  logged: 'Logged (emulator)',
  drafted: 'Drafted in Gmail',
};

/** One organiser invitation email, as the history lists it. */
export type OrganiserInvitationRow = {
  id: string;
  to: string;
  name: string;
  sender: string;
  subject: string;
  status: SendStatus;
  /** Whether the address already had a Dibs account when it was sent. */
  existingAccount: boolean;
  by: string;
  at: number | null;
};

export type SendOrganiserInvitationResult = {
  id: string;
  to: string;
  status: SendStatus;
  sentAt: number;
  existingAccount: boolean;
  repeated?: boolean;
};

export type EnquiryRow = {
  id: string;
  kind: 'venue' | 'concierge';
  organizerId: string;
  organizerName: string;
  venueId: string | null;
  venueName: string | null;
  eventId: string | null;
  title: string;
  date: string;
  headcount: string;
  status: string;
  updatedAt: number | null;
};

export type EventRow = {
  id: string;
  title: string;
  description: string;
  organizerId: string;
  organizerName: string;
  venueId: string | null;
  venueName: string | null;
  kind: string | null;
  stage: string;
  visibility: 'public' | 'invite';
  dateISO: string;
  time: string;
  neighbourhood: string;
  capacity: number | null;
  threadId: string | null;
  createdAt: number | null;
};

export type AccountRole = 'admin' | 'owner' | 'organiser';

export type AccountRow = {
  uid: string;
  email: string;
  name: string;
  bio: string;
  city: string;
  instagram: string;
  role: AccountRole;
  venues: string[];
  events: number;
  enquiries: number;
  createdAt: number | null;
  lastSignInAt: number | null;
  suspended: boolean;
};

export type Claim = { venueId: string; ownerId: string; ownerEmail: string; claimedAt: number | null };

export type VenuesResponse = {
  records: (Omit<VenueRecord, 'photos'> & {
    photos: VenueImage[] | null;
    createdAt: number | null;
    updatedAt: number | null;
  })[];
  claims: Claim[];
  invitations: InvitationRow[];
  enquiries: EnquiryRow[];
  events: EventRow[];
};

export type Overview = {
  activeInvitations: number;
  registeredOrganisers: number;
  eventsCreated: number;
  eventEnquiries: number;
};

export type AuditEntry = {
  id: string;
  action: string;
  actorEmail: string;
  targetType: string;
  targetId: string;
  summary: string;
  details: Record<string, unknown> | null;
  at: number | null;
};

// ——— Actions ————————————————————————————————————————————————

export const admin = {
  session: () => adminCall<{ email: string }>('session'),
  overview: () => adminCall<Overview>('overview'),
  venues: () => adminCall<VenuesResponse>('venues'),
  saveVenue: (input: {
    venueId?: string;
    fields: VenueRecordFields;
    photos?: VenueImage[];
  }) => adminCall<{ venueId: string; created: boolean }>('saveVenue', input),
  setVenueArchived: (venueId: string, archived: boolean, name: string) =>
    adminCall<{ venueId: string; archived: boolean }>('setVenueArchived', {
      venueId,
      archived,
      name,
    }),
  organisers: () => adminCall<{ accounts: AccountRow[] }>('organisers'),
  organiser: (uid: string) =>
    adminCall<{ account: AccountRow; events: EventRow[]; enquiries: EnquiryRow[] }>('organiser', {
      uid,
    }),
  setAccountSuspended: (uid: string, suspended: boolean) =>
    adminCall<{ uid: string; suspended: boolean }>('setAccountSuspended', { uid, suspended }),
  events: () => adminCall<{ events: EventRow[]; enquiries: EnquiryRow[] }>('events'),
  invitations: () => adminCall<{ invitations: InvitationRow[] }>('invitations'),
  createInvitation: (input: {
    venueId: string;
    email: string;
    seed: InvitationSeed;
    expiresInDays: number;
  }) => adminCall<{ inviteId: string; link: string }>('createInvitation', input),
  revokeInvitation: (inviteId: string) => adminCall<{ revoked: boolean }>('revokeInvitation', { inviteId }),
  regenerateInvitation: (inviteId: string, email?: string, expiresInDays?: number) =>
    adminCall<{ inviteId: string; link: string }>('regenerateInvitation', {
      inviteId,
      ...(email ? { email } : {}),
      ...(expiresInDays ? { expiresInDays } : {}),
    }),
  /**
   * Emails an invitation. With venueId it creates one for that address; with
   * inviteId it sends that one again (a fresh link if the address changed or
   * the link stopped working). sendKey makes a repeated request one email.
   */
  sendInvitationEmail: (
    input: {
      email: string;
      senderName: string;
      recipientName: string;
      subject: string;
      body: string;
      sendKey: string;
      expiresInDays?: number;
      /** gmail: make the invitation and record a draft; the portal opens it in Gmail. */
      via?: 'gmail';
    } & ({ venueId: string; seed: InvitationSeed } | { inviteId: string }),
  ) => adminCall<SendInvitationResult>('sendInvitationEmail', input),
  organiserInvitations: () =>
    adminCall<{ invitations: OrganiserInvitationRow[] }>('organiserInvitations'),
  /**
   * Emails an organiser the invitation to the pilot. Every one links to the
   * same page, /invite/organiser. sendKey makes a repeated request one email.
   */
  sendOrganiserInvitation: (input: {
    email: string;
    senderName: string;
    recipientName: string;
    subject: string;
    body: string;
    sendKey: string;
  }) => adminCall<SendOrganiserInvitationResult>('sendOrganiserInvitation', input),
  auditLogs: () => adminCall<{ entries: AuditEntry[] }>('auditLogs'),
};

/**
 * Compresses a picked photo to a JPEG and hands it to the function, which
 * stores it for this venue. It joins the gallery when the venue is saved.
 */
export async function uploadVenuePhoto(venueId: string, localUri: string): Promise<VenueImage> {
  let base64: string;
  try {
    const compressed = await compressPhoto(localUri);
    const blob = await (await fetch(compressed)).blob();
    base64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).replace(/^data:[^,]*,/, ''));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  } catch {
    throw new Error('That file couldn’t be read as a photo. Try a JPEG or PNG.');
  }
  return adminCall<VenueImage>('uploadVenuePhoto', { venueId, base64 });
}

// ——— Shared with the team tool ————————————————————————————————

/** The listing as Dibs has it, to start the owner's own copy from. */
export function seedFor(venue: Venue): InvitationSeed {
  return {
    name: venue.name,
    displayType: venue.display_type || venue.type,
    neighborhood: venue.neighborhood,
    purposeSummary: venue.purpose_summary,
    description: venue.detail,
    address: venue.address,
    capacity: venue.capacity ?? '',
    phone: venue.phone ?? '',
    email: venue.contact && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(venue.contact) ? venue.contact : '',
    website: venue.website,
    eventUses: venue.advertised_event_uses,
    hasReferencePhoto: Boolean(venuePhoto(venue.id)) && venue.gallery === undefined,
  };
}

/** The edit form's starting point for a venue, in the record's own fields. */
export function fieldsFromVenue(venue: Venue): VenueRecordFields {
  return {
    name: venue.name,
    displayType: venue.display_type || venue.type,
    neighborhood: venue.neighborhood,
    purposeSummary: venue.purpose_summary,
    description: venue.detail,
    address: venue.address,
    capacity: venue.capacity ?? '',
    phone: venue.phone ?? '',
    email: venue.contact && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(venue.contact) ? venue.contact : '',
    website: venue.website,
    amenities: venue.amenities ?? [],
    eventUses: venue.advertised_event_uses,
  };
}

// ——— Display ————————————————————————————————————————————————

export function formatDate(ms: number | null | undefined, withTime = false): string {
  if (!ms) return '—';
  return new Date(ms).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
}

export const INVITATION_LABELS: Record<InvitationStatus, string> = {
  pending: 'Active',
  expired: 'Expired',
  revoked: 'Revoked',
  redeemed: 'Claimed',
  invalid: 'Invalid',
};

export const ROLE_LABELS: Record<AccountRole, string> = {
  admin: 'Admin',
  owner: 'Venue owner',
  organiser: 'Organiser',
};

export const STAGE_LABELS: Record<string, string> = {
  posted: 'Posted',
  shortlisted: 'Shortlisted',
  contacted: 'Hosts contacted',
  venueFixed: 'Venue fixed',
  vendorFound: 'Vendor found',
  vendorBooked: 'Vendor booked',
  ready: 'Ready',
};

export const ENQUIRY_STATUS_LABELS: Record<string, string> = {
  new: 'New',
  pending: 'Pending',
  approved: 'Approved',
  declined: 'Declined',
  submitted: 'Submitted',
  planning: 'Being planned',
  awaiting_decision: 'Awaiting decision',
  booked: 'Booked',
  closed: 'Closed',
};
