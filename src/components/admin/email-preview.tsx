import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { Border, Colors, Radii, Spacing } from '@/constants/theme';

export type EmailPreviewProps = {
  html: string;
  /** The plain-text version, shown where HTML can't be rendered. */
  text: string;
  width: number;
  title: string;
};

/** Away from the web there is no frame to render HTML in: the text version. */
export function EmailPreview({ text }: EmailPreviewProps) {
  return (
    <View style={styles.box}>
      <Text variant="body" selectable>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    padding: Spacing.lg,
    borderRadius: Radii.sm,
    borderWidth: Border.width,
    borderColor: Border.color,
    backgroundColor: Colors.surface,
  },
});
