import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { DButton } from '@/components/discovery/buttons';
import { DialogShell } from '@/components/discovery/dialog-shell';
import { D, DFonts } from '@/constants/discovery';
import type { Listing } from '@/lib/listing-model';
import { CONTACT_MESSAGE_MAX, contactOrganiser } from '@/lib/organiser-contact';

/**
 * A space owner's first message to an organiser, from the organiser's
 * profile. An owner with more than one space says which one they are writing
 * about; with one, it is simply named. The server checks both again.
 */
export function ContactOrganiserDialog({
  visible,
  onClose,
  organiser,
  listings,
  onSent,
}: {
  visible: boolean;
  onClose: () => void;
  organiser: { uid: string; name: string };
  listings: Listing[];
  onSent: (threadId: string) => void;
}) {
  // Mounted fresh each time it opens, so nothing lingers from last time. A
  // single space is chosen for them.
  const [venueId, setVenueId] = useState<string | null>(
    listings.length === 1 ? listings[0].venueId : null,
  );
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const firstName = organiser.name.split(/\s+/)[0] || organiser.name;
  const space = listings.find((listing) => listing.venueId === venueId);

  async function send() {
    if (!venueId) {
      setError('Choose which space you’re writing about.');
      return;
    }
    const body = message.trim();
    if (!body) {
      setError('Write a message first.');
      return;
    }
    setSending(true);
    setError(null);
    try {
      const { threadId } = await contactOrganiser({
        organiserId: organiser.uid,
        venueId,
        message: body,
      });
      onSent(threadId);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Couldn’t send that. Try again.');
    } finally {
      setSending(false);
    }
  }

  return (
    <DialogShell visible={visible} onClose={onClose} accessibilityLabel={`Message ${organiser.name}`}>
      <Text role="heading" aria-level={2} style={styles.title}>
        Message {firstName}
      </Text>
      <Text style={styles.lead}>
        Introduce your space and the kinds of events it suits. {firstName} will get your message on
        Dibs and by email.
      </Text>

      {listings.length > 1 ? (
        <View style={styles.field}>
          <Text style={styles.label} nativeID="contact-space-label">
            Which space are you writing about?
          </Text>
          <View role="radiogroup" aria-labelledby="contact-space-label" style={styles.spaces}>
            {listings.map((listing) => {
              const selected = listing.venueId === venueId;
              return (
                <Pressable
                  key={listing.venueId}
                  role="radio"
                  aria-checked={selected}
                  onPress={() => setVenueId(listing.venueId)}
                  style={[styles.space, selected && styles.spaceSelected]}>
                  <View style={[styles.radio, selected && styles.radioSelected]}>
                    {selected ? <View style={styles.radioDot} /> : null}
                  </View>
                  <View style={styles.spaceText}>
                    <Text style={styles.spaceName}>{listing.name}</Text>
                    {listing.neighborhood ? (
                      <Text style={styles.spaceMeta}>{listing.neighborhood}</Text>
                    ) : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : space ? (
        <Text style={styles.onBehalf}>
          Writing on behalf of <Text style={styles.onBehalfName}>{space.name}</Text>
        </Text>
      ) : null}

      <View style={styles.field}>
        <Text style={styles.label} nativeID="contact-message-label">
          Your message
        </Text>
        <TextInput
          value={message}
          onChangeText={setMessage}
          multiline
          maxLength={CONTACT_MESSAGE_MAX}
          aria-labelledby="contact-message-label"
          placeholder={`Hi ${firstName}, we’d love to host one of your events…`}
          placeholderTextColor="#8a8780"
          style={styles.input}
          editable={!sending}
        />
      </View>

      {error ? (
        <Text role="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}

      <View style={styles.actions}>
        {sending ? (
          <ActivityIndicator color={D.ink} />
        ) : (
          <>
            <DButton variant="secondary" label="Cancel" onPress={onClose} />
            <DButton label="Send message" onPress={send} />
          </>
        )}
      </View>
    </DialogShell>
  );
}

const styles = StyleSheet.create({
  title: {
    fontFamily: DFonts.bold,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.6,
    color: D.ink,
    paddingRight: 44,
  },
  lead: {
    marginTop: 8,
    fontFamily: DFonts.regular,
    fontSize: 15,
    lineHeight: 22,
    color: D.muted,
  },
  field: {
    marginTop: 20,
    gap: 8,
  },
  label: {
    fontFamily: DFonts.semi,
    fontSize: 14,
    lineHeight: 20,
    color: D.ink,
  },
  spaces: {
    gap: 8,
  },
  space: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: D.line,
  },
  spaceSelected: {
    borderColor: D.ink,
    backgroundColor: '#faf9f7',
  },
  radio: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: '#9a9a9a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: {
    borderColor: D.ink,
  },
  radioDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: D.ink,
  },
  spaceText: {
    flex: 1,
    minWidth: 0,
  },
  spaceName: {
    fontFamily: DFonts.semi,
    fontSize: 15,
    lineHeight: 20,
    color: D.ink,
  },
  spaceMeta: {
    fontFamily: DFonts.regular,
    fontSize: 13,
    lineHeight: 18,
    color: D.muted,
  },
  onBehalf: {
    marginTop: 18,
    fontFamily: DFonts.regular,
    fontSize: 14,
    lineHeight: 20,
    color: D.muted,
  },
  onBehalfName: {
    fontFamily: DFonts.semi,
    color: D.ink,
  },
  input: {
    minHeight: 130,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#d6d5d3',
    fontFamily: DFonts.regular,
    fontSize: 15,
    lineHeight: 22,
    color: D.ink,
    textAlignVertical: 'top',
  },
  error: {
    marginTop: 14,
    fontFamily: DFonts.medium,
    fontSize: 14,
    lineHeight: 20,
    color: '#b3261e',
  },
  actions: {
    marginTop: 22,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
});
