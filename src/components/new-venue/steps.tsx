import { Pressable, StyleSheet, Text, View } from 'react-native';

import { VenueListing } from '@/components/discovery/venue-detail';
import { D, DFonts, useDiscoveryLayout } from '@/constants/discovery';
import {
  AMENITIES,
  ARRANGEMENT_OPTIONS,
  DRINK_OPTIONS,
  EVENT_TYPES,
  FOOD_OPTIONS,
  PRICING_OPTIONS,
  STEPS,
  TEXT_LIMITS,
  toggle,
  VENUE_TYPES,
  type DraftErrors,
  type DraftField,
  type VenueDraft,
} from '@/lib/new-venue-model';
import type { Venue } from '@/lib/venues';

import { Chips, ERROR, FormField, Section, StepHeading, TextBox } from './form';

type StepProps = {
  draft: VenueDraft;
  errors: DraftErrors;
  set: <K extends DraftField>(field: K, value: VenueDraft[K]) => void;
};

const asOptions = (items: readonly string[]) => items.map((item) => ({ key: item, label: item }));

/** Step 1. */
export function BasicsStep({ draft, errors, set }: StepProps) {
  const { isPhone } = useDiscoveryLayout();
  return (
    <View>
      <StepHeading
        title="Tell us about your venue"
        lead="The basics organisers look for first. Fields are required unless marked optional."
      />

      <FormField id="nv-name" label="Venue name" error={errors.name}>
        <TextBox
          id="nv-name"
          label="Venue name"
          value={draft.name}
          onChangeText={(v) => set('name', v)}
          error={errors.name}
          maxLength={TEXT_LIMITS.name}
          placeholder="e.g. The Back Room at Sansom"
          autoComplete="organization"
        />
      </FormField>

      <FormField id="nv-type" label="Venue type" error={errors.venueType}>
        <Chips
          single
          label="Venue type"
          options={VENUE_TYPES}
          selected={draft.venueType ? [draft.venueType] : []}
          onToggle={(key) => set('venueType', key)}
        />
      </FormField>

      <Section title="Where is it?" hint="Shown on your listing so organisers can find you.">
        <FormField id="nv-street" label="Street address" error={errors.street}>
          <TextBox
            id="nv-street"
            label="Street address"
            value={draft.street}
            onChangeText={(v) => set('street', v)}
            error={errors.street}
            maxLength={TEXT_LIMITS.street}
            placeholder="e.g. 1520 Sansom St"
            autoComplete="street-address"
          />
        </FormField>
        <FormField id="nv-line2" label="Address line 2" optional error={errors.line2}>
          <TextBox
            id="nv-line2"
            label="Address line 2"
            value={draft.line2}
            onChangeText={(v) => set('line2', v)}
            error={errors.line2}
            maxLength={TEXT_LIMITS.line2}
            placeholder="Floor, suite or entrance"
          />
        </FormField>
        <View style={[styles.row, isPhone && styles.rowStacked]}>
          <View style={styles.rowCell}>
            <FormField id="nv-city" label="City" error={errors.city}>
              <TextBox
                id="nv-city"
                label="City"
                value={draft.city}
                onChangeText={(v) => set('city', v)}
                error={errors.city}
                maxLength={TEXT_LIMITS.city}
              />
            </FormField>
          </View>
          <View style={styles.rowCell}>
            <FormField id="nv-state" label="State" error={errors.state}>
              <TextBox
                id="nv-state"
                label="State"
                value={draft.state}
                onChangeText={(v) => set('state', v)}
                error={errors.state}
                maxLength={TEXT_LIMITS.state}
              />
            </FormField>
          </View>
          <View style={[styles.rowCell, !isPhone && styles.zipCell]}>
            <FormField id="nv-zip" label="ZIP code" error={errors.zip}>
              <TextBox
                id="nv-zip"
                label="ZIP code"
                value={draft.zip}
                onChangeText={(v) => set('zip', v.replace(/\D/g, '').slice(0, 5))}
                error={errors.zip}
                inputMode="numeric"
                maxLength={5}
                placeholder="19104"
                autoComplete="postal-code"
              />
            </FormField>
          </View>
        </View>
      </Section>
    </View>
  );
}

/** Step 2. */
export function DetailsStep({ draft, errors, set }: StepProps) {
  const { isPhone } = useDiscoveryLayout();
  const length = draft.description.trim().length;
  return (
    <View>
      <StepHeading
        title="Tell organisers what makes your space special"
        lead="What it feels like, what fits, and how many people it holds."
      />

      <FormField
        id="nv-description"
        label="Venue description"
        error={errors.description}
        hint={`The atmosphere, the layout, what events work best. ${length} / ${TEXT_LIMITS.description}`}>
        <TextBox
          id="nv-description"
          label="Venue description"
          value={draft.description}
          onChangeText={(v) => set('description', v)}
          error={errors.description}
          maxLength={TEXT_LIMITS.description}
          multiline
          tall
          placeholder="A bright corner café with big windows and a long communal table…"
        />
      </FormField>

      <View style={[styles.row, isPhone && styles.rowStacked]}>
        <View style={styles.rowCell}>
          <FormField
            id="nv-max"
            label="Maximum capacity"
            error={errors.maxCapacity}
            hint="Guests, standing.">
            <TextBox
              id="nv-max"
              label="Maximum capacity"
              value={draft.maxCapacity}
              onChangeText={(v) => set('maxCapacity', v.replace(/\D/g, '').slice(0, 6))}
              error={errors.maxCapacity}
              inputMode="numeric"
              placeholder="e.g. 60"
            />
          </FormField>
        </View>
        <View style={styles.rowCell}>
          <FormField
            id="nv-seated"
            label="Seated capacity"
            optional
            error={errors.seatedCapacity}
            hint="If guests can all sit down.">
            <TextBox
              id="nv-seated"
              label="Seated capacity"
              value={draft.seatedCapacity}
              onChangeText={(v) => set('seatedCapacity', v.replace(/\D/g, '').slice(0, 6))}
              error={errors.seatedCapacity}
              inputMode="numeric"
              placeholder="e.g. 30"
            />
          </FormField>
        </View>
      </View>

      <FormField id="nv-events" label="Suitable event types" optional hint="Choose all that apply.">
        <Chips
          label="Suitable event types"
          options={asOptions(EVENT_TYPES)}
          selected={draft.eventTypes}
          onToggle={(key) => set('eventTypes', toggle(draft.eventTypes, key))}
        />
      </FormField>

      <FormField id="nv-amenities" label="Amenities" optional hint="Choose all that apply.">
        <Chips
          label="Amenities"
          options={asOptions(AMENITIES)}
          selected={draft.amenities}
          onToggle={(key) => set('amenities', toggle(draft.amenities, key))}
        />
      </FormField>
    </View>
  );
}

/** Step 4. Nothing here is required, and nothing commits the host to a price or a date. */
export function PreferencesStep({
  draft,
  errors,
  set,
  accountEmail,
}: StepProps & { accountEmail: string }) {
  return (
    <View>
      <StepHeading
        title="How would you like to host events?"
        lead="Everything on this step is optional. It helps organisers know what to ask — you agree the details with each of them."
      />

      <FormField id="nv-food" label="Food" optional>
        <Chips
          label="Food"
          options={FOOD_OPTIONS}
          selected={draft.food}
          onToggle={(key) => set('food', toggle(draft.food, key))}
        />
      </FormField>
      <FormField id="nv-drinks" label="Drinks" optional>
        <Chips
          label="Drinks"
          options={DRINK_OPTIONS}
          selected={draft.drinks}
          onToggle={(key) => set('drinks', toggle(draft.drinks, key))}
        />
      </FormField>
      <FormField id="nv-arrangement" label="Space arrangement" optional>
        <Chips
          single
          label="Space arrangement"
          options={ARRANGEMENT_OPTIONS}
          selected={draft.arrangement ? [draft.arrangement] : []}
          onToggle={(key) => set('arrangement', draft.arrangement === key ? '' : key)}
        />
      </FormField>
      <FormField id="nv-pricing" label="Pricing preferences" optional hint="No figures needed now.">
        <Chips
          label="Pricing preferences"
          options={PRICING_OPTIONS}
          selected={draft.pricing}
          onToggle={(key) => set('pricing', toggle(draft.pricing, key))}
        />
      </FormField>
      <FormField
        id="nv-notes"
        label="Additional requirements or restrictions"
        optional
        error={errors.notes}
        hint="For example: no amplified music after 10pm, or a deposit for private hire.">
        <TextBox
          id="nv-notes"
          label="Additional requirements or restrictions"
          value={draft.notes}
          onChangeText={(v) => set('notes', v)}
          error={errors.notes}
          maxLength={TEXT_LIMITS.notes}
          multiline
        />
      </FormField>

      <Section title="How organisers reach you">
        <FormField
          id="nv-email"
          label="Email for enquiries"
          optional
          error={errors.contactEmail}
          hint={
            accountEmail
              ? `Shown on your listing. Leave it blank to use ${accountEmail}.`
              : 'Shown on your listing so organisers can get in touch.'
          }>
          <TextBox
            id="nv-email"
            label="Email for enquiries"
            value={draft.contactEmail}
            onChangeText={(v) => set('contactEmail', v)}
            error={errors.contactEmail}
            inputMode="email"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            maxLength={TEXT_LIMITS.contactEmail}
            placeholder={accountEmail || 'you@example.com'}
          />
        </FormField>
      </Section>
    </View>
  );
}

const REVIEW_SECTIONS: { step: number; title: string; fields: DraftField[] }[] = STEPS.slice(0, 4).map(
  (step, index) => ({ step: index, title: step.title, fields: [...step.fields] }),
);

const FIELD_NAMES: Partial<Record<DraftField, string>> = {
  name: 'Venue name',
  venueType: 'Venue type',
  street: 'Street address',
  zip: 'ZIP code',
  description: 'Description',
  maxCapacity: 'Maximum capacity',
  seatedCapacity: 'Seated capacity',
  photos: 'At least one photo',
  contactEmail: 'Email for enquiries',
};

/** Step 5: what's missing, a way back to each section, and the listing as organisers will see it. */
export function ReviewStep({
  venue,
  errors,
  onEdit,
}: {
  venue: Venue;
  errors: DraftErrors;
  onEdit: (step: number) => void;
}) {
  const missing = Object.keys(errors) as DraftField[];
  return (
    <View>
      <StepHeading
        title="Review and publish"
        lead="This is your listing as event organisers will see it. Check it over, then publish when you’re ready."
      />

      {missing.length > 0 ? (
        <View role="alert" style={styles.missing}>
          <Text style={styles.missingTitle}>A few things to finish before you publish</Text>
          {missing.map((field) => (
            <Pressable
              key={field}
              accessibilityRole="link"
              onPress={() => onEdit(REVIEW_SECTIONS.findIndex((s) => s.fields.includes(field)))}
              style={styles.missingRow}>
              <Text style={styles.missingText}>
                {FIELD_NAMES[field] ?? field}: {errors[field]}
              </Text>
              <Text style={styles.missingLink}>Fix</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      <View role="list" aria-label="Sections" style={styles.sections}>
        {REVIEW_SECTIONS.map((section) => {
          const problems = section.fields.filter((field) => errors[field]).length;
          return (
            <View key={section.title} role="listitem" style={styles.sectionRow}>
              <Text style={styles.sectionName}>
                <Text style={problems ? styles.sectionWarn : styles.sectionOk}>
                  {problems ? '! ' : '✓ '}
                </Text>
                {section.step + 1}. {section.title}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Edit ${section.title}`}
                onPress={() => onEdit(section.step)}
                hitSlop={6}>
                <Text style={styles.editLink}>Edit</Text>
              </Pressable>
            </View>
          );
        })}
      </View>

      <Text style={styles.previewLabel}>Preview</Text>
      <View style={styles.preview}>
        <VenueListing venue={venue} layout="page" claim={null} preview />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 14,
  },
  rowStacked: {
    flexDirection: 'column',
    gap: 0,
  },
  rowCell: {
    flex: 1,
    minWidth: 0,
  },
  zipCell: {
    flex: 0.7,
  },
  missing: {
    marginTop: 22,
    padding: 16,
    borderRadius: 12,
    backgroundColor: D.favBadgeBg,
    borderWidth: 1,
    borderColor: '#ffd9d3',
  },
  missingTitle: {
    fontFamily: DFonts.semi,
    fontSize: 15,
    lineHeight: 21,
    color: D.ink,
    marginBottom: 6,
  },
  missingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 5,
  },
  missingText: {
    flex: 1,
    fontFamily: DFonts.regular,
    fontSize: 14,
    lineHeight: 20,
    color: ERROR,
  },
  missingLink: {
    fontFamily: DFonts.semi,
    fontSize: 14,
    color: D.ink,
    textDecorationLine: 'underline',
  },
  sections: {
    marginTop: 22,
    borderWidth: 1,
    borderColor: D.line,
    borderRadius: 12,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderTopWidth: 1,
    borderTopColor: D.line,
    marginTop: -1,
  },
  sectionName: {
    fontFamily: DFonts.semi,
    fontSize: 15,
    color: D.ink,
  },
  sectionOk: {
    color: '#2e7d4f',
  },
  sectionWarn: {
    color: ERROR,
  },
  editLink: {
    fontFamily: DFonts.semi,
    fontSize: 14,
    color: D.ink,
    textDecorationLine: 'underline',
  },
  previewLabel: {
    marginTop: 30,
    marginBottom: 10,
    fontFamily: DFonts.semi,
    fontSize: 13,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: D.muted,
  },
  preview: {
    padding: 18,
    borderWidth: 1,
    borderColor: D.line,
    borderRadius: 16,
  },
});
