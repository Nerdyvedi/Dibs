import { OrganiserProfile } from '@/components/organiser/organiser-profile';
import { useAuth } from '@/state/auth';

/**
 * Profile › My Profile: your organiser profile exactly as space owners see
 * it, with an Edit button. The layout guards it, so someone is signed in.
 */
export default function MyProfileScreen() {
  const { user } = useAuth();
  if (!user) return null;
  return <OrganiserProfile uid={user.uid} mode="organising" />;
}
