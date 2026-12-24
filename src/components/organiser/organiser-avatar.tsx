import { AccountAvatar } from '@/components/discovery/account-avatar';

/**
 * An organiser's photo, or their initials when they have none. The same
 * circle as the signed-in account's, so a person looks the same everywhere.
 */
export function OrganiserAvatar({
  name,
  photoUrl,
  size,
}: {
  name: string;
  photoUrl?: string;
  size: number;
}) {
  return <AccountAvatar account={{ displayName: name, photoURL: photoUrl ?? null }} size={size} />;
}
