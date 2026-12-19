import { Redirect } from 'expo-router';

/** My Spaces is now My Listings; old links land there. */
export default function MySpacesRedirect() {
  return <Redirect href="/hosting/listings" />;
}
