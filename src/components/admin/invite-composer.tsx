import { useEffect, useMemo, useRef, useState } from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';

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
  DIBS_MAILING_ADDRESS,
  gmailDraftUrl,
  inviteSender,
  INVITE_SENDERS,
  LINK_PLACEHOLDER,
  NAME_PLACEHOLDER,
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

type Fields = {
  email: string;
  senderName: string;
  recipientName: string;
  subject: string;
  body: string;
  days: string;
};
type FieldErrors = Partial<Record<keyof Fields, string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** One per attempt: the function sends an attempt at most once. */
function newSendKey(): string {
  const random = globalThis.crypto?.randomUUID?.();
  return random ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 14)}`;
}

/** The co-founder signing, remembered in this browser between invitations. */
const SENDER_KEY = 'dibs.admin.inviteSender';

function rememberedSender(): string {
  try {
    return globalThis.localStorage?.getItem(SENDER_KEY) ?? '';
  } catch {
    return '';
  }
}

/** A follow-up comes from whoever sent the first email, else this browser's last pick. */
function startingSender(last: { sender: string } | null): string {
  return [last?.sender, rememberedSender()].find((name) => name && inviteSender(name)) ?? '';
}

function rememberSender(name: string) {
  try {
    globalThis.localStorage?.setItem(SENDER_KEY, name);
  } catch {
    // Private mode or native: the field just starts empty next time.
  }
}

function startingFields(target: ComposeTarget): Fields {
  const venueName = target.kind === 'new' ? target.venue.name : target.invite.venueName;
  const last = target.kind === 'resend' ? target.invite.lastSend : null;
  return {
    email:
      target.kind === 'resend'
        ? target.invite.email
        : seedFor(target.venue).email,
    senderName: startingSender(last),
    recipientName: last?.name ?? '',
    subject: last?.subject || defaultInviteSubject(venueName),
    body: defaultInviteBody({ venueName }),
    days: '30',
  };
}

/** How an invitation goes out: a draft in the sender's own Gmail, or Resend. */
type Via = 'gmail' | 'resend';

/**
 * A tab opened in the click itself, so the browser doesn't block it as a
 * pop-up, and pointed at the draft once the invitation exists.
 */
function openBlankTab(): Window | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const tab = window.open('about:blank', '_blank');
  if (tab) tab.opener = null;
  return tab;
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
  // Which way the confirmation is for, while it is showing.
  const [confirming, setConfirming] = useState<Via | null>(null);
  const [draftUrl, setDraftUrl] = useState<string | null>(null);
  // False when the browser blocked the tab, so the notice doesn't claim it opened.
  const [draftOpened, setDraftOpened] = useState(false);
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
        senderName: fields.senderName.trim(),
        recipientName: fields.recipientName.trim(),
        subject: fields.subject.trim() || defaultInviteSubject(venueName),
        body: fields.body.trim() || ' ',
      }),
    [previewLink, venueName, fields.senderName, fields.recipientName, fields.subject, fields.body],
  );

  const set = (key: keyof Fields) => (value: string) => {
    setFields((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
    setConfirming(null);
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

  async function send(via: Via) {
    if (sending.current) return;
    sending.current = true;
    // Before anything is awaited, while this is still the click.
    const tab = via === 'gmail' ? openBlankTab() : null;
    setBusy(true);
    setFailure(null);
    const message = checkInviteMessage(fields).value;
    rememberSender(message.senderName);
    const common = {
      email: fields.email.trim(),
      ...message,
      sendKey: sendKey.current,
      expiresInDays: Number(fields.days) || undefined,
      ...(via === 'gmail' ? { via: 'gmail' as const } : {}),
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
      if (sent.status === 'drafted') {
        const letter = renderInvitationEmail({
          link: sent.link,
          venueName,
          ...message,
        });
        const url = gmailDraftUrl({
          to: sent.to,
          subject: letter.subject,
          body: letter.text,
          from: inviteSender(message.senderName)?.email,
        });
        setDraftUrl(url);
        if (tab) tab.location.href = url;
        else if (Platform.OS !== 'web') void Linking.openURL(url);
        setDraftOpened(Boolean(tab) || Platform.OS !== 'web');
      } else {
        tab?.close();
      }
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
      tab?.close();
      setFailure(error instanceof Error ? error.message : 'Couldn’t send the invitation.');
    } finally {
      // Whatever happened, the next attempt is a new one.
      sendKey.current = newSendKey();
      sending.current = false;
      setBusy(false);
      setConfirming(null);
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
            Edit anything below. Open it in Gmail to send it from your own mailbox, which lands in
            Primary.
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
                Signed by them as co-founder. The Gmail draft opens in their account if it’s signed in
                to this browser, and replies go to them.
              </Text>
            )}
          </View>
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
            hint={`Leave a blank line between paragraphs. ${LINK_PLACEHOLDER} becomes the venue’s link (added at the end if removed) and ${NAME_PLACEHOLDER} your name. The closing line, sign-off and logo are added for you.`}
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

          {!DIBS_MAILING_ADDRESS ? (
            <Notice>
              Dibs’ mailing address isn’t set yet (DIBS_MAILING_ADDRESS in functions/invite-email.js), so
              the email goes out without one.
            </Notice>
          ) : null}
          {confirming ? (
            <View style={styles.confirm}>
              <Text variant="bodyStrong">
                {confirming === 'gmail' ? 'Draft it for ' : 'Send to '}
                {fields.recipientName.trim() ? `${fields.recipientName.trim()} at ` : ''}
                {fields.email.trim()}?
              </Text>
              <Text variant="caption">
                {!inviteId
                  ? `This creates the invitation for ${venueName} for this address`
                  : reissuing
                    ? 'This replaces the current link with a new one for this address'
                    : 'This uses the current invitation link'}
                {confirming === 'gmail'
                  ? ` and opens the letter in Gmail, in a new tab. Check it’s from ${inviteSender(fields.senderName)?.email ?? fields.senderName}, then send it from there.`
                  : ' and emails it now from noreply@godibz.com, which Gmail tends to file under Promotions.'}
              </Text>
              <View style={adminStyles.row}>
                <Button
                  label={
                    busy
                      ? confirming === 'gmail'
                        ? 'Opening…'
                        : 'Sending…'
                      : confirming === 'gmail'
                        ? 'Yes, open in Gmail'
                        : 'Yes, send it'
                  }
                  onPress={() => void send(confirming)}
                  disabled={busy}
                />
                <Button variant="secondary" label="Cancel" onPress={() => setConfirming(null)} disabled={busy} />
              </View>
            </View>
          ) : (
            <View style={adminStyles.row}>
              <Button
                label={done ? 'Open in Gmail again' : 'Open in Gmail'}
                onPress={() => {
                  setFailure(null);
                  if (check()) setConfirming('gmail');
                }}
                disabled={busy}
              />
              <Button
                variant="secondary"
                label="Send from noreply"
                onPress={() => {
                  setFailure(null);
                  if (check()) setConfirming('resend');
                }}
                disabled={busy}
              />
              {done ? <Button variant="secondary" label="Done" onPress={onClose} /> : null}
            </View>
          )}
          {done ? (
            <Notice tone="success">
              {result.status === 'drafted'
                ? draftOpened
                  ? `The draft to ${result.to} is open in Gmail. It isn’t sent until you press Send there.`
                  : `The invitation is saved, but the browser blocked the Gmail tab. Open the draft below.`
                : result.status === 'logged'
                  ? `Logged to the emulator for ${result.to} (nothing is emailed locally).`
                  : `Invitation sent to ${result.to} at ${formatDate(result.sentAt, true)}.`}
              {result.repeated ? ' This was already done; it wasn’t repeated.' : ''}
            </Notice>
          ) : null}
          {result?.status === 'drafted' && draftUrl ? (
            <View style={adminStyles.row}>
              <Button
                variant="secondary"
                label={draftOpened ? 'Didn’t open? Open the draft' : 'Open the draft in Gmail'}
                onPress={() => {
                  setDraftOpened(true);
                  void Linking.openURL(draftUrl);
                }}
              />
            </View>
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
          <Text variant="caption">
            {!knownLink ? `The link goes to ${venueName}’s own invitation page, made when you send. ` : ''}
            The Gmail draft is this letter as plain text, without the logo; your Gmail signature, if you
            have one, goes under it.
          </Text>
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
  sender: { gap: Spacing.xs },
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
