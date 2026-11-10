import { Linking, Pressable } from 'react-native';

import { InfoPage, Para } from '@/components/info-page';
import { Text } from '@/components/ui/text';
import { SITE } from '@/constants/site';
import { Colors } from '@/constants/theme';

/** Shows the contact email once one is set in constants/site.ts. */
export default function ContactScreen() {
  const email = SITE.contactEmail;

  return (
    <InfoPage title="Contact" lede="Questions, ideas, or a space you’d like to list — we’d love to hear from you.">
      {email ? (
        <Pressable accessibilityRole="link" onPress={() => Linking.openURL(`mailto:${email}`)}>
          <Text variant="heading" color={Colors.eyebrow}>
            {email}
          </Text>
        </Pressable>
      ) : (
        <Para>Our contact inbox is being set up. Check back soon.</Para>
      )}
    </InfoPage>
  );
}
