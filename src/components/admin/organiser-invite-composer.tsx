import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { Pill } from '@/components/ui/pill';
import { Text } from '@/components/ui/text';
import { Colors, Radii, Spacing } from '@/constants/theme';
import {
  admin,
  AdminFailure,
  formatDate,
  type SendOrganiserInvitationResult,
} from '@/lib/admin';

import { checkInviteMessage, inviteSender, INVITE_SENDERS } from '../../../functions/invite-email.js';
import {
  BUTTON_PLACEHOLDER,
  DEFAULT_ORGANISER_SUBJECT,
  defaultOrganiserBody,
  FIRST_NAME_PLACEHOLDER,
  ORGANISER_INVITE_URL,
  renderOrganiserInvitationEmail,
  SENDER_PLACEHOLDER,
} from '../../../functions/organiser-invite-email.js';
import { EmailPreview } from './email-preview';
import { adminStyles, Button, Card, FormField, Notice } from './ui';

type Fields = {
  email: string;
  senderName: string;
  recipientName: string;
  subject: string;
  body: string;
};
type FieldErrors = Partial<Record<keyof Fields, string>>;

/** Who to start with: a previous invitation being sent again, or a blank one. */
export type OrganiserComposeStart = { email?: string; recipientName?: string; senderName?: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** One per attempt: the function sends an attempt at most once. */
function newSendKey(): string {
  const random = globalThis.crypto?.randomUUID?.();
  return random ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 14)}`;
}

/** The co-founder signing, shared with the venue invitation composer. */
const SENDER_KEY = 'dibs.admin.inviteSender';

function rememberedSender(): string {
  try {
    return globalThis.localStorage?.getItem(SENDER_KEY) ?? '';
  } catch {
    return '';
  }
}

function rememberSender(name: string) {
  try {
    globalThis.localStorage?.setItem(SENDER_KEY, name);
  } catch {
    // Private mode or native: the field just starts empty next time.
  }
}

/**
 * The organiser invitation, written and checked here and sent by the adminApi
 * function. The preview is the very HTML the function sends, rendered by the
 * same module, link included: every organiser gets the same one.
 */
export function OrganiserInviteComposer({
  start,
  onClose,
  onSent,
}: {
  start?: OrganiserComposeStart;
  onClose: () => void;
  /** After any attempt that reached the server, so the history can refresh. */
  onSent: () => void;
}) {
  const [wide, setWide] = useState(false);
  const [fields, setFields] = useState<Fields>(() => ({
    email: start?.email ?? '',
    recipientName: start?.recipientName ?? '',
    senderName:
      [start?.senderName, rememberedSender()].find((name) => name && inviteSender(name)) ?? '',
    subject: DEFAULT_ORGANISER_SUBJECT,
    body: defaultOrganiserBody(),
  }));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [result, setResult] = useState<SendOrganiserInvitationResult | null>(null);
  // A ref as well as state: a second click can land before React re-renders.
  const sending = useRef(false);
  const sendKey = useRef(newSendKey());
  const top = useRef<View>(null);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    (top.current as unknown as HTMLElement | null)?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  }, []);

  const rendered = useMemo(
    () =>
      renderOrganiserInvitationEmail({
        senderName: fields.senderName.trim(),
        recipientName: fields.recipientName.trim(),
        subject: fields.subject.trim() || DEFAULT_ORGANISER_SUBJECT,
        body: fields.body.trim() || ' ',
      }),
    [fields.senderName, fields.recipientName, fields.subject, fields.body],
  );

  const set = (key: keyof Fields) => (value: string) => {
    setFields((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
    setConfirming(false);
    // A changed letter is a new letter: sending it again is no longer a repeat.
    if (result) {
      setResult(null);
      sendKey.current = newSendKey();
    }
  };

  function check(): boolean {
    const found: FieldErrors = { ...checkInviteMessage(fields).errors };
    if (!fields.recipientName.trim()) found.recipientName = 'Add the recipient’s name.';
    if (!EMAIL.test(fields.email.trim())) found.email = 'Enter the recipient’s email address.';
    setErrors(found);
    return Object.values(found).every((e) => !e);
  }

  async function send() {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setFailure(null);
    const message = checkInviteMessage(fields).value;
    rememberSender(message.senderName);
    try {
      const sent = await admin.sendOrganiserInvitation({
        email: fields.email.trim(),
        ...message,
        sendKey: sendKey.current,
      });
      if (sent.status === 'failed') {
        setFailure(`The email to ${sent.to} couldn’t be sent. Try again in a moment.`);
        // A failed attempt is not kept: the next press is a fresh one.
        sendKey.current = newSendKey();
      } else {
        setResult(sent);
      }
      onSent();
    } catch (error) {
      if (error instanceof AdminFailure && error.fieldErrors) {
        setErrors(error.fieldErrors as FieldErrors);
      }
      setFailure(error instanceof Error ? error.message : 'Couldn’t send the invitation.');
      sendKey.current = newSendKey();
    } finally {
      sending.current = false;
      setBusy(false);
      setConfirming(false);
    }
  }

  const who = fields.recipientName.trim() || 'the organiser';

  return (
    <Card style={styles.card}>
      <View style={styles.head} ref={top}>
        <View style={styles.headText}>
          <Text variant="heading">Invite an organiser</Text>
          <Text variant="caption">
            Every invitation links to {ORGANISER_INVITE_URL}, where they create an account or sign in.
            Edit anything below before sending.
          </Text>
        </View>
        <Button variant="secondary" label="Close" onPress={onClose} style={adminStyles.smallButton} />
      </View>

      <View
        style={[styles.columns, wide && styles.columnsWide]}
        onLayout={(event) => setWide(event.nativeEvent.layout.width >= 1000)}>
        <View style={[styles.form, wide && styles.formWide]}>
          <FormField
            label="Recipient name"
            value={fields.recipientName}
            onChange={set('recipientName')}
            placeholder="e.g. Sam Lee"
            error={errors.recipientName}
            hint="They’re greeted by their first name."
          />
          <FormField
            label="Recipient email"
            value={fields.email}
            onChange={set('email')}
            placeholder="organiser@example.com"
            inputMode="email"
            error={errors.email}
          />
          <View style={styles.sender}>
            <Text variant="label">From</Text>
            <View style={adminStyles.row}>
              {INVITE_SENDERS.map(({ name, email }) => (
                <Pill
                  key={name}
                  label={`${name} · ${email}`}
                  selected={fields.senderName === name}
                  onPress={() => set('senderName')(name)}
                />
              ))}
            </View>
            {errors.senderName ? (
              <Text variant="caption" color={Colors.eyebrow}>
                {errors.senderName}
              </Text>
            ) : (
              <Text variant="caption">
                Signed by them as co-founder, sent from noreply@godibz.com in their name. Replies go to
                them.
              </Text>
            )}
          </View>
          <FormField label="Subject" value={fields.subject} onChange={set('subject')} error={errors.subject} />
          <FormField
            label="Message"
            value={fields.body}
            onChange={set('body')}
            multiline
            tall
            error={errors.body}
            hint={`Leave a blank line between paragraphs. ${BUTTON_PLACEHOLDER} on its own line becomes the button (added at the end if removed); ${FIRST_NAME_PLACEHOLDER} and ${SENDER_PLACEHOLDER} are filled in. The greeting, sign-off and logo are added for you.`}
          />

          {confirming ? (
            <View style={styles.confirm}>
              <Text variant="bodyStrong">
                Send to {who} at {fields.email.trim()}?
              </Text>
              <Text variant="caption">
                It goes now, from {fields.senderName || 'Dibs'} via noreply@godibz.com.
              </Text>
              <View style={adminStyles.row}>
                <Button label={busy ? 'Sending…' : 'Yes, send it'} onPress={() => void send()} disabled={busy} />
                <Button variant="secondary" label="Cancel" onPress={() => setConfirming(false)} disabled={busy} />
              </View>
            </View>
          ) : (
            <View style={adminStyles.row}>
              <Button
                label={result ? 'Sent' : 'Send invitation'}
                onPress={() => {
                  setFailure(null);
                  if (check()) setConfirming(true);
                }}
                disabled={busy || Boolean(result)}
              />
              {result ? <Button variant="secondary" label="Done" onPress={onClose} /> : null}
            </View>
          )}
          {result ? (
            <Notice tone="success">
              {result.status === 'logged'
                ? `Logged to the emulator for ${result.to} (nothing is emailed locally).`
                : `Invitation sent to ${result.to} at ${formatDate(result.sentAt, true)}.`}
              {result.existingAccount
                ? ' They already have a Dibs account, so the link signs them in to it.'
                : ''}
              {result.repeated ? ' This was already done; it wasn’t repeated.' : ''}
            </Notice>
          ) : null}
          {failure ? <Notice tone="error">{failure}</Notice> : null}
        </View>

        <View style={styles.preview}>
          <View style={styles.previewHead}>
            <Text variant="label">Preview</Text>
            <View style={adminStyles.row}>
              <Pill label="Desktop" selected={device === 'desktop'} onPress={() => setDevice('desktop')} />
              <Pill label="Mobile" selected={device === 'mobile'} onPress={() => setDevice('mobile')} />
            </View>
          </View>
          <Text variant="caption">
            Subject: <Text variant="caption" color={Colors.ink}>{rendered.subject}</Text>
          </Text>
          <EmailPreview
            html={rendered.html}
            text={rendered.text}
            width={device === 'mobile' ? 375 : 640}
            title="Preview of the organiser invitation email"
          />
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.lg },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: Spacing.md },
  headText: { gap: Spacing.xs, flexShrink: 1 },
  columns: { gap: Spacing.xl },
  columnsWide: { flexDirection: 'row', alignItems: 'flex-start' },
  form: { gap: Spacing.md },
  formWide: { flex: 1, minWidth: 0 },
  sender: { gap: Spacing.xs },
  preview: { flex: 1.15, minWidth: 0, gap: Spacing.sm },
  previewHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm },
  confirm: {
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radii.sm,
    backgroundColor: Colors.brandSoft,
  },
});
