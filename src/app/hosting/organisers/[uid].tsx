import { useLocalSearchParams } from 'expo-router';

import { OrganiserProfile } from '@/components/organiser/organiser-profile';

/**
 * An organiser's profile in hosting mode, opened from Discover Organisers. A
 * full page under the hosting header, so a space owner stays on their side.
 */
export default function HostingOrganiserProfileScreen() {
  const { uid } = useLocalSearchParams<{ uid: string }>();
  return <OrganiserProfile uid={uid} mode="hosting" />;
}
