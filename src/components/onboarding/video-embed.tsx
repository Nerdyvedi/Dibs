import { StyleSheet, Text } from 'react-native';

import { ExternalLink } from '@/components/discovery/external-link';
import { D, DFonts } from '@/constants/discovery';

export type VideoEmbedProps = {
  /** A YouTube embed URL. */
  src: string;
  title: string;
};

/**
 * On a device there is no iframe to embed into, so the video opens in
 * YouTube instead. The web build uses video-embed.web.tsx.
 */
export function VideoEmbed({ src, title }: VideoEmbedProps) {
  const watch = src.replace('/embed/', '/watch?v=');
  return (
    <ExternalLink href={watch} style={styles.link} accessibilityLabel={`Watch: ${title}`}>
      <Text style={styles.label}>▶ Watch: {title}</Text>
    </ExternalLink>
  );
}

const styles = StyleSheet.create({
  link: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: D.soft,
  },
  label: {
    fontFamily: DFonts.semi,
    fontSize: 15,
    color: D.ink,
  },
});
