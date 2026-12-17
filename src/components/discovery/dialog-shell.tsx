import type { ReactNode } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';

import { BP, D, DFonts } from '@/constants/discovery';

/**
 * A centred, scrollable dialog over a dimmed page — the venue detail and the
 * sign-in prompt both use it.
 *
 * Escape, the close button and a click on the backdrop all call `onClose`.
 * The modal keeps focus inside itself while open, and the page underneath is
 * left exactly as it was, so closing returns to the same search and scroll.
 */
export function DialogShell({
  visible,
  onClose,
  accessibilityLabel,
  maxWidth = 540,
  padded = true,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  /** Names the dialog for assistive technology. */
  accessibilityLabel: string;
  maxWidth?: number;
  /** Off for content that runs to the edges, like a photo header. */
  padded?: boolean;
  children: ReactNode;
}) {
  const { width, height } = useWindowDimensions();
  const isPhone = width < BP.phone;
  const panelWidth = Math.min(maxWidth, width - (isPhone ? 20 : 32));
  const panelMaxHeight = height - (isPhone ? 24 : 48);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        {/* A click outside closes. Hidden from assistive technology and the
            tab order: the close button and Escape already do this job. */}
        <Pressable
          style={StyleSheet.absoluteFill}
          aria-hidden
          focusable={false}
          tabIndex={-1}
          onPress={onClose}
        />
        <View
          role="dialog"
          aria-modal
          aria-label={accessibilityLabel}
          style={[styles.panel, { width: panelWidth, maxHeight: panelMaxHeight }]}>
          <ScrollView
            contentContainerStyle={padded && (isPhone ? styles.paddedPhone : styles.padded)}
            showsVerticalScrollIndicator>
            {children}
          </ScrollView>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close dialog"
            onPress={onClose}
            style={({ pressed }) => [styles.close, pressed && styles.closePressed]}>
            <Text style={styles.closeGlyph} aria-hidden>
              ×
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(24, 24, 24, 0.51)',
  },
  panel: {
    backgroundColor: '#fff',
    borderRadius: 20,
    overflow: 'hidden',
    boxShadow: '0px 24px 100px rgba(0, 0, 0, 0.2)',
  },
  padded: {
    padding: 30,
  },
  paddedPhone: {
    padding: 22,
  },
  close: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0px 1px 10px rgba(0, 0, 0, 0.13)',
  },
  closePressed: {
    backgroundColor: D.soft,
  },
  closeGlyph: {
    fontFamily: DFonts.regular,
    fontSize: 26,
    lineHeight: 28,
    color: D.ink,
    marginTop: -2,
  },
});
