import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Border, Colors, Radii } from '@/constants/theme';

import type { EmailPreviewProps } from './email-preview';

/**
 * The email exactly as it will be sent, in a sandboxed frame at the width it
 * is read at. Sandboxed without scripts, so nothing in it runs and its links
 * go nowhere; same-origin only so the frame can be sized to its content.
 */
export function EmailPreview({ html, width, title }: EmailPreviewProps) {
  const [height, setHeight] = useState(900);
  return (
    <View style={[styles.frame, { maxWidth: width }]}>
      <iframe
        // Re-laid out, and so re-measured, at each width.
        key={width}
        srcDoc={html}
        title={title}
        sandbox="allow-same-origin"
        onLoad={(event) => {
          const doc = event.currentTarget.contentDocument;
          if (doc?.documentElement) setHeight(doc.documentElement.scrollHeight + 2);
        }}
        style={{ width: '100%', height, border: 0, display: 'block' }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: '100%',
    alignSelf: 'center',
    borderRadius: Radii.sm,
    borderWidth: Border.width,
    borderColor: Border.color,
    overflow: 'hidden',
    backgroundColor: Colors.background,
  },
});
