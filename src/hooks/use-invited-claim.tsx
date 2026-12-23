import { useEffect, useState } from 'react';

import type { ClaimOffer } from '@/components/discovery/venue-detail';
import { ClaimForm } from '@/components/onboarding/claim-form';
import { isInviteToken, type InviteSummary } from '@/lib/invite-model';
import { getInvitation } from '@/lib/onboarding';

/**
 * The claim button, for someone who arrived through an invitation link for
 * the venue that is open — checked with the server, so a made-up or dead
 * invitation shows the ordinary listing. Nothing else ever shows it: not
 * browsing, and not switching to hosting.
 */
export function useInvitedClaim(
  rawToken: string | undefined,
  venueId: string | null,
): ClaimOffer | null {
  const token = isInviteToken(rawToken) ? rawToken : null;
  const [invite, setInvite] = useState<{ token: string; summary: InviteSummary } | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!token) return;
    let live = true;
    getInvitation(token, 'preview')
      .then((summary) => live && setInvite({ token, summary }))
      .catch(() => live && setInvite({ token, summary: { state: 'invalid' } }));
    return () => {
      live = false;
    };
  }, [token]);

  const summary = invite && invite.token === token ? invite.summary : null;
  const valid =
    token !== null &&
    summary?.state === 'pending' &&
    venueId !== null &&
    summary.venueId === venueId;

  return valid
    ? {
        onClaim: () => setOpen(true),
        form: open ? (
          <ClaimForm
            token={token}
            venueName={summary.venueName ?? ''}
            emailHint={summary.emailHint}
            onBack={() => setOpen(false)}
          />
        ) : null,
      }
    : null;
}
