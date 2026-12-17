import type { ReactNode } from 'react';
import { Linking, Pressable, Text, type StyleProp, type ViewStyle } from 'react-native';

export type ExternalLinkProps = {
  href: string;
  children: ReactNode;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  /** Part of a sentence rather than a block of its own. */
  inline?: boolean;
};

/**
 * A link out of Dibs: a venue's website, a phone number, an email address or
 * a map. Opening one never sends anything through Dibs — the person contacts
 * the venue themselves. The web build renders a real anchor instead.
 */
export function ExternalLink({
  href,
  children,
  accessibilityLabel,
  style,
  inline,
}: ExternalLinkProps) {
  const open = () => Linking.openURL(href);

  if (inline) {
    return (
      <Text accessibilityRole="link" accessibilityLabel={accessibilityLabel} onPress={open}>
        {children}
      </Text>
    );
  }

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={accessibilityLabel}
      onPress={open}
      style={({ pressed }) => [style, pressed && { opacity: 0.7 }]}>
      {children}
    </Pressable>
  );
}
