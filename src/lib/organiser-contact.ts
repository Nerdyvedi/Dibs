import { httpsCallable } from 'firebase/functions';

import { getFunctionsInstance } from '@/lib/firebase';
import { toFailure } from '@/lib/invite-model';

/** Matches MESSAGE_MAX in functions/organiser-contact.js. */
export const CONTACT_MESSAGE_MAX = 2000;

/**
 * A space owner writing to a discoverable organiser, on behalf of one of the
 * owner's spaces. The contactOrganiser function decides everything — that the
 * space is the caller's and that the organiser has opted in — and opens or
 * continues the conversation. Throws an Error whose message can be shown.
 */
export async function contactOrganiser(input: {
  organiserId: string;
  venueId: string;
  message: string;
}): Promise<{ threadId: string }> {
  try {
    const result = await httpsCallable<typeof input, { threadId: string }>(
      getFunctionsInstance(),
      'contactOrganiser',
    )(input);
    return result.data;
  } catch (error) {
    throw new Error(toFailure(error).message);
  }
}
