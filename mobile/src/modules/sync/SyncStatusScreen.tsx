import React, { useCallback, useEffect, useState } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  AlertTriangle,
  Banknote,
  CheckCircle2,
  Clock,
  Database,
  Factory,
  HardHat,
  Lock,
  Package,
  Receipt,
  RotateCw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  UserCheck,
  Users,
  Wifi,
} from 'lucide-react-native';
import { clearLastVerifiedAccess, readLastVerifiedAccess } from '@/core/auth/access-snapshot';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { getConnectivitySnapshot, isProbablyOnline } from '@/core/connectivity/network';
import { formatDateTime, type SupportedLocale } from '@/core/i18n';
import { queryClient } from '@/core/query/query-client';
import { useAppStore } from '@/core/state/app-store';
import { runOutboxSync } from '@/core/sync/engine';
import {
  listVisibleOutboxItems,
  refreshSyncSummary,
  retryNeedsAttentionItem,
} from '@/core/sync/outbox';
import type { OutboxOperation, OutboxQueueItem, OutboxStatus } from '@/core/sync/types';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { SyncHeaderIllustration } from '@/design-system/components/BrickIcons';
import { Screen } from '@/design-system/components/Screen';
import { MotionView, PressableMotion } from '@/design-system/motion';

export function SyncStatusScreen() {
  const { t } = useTranslation();
  const user = useAuthAccessStore((state) => state.user);
  const mode = useAuthAccessStore((state) => state.mode);
  const locale = (useAppStore((state) => state.locale) ?? 'en-IN') as SupportedLocale;
  const summary = useAppStore((state) => state.sync);

  const [items, setItems] = useState<OutboxQueueItem[]>([]);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'warning' | 'error' | 'info' } | null>(null);
  const [busy, setBusy] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);

  // Spin animation for the sync button
  const [spinAnim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    let spinLoop: Animated.CompositeAnimation | null = null;
    if (busy) {
      spinLoop = Animated.loop(
        Animated.timing(spinAnim, {
          toValue: 1,
          duration: 900,
          easing: Easing.linear,
          useNativeDriver: true,
        })
      );
      spinLoop.start();
    } else {
      spinAnim.setValue(0);
    }
    return () => {
      spinLoop?.stop();
    };
  }, [busy, spinAnim]);

  const spinInterpolate = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const reload = useCallback(async () => {
    if (!user) return;
    await refreshSyncSummary(user.tenantId, user.id);
    const rows = await listVisibleOutboxItems(user.tenantId, user.id);
    setItems(rows);
  }, [user]);

  useEffect(() => {
    let active = true;
    void (async () => {
      if (!user) return;
      await refreshSyncSummary(user.tenantId, user.id);
      const rows = await listVisibleOutboxItems(user.tenantId, user.id);
      if (active) setItems(rows);
    })();
    return () => {
      active = false;
    };
  }, [user]);

  const syncNow = async () => {
    if (!user || busy) return;
    const network = await getConnectivitySnapshot();
    if (!isProbablyOnline(network) || mode !== 'OPERATIONAL') {
      setMessage({
        text: t('syncCenter.onlineRequired'),
        type: 'warning',
      });
      return;
    }
    const snapshot = await readLastVerifiedAccess();
    if (!snapshot || snapshot.user.id !== user.id) {
      setMessage({
        text: t('syncCenter.verifyRequired'),
        type: 'warning',
      });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const result = await runOutboxSync({
        tenantId: user.tenantId,
        userId: user.id,
        allowedPlantIds: snapshot.allowedPlantIds,
        force: true,
      });
      if (result.authRequired) {
        await clearLastVerifiedAccess();
        useAuthAccessStore.getState().resetAccess();
        router.replace('/login');
        return;
      }
      if (result.synced > 0) {
        await queryClient.invalidateQueries();
      }
      setMessage({
        text:
          result.synced > 0
            ? t('syncCenter.syncedCount', { count: result.synced })
            : t('syncCenter.nothingToSync'),
        type: result.synced > 0 ? 'success' : 'info',
      });
      await reload();
    } catch {
      setMessage({
        text: t('syncCenter.syncFailed'),
        type: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const retry = async (item: OutboxQueueItem) => {
    if (!user || busy) return;
    setRetryingId(item.id);
    try {
      await retryNeedsAttentionItem(item.id, user.tenantId, user.id);
      await reload();
      await syncNow();
    } finally {
      setRetryingId(null);
    }
  };

  const totalPending = summary.pending;
  const totalAttention = summary.needsAttention;

  return (
    <Screen
      style={styles.screenSafeArea}
      contentStyle={styles.screenContent}
      refreshing={busy}
      onRefresh={reload}
    >
      {/* 1. Mint Screen Header */}
      <BrickScreenHeader
        title={t('syncCenter.title', { defaultValue: 'Sync status' })}
        subtitle={t('syncCenter.body', {
          defaultValue: 'Confirmed offline work stays encrypted on this phone until BrickOps accepts the exact same transaction.',
        })}
        illustration={<SyncHeaderIllustration width={128} height={102} />}
        showBack={true}
        onBack={() => router.back()}
        delay={0}
      />

      {/* 2. Main Body Content */}
      <View style={styles.bodyContainer}>
        {/* Security & Offline Encryption Guarantee Banner */}
        <MotionView delay={30} duration={240} translateY={6}>
          <View style={styles.securityCard}>
            <View style={styles.securityHeaderRow}>
              <View style={styles.securityIconTile}>
                <ShieldCheck size={20} color="#07833F" />
              </View>
              <View style={styles.securityTextCol}>
                <View style={styles.securityTitleRow}>
                  <Text style={styles.securityTitle}>
                    {t('syncCenter.securityTitle', { defaultValue: 'Encrypted Offline Queue' })}
                  </Text>
                  <View style={styles.encryptionBadge}>
                    <Lock size={10} color="#07833F" style={{ marginRight: 3 }} />
                    <Text style={styles.encryptionBadgeText}>256-bit AES</Text>
                  </View>
                </View>
                <Text style={styles.securityBody}>
                  {t('syncCenter.securityNote', {
                    defaultValue:
                      'Transactions entered offline remain tamper-proof and cryptographically signed on this device until synchronized with the server.',
                  })}
                </Text>
              </View>
            </View>
          </View>
        </MotionView>

        {/* Sync Summary Metric Cards */}
        <MotionView delay={60} duration={260} translateY={8}>
          <View style={styles.metricsRow}>
            {/* Waiting to sync card */}
            <View style={styles.metricCard}>
              <View style={styles.metricTopRow}>
                <View style={[styles.metricIconWrap, styles.metricIconAmber]}>
                  <Clock size={18} color="#D97706" />
                </View>
                <View
                  style={[
                    styles.metricStatusPill,
                    totalPending > 0 ? styles.pillAmber : styles.pillNeutral,
                  ]}
                >
                  <Text
                    style={[
                      styles.metricStatusPillText,
                      totalPending > 0 ? styles.pillTextAmber : styles.pillTextNeutral,
                    ]}
                  >
                    {totalPending > 0 ? 'Queued' : 'Empty'}
                  </Text>
                </View>
              </View>
              <Text style={styles.metricValue}>{totalPending}</Text>
              <Text style={styles.metricLabel}>{t('syncCenter.waiting')}</Text>
            </View>

            {/* Needs attention card */}
            <View
              style={[
                styles.metricCard,
                totalAttention > 0 && styles.metricCardAttention,
              ]}
            >
              <View style={styles.metricTopRow}>
                <View
                  style={[
                    styles.metricIconWrap,
                    totalAttention > 0 ? styles.metricIconRose : styles.metricIconMint,
                  ]}
                >
                  {totalAttention > 0 ? (
                    <AlertTriangle size={18} color="#E11D48" />
                  ) : (
                    <CheckCircle2 size={18} color="#07833F" />
                  )}
                </View>
                <View
                  style={[
                    styles.metricStatusPill,
                    totalAttention > 0 ? styles.pillRose : styles.pillMint,
                  ]}
                >
                  <Text
                    style={[
                      styles.metricStatusPillText,
                      totalAttention > 0 ? styles.pillTextRose : styles.pillTextMint,
                    ]}
                  >
                    {totalAttention > 0 ? 'Action Req' : '0 Errors'}
                  </Text>
                </View>
              </View>
              <Text
                style={[
                  styles.metricValue,
                  totalAttention > 0 && styles.metricValueRose,
                ]}
              >
                {totalAttention}
              </Text>
              <Text style={styles.metricLabel}>{t('syncCenter.attention')}</Text>
            </View>
          </View>
        </MotionView>

        {/* Primary Sync Action Button */}
        <MotionView delay={90} duration={260} translateY={8}>
          <PressableMotion
            scaleOnPress={0.98}
            onPress={() => void syncNow()}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel={busy ? t('syncCenter.syncing') : t('syncCenter.syncNow')}
            style={[styles.syncButton, busy && styles.syncButtonDisabled]}
          >
            <Animated.View
              style={[
                styles.syncButtonIconWrapper,
                busy && { transform: [{ rotate: spinInterpolate }] },
              ]}
            >
              <RotateCw size={20} color="#FFFFFF" />
            </Animated.View>
            <Text style={styles.syncButtonText}>
              {busy ? t('syncCenter.syncing') : t('syncCenter.syncNow')}
            </Text>
          </PressableMotion>
        </MotionView>

        {/* Feedback / Notification Banner */}
        {message ? (
          <MotionView delay={20} duration={200} translateY={-4}>
            <View
              style={[
                styles.feedbackBanner,
                message.type === 'success' && styles.feedbackSuccess,
                message.type === 'warning' && styles.feedbackWarning,
                message.type === 'error' && styles.feedbackError,
                message.type === 'info' && styles.feedbackInfo,
              ]}
            >
              <View style={styles.feedbackIconWrap}>
                {message.type === 'success' ? (
                  <CheckCircle2 size={18} color="#07833F" />
                ) : message.type === 'error' ? (
                  <AlertCircle size={18} color="#E11D48" />
                ) : message.type === 'warning' ? (
                  <AlertTriangle size={18} color="#D97706" />
                ) : (
                  <Sparkles size={18} color="#2563EB" />
                )}
              </View>
              <Text
                style={[
                  styles.feedbackText,
                  message.type === 'success' && styles.feedbackTextSuccess,
                  message.type === 'warning' && styles.feedbackTextWarning,
                  message.type === 'error' && styles.feedbackTextError,
                  message.type === 'info' && styles.feedbackTextInfo,
                ]}
              >
                {message.text}
              </Text>
            </View>
          </MotionView>
        ) : null}

        {/* Recent Sync Activity Section Header */}
        <MotionView delay={120} duration={260} translateY={8}>
          <View style={styles.sectionHeaderRow}>
            <View style={styles.sectionTitleWithIcon}>
              <Database size={18} color="#07152F" />
              <Text style={styles.sectionTitle}>{t('syncCenter.transactions')}</Text>
            </View>
            <View
              style={[
                styles.sectionBadge,
                items.length > 0 ? styles.sectionBadgeActive : styles.sectionBadgeClear,
              ]}
            >
              <Text
                style={[
                  styles.sectionBadgeText,
                  items.length > 0 ? styles.sectionBadgeTextActive : styles.sectionBadgeTextClear,
                ]}
              >
                {items.length > 0
                  ? `${items.length} ${items.length === 1 ? 'item' : 'items'}`
                  : 'All Synced'}
              </Text>
            </View>
          </View>
        </MotionView>

        {/* Transactions List or Empty State */}
        <MotionView delay={150} duration={280} translateY={8}>
          {items.length === 0 ? (
            <View style={styles.emptyStateCard}>
              <View style={styles.emptyStateIconOuter}>
                <View style={styles.emptyStateIconInner}>
                  <CheckCircle2 size={32} color="#07833F" />
                </View>
              </View>
              <Text style={styles.emptyStateTitle}>{t('syncCenter.allClear')}</Text>
              <Text style={styles.emptyStateBody}>
                {t('syncCenter.allClearDesc', {
                  defaultValue:
                    'All offline records and operations on this phone have been safely updated with the cloud server.',
                })}
              </Text>
              <View style={styles.emptyStateTag}>
                <Wifi size={13} color="#07833F" />
                <Text style={styles.emptyStateTagText}>
                  {t('syncCenter.liveReady', { defaultValue: 'Cloud Sync Engine Active' })}
                </Text>
              </View>
            </View>
          ) : (
            <View style={styles.itemsListContainer}>
              {items.map((item, idx) => (
                <TransactionCard
                  key={item.id}
                  item={item}
                  locale={locale}
                  isRetrying={retryingId === item.id || busy}
                  onRetry={() => void retry(item)}
                  delay={idx * 40}
                />
              ))}
            </View>
          )}
        </MotionView>
      </View>
    </Screen>
  );
}

/**
 * Helper to get styled icon and color config for each outbox operation
 */
function getOperationMeta(operation: OutboxOperation) {
  switch (operation) {
    case 'PRODUCTION_CREATE':
      return {
        icon: Factory,
        color: '#07833F',
        bgColor: '#E8F8F0',
      };
    case 'MATERIAL_PURCHASE_CREATE':
      return {
        icon: Package,
        color: '#2563EB',
        bgColor: '#EFF6FF',
      };
    case 'SALE_CREATE':
      return {
        icon: TrendingUp,
        color: '#4F46E5',
        bgColor: '#EEF2FF',
      };
    case 'EXPENSE_CREATE':
      return {
        icon: Receipt,
        color: '#D97706',
        bgColor: '#FEF3C7',
      };
    case 'CUSTOMER_PAYMENT_CREATE':
      return {
        icon: UserCheck,
        color: '#0D9488',
        bgColor: '#CCFBF1',
      };
    case 'VENDOR_PAYMENT_CREATE':
      return {
        icon: Users,
        color: '#7C3AED',
        bgColor: '#F5F3FF',
      };
    case 'LABOUR_WORK_CREATE':
      return {
        icon: HardHat,
        color: '#EA580C',
        bgColor: '#FFF7ED',
      };
    case 'LABOUR_PAYMENT_CREATE':
      return {
        icon: Banknote,
        color: '#E11D48',
        bgColor: '#FFE4E6',
      };
    case 'MATERIAL_ADJUSTMENT_CREATE':
      return {
        icon: SlidersHorizontal,
        color: '#475569',
        bgColor: '#F1F5F9',
      };
    default:
      return {
        icon: Database,
        color: '#07833F',
        bgColor: '#E8F8F0',
      };
  }
}

/**
 * Individual Transaction Outbox Card
 */
function TransactionCard({
  item,
  locale,
  isRetrying,
  onRetry,
  delay = 0,
}: {
  item: OutboxQueueItem;
  locale: SupportedLocale;
  isRetrying: boolean;
  onRetry: () => void;
  delay?: number;
}) {
  const { t } = useTranslation();
  const meta = getOperationMeta(item.operation);
  const IconComponent = meta.icon;
  const isNeedsAttention = item.status === 'NEEDS_ATTENTION';

  return (
    <MotionView delay={delay} duration={240} translateY={6}>
      <View style={[styles.card, isNeedsAttention && styles.cardDangerBorder]}>
        {/* Card Header Row */}
        <View style={styles.cardHeaderRow}>
          <View style={[styles.opIconTile, { backgroundColor: meta.bgColor }]}>
            <IconComponent size={20} color={meta.color} />
          </View>

          <View style={styles.opTextCol}>
            <Text style={styles.opTitle} numberOfLines={1}>
              {t(`syncCenter.operations.${item.operation}`, { defaultValue: item.operation })}
            </Text>
            <View style={styles.opMetaRow}>
              <Clock size={12} color="#64748B" />
              <Text style={styles.opTimeText}>{formatDateTime(item.createdAt, locale)}</Text>
            </View>
          </View>

          <StatusBadge status={item.status} />
        </View>

        {/* Plant Bound & Retry Count Info */}
        <View style={styles.cardMetaRow}>
          {item.plantId ? (
            <View style={styles.plantBadge}>
              <Factory size={11} color="#475569" />
              <Text style={styles.plantBadgeText}>{t('syncCenter.plantBound')}</Text>
            </View>
          ) : null}

          {item.retryCount > 0 ? (
            <View style={styles.retryBadge}>
              <RotateCw size={11} color="#D97706" />
              <Text style={styles.retryBadgeText}>
                {t('syncCenter.retryCount', { count: item.retryCount })}
              </Text>
            </View>
          ) : null}
        </View>

        {/* Error message container if present */}
        {item.lastErrorMessage ? (
          <View style={styles.errorContainer}>
            <AlertCircle size={15} color="#E11D48" style={{ marginTop: 2 }} />
            <Text style={styles.errorText}>{item.lastErrorMessage}</Text>
          </View>
        ) : null}

        {/* Retry Button if Needs Attention */}
        {isNeedsAttention ? (
          <PressableMotion
            scaleOnPress={0.98}
            style={[styles.retryButton, isRetrying && styles.retryButtonDisabled]}
            onPress={onRetry}
            disabled={isRetrying}
            accessibilityRole="button"
            accessibilityLabel={t('syncCenter.retryUnchanged')}
          >
            <RotateCw size={16} color="#07833F" />
            <Text style={styles.retryButtonText}>
              {isRetrying
                ? t('syncCenter.syncing', { defaultValue: 'Retrying…' })
                : t('syncCenter.retryUnchanged', { defaultValue: 'Retry unchanged transaction' })}
            </Text>
          </PressableMotion>
        ) : null}
      </View>
    </MotionView>
  );
}

/**
 * Status Badge Component
 */
function StatusBadge({ status }: { status: OutboxStatus }) {
  const { t } = useTranslation();

  const getStatusStyles = () => {
    switch (status) {
      case 'SYNCED':
        return {
          bg: '#E8F8F0',
          text: '#07833F',
          border: '#A7F3D0',
          dot: '#07833F',
        };
      case 'SYNCING':
        return {
          bg: '#EFF6FF',
          text: '#2563EB',
          border: '#BFDBFE',
          dot: '#2563EB',
        };
      case 'NEEDS_ATTENTION':
        return {
          bg: '#FFE4E6',
          text: '#E11D48',
          border: '#FECDD3',
          dot: '#E11D48',
        };
      case 'PENDING':
      default:
        return {
          bg: '#FEF3C7',
          text: '#D97706',
          border: '#FDE68A',
          dot: '#D97706',
        };
    }
  };

  const s = getStatusStyles();

  return (
    <View style={[styles.statusBadge, { backgroundColor: s.bg, borderColor: s.border }]}>
      <View style={[styles.statusDot, { backgroundColor: s.dot }]} />
      <Text style={[styles.statusBadgeText, { color: s.text }]}>
        {t(`syncCenter.status.${status}`, { defaultValue: status })}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screenSafeArea: {
    backgroundColor: '#C8EAD9',
  },
  screenContent: {
    padding: 0,
    backgroundColor: '#F8F9FA',
    flexGrow: 1,
    gap: 0,
    paddingBottom: 60,
  },
  bodyContainer: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 24,
    flexGrow: 1,
  },

  // Security card
  securityCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.06)',
    padding: 16,
    marginBottom: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.03,
    shadowRadius: 10,
    elevation: 2,
  },
  securityHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  securityIconTile: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#E8F8F0',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  securityTextCol: {
    flex: 1,
  },
  securityTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
    flexWrap: 'wrap',
    gap: 6,
  },
  securityTitle: {
    color: '#07152F',
    fontSize: 16,
    fontWeight: '700',
  },
  encryptionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  encryptionBadgeText: {
    color: '#07833F',
    fontSize: 11,
    fontWeight: '700',
  },
  securityBody: {
    color: '#64748B',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '400',
  },

  // Metrics Row
  metricsRow: {
    flexDirection: 'row',
    gap: 14,
    marginBottom: 18,
  },
  metricCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.06)',
    padding: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.03,
    shadowRadius: 10,
    elevation: 2,
  },
  metricCardAttention: {
    borderColor: '#FECDD3',
    backgroundColor: '#FFF5F5',
  },
  metricTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  metricIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricIconAmber: {
    backgroundColor: '#FEF3C7',
  },
  metricIconRose: {
    backgroundColor: '#FFE4E6',
  },
  metricIconMint: {
    backgroundColor: '#E8F8F0',
  },
  metricStatusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  pillAmber: {
    backgroundColor: '#FEF3C7',
  },
  pillRose: {
    backgroundColor: '#FFE4E6',
  },
  pillMint: {
    backgroundColor: '#ECFDF5',
  },
  pillNeutral: {
    backgroundColor: '#F1F5F9',
  },
  metricStatusPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  pillTextAmber: {
    color: '#D97706',
  },
  pillTextRose: {
    color: '#E11D48',
  },
  pillTextMint: {
    color: '#07833F',
  },
  pillTextNeutral: {
    color: '#64748B',
  },
  metricValue: {
    color: '#07152F',
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginBottom: 2,
  },
  metricValueRose: {
    color: '#E11D48',
  },
  metricLabel: {
    color: '#64748B',
    fontSize: 13,
    fontWeight: '600',
  },

  // Primary Sync Button
  syncButton: {
    backgroundColor: '#07833F',
    height: 56,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginBottom: 16,
    shadowColor: '#07833F',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 3,
  },
  syncButtonDisabled: {
    opacity: 0.7,
  },
  syncButtonIconWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  syncButtonText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: 0.2,
  },

  // Feedback Banner
  feedbackBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 14,
    marginBottom: 16,
    borderWidth: 1,
  },
  feedbackSuccess: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  feedbackWarning: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  feedbackError: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECDD3',
  },
  feedbackInfo: {
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
  },
  feedbackIconWrap: {
    marginRight: 10,
  },
  feedbackText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 19,
  },
  feedbackTextSuccess: {
    color: '#065F46',
  },
  feedbackTextWarning: {
    color: '#92400E',
  },
  feedbackTextError: {
    color: '#991B1B',
  },
  feedbackTextInfo: {
    color: '#1E40AF',
  },

  // Section Header
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    marginBottom: 14,
  },
  sectionTitleWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    color: '#07152F',
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  sectionBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  sectionBadgeActive: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  sectionBadgeClear: {
    backgroundColor: '#F1F5F9',
  },
  sectionBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  sectionBadgeTextActive: {
    color: '#07833F',
  },
  sectionBadgeTextClear: {
    color: '#64748B',
  },

  // Empty State Card
  emptyStateCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.05)',
    paddingVertical: 36,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.03,
    shadowRadius: 12,
    elevation: 2,
    marginBottom: 20,
  },
  emptyStateIconOuter: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    borderWidth: 4,
    borderColor: '#F0FDF4',
  },
  emptyStateIconInner: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#07833F',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 1,
  },
  emptyStateTitle: {
    color: '#07152F',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 6,
    textAlign: 'center',
  },
  emptyStateBody: {
    color: '#64748B',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 280,
    marginBottom: 16,
  },
  emptyStateTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDF4',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    gap: 6,
    borderWidth: 1,
    borderColor: '#DCFCE7',
  },
  emptyStateTagText: {
    color: '#07833F',
    fontSize: 12,
    fontWeight: '600',
  },

  // Items List
  itemsListContainer: {
    gap: 12,
    marginBottom: 20,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.06)',
    padding: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.03,
    shadowRadius: 10,
    elevation: 2,
  },
  cardDangerBorder: {
    borderColor: '#FECDD3',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  opIconTile: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  opTextCol: {
    flex: 1,
    marginRight: 8,
  },
  opTitle: {
    color: '#07152F',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 3,
  },
  opMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  opTimeText: {
    color: '#64748B',
    fontSize: 12.5,
    fontWeight: '500',
  },

  // Status Badge
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    gap: 5,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },

  // Card Meta Row
  cardMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(100, 116, 139, 0.08)',
  },
  plantBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    gap: 4,
  },
  plantBadgeText: {
    color: '#475569',
    fontSize: 11.5,
    fontWeight: '600',
  },
  retryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    gap: 4,
  },
  retryBadgeText: {
    color: '#92400E',
    fontSize: 11.5,
    fontWeight: '600',
  },

  // Error Container
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FFF1F2',
    borderWidth: 1,
    borderColor: '#FECDD3',
    borderRadius: 12,
    padding: 10,
    marginTop: 10,
    gap: 8,
  },
  errorText: {
    flex: 1,
    color: '#9F1239',
    fontSize: 12.5,
    lineHeight: 17,
    fontWeight: '500',
  },

  // Retry button for Needs Attention
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 12,
    height: 44,
    gap: 8,
    marginTop: 12,
  },
  retryButtonDisabled: {
    opacity: 0.6,
  },
  retryButtonText: {
    color: '#07833F',
    fontSize: 14,
    fontWeight: '700',
  },
});
