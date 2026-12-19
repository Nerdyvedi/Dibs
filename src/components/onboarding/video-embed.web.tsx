import { StyleSheet, View } from 'react-native';

import { D } from '@/constants/discovery';

import type { VideoEmbedProps } from './video-embed';

/**
 * The video, in YouTube's own player, at 16:9 whatever the width. The iframe
 * is a real DOM element here: React Native Web renders into React DOM.
 */
export function VideoEmbed({ src, title }: VideoEmbedProps) {
  return (
    <View style={styles.frame}>
      <iframe
        src={src}
        title={title}
        loading="lazy"
        allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: D.soft,
  },
});
