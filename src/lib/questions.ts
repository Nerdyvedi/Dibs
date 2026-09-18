import { addDoc, collection, serverTimestamp } from 'firebase/firestore';

import { getDb } from '@/lib/firebase';

export type QuestionDraft = {
  uid: string;
  name: string;
  /** So a reply can actually be sent; comes from the Google account. */
  email: string;
  /** Which step of the flow they were on, which is usually the question. */
  context: string;
  body: string;
};

/**
 * A question from inside the listing flow, sent to us rather than to a host.
 *
 * Write-only by design: the rules let someone send one and read nothing back,
 * because there is no reply surface in the app. Answering is a human reading
 * the console and emailing back. That is worth being honest about in the UI —
 * it promises an answer by email, not a thread that appears here.
 *
 * `context` is recorded automatically because "I'm stuck on the money step" is
 * most of the question, and nobody types it.
 */
export async function askQuestion(draft: QuestionDraft): Promise<void> {
  await addDoc(collection(getDb(), 'questions'), {
    ...draft,
    body: draft.body.trim(),
    askedAt: serverTimestamp(),
  });
}
