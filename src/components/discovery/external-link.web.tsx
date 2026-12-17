import { Text, View } from 'react-native';

import type { ExternalLinkProps } from './external-link';

/**
 * A real anchor on the web, so links can be middle-clicked, copied and read
 * as links. React Native Web renders a View or Text with `href` as `<a>`,
 * which keeps the usual styles working. Web pages open in a new tab without
 * a referrer; `tel:` and `mailto:` hand off to the device in place.
 *
 * `href` and `hrefAttrs` are React Native Web props that React Native's own
 * types do not know about, hence the untyped spread.
 */
export function ExternalLink({
  href,
  children,
  accessibilityLabel,
  style,
  inline,
}: ExternalLinkProps) {
  const opensPage = /^https?:/i.test(href);
  const anchor = {
    href,
    hrefAttrs: opensPage ? { target: '_blank', rel: 'noopener noreferrer' } : undefined,
  } as Record<string, unknown>;

  if (inline) {
    return (
      <Text role="link" aria-label={accessibilityLabel} {...anchor}>
        {children}
      </Text>
    );
  }

  return (
    <View role="link" aria-label={accessibilityLabel} style={style} {...anchor}>
      {children}
    </View>
  );
}
