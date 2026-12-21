import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CaptureItem } from './components/CaptureItem';
import { capturePhoto, createMockVoiceNote, getSaving, pickPhoto, retryCapture } from './capture';
import { listCaptures, subscribe } from './db';
import { styles } from './HomeScreen.styles';
import { getOnline, runSync } from './sync';
import { colors, ms, spacing } from './theme';
import { Capture } from './types';

type IconName = React.ComponentProps<typeof Ionicons>['name'];
type Filter = 'all' | 'pending' | 'synced' | 'error';

const ACTIONS: { icon: IconName; label: string; run: () => Promise<void> }[] = [
  { icon: 'camera', label: 'Photo', run: capturePhoto },
  { icon: 'images', label: 'Pick', run: pickPhoto },
  { icon: 'mic', label: 'Voice', run: createMockVoiceNote },
];

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Waiting' },
  { key: 'synced', label: 'Synced' },
  { key: 'error', label: 'Failed' },
];

/** Runs an async action and shows an alert if it throws. */
const withAlert = (fn: () => Promise<void>) => async () => {
  try {
    await fn();
  } catch (e) {
    Alert.alert('Error', (e as Error).message);
  }
};

const inFilter = (c: Capture, f: Filter): boolean =>
  f === 'all' ||
  (f === 'pending' ? c.state === 'pending' || c.state === 'syncing' : c.state === f);

export function HomeScreen() {
  const insets = useSafeAreaInsets();
  const [captures, setCaptures] = useState<Capture[]>([]);
  const [online, setOnline] = useState(getOnline());
  const [filter, setFilter] = useState<Filter>('all');
  const [saving, setSaving] = useState(getSaving());

  // One subscription: whenever the DB or connection state changes, re-read both.
  useEffect(() => {
    const refresh = async () => {
      setCaptures(await listCaptures());
      setOnline(getOnline());
      setSaving(getSaving());
    };
    refresh();
    return subscribe(refresh);
  }, []);

  const counts = useMemo(
    () => ({
      all: captures.length,
      pending: captures.filter((c) => inFilter(c, 'pending')).length,
      synced: captures.filter((c) => c.state === 'synced').length,
      error: captures.filter((c) => c.state === 'error').length,
    }),
    [captures]
  );

  const visible = useMemo(() => captures.filter((c) => inFilter(c, filter)), [captures, filter]);

  const onRetry = useCallback((id: string) => {
    retryCapture(id);
  }, []);
  function SavingCard({ count }: { count: number }) {
    return (
      <View style={styles.saving}>
        <ActivityIndicator color={colors.accent} />
        <View>
          <Text style={styles.savingTitle}>
            {count > 1 ? `Saving ${count} captures...` : 'Saving capture...'}
          </Text>
          <Text style={styles.savingText}>Optimising the photo, just a moment</Text>
        </View>
      </View>
    );
  }

  /** Shown when the list has nothing to display. */
  function EmptyState({ hasCaptures }: { hasCaptures: boolean }) {
    return (
      <View style={styles.empty}>
        <Ionicons name="cloud-upload-outline" size={ms(44)} color={colors.textSubtle} />
        <Text style={styles.emptyTitle}>{hasCaptures ? 'Nothing here' : 'No captures yet'}</Text>
        <Text style={styles.emptyText}>
          {hasCaptures
            ? 'No items match this filter.'
            : 'Take a photo or record a voice note. It is saved on your device, even without signal.'}
        </Text>
      </View>
    );
  }
  // ---- hero text ----
  const progress = counts.all === 0 ? 0 : Math.round((counts.synced / counts.all) * 100);
  const headline =
    counts.all === 0
      ? 'Ready to capture'
      : counts.pending > 0
        ? `${counts.pending} waiting to sync`
        : counts.error > 0
          ? `${counts.error} need attention`
          : 'All caught up';
  const sub = online
    ? 'Connected. Uploads run automatically.'
    : 'No signal. Everything is saved on this device.';

  return (
    <View style={styles.screen}>
      <View style={[styles.hero, { paddingTop: insets.top + spacing.md }]}>
        <View style={styles.heroTop}>
          <View>
            <Text style={styles.kicker}>FIELD CAPTURE</Text>
            <Text style={styles.headline}>{headline}</Text>
          </View>
          <View style={styles.netPill}>
            <View
              style={[styles.netDot, { backgroundColor: online ? colors.online.fg : colors.offline.fg }]}
            />
            <Text style={styles.netText}>{online ? 'Online' : 'Offline'}</Text>
          </View>
        </View>

        <Text style={styles.sub}>{sub}</Text>

        <View style={styles.track}>
          <View style={[styles.fill, { width: `${progress}%` }]} />
        </View>
        <Text style={styles.meta}>
          {counts.synced} of {counts.all} synced
          {counts.error > 0 ? (
            <Text style={styles.metaError}> · {counts.error} failed</Text>
          ) : null}
        </Text>
      </View>

      <View style={styles.actions}>
        {ACTIONS.map((a) => (
          <Pressable
            key={a.label}
            style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
            onPress={withAlert(a.run)}
          >
            <View style={styles.actionIcon}>
              <Ionicons name={a.icon} size={ms(22)} color={colors.primary} />
            </View>
            <Text style={styles.actionText}>{a.label}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.filterRow}>
        <View style={styles.chips}>
          {FILTERS.map((f) => {
            const active = filter === f.key;
            return (
              <Pressable
                key={f.key}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setFilter(f.key)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {f.label} {counts[f.key]}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Pressable style={styles.syncBtn} onPress={() => runSync()} accessibilityLabel="Sync now">
          <Ionicons name="sync" size={ms(18)} color={colors.primary} />
        </Pressable>
      </View>

      <FlatList
        data={visible}
        keyExtractor={(c) => c.id}
        renderItem={({ item }) => <CaptureItem item={item} onRetry={onRetry} />}
        contentContainerStyle={styles.list}
        ListHeaderComponent={saving > 0 ? <SavingCard count={saving} /> : null}
        ListEmptyComponent={saving > 0 ? null : <EmptyState hasCaptures={captures.length > 0} />}
        initialNumToRender={10}
        windowSize={7}
      />
    </View>
  );
}