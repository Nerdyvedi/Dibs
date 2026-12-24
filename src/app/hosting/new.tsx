import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import Head from 'expo-router/head';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { DButton } from '@/components/discovery/buttons';
import { VENUE_PAGE_WIDTH } from '@/components/discovery/venue-detail';
import { Wordmark } from '@/components/discovery/wordmark';
import { ERROR } from '@/components/new-venue/form';
import { PhotoStep } from '@/components/new-venue/photo-step';
import { usePhotoUploads } from '@/components/new-venue/photo-uploads';
import {
  BasicsStep,
  DetailsStep,
  PreferencesStep,
  ReviewStep,
} from '@/components/new-venue/steps';
import { D, DFonts, useDiscoveryLayout } from '@/constants/discovery';
import {
  draftErrors,
  emptyDraft,
  isHostVenueId,
  newHostVenueId,
  previewVenue,
  STEP_COUNT,
  stepErrors,
  stepOf,
  STEPS,
  type DraftErrors,
  type DraftField,
  type VenueDraft,
} from '@/lib/new-venue-model';
import {
  loadDraft,
  OnboardingFailure,
  publishListing,
  saveDraft,
  type SavedDraft,
} from '@/lib/venue-drafts';
import { useAuth } from '@/state/auth';
import { useSignInPrompt } from '@/state/discovery';

/**
 * Hosting › Add a space (/hosting/new, or /hosting/new?draft=… to carry on).
 *
 * A signed-in host adds a venue of their own in five steps — basics, details,
 * photos, preferences, review — on a page of its own rather than over My
 * Listings. Progress saves itself as they go (a private draft that only
 * they can read), so they can leave at any point and pick up where they
 * stopped; nothing reaches organisers until Publish venue, which the
 * publishListing function checks and carries out.
 */
export default function AddSpaceScreen() {
  const { user, initializing } = useAuth();
  const requestSignIn = useSignInPrompt();
  const router = useRouter();
  const params = useLocalSearchParams<{ draft?: string }>();
  const requested = isHostVenueId(params.draft) ? params.draft : null;
  // A new venue gets its id now, so photos can upload before the first save.
  const [freshId] = useState(newHostVenueId);
  const [loaded, setLoaded] = useState<
    | { state: 'loading' }
    | { state: 'ready'; saved: SavedDraft | null }
    | { state: 'gone'; why: 'missing' | 'published' | 'error' }
  >(() => (requested ? { state: 'loading' } : { state: 'ready', saved: null }));
  // Only the draft asked for on arrival is loaded; the page's own first save
  // adds ?draft= to the address and must not reload what is on screen.
  const [initialRequest] = useState(requested);

  useEffect(() => {
    if (!initialRequest || !user) return;
    let live = true;
    loadDraft(initialRequest).then(
      (result) => {
        if (!live) return;
        setLoaded(
          result.state === 'draft'
            ? { state: 'ready', saved: result.saved }
            : { state: 'gone', why: result.state },
        );
      },
      () => live && setLoaded({ state: 'gone', why: 'error' }),
    );
    return () => {
      live = false;
    };
  }, [initialRequest, user]);

  let body: React.ReactNode;
  if (initializing || (user && loaded.state === 'loading')) {
    body = (
      <View style={styles.center}>
        <ActivityIndicator color={D.ink} accessibilityLabel="Loading" />
      </View>
    );
  } else if (!user) {
    body = (
      <Message
        title="Sign in to add your space"
        body="Your venue is kept with your Dibs account, so you can come back to it any time."
        action="Sign in"
        onAction={() => requestSignIn({ title: 'Sign in to add your space' })}
      />
    );
  } else if (loaded.state === 'gone') {
    body = (
      <Message
        title={
          loaded.why === 'published'
            ? 'This venue is already live'
            : loaded.why === 'missing'
              ? 'We couldn’t find this draft'
              : 'We couldn’t open this draft'
        }
        body={
          loaded.why === 'published'
            ? 'You can change it from My Listings.'
            : loaded.why === 'missing'
              ? 'It may have been deleted. You can start a new one.'
              : 'Check your connection and try again.'
        }
        action="Go to My Listings"
        onAction={() => router.replace('/hosting/listings')}
      />
    );
  } else if (loaded.state === 'ready') {
    body = (
      <Flow
        key={loaded.saved?.venueId ?? freshId}
        uid={user.uid}
        accountEmail={user.emailVerified ? (user.email ?? '') : ''}
        venueId={loaded.saved?.venueId ?? freshId}
        saved={loaded.saved}
      />
    );
  }

  return (
    <>
      <Head>
        <title>Add your space — Dibs</title>
        <meta name="robots" content="noindex" />
      </Head>
      <View style={styles.screen}>{body}</View>
    </>
  );
}

type SaveState = 'idle' | 'pending' | 'saving' | 'saved' | 'error';

function Flow({
  uid,
  accountEmail,
  venueId,
  saved,
}: {
  uid: string;
  accountEmail: string;
  venueId: string;
  saved: SavedDraft | null;
}) {
  const router = useRouter();
  const { isPhone, gutter } = useDiscoveryLayout();
  const scroll = useRef<ScrollView>(null);

  const [draft, setDraft] = useState<VenueDraft>(() => saved?.draft ?? emptyDraft());
  const [step, setStep] = useState(() => Math.min(STEP_COUNT, Math.max(1, saved?.step ?? 1)) - 1);
  const [furthest, setFurthest] = useState(step);
  /** Steps whose problems are on show: after Continue, or once publishing was tried. */
  const [checked, setChecked] = useState<Set<number>>(() => new Set());
  const [serverErrors, setServerErrors] = useState<DraftErrors>({});
  const [save, setSave] = useState<SaveState>(saved ? 'saved' : 'idle');
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [published, setPublished] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const uploads = usePhotoUploads(uid, venueId, saved?.draft.photos ?? []);
  const full = useMemo(() => ({ ...draft, photos: uploads.photos }), [draft, uploads.photos]);
  const allErrors = useMemo(() => draftErrors(full), [full]);

  // ——— Saving ——————————————————————————————————————————————
  //
  // Saves run one after another, so the first — the only one allowed to
  // create the draft — always lands before the next.

  const created = useRef(saved !== null);
  const chain = useRef<Promise<void>>(Promise.resolve());
  const latest = useRef({ full, step });
  const routerRef = useRef(router);
  useEffect(() => {
    latest.current = { full, step };
    routerRef.current = router;
  }, [full, step, router]);

  const persist = useCallback((): Promise<void> => {
    const run = chain.current.then(async () => {
      setSave('saving');
      try {
        const first = !created.current;
        await saveDraft(uid, venueId, latest.current.full, latest.current.step + 1, first);
        created.current = true;
        setSave('saved');
        // From now on a reload, or a shared link to this page, resumes here.
        if (first) routerRef.current.setParams({ draft: venueId });
      } catch (error) {
        setSave('error');
        throw error;
      }
    });
    chain.current = run.catch(() => undefined);
    return run;
  }, [uid, venueId]);

  // Nothing is written until the host has entered something, so opening the
  // page and leaving never leaves an empty draft behind.
  const touched = useRef(false);
  const photosKey = uploads.photos.map((p) => (p.kind === 'upload' ? p.path : 'reference')).join('|');
  const startKey = useRef(photosKey);
  useEffect(() => {
    if (photosKey !== startKey.current) touched.current = true;
    if (!touched.current || published) return;
    setSave('pending');
    const timer = setTimeout(() => void persist().catch(() => undefined), 700);
    return () => clearTimeout(timer);
  }, [draft, photosKey, step, persist, published]);

  // Closing the tab with something unsaved, or uploading, asks first.
  const unsafe = save === 'pending' || save === 'saving' || uploads.uploading > 0;
  useEffect(() => {
    if (Platform.OS !== 'web' || !unsafe || published) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsafe, published]);

  function set<K extends DraftField>(field: K, value: VenueDraft[K]) {
    touched.current = true;
    setDraft((current) => ({ ...current, [field]: value }));
    setServerErrors(({ [field]: _gone, ...rest }) => rest);
    setPublishError(null);
  }

  // ——— Moving between steps ————————————————————————————————————

  function go(next: number) {
    setStep(next);
    setFurthest((f) => Math.max(f, next));
    scroll.current?.scrollTo({ y: 0, animated: false });
  }

  function onContinue() {
    const problems = stepErrors(full, step);
    // Photos still on their way count towards the one a venue needs.
    if (step === 2 && uploads.uploading > 0) delete problems.photos;
    if (Object.keys(problems).length > 0) {
      setChecked((c) => new Set(c).add(step));
      return;
    }
    go(step + 1);
  }

  async function saveAndExit() {
    setLeaving(true);
    try {
      if (touched.current) await persist();
      router.replace('/hosting/listings');
    } catch {
      setLeaving(false);
    }
  }

  // ——— Publishing ——————————————————————————————————————————————

  const inFlight = useRef(false);
  async function publish() {
    if (inFlight.current) return;
    setPublishError(null);
    if (uploads.uploading > 0) {
      setPublishError('Wait for your photos to finish uploading, then publish.');
      return;
    }
    if (Object.keys(allErrors).length > 0) {
      setChecked(new Set([0, 1, 2, 3]));
      setPublishError('Finish the highlighted details before publishing.');
      return;
    }
    inFlight.current = true;
    setPublishing(true);
    try {
      await persist();
      await publishListing(venueId);
      setPublished(true);
      scroll.current?.scrollTo({ y: 0, animated: false });
    } catch (error) {
      if (error instanceof OnboardingFailure && error.fieldErrors) {
        setServerErrors(error.fieldErrors as DraftErrors);
        setChecked(new Set([0, 1, 2, 3]));
      }
      setPublishError(
        error instanceof Error && error.message
          ? error.message
          : 'We couldn’t publish your venue. Try again.',
      );
    } finally {
      inFlight.current = false;
      setPublishing(false);
    }
  }

  // Errors on show for this step: its own once checked, and whatever the
  // server said.
  const shown: DraftErrors = {
    ...(checked.has(step) ? stepErrors(full, step) : {}),
    ...Object.fromEntries(
      Object.entries(serverErrors).filter(([field]) => stepOf(field) === step),
    ),
  };
  if (step === 2 && uploads.uploading > 0) delete shown.photos;

  const venue = useMemo(
    () => previewVenue(venueId, uid, full, accountEmail),
    [venueId, uid, full, accountEmail],
  );

  if (published) {
    return (
      <>
        <TopBar right={null} />
        <Success
          onView={() => router.replace(`/hosting/listing/${encodeURIComponent(venueId)}` as Href)}
          onSpaces={() => router.replace('/hosting/listings')}
        />
      </>
    );
  }

  const last = step === STEP_COUNT - 1;
  const width = last ? VENUE_PAGE_WIDTH : 720;
  const stepError = Object.keys(shown).length > 0 && !last;

  return (
    <>
      <TopBar
        right={
          <View style={styles.topRight}>
            {!isPhone ? <SaveStatus state={save} /> : null}
            <DButton
              variant="secondary"
              label={leaving ? 'Saving…' : uploads.uploading > 0 ? 'Uploading photos…' : 'Save and exit'}
              onPress={() => void saveAndExit()}
              disabled={leaving || uploads.uploading > 0}
              style={styles.exit}
            />
          </View>
        }
      />
      <Progress
        step={step}
        furthest={furthest}
        onGo={go}
        complete={(i) => i < STEP_COUNT - 1 && Object.keys(stepErrors(full, i)).length === 0}
        status={isPhone ? <SaveStatus state={save} /> : null}
      />

      <ScrollView
        ref={scroll}
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingHorizontal: gutter }]}
        keyboardShouldPersistTaps="handled">
        <View role="main" style={[styles.column, { maxWidth: width }]}>
          {step === 0 ? <BasicsStep draft={draft} errors={shown} set={set} /> : null}
          {step === 1 ? <DetailsStep draft={draft} errors={shown} set={set} /> : null}
          {step === 2 ? (
            <PhotoStep uploads={uploads} venueName={draft.name} error={shown.photos} />
          ) : null}
          {step === 3 ? (
            <PreferencesStep draft={draft} errors={shown} set={set} accountEmail={accountEmail} />
          ) : null}
          {last ? (
            <ReviewStep
              venue={venue}
              errors={{ ...allErrors, ...serverErrors }}
              onEdit={(target) => go(Math.max(0, target))}
            />
          ) : null}
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingHorizontal: gutter }]}>
        <View style={[styles.footerInner, { maxWidth: width }]}>
          {stepError || publishError ? (
            <Text role="alert" style={styles.footerError}>
              {publishError ?? 'Some details need another look before you continue.'}
            </Text>
          ) : null}
          <View style={styles.footerRow}>
            {step > 0 ? (
              <DButton
                variant="secondary"
                label="Back"
                onPress={() => go(step - 1)}
                disabled={publishing}
                style={styles.back}
              />
            ) : (
              <View />
            )}
            {last ? (
              <View style={styles.finalActions}>
                <DButton
                  variant="secondary"
                  label="Save as draft"
                  onPress={() => void saveAndExit()}
                  disabled={publishing || leaving || uploads.uploading > 0}
                />
                <DButton
                  label={publishing ? 'Publishing…' : 'Publish venue'}
                  onPress={() => void publish()}
                  disabled={publishing}
                  style={styles.primary}
                />
              </View>
            ) : (
              <DButton label="Continue" onPress={onContinue} style={styles.primary} />
            )}
          </View>
        </View>
      </View>
    </>
  );
}

function TopBar({ right }: { right: React.ReactNode }) {
  const { gutter } = useDiscoveryLayout();
  return (
    <View style={[styles.top, { paddingHorizontal: gutter }]}>
      <View style={styles.brand}>
        <Wordmark compact />
        <Text style={styles.brandLabel}>Add your space</Text>
      </View>
      {right}
    </View>
  );
}

function SaveStatus({ state }: { state: SaveState }) {
  const text = {
    idle: '',
    pending: 'Unsaved changes',
    saving: 'Saving…',
    saved: 'All changes saved',
    error: 'Couldn’t save — check your connection',
  }[state];
  if (!text) return null;
  return (
    <Text aria-live="polite" style={[styles.saveStatus, state === 'error' && styles.saveError]}>
      {text}
    </Text>
  );
}

/** Five segments, each a way back to a step already reached. */
function Progress({
  step,
  furthest,
  onGo,
  complete,
  status,
}: {
  step: number;
  furthest: number;
  onGo: (step: number) => void;
  complete: (step: number) => boolean;
  status: React.ReactNode;
}) {
  const { gutter, isPhone } = useDiscoveryLayout();
  return (
    <View style={[styles.progressWrap, { paddingHorizontal: gutter }]}>
      <View style={styles.progressHead}>
        <Text style={styles.progressText}>
          Step {step + 1} of {STEP_COUNT} · {STEPS[step].title}
        </Text>
        {status}
      </View>
      <View role="list" aria-label="Steps" style={styles.segments}>
        {STEPS.map((item, index) => {
          const reachable = index <= furthest;
          const current = index === step;
          return (
            <Pressable
              key={item.title}
              role="listitem"
              accessibilityRole="button"
              accessibilityLabel={`Step ${index + 1}: ${item.title}${current ? ', current step' : ''}`}
              accessibilityState={{ disabled: !reachable, selected: current }}
              disabled={!reachable || current}
              onPress={() => onGo(index)}
              style={styles.segment}>
              <View
                style={[
                  styles.bar,
                  // Done means complete, not merely passed: a step skipped
                  // past with something missing stays grey.
                  reachable && !current && complete(index) ? styles.barDone : null,
                  current && styles.barCurrent,
                ]}
              />
              {!isPhone ? (
                <Text
                  style={[
                    styles.segmentLabel,
                    current && styles.segmentLabelCurrent,
                    reachable && !current && styles.segmentLabelReachable,
                  ]}>
                  {item.title}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function Success({ onView, onSpaces }: { onView: () => void; onSpaces: () => void }) {
  const { isPhone } = useDiscoveryLayout();
  return (
    <View style={styles.center}>
      <View style={[styles.success, isPhone && styles.successPhone]}>
        <Text style={styles.successGlyph}>🎉</Text>
        <Text role="heading" aria-level={1} style={[styles.successTitle, isPhone && styles.successTitlePhone]}>
          Your venue is live!
        </Text>
        <Text style={styles.successBody}>
          Event organisers can now discover your space and contact you through Dibs.
        </Text>
        <View style={[styles.successActions, isPhone && styles.successActionsPhone]}>
          <DButton label="View your listing" onPress={onView} style={styles.successButton} />
          <DButton
            variant="secondary"
            label="Go to My Spaces"
            onPress={onSpaces}
            style={styles.successButton}
          />
        </View>
      </View>
    </View>
  );
}

function Message({
  title,
  body,
  action,
  onAction,
}: {
  title: string;
  body: string;
  action: string;
  onAction: () => void;
}) {
  return (
    <>
      <TopBar right={null} />
      <View style={styles.center}>
        <View style={styles.success}>
          <Text role="heading" aria-level={1} style={styles.messageTitle}>
            {title}
          </Text>
          <Text style={styles.successBody}>{body}</Text>
          <DButton label={action} onPress={onAction} style={styles.messageButton} />
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: D.page,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  top: {
    height: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: D.line,
    backgroundColor: '#fff',
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  brandLabel: {
    fontFamily: DFonts.semi,
    fontSize: 15,
    color: D.ink,
  },
  topRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  exit: {
    minHeight: 40,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  saveStatus: {
    fontFamily: DFonts.regular,
    fontSize: 13,
    color: D.muted,
  },
  saveError: {
    color: ERROR,
  },
  progressWrap: {
    paddingTop: 14,
    paddingBottom: 12,
    backgroundColor: '#fff',
  },
  progressHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 10,
  },
  progressText: {
    fontFamily: DFonts.semi,
    fontSize: 13,
    color: D.ink,
  },
  segments: {
    flexDirection: 'row',
    gap: 6,
  },
  segment: {
    flex: 1,
    gap: 6,
  },
  bar: {
    height: 5,
    borderRadius: 3,
    backgroundColor: D.line,
  },
  barDone: {
    backgroundColor: D.ink,
  },
  barCurrent: {
    backgroundColor: D.coral,
  },
  segmentLabel: {
    fontFamily: DFonts.medium,
    fontSize: 12,
    color: '#a3a3a3',
  },
  segmentLabelReachable: {
    color: D.ink,
    textDecorationLine: 'underline',
  },
  segmentLabelCurrent: {
    fontFamily: DFonts.semi,
    color: D.ink,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 28,
    paddingBottom: 48,
  },
  column: {
    width: '100%',
    alignSelf: 'center',
  },
  footer: {
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: D.line,
    backgroundColor: '#fff',
  },
  footerInner: {
    width: '100%',
    alignSelf: 'center',
  },
  footerError: {
    marginBottom: 10,
    fontFamily: DFonts.medium,
    fontSize: 14,
    lineHeight: 20,
    color: ERROR,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  back: {
    minWidth: 96,
  },
  primary: {
    minWidth: 140,
  },
  finalActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 10,
    flexShrink: 1,
  },
  success: {
    width: '100%',
    maxWidth: 520,
    alignItems: 'center',
    padding: 36,
    borderRadius: 20,
    backgroundColor: D.hero,
  },
  successPhone: {
    padding: 24,
  },
  successGlyph: {
    fontSize: 44,
    marginBottom: 10,
  },
  successTitle: {
    fontFamily: DFonts.bold,
    fontSize: 34,
    lineHeight: 40,
    letterSpacing: -1.2,
    color: D.ink,
    textAlign: 'center',
  },
  successTitlePhone: {
    fontSize: 28,
    lineHeight: 34,
  },
  successBody: {
    marginTop: 10,
    fontFamily: DFonts.regular,
    fontSize: 16,
    lineHeight: 24,
    color: D.ink,
    textAlign: 'center',
  },
  successActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 24,
  },
  successActionsPhone: {
    flexDirection: 'column',
    alignSelf: 'stretch',
  },
  successButton: {
    minWidth: 180,
  },
  messageTitle: {
    fontFamily: DFonts.bold,
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.8,
    color: D.ink,
    textAlign: 'center',
  },
  messageButton: {
    marginTop: 20,
  },
});
