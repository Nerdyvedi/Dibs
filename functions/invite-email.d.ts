/** Types for invite-email.js, which the admin portal imports for its live preview. */

export const INVITE_CTA: string;
export const INVITE_LIMITS: { name: number; subject: number; body: number };
export const INVITE_PROMISES: { title: string; detail: string }[];

export type InviteMessage = { recipientName: string; subject: string; body: string };

export function defaultInviteSubject(venueName: string): string;
export function defaultInviteBody(venue: {
  venueName: string;
  neighborhood?: string;
  eventUses?: string[];
}): string;
export function checkInviteMessage(input: Partial<InviteMessage>): {
  value: InviteMessage;
  errors: Partial<Record<keyof InviteMessage, string>>;
};
export function renderInvitationEmail(input: {
  link: string;
  venueName: string;
  recipientName?: string;
  subject: string;
  body: string;
}): { subject: string; html: string; text: string };
