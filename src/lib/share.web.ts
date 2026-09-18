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
      // The async clipboard is permission-gated and some embedders deny it
      // outright, so fall through rather than give up.
    }
  }

  return copyTheOldWay(text) ? 'copied' : 'unavailable';
}

/**
 * execCommand('copy'), which is deprecated and still the most widely permitted
 * way to put text on the clipboard: it rides the click's own user activation
 * instead of asking for a permission that can be refused.
 *
 * Only reached when the modern API has already failed. The screen still shows
 * the message either way, so the worst case is copying it by hand.
 */
function copyTheOldWay(text: string): boolean {
  if (typeof document === 'undefined') return false;

  const scratch = document.createElement('textarea');
  scratch.value = text;
  // Off-screen rather than hidden: display:none cannot hold a selection.
  scratch.style.position = 'fixed';
  scratch.style.top = '-1000px';
  scratch.setAttribute('readonly', 'true');
  document.body.appendChild(scratch);

  try {
    scratch.select();
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    scratch.remove();
  }
}
