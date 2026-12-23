/** Types for invite-email.js, which the admin portal imports for its live preview. */

export const DIBS_MAILING_ADDRESS: string;
export const SENDER_TITLE: string;
export const LINK_PLACEHOLDER: string;
export const NAME_PLACEHOLDER: string;
export const CLOSING_LINE: string;
export type InviteSender = { name: string; email: string };
export const INVITE_SENDERS: InviteSender[];
export function inviteSender(name: string): InviteSender | null;
export const INVITE_LIMITS: { name: number; subject: number; body: number };

export type InviteMessage = { senderName: string; recipientName: string; subject: string; body: string };

export function defaultInviteSubject(venueName: string): string;
export function defaultInviteBody(venue: { venueName: string }): string;
export function checkInviteMessage(input: Partial<InviteMessage>): {
  value: InviteMessage;
  errors: Partial<Record<keyof InviteMessage, string>>;
};
export function gmailDraftUrl(draft: { to: string; subject: string; body: string; from?: string }): string;
export function inviteFromHeader(senderName: string, from: string): string;
export function renderInvitationEmail(input: {
  link: string;
  venueName: string;
  senderName?: string;
  recipientName?: string;
  subject: string;
  body: string;
}): { subject: string; html: string; text: string };
