import { ProfileScreen } from '@/components/profile-screen';
import { SignInInvitation } from '@/components/sign-in-invitation';
import { useAuth } from '@/state/auth';

/** Profile when there is an account, an invitation to make one when not. */
export default function AccountTab() {
  const { user } = useAuth();
  return user ? <ProfileScreen /> : <SignInInvitation />;
}
