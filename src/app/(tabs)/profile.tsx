import { ProfileScreen } from '@/components/profile-screen';

/**
 * The tab only exists for someone signed in — the layout guards it — so there
 * is no signed-out branch here any more. The invitation that used to live in
 * this slot is now the sign-in page itself.
 */
export default function AccountTab() {
  return <ProfileScreen />;
}
