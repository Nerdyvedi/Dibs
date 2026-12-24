/** Types for organiser-invite-email.js, which the admin portal imports for its live preview. */

export const ORGANISER_INVITE_URL: string;
export const BUTTON_PLACEHOLDER: string;
export const FIRST_NAME_PLACEHOLDER: string;
export const SENDER_PLACEHOLDER: string;
export const BUTTON_LABEL: string;
export const DEFAULT_ORGANISER_SUBJECT: string;
export function defaultOrganiserBody(): string;
export function firstName(recipientName: string): string;
export function renderOrganiserInvitationEmail(input: {
  link?: string;
  senderName?: string;
  recipientName?: string;
  subject: string;
  body: string;
}): { subject: string; html: string; text: string };
