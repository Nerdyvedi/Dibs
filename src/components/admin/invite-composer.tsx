import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { Pill } from '@/components/ui/pill';
import { Text } from '@/components/ui/text';
import { Colors, Radii, Spacing } from '@/constants/theme';
import {
  admin,
  AdminFailure,
  formatDate,
  publicSiteOrigin,
  seedFor,
  type InvitationRow,
  type SendInvitationResult,
} from '@/lib/admin';
import type { Venue } from '@/lib/venues';

import {
  checkInviteMessage,
  defaultInviteBody,
  defaultInviteSubject,
  renderInvitationEmail,
} from '../../../functions/invite-email.js';
import { EmailPreview } from './email-preview';
import { adminStyles, Button, Card, CopyButton, FormField, Notice } from './ui';

/**
 * What the composer is writing: a first invitation for a venue, or another
 * email for an invitation that already exists.
 */
export type ComposeTarget =
  | { kind: 'new'; venue: Venue }
  | { kind: 'resend'; invite: InvitationRow; venue: Venue | null };

type Fields = { email: string; recipientName: string; subject: string; body: string; days: string };
type FieldErrors = Partial<Record<keyof Fields, string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** One per attempt: the function sends an attempt at most once. */
function newSendKey(): string {
  const random = globalThis.crypto?.randomUUID?.();
  return random ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 14)}`;
}

function startingFields(target: ComposeTarget): Fields {
  const venue = target.venue;
  const venueName = target.kind === 'new' ? target.venue.name : target.invite.venueName;
  const last = target.kind === 'resend' ? target.invite.lastSend : null;
  return {
    email:
      target.kind === 'resend'
        ? target.invite.email
        : seedFor(target.venue).email,
    recipientName: last?.name ?? '',
    subject: last?.subject || defaultInviteSubject(venueName),
    body: defaultInviteBody({
      venueName,
      neighborhood: venue?.neighborhood,
      eventUses: venue?.advertised_event_uses,
    }),
    days: '30',
  };
}

/**
 * The invitation email, written and checked here and sent by the adminApi
 * function. The preview is the very HTML the function sends, rendered by the
 * same module; only the link is a stand-in until the invitation exists.
 */
export function InviteComposer({
  target,
  onClose,
  onSent,
}: {
  target: ComposeTarget;
  onClose: () => void;
  /** After any attempt that reached the server, so lists can refresh. */
  onSent: () => void;
}) {
  // Side by side only when the card itself has room for the form and a full-width email.
  const [wide, setWide] = useState(false);
  const [fields, setFields] = useState<Fields>(() => startingFields(target));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [result, setResult] = useState<SendInvitationResult | null>(null);
  // Once an invitation exists, a retry sends that one rather than making another.
  const [inviteId, setInviteId] = useState<string | null>(
    target.kind === 'resend' ? target.invite.id : null,
  );
  // A ref as well as state: a second click can land before React re-renders.
  const sending = useRef(false);
  const sendKey = useRef(newSendKey());
  const top = useRef<View>(null);

  // Opened from further down the page (a table row), it comes into view.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    (top.current as unknown as HTMLElement | null)?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  }, []);

  const venueName = target.kind === 'new' ? target.venue.name : target.invite.venueName;
  // The address the invitation we hold is for, once there is one.
  const heldEmail = result?.to ?? (target.kind === 'resend' ? target.invite.email : null);
  const knownLink = result?.link ?? (target.kind === 'resend' ? target.invite.link : null);
  const previewLink = knownLink ?? `${publicSiteOrigin()}/invite/your-unique-invitation-link`;
  const changingAddress =
    heldEmail !== null && fields.email.trim().toLowerCase() !== heldEmail.toLowerCase();
  const reissuing =
    inviteId !== null &&
    (changingAddress || (!result && target.kind === 'resend' && target.invite.status !== 'pending'));

  const rendered = useMemo(
    () =>
      renderInvitationEmail({
        link: previewLink,
        venueName,
        recipientName: fields.recipientName.trim(),
        subject: fields.subject.trim() || defaultInviteSubject(venueName),
        body: fields.body.trim() || ' ',
      }),
    [previewLink, venueName, fields.recipientName, fields.subject, fields.body],
  );

  const set = (key: keyof Fields) => (value: string) => {
    setFields((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
    setConfirming(false);
  };

  function check(): boolean {
    const found: FieldErrors = { ...checkInviteMessage(fields).errors };
    if (!EMAIL.test(fields.email.trim())) found.email = 'Enter the recipient’s email address.';
    const days = Number(fields.days);
    if (!inviteId && (!Number.isInteger(days) || days < 1 || days > 90)) {
      found.days = 'A whole number of days, 1–90.';
    }
    setErrors(found);
    return Object.values(found).every((e) => !e);
  }

  async function send() {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setFailure(null);
    const message = checkInviteMessage(fields).value;
    const common = {
      email: fields.email.trim(),
      ...message,
      sendKey: sendKey.current,
      expiresInDays: Number(fields.days) || undefined,
    };
    try {
      const sent = await admin.sendInvitationEmail(
        inviteId
          ? { ...common, inviteId }
          : target.kind === 'new'
            ? { ...common, venueId: target.venue.id, seed: seedFor(target.venue) }
            : { ...common, inviteId: target.invite.id },
      );
      setInviteId(sent.inviteId);
      if (sent.status === 'failed') {
        setFailure(
          `The email to ${sent.to} couldn’t be sent. The invitation is saved: try again, or copy the link and send it yourself.`,
        );
      }
      setResult(sent);
      onSent();
    } catch (error) {
      if (error instanceof AdminFailure && error.fieldErrors) {
        setErrors(error.fieldErrors as FieldErrors);
      }
      setFailure(error instanceof Error ? error.message : 'Couldn’t send the invitation.');
    } finally {
      // Whatever happened, the next attempt is a new one.
      sendKey.current = newSendKey();
      sending.current = false;
      setBusy(false);
      setConfirming(false);
    }
  }

  const done = result && result.status !== 'failed';

  return (
    <Card style={styles.card}>
      <View style={styles.head} ref={top}>
        <View style={styles.headText}>
          <Text variant="heading">
            {target.kind === 'new' ? 'Invite email' : 'Send the invitation again'} · {venueName}
          </Text>
          <Text variant="caption">
            Edit anything below. Nothing is sent until you confirm.
          </Text>
        </View>
        <Button variant="secondary" label="Close" onPress={onClose} style={adminStyles.smallButton} />
      </View>

      <View
        style={[styles.columns, wide && styles.columnsWide]}
        onLayout={(event) => setWide(event.nativeEvent.layout.width >= 1000)}
      >
        <View style={[styles.form, wide && styles.formWide]}>
          <FormField
            label="Recipient email"
            value={fields.email}
            onChange={set('email')}
            placeholder="owner@venue.com"
            inputMode="email"
            error={errors.email}
            hint={
              changingAddress
                ? 'A new link will be made for this address; the current link will stop working.'
                : 'The invitation works only for this address.'
            }
          />
          <FormField
            label="Recipient name"
            value={fields.recipientName}
            onChange={set('recipientName')}
            placeholder="e.g. Sam — leave blank for “Hello,”"
            error={errors.recipientName}
          />
          <FormField label="Subject" value={fields.subject} onChange={set('subject')} error={errors.subject} />
          <FormField
            label="Message"
            value={fields.body}
            onChange={set('body')}
            multiline
            tall
            error={errors.body}
            hint="Leave a blank line between paragraphs. The pilot promise, button and sign-off are added for you."
          />
          {!inviteId || reissuing ? (
            <View style={styles.days}>
              <FormField
                label="Link expires after (days)"
                value={fields.days}
                onChange={set('days')}
                inputMode="numeric"
                error={errors.days}
              />
            </View>
          ) : null}

          {confirming ? (
            <View style={styles.confirm}>
              <Text variant="bodyStrong">
                Send to {fields.recipientName.trim() ? `${fields.recipientName.trim()} at ` : ''}
                {fields.email.trim()}?
              </Text>
              <Text variant="caption">
                {!inviteId
                  ? `This creates the invitation for ${venueName} for this address and emails it now.`
                  : reissuing
                    ? 'This replaces the current link with a new one for this address and emails it now.'
                    : 'This emails the current invitation link again.'}
              </Text>
              <View style={adminStyles.row}>
                <Button
                  label={busy ? 'Sending…' : 'Yes, send it'}
                  onPress={() => void send()}
                  disabled={busy}
                />
                <Button variant="secondary" label="Cancel" onPress={() => setConfirming(false)} disabled={busy} />
              </View>
            </View>
          ) : (
            <View style={adminStyles.row}>
              <Button
                label={done ? 'Send again' : 'Send Invitation'}
                onPress={() => {
                  setFailure(null);
                  if (check()) setConfirming(true);
                }}
                disabled={busy}
              />
              {done ? <Button variant="secondary" label="Done" onPress={onClose} /> : null}
            </View>
          )}
          {done ? (
            <Notice tone="success">
              {result.status === 'logged'
                ? `Logged to the emulator for ${result.to} (nothing is emailed locally).`
                : `Invitation sent to ${result.to} at ${formatDate(result.sentAt, true)}.`}
              {result.repeated ? ' It had already gone; it wasn’t sent twice.' : ''}
            </Notice>
          ) : null}
          {failure ? <Notice tone="error">{failure}</Notice> : null}
          {result?.link ? (
            <View style={[adminStyles.row, styles.linkRow]}>
              <Text variant="caption" selectable style={[adminStyles.mono, styles.link]}>
                {result.link}
              </Text>
              <CopyButton text={result.link} />
            </View>
          ) : null}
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
            title={`Preview of the invitation email for ${venueName}`}
          />
          {!knownLink ? (
            <Text variant="caption">
              The button links to {venueName}’s own invitation page, made when you send.
            </Text>
          ) : null}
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
  preview: { flex: 1.15, minWidth: 0, gap: Spacing.sm },
  previewHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm },
  days: { width: 220 },
  confirm: {
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radii.sm,
    backgroundColor: Colors.brandSoft,
  },
  linkRow: { padding: Spacing.md, borderRadius: Radii.sm, backgroundColor: Colors.background },
  link: { flexShrink: 1 },
});
