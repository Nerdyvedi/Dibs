import { useLocalSearchParams } from 'expo-router';

import { OrganiserProfile } from '@/components/organiser/organiser-profile';

/** An organiser's profile while organising, opened from one of their events. */
export default function OrganiserProfileScreen() {
  const { uid } = useLocalSearchParams<{ uid: string }>();
  return <OrganiserProfile uid={uid} mode="organising" />;
}
