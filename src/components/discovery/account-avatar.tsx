import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { D, DFonts } from '@/constants/discovery';
import { accountInitials } from '@/lib/sign-in-link';

/**
 * The account's photo when it has one (Google accounts usually do), else its
 * initials on a soft circle. Decorative: the name always sits beside it.
 */
export function AccountAvatar({
  account,
  size,
}: {
  account: { displayName?: string | null; email?: string | null; photoURL?: string | null };
  size: number;
}) {
  // A photo URL can stop working (revoked, offline); fall back quietly.
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const photo = account.photoURL && account.photoURL !== failedUrl ? account.photoURL : null;
  const circle = { width: size, height: size, borderRadius: size / 2 };

  return (
    <View style={[styles.circle, circle]} aria-hidden>
      {photo ? (
        <Image
          source={{ uri: photo }}
          style={circle}
          contentFit="cover"
          onError={() => setFailedUrl(photo)}
        />
      ) : (
        <Text style={[styles.initials, { fontSize: Math.round(size * 0.4) }]}>
          {accountInitials(account)}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: D.favBadgeBg,
  },
  initials: {
    fontFamily: DFonts.semi,
    color: D.favBadgeInk,
  },
});
