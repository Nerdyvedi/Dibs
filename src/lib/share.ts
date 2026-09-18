import { Share } from 'react-native';

/**
 * What happened, so the screen can say something true afterwards.
 *
 * `cancelled` matters: dismissing the share sheet is not a failure and must
 * not be reported as one.
 */
export type ShareResult = 'shared' | 'copied' | 'cancelled' | 'unavailable';

export type Invite = { message: string; url: string };

/**
 * Native share sheet. The web counterpart lives in share.web.ts, where there
 * is no such thing on desktop and the fallback is the clipboard.
 */
export async function shareInvite({ message, url }: Invite): Promise<ShareResult> {
  const result = await Share.share({ message: `${message}\n\n${url}` });
  return result.action === Share.dismissedAction ? 'cancelled' : 'shared';
}
