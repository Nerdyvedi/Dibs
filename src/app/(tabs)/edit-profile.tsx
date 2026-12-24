import { useRouter } from 'expo-router';
import Head from 'expo-router/head';
import type { User } from 'firebase/auth';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { DButton } from '@/components/discovery/buttons';
import { BackLink } from '@/components/discovery/back-link';
import { DiscoveryPage, ResultsHeader } from '@/components/discovery/page';
import { OrganiserAvatar } from '@/components/organiser/organiser-avatar';
import { D, DFonts, useDiscoveryLayout } from '@/constants/discovery';
import { useUserProfile } from '@/hooks/use-user-profile';
import { pickPhotosFromLibrary, uploadAvatar } from '@/lib/photos';
import { normalizeInstagram, removeProfilePhoto, updateUserProfile } from '@/lib/users';
import { useAuth } from '@/state/auth';
import { useNotify } from '@/state/discovery';
import { DEFAULT_CITY, type UserProfile } from '@/types';

const NAME_MAX = 80;
const BIO_MAX = 1000;

/**
 * Profile › Edit profile. Everything but the name is optional. The photo is
 * saved the moment it is chosen or removed, like any upload; the rest waits
 * for Save, so leaving the page abandons a half-finished edit.
 *
 * Only this account's own document is written, and the rules check that.
 */
export default function EditProfileScreen() {
  const { user } = useAuth();
  const { data: profile, loading } = useUserProfile(user?.uid);

  // The route is guarded; this covers the moment between sign-out and redirect.
  if (!user) return null;

  return (
    <>
      <Head>
        <title>Edit profile — Dibs</title>
      </Head>
      <DiscoveryPage>
        <BackLink fallback="/profile" fallbackLabel="My Profile" />
        <ResultsHeader level={1} title="Edit profile" />
        {loading ? (
          <ActivityIndicator color={D.ink} style={styles.loading} />
        ) : (
          <EditProfileForm user={user} profile={profile} />
        )}
      </DiscoveryPage>
    </>
  );
}

/**
 * The form, mounted once the stored profile has loaded so its fields start
 * from it; after that they belong to the person typing. The photo is read
 * live, since it is saved as soon as it changes.
 */
function EditProfileForm({ user, profile }: { user: User; profile: UserProfile | null }) {
  const router = useRouter();
  const notify = useNotify();
  const { isPhone } = useDiscoveryLayout();

  const [name, setName] = useState(profile?.name || user.displayName?.trim() || '');
  const [bio, setBio] = useState(profile?.bio ?? '');
  const [instagram, setInstagram] = useState(profile?.instagram ? `@${profile.instagram}` : '');
  const [discoverable, setDiscoverable] = useState(profile?.discoverable ?? false);
  const [saving, setSaving] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const uid = user.uid;
  const photoUrl = profile?.photoUrl;

  async function choosePhoto() {
    try {
      const picked = await pickPhotosFromLibrary(1);
      if (picked.length === 0) return;
      setPhotoBusy(true);
      const url = await uploadAvatar(uid, picked[0].uri);
      await updateUserProfile(uid, { photoUrl: url });
      notify('Photo updated');
    } catch {
      notify('Couldn’t upload that photo. Try another.');
    } finally {
      setPhotoBusy(false);
    }
  }

  async function removePhoto() {
    setPhotoBusy(true);
    try {
      await removeProfilePhoto(uid);
      notify('Photo removed');
    } catch {
      notify('Couldn’t remove the photo. Try again.');
    } finally {
      setPhotoBusy(false);
    }
  }

  async function save() {
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Add your name. Space owners see it on your profile and your events.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await updateUserProfile(uid, {
        name: trimmed,
        bio: bio.trim(),
        instagram: normalizeInstagram(instagram),
        discoverable,
      });
      notify('Profile saved');
      router.replace('/profile');
    } catch {
      setError('Couldn’t save your profile. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={styles.column}>
      <View style={[styles.section, isPhone && styles.sectionPhone]}>
        <Text role="heading" aria-level={2} style={styles.sectionTitle}>
          Profile photo
        </Text>
        <View style={styles.photoRow}>
          <OrganiserAvatar name={name || 'You'} photoUrl={photoUrl} size={isPhone ? 72 : 84} />
          <View style={styles.photoActions}>
            {photoBusy ? (
              <ActivityIndicator color={D.ink} />
            ) : (
              <>
                <DButton
                  variant="secondary"
                  label={photoUrl ? 'Replace photo' : 'Upload photo'}
                  onPress={choosePhoto}
                />
                {photoUrl ? (
                  <DButton variant="secondary" label="Remove" onPress={removePhoto} />
                ) : null}
              </>
            )}
          </View>
        </View>
        <Text style={styles.help}>Optional. A clear photo of you helps space owners put a face to the name.</Text>
      </View>

      <View style={[styles.section, isPhone && styles.sectionPhone]}>
        <Text role="heading" aria-level={2} style={styles.sectionTitle}>
          About you
        </Text>

        <Field label="Full name" nativeID="profile-name">
          <TextInput
            value={name}
            onChangeText={setName}
            aria-labelledby="profile-name"
            maxLength={NAME_MAX}
            autoComplete="name"
            placeholder="Your name"
            placeholderTextColor="#8a8780"
            style={styles.input}
          />
        </Field>

        <Field
          label="About me"
          optional
          nativeID="profile-bio"
          help="You, your community and the kinds of events you organise.">
          <TextInput
            value={bio}
            onChangeText={setBio}
            aria-labelledby="profile-bio"
            multiline
            maxLength={BIO_MAX}
            placeholder="I run monthly supper clubs and craft nights for West Philly neighbours…"
            placeholderTextColor="#8a8780"
            style={[styles.input, styles.multiline]}
          />
          <Text style={styles.counter}>
            {bio.length}/{BIO_MAX}
          </Text>
        </Field>

        <Field label="Instagram" optional nativeID="profile-instagram">
          <TextInput
            value={instagram}
            onChangeText={setInstagram}
            aria-labelledby="profile-instagram"
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="@yourhandle"
            placeholderTextColor="#8a8780"
            style={styles.input}
          />
        </Field>

        <Field label="Location" nativeID="profile-location">
          <Text style={styles.readOnly}>{profile?.city || DEFAULT_CITY}</Text>
        </Field>
      </View>

      <View style={[styles.section, isPhone && styles.sectionPhone]}>
        <Text role="heading" aria-level={2} style={styles.sectionTitle}>
          Discoverability
        </Text>
        <View style={styles.toggleRow}>
          <View style={styles.toggleText}>
            <Text style={styles.toggleLabel} nativeID="profile-discoverable">
              Allow space owners to discover my profile
            </Text>
            <Text style={styles.help}>
              Let space owners discover your profile and reach out with opportunities to host
              your future events, even when you’re not actively looking for a venue.
            </Text>
          </View>
          <Switch
            value={discoverable}
            onValueChange={setDiscoverable}
            aria-labelledby="profile-discoverable"
            trackColor={{ false: '#d6d5d3', true: D.ink }}
            thumbColor="#fff"
            {...({ activeThumbColor: '#fff' } as object)}
          />
        </View>
      </View>

      {error ? (
        <Text role="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}

      <View style={styles.actions}>
        {saving ? (
          <ActivityIndicator color={D.ink} />
        ) : (
          <>
            <DButton
              variant="secondary"
              label="Cancel"
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/profile'))}
            />
            <DButton label="Save changes" onPress={save} />
          </>
        )}
      </View>
    </View>
  );
}

function Field({
  label,
  optional,
  help,
  nativeID,
  children,
}: {
  label: string;
  optional?: boolean;
  help?: string;
  nativeID: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label} nativeID={nativeID}>
        {label}
        {optional ? <Text style={styles.optional}> (optional)</Text> : null}
      </Text>
      {help ? <Text style={styles.help}>{help}</Text> : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  loading: {
    marginTop: 40,
    alignSelf: 'flex-start',
  },
  column: {
    width: '100%',
    maxWidth: 640,
    gap: 20,
  },
  section: {
    padding: 24,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: D.line,
    backgroundColor: '#fff',
    gap: 18,
  },
  sectionPhone: {
    padding: 18,
  },
  sectionTitle: {
    fontFamily: DFonts.bold,
    fontSize: 19,
    lineHeight: 25,
    letterSpacing: -0.4,
    color: D.ink,
  },
  photoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
  },
  photoActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  field: {
    gap: 6,
  },
  label: {
    fontFamily: DFonts.semi,
    fontSize: 14,
    lineHeight: 20,
    color: D.ink,
  },
  optional: {
    fontFamily: DFonts.regular,
    color: D.muted,
  },
  help: {
    fontFamily: DFonts.regular,
    fontSize: 14,
    lineHeight: 20,
    color: D.muted,
  },
  input: {
    minHeight: 46,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#d6d5d3',
    fontFamily: DFonts.regular,
    fontSize: 15,
    lineHeight: 22,
    color: D.ink,
    backgroundColor: '#fff',
  },
  multiline: {
    minHeight: 130,
    textAlignVertical: 'top',
  },
  counter: {
    alignSelf: 'flex-end',
    fontFamily: DFonts.regular,
    fontSize: 12,
    lineHeight: 16,
    color: D.faint,
  },
  readOnly: {
    fontFamily: DFonts.medium,
    fontSize: 15,
    lineHeight: 22,
    color: D.ink,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 16,
  },
  toggleText: {
    flex: 1,
    gap: 4,
  },
  toggleLabel: {
    fontFamily: DFonts.semi,
    fontSize: 15,
    lineHeight: 21,
    color: D.ink,
  },
  error: {
    fontFamily: DFonts.medium,
    fontSize: 14,
    lineHeight: 20,
    color: '#b3261e',
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
});
