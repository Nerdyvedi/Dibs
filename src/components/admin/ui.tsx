import { Link, type Href } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { DButton } from '@/components/discovery/buttons';
import { Pill } from '@/components/ui/pill';
import { Text } from '@/components/ui/text';
import { Border, Colors, Fonts, Radii, Spacing } from '@/constants/theme';

/**
 * The admin portal's few building blocks: a page frame, searchable tables,
 * filter chips, stat tiles and form fields. Plain on purpose; the branding
 * comes from the shared tokens, type and buttons.
 */

export { DButton as Button };

// ——— Loading what the function answers ————————————————————————————

export type Loaded<T> = {
  data: T | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
};

/**
 * Calls `load` on mount, when `deps` change and on reload; a failure becomes
 * a message. The last answer stays on screen while the next one loads.
 */
export function useAdminData<T>(load: () => Promise<T>, deps: readonly unknown[] = []): Loaded<T> {
  const [attempt, setAttempt] = useState(0);
  const key = JSON.stringify([attempt, ...deps]);
  const [result, setResult] = useState<{ key: string; data: T | null; error: string | null } | null>(
    null,
  );

  useEffect(() => {
    let live = true;
    load().then(
      (data) => live && setResult({ key, data, error: null }),
      (error) =>
        live &&
        setResult((previous) => ({
          key,
          data: previous?.data ?? null,
          error: error instanceof Error ? error.message : 'Couldn’t load this.',
        })),
    );
    return () => {
      live = false;
    };
    // `load` is a new function every render; `key` is what it depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const loading = result?.key !== key;
  return {
    data: result?.data ?? null,
    loading,
    error: loading ? null : (result?.error ?? null),
    reload: () => setAttempt((n) => n + 1),
  };
}

/** Shows the spinner or the error until there is data, then the page. */
export function LoadState<T>({
  loaded,
  children,
}: {
  loaded: Loaded<T>;
  children: (data: T) => ReactNode;
}) {
  if (loaded.data) {
    return (
      <>
        {loaded.error ? <Notice tone="error">{loaded.error}</Notice> : null}
        {children(loaded.data)}
      </>
    );
  }
  if (loaded.loading) return <ActivityIndicator color={Colors.ink} style={styles.spinner} />;
  return (
    <View style={styles.stack}>
      <Notice tone="error">{loaded.error ?? 'Couldn’t load this.'}</Notice>
      <DButton variant="secondary" label="Try again" onPress={loaded.reload} style={styles.self} />
    </View>
  );
}

// ——— Page frame ————————————————————————————————————————————

export function Page({
  title,
  subtitle,
  actions,
  back,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  back?: { href: string; label: string };
  children: ReactNode;
}) {
  return (
    <View style={styles.page}>
      {back ? (
        <Link href={back.href as Href} style={styles.back}>
          <Text variant="label" color={Colors.eyebrow}>
            ← {back.label}
          </Text>
        </Link>
      ) : null}
      <View style={styles.pageHead}>
        <View style={styles.pageTitle}>
          <Text variant="title" role="heading" aria-level={1}>
            {title}
          </Text>
          {subtitle ? <Text variant="caption">{subtitle}</Text> : null}
        </View>
        {actions ? <View style={styles.row}>{actions}</View> : null}
      </View>
      {children}
    </View>
  );
}

export function Section({ title, children, actions }: { title: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <Text variant="heading" role="heading" aria-level={2}>
          {title}
        </Text>
        {actions}
      </View>
      {children}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Notice({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'error' | 'success' }) {
  return (
    <View
      role={tone === 'error' ? 'alert' : undefined}
      style={[
        styles.notice,
        tone === 'error' && styles.noticeError,
        tone === 'success' && styles.noticeSuccess,
      ]}>
      <Text variant="body" color={tone === 'error' ? Colors.eyebrow : Colors.ink}>
        {children}
      </Text>
    </View>
  );
}

// ——— Overview tiles ——————————————————————————————————————————

export function Stat({ label, value, href }: { label: string; value: number | string; href?: string }) {
  const tile = (
    <View style={styles.stat}>
      <Text variant="display">{value}</Text>
      <Text variant="label" color={Colors.inkMuted}>
        {label}
      </Text>
    </View>
  );
  return href ? (
    <Link href={href as Href} style={styles.statLink}>
      {tile}
    </Link>
  ) : (
    tile
  );
}

// ——— Search and filters ——————————————————————————————————————

export function SearchBox({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <TextInput
      value={value}
      onChangeText={onChange}
      placeholder={placeholder}
      placeholderTextColor={Colors.inkFaint}
      accessibilityLabel={placeholder}
      autoCapitalize="none"
      autoCorrect={false}
      style={[styles.input, styles.search]}
    />
  );
}

export function Filter<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.filter}>
      <Text variant="eyebrow" color={Colors.inkFaint}>
        {label}
      </Text>
      <View style={styles.chips}>
        {options.map((option) => (
          <Pill
            key={option.value}
            label={option.label}
            selected={option.value === value}
            onPress={() => onChange(option.value)}
          />
        ))}
      </View>
    </View>
  );
}

/** Lower case, accents removed: what search compares. */
export function fold(text: string): string {
  return text.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');
}

/** Every word of the query appears in one of the fields. */
export function matches(query: string, fields: (string | null | undefined)[]): boolean {
  const terms = fold(query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return true;
  const haystack = fold(fields.filter(Boolean).join(' '));
  return terms.every((term) => haystack.includes(term));
}

// ——— Tables ————————————————————————————————————————————————

export type Column<T> = {
  key: string;
  title: string;
  /** Relative width. */
  flex?: number;
  render: (row: T) => ReactNode;
};

export function Table<T>({
  columns,
  rows,
  rowKey,
  hrefFor,
  empty = 'Nothing here yet.',
}: {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  hrefFor?: (row: T) => string;
  empty?: string;
}) {
  return (
    <View style={styles.table} role="table">
      <View style={[styles.tr, styles.thead]} role="row">
        {columns.map((column) => (
          <View key={column.key} style={[styles.cell, { flex: column.flex ?? 1 }]} role="columnheader">
            <Text variant="eyebrow" color={Colors.inkMuted}>
              {column.title}
            </Text>
          </View>
        ))}
      </View>
      {rows.length === 0 ? (
        <View style={styles.tr}>
          <Text variant="body" color={Colors.inkMuted} style={styles.cell}>
            {empty}
          </Text>
        </View>
      ) : (
        rows.map((row) => {
          const cells = columns.map((column) => (
            <View key={column.key} style={[styles.cell, { flex: column.flex ?? 1 }]} role="cell">
              {cellContent(column.render(row))}
            </View>
          ));
          const href = hrefFor?.(row);
          return href ? (
            <Link key={rowKey(row)} href={href as Href} asChild>
              <Pressable role="row" style={StyleSheet.flatten([styles.tr, styles.trLink])}>
                {cells}
              </Pressable>
            </Link>
          ) : (
            <View key={rowKey(row)} role="row" style={styles.tr}>
              {cells}
            </View>
          );
        })
      )}
    </View>
  );
}

function cellContent(content: ReactNode): ReactNode {
  return typeof content === 'string' || typeof content === 'number' ? (
    <Text variant="body" numberOfLines={2}>
      {content}
    </Text>
  ) : (
    content
  );
}

/** A coloured status word: green for done, ink for live, grey for ended. */
export function Status({ label, tone = 'neutral' }: { label: string; tone?: 'live' | 'done' | 'ended' | 'neutral' | 'warn' }) {
  return (
    <View
      style={[
        styles.status,
        tone === 'done' && { backgroundColor: Colors.successSoft },
        tone === 'live' && { backgroundColor: Colors.brand },
        tone === 'warn' && { backgroundColor: Colors.accentSoft },
        tone === 'ended' && { backgroundColor: Colors.surfaceSunken },
      ]}>
      <Text variant="label" color={tone === 'done' ? Colors.success : tone === 'ended' ? Colors.inkMuted : Colors.ink}>
        {label}
      </Text>
    </View>
  );
}

// ——— Forms ————————————————————————————————————————————————

export function FormField({
  label,
  value,
  onChange,
  error,
  hint,
  multiline,
  tall,
  placeholder,
  inputMode,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint?: string;
  multiline?: boolean;
  /** A multiline field for a whole message rather than a note. */
  tall?: boolean;
  placeholder?: string;
  inputMode?: 'text' | 'email' | 'tel' | 'url' | 'numeric';
}) {
  return (
    <View style={styles.field}>
      <Text variant="label">{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        accessibilityLabel={label}
        placeholder={placeholder}
        placeholderTextColor={Colors.inkFaint}
        multiline={multiline}
        inputMode={inputMode}
        autoCapitalize={inputMode && inputMode !== 'text' ? 'none' : 'sentences'}
        style={[
          styles.input,
          multiline && styles.multiline,
          tall && styles.tall,
          error ? styles.inputError : null,
        ]}
      />
      {error ? (
        <Text variant="caption" color={Colors.eyebrow}>
          {error}
        </Text>
      ) : hint ? (
        <Text variant="caption">{hint}</Text>
      ) : null}
    </View>
  );
}

/** Copies to the clipboard where the browser allows it; says so either way. */
export function CopyButton({ text, label = 'Copy link' }: { text: string; label?: string }) {
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null);
  return (
    <DButton
      variant="secondary"
      label={copied === 'yes' ? 'Copied' : copied === 'no' ? 'Select and copy it' : label}
      onPress={async () => {
        try {
          if (Platform.OS !== 'web' || !navigator.clipboard) throw new Error('no clipboard');
          await navigator.clipboard.writeText(text);
          setCopied('yes');
        } catch {
          setCopied('no');
        }
      }}
      style={styles.smallButton}
    />
  );
}

export function LinkText({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href as Href}>
      <Text variant="bodyStrong" color={Colors.eyebrow}>
        {children}
      </Text>
    </Link>
  );
}

export const adminStyles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.sm },
  stack: { gap: Spacing.md },
  mono: { fontFamily: Platform.select({ web: 'monospace', default: undefined }), fontSize: 13 },
  smallButton: { minHeight: 36, paddingVertical: 7, paddingHorizontal: 14 },
});

const styles = StyleSheet.create({
  ...adminStyles,
  spinner: { marginTop: Spacing.xxl, alignSelf: 'flex-start' },
  self: { alignSelf: 'flex-start' },
  page: { gap: Spacing.lg, paddingBottom: Spacing.xxxl },
  back: { alignSelf: 'flex-start' },
  pageHead: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  pageTitle: { gap: Spacing.xs, flexShrink: 1 },
  section: { gap: Spacing.md, marginTop: Spacing.md },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  card: {
    gap: Spacing.md,
    padding: Spacing.lg,
    borderRadius: Radii.md,
    borderWidth: Border.width,
    borderColor: Border.color,
    backgroundColor: Colors.surface,
  },
  notice: {
    padding: Spacing.md,
    borderRadius: Radii.sm,
    backgroundColor: Colors.brandSoft,
  },
  noticeError: { backgroundColor: Colors.accentSoft },
  noticeSuccess: { backgroundColor: Colors.successSoft },
  stat: {
    minWidth: 170,
    gap: Spacing.xs,
    padding: Spacing.lg,
    borderRadius: Radii.md,
    borderWidth: Border.width,
    borderColor: Border.color,
    backgroundColor: Colors.surface,
  },
  statLink: { flexGrow: 1 },
  input: {
    minHeight: 42,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderWidth: Border.width,
    borderColor: Border.color,
    borderRadius: Radii.sm,
    backgroundColor: Colors.surface,
    fontFamily: Fonts.body,
    fontSize: 15,
    color: Colors.ink,
  },
  inputError: { borderColor: Colors.eyebrow },
  multiline: { minHeight: 96, textAlignVertical: 'top' },
  tall: { minHeight: 300, lineHeight: 22 },
  search: { flexGrow: 1, minWidth: 240, maxWidth: 480 },
  filter: { gap: Spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs },
  field: { gap: Spacing.xs, flexGrow: 1, minWidth: 200 },
  table: {
    borderWidth: Border.width,
    borderColor: Border.color,
    borderRadius: Radii.md,
    backgroundColor: Colors.surface,
    overflow: 'hidden',
  },
  thead: { backgroundColor: Colors.brandSoft },
  tr: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: Border.width,
    borderBottomColor: Border.color,
  },
  trLink: { cursor: 'pointer' } as ViewStyle,
  cell: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, minWidth: 0 },
  status: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surface,
    borderWidth: Border.width,
    borderColor: Border.color,
  },
});
