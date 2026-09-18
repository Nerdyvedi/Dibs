export type { Invite, ShareResult } from './share';
import type { Invite, ShareResult } from './share';

/**
 * Share on the web, in the order of what the browser can actually do.
 *
 * A phone browser has a real share sheet; a desktop one usually does not, and
 * there the clipboard is the honest equivalent — the person still ends up with
 * the message, they just choose where to paste it. Both beat rendering a link
 * and hoping someone selects it by hand.
 */
export async function shareInvite({ message, url }: Invite): Promise<ShareResult> {
  const text = `${message}\n\n${url}`;

  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share({ text: message, url });
      return 'shared';
    } catch (error) {
      // Dismissing the sheet rejects with AbortError. Anything else means the
      // share failed for real, so fall through and try the clipboard.
      if (error instanceof Error && error.name === 'AbortError') return 'cancelled';
    }
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(text);
      return 'copied';
    } catch {
      // Clipboard access can be refused outright, and there is nothing left
      // to try — the screen shows the message so it can still be copied by hand.
    }
  }

  return 'unavailable';
}
