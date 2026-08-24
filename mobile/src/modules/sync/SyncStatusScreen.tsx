import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { clearLastVerifiedAccess, readLastVerifiedAccess } from '@/core/auth/access-snapshot';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { getConnectivitySnapshot, isProbablyOnline } from '@/core/connectivity/network';
import { formatDateTime } from '@/core/i18n';
import { queryClient } from '@/core/query/query-client';
import { useAppStore } from '@/core/state/app-store';
import { runOutboxSync } from '@/core/sync/engine';
import { listVisibleOutboxItems, refreshSyncSummary, retryNeedsAttentionItem } from '@/core/sync/outbox';
import type { OutboxQueueItem } from '@/core/sync/types';
import { PrimaryButton } from '@/design-system/components/PrimaryButton';
import { Screen } from '@/design-system/components/Screen';
import { colors, radius, spacing } from '@/design-system/tokens';

export function SyncStatusScreen() {
  const { t } = useTranslation();
  const user = useAuthAccessStore((state) => state.user);
  const mode = useAuthAccessStore((state) => state.mode);
  const locale = useAppStore((state) => state.locale) ?? 'en-IN';
  const summary = useAppStore((state) => state.sync);
  const [items, setItems] = useState<OutboxQueueItem[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const reload = useCallback(async () => {
    if (!user) return;
    await refreshSyncSummary(user.tenantId, user.id);
    setItems(await listVisibleOutboxItems(user.tenantId, user.id));
  }, [user]);

  useEffect(() => {
    let active = true;
    void (async () => {
      if (!user) return;
      await refreshSyncSummary(user.tenantId, user.id);
      const rows = await listVisibleOutboxItems(user.tenantId, user.id);
      if (active) setItems(rows);
    })();
    return () => { active = false; };
  }, [user]);

  const syncNow = async () => {
    if (!user || busy) return;
    const network = await getConnectivitySnapshot();
    if (!isProbablyOnline(network) || mode !== 'OPERATIONAL') {
      setMessage(t('syncCenter.onlineRequired'));
      return;
    }
    const snapshot = await readLastVerifiedAccess();
    if (!snapshot || snapshot.user.id !== user.id) {
      setMessage(t('syncCenter.verifyRequired'));
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const result = await runOutboxSync({ tenantId: user.tenantId, userId: user.id, allowedPlantIds: snapshot.allowedPlantIds, force: true });
      if (result.authRequired) {
        await clearLastVerifiedAccess();
        useAuthAccessStore.getState().resetAccess();
        router.replace('/login');
        return;
      }
      if (result.synced > 0) await queryClient.invalidateQueries();
      setMessage(result.synced > 0 ? t('syncCenter.syncedCount', { count: result.synced }) : t('syncCenter.nothingToSync'));
      await reload();
    } catch {
      setMessage(t('syncCenter.syncFailed'));
    } finally {
      setBusy(false);
    }
  };

  const retry = async (item: OutboxQueueItem) => {
    if (!user || busy) return;
    await retryNeedsAttentionItem(item.id, user.tenantId, user.id);
    await reload();
    await syncNow();
  };

  return <Screen>
    <Text style={styles.title}>{t('syncCenter.title')}</Text>
    <Text style={styles.body}>{t('syncCenter.body')}</Text>
    <View style={styles.summary}>
      <Metric label={t('syncCenter.waiting')} value={summary.pending} />
      <Metric label={t('syncCenter.attention')} value={summary.needsAttention} />
    </View>
    <PrimaryButton label={busy ? t('syncCenter.syncing') : t('syncCenter.syncNow')} onPress={() => void syncNow()} disabled={busy} />
    {message ? <Text style={styles.message}>{message}</Text> : null}
    <Text style={styles.section}>{t('syncCenter.transactions')}</Text>
    {items.length === 0 ? <Text style={styles.body}>{t('syncCenter.allClear')}</Text> : items.map((item) =>
      <View key={item.id} style={styles.card}>
        <View style={styles.row}><Text style={styles.operation}>{t(`syncCenter.operations.${item.operation}`)}</Text><Status value={item.status} /></View>
        <Text style={styles.meta}>{formatDateTime(item.createdAt, locale)}{item.plantId ? ` · ${t('syncCenter.plantBound')}` : ''}</Text>
        {item.retryCount > 0 ? <Text style={styles.meta}>{t('syncCenter.retryCount', { count: item.retryCount })}</Text> : null}
        {item.lastErrorMessage ? <Text style={styles.error}>{item.lastErrorMessage}</Text> : null}
        {item.status === 'NEEDS_ATTENTION' ? <Pressable style={styles.retry} onPress={() => void retry(item)}><Text style={styles.retryText}>{t('syncCenter.retryUnchanged')}</Text></Pressable> : null}
      </View>
    )}
  </Screen>;
}

function Metric({ label, value }: { label: string; value: number }) {
  return <View style={styles.metric}><Text style={styles.metricValue}>{value}</Text><Text style={styles.meta}>{label}</Text></View>;
}

function Status({ value }: { value: OutboxQueueItem['status'] }) {
  const { t } = useTranslation();
  return <Text style={[styles.status, value === 'NEEDS_ATTENTION' && styles.statusDanger]}>{t(`syncCenter.status.${value}`)}</Text>;
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontSize: 28, fontWeight: '900' },
  section: { color: colors.text, fontSize: 18, fontWeight: '900' },
  body: { color: colors.textMuted, lineHeight: 22 },
  summary: { flexDirection: 'row', gap: spacing.md },
  metric: { flex: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, padding: spacing.md },
  metricValue: { color: colors.text, fontSize: 24, fontWeight: '900' },
  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, padding: spacing.md, gap: spacing.sm },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  operation: { flex: 1, color: colors.text, fontWeight: '800' },
  status: { color: colors.info, fontWeight: '800' },
  statusDanger: { color: colors.danger },
  meta: { color: colors.textMuted, fontSize: 13 },
  error: { color: colors.danger, lineHeight: 20 },
  message: { color: colors.info, lineHeight: 21 },
  retry: { minHeight: 48, borderRadius: radius.md, borderWidth: 1, borderColor: colors.primary, justifyContent: 'center', alignItems: 'center', paddingHorizontal: spacing.md },
  retryText: { color: colors.primary, fontWeight: '800' }
});
