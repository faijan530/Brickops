import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { MotionView, PressableMotion } from '@/design-system/motion';
import {
  IconCheck,
  IconLowStockAlert,
  IconMaterialSilo,
  IconScaleAdjust,
  IconShieldAlert,
  IconTruckPurchase,
  InventoryHeaderIllustration,
} from '@/design-system/components/BrickIcons';
import { useAppStore } from '@/core/state/app-store';
import { DEFAULT_LOCALE, formatNumber, isSupportedLocale, type SupportedLocale } from '@/core/i18n';
import { inventoryApi, type Stock } from './api';

export function LowStockScreen() {
  const { t } = useTranslation();
  const activePlantId = useAppStore((s) => s.activePlantId);
  const rawLocale = useAppStore((s) => s.locale);
  const locale: SupportedLocale = isSupportedLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE;

  const lowStockQuery = useQuery({
    queryKey: ['inventory', 'low-stock', activePlantId],
    queryFn: () => inventoryApi.lowStock(activePlantId ?? undefined),
  });

  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await lowStockQuery.refetch();
    } finally {
      setRefreshing(false);
    }
  };

  const rawLowStock: Stock[] = useMemo(() => {
    return lowStockQuery.data ?? [];
  }, [lowStockQuery.data]);

  // Alert summary statistics
  const summary = useMemo(() => {
    let outOfStockCount = 0;
    let criticalCount = 0;
    let lowCount = 0;

    rawLowStock.forEach((item) => {
      const cur = Number(item.currentQuantity || 0);
      const th = Number(item.lowStockThreshold || 0);
      if (cur <= 0) {
        outOfStockCount++;
      } else if (th > 0 && cur <= th * 0.5) {
        criticalCount++;
      } else {
        lowCount++;
      }
    });

    return {
      total: rawLowStock.length,
      outOfStockCount,
      criticalCount,
      lowCount,
    };
  }, [rawLowStock]);

  const getItemSeverity = (currentQty: number, threshold: number) => {
    if (currentQty <= 0) {
      return {
        label: 'OUT OF STOCK',
        badgeBg: '#FEF2F2',
        badgeColor: '#991B1B',
        borderColor: '#FCA5A5',
        progressColor: '#DC2626',
      };
    }
    if (threshold > 0 && currentQty <= threshold * 0.5) {
      return {
        label: 'CRITICAL SHORTAGE',
        badgeBg: '#FFF1F2',
        badgeColor: '#BE123C',
        borderColor: '#FDA4AF',
        progressColor: '#E11D48',
      };
    }
    return {
      label: 'LOW STOCK',
      badgeBg: '#FFF7ED',
      badgeColor: '#C2410C',
      borderColor: '#FDBA74',
      progressColor: '#EA580C',
    };
  };

  return (
    <Screen scroll={false} style={styles.screenSafeArea} contentStyle={styles.screenContent}>
      {/* 1. Header */}
      <BrickScreenHeader
        title={t('inventory.lowStock', { defaultValue: 'Low stock alerts' })}
        subtitle={t('inventory.lowStockSubtitle', {
          defaultValue: 'Materials currently operating below safe minimum threshold',
        })}
        illustration={<InventoryHeaderIllustration width={108} height={96} />}
        showBack={true}
        onBack={() => router.back()}
      />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing || lowStockQuery.isRefetching}
            onRefresh={handleRefresh}
            colors={['#078A45']}
            tintColor="#078A45"
          />
        }
      >
        {/* Top Alert Banner */}
        {rawLowStock.length > 0 ? (
          <View style={styles.summaryBanner}>
            <View style={styles.summaryHeaderRow}>
              <IconLowStockAlert size={20} color="#DC2626" />
              <Text style={styles.summaryTitle}>
                {summary.total} {summary.total === 1 ? 'Material requires' : 'Materials require'} reorder
              </Text>
            </View>

            <View style={styles.summaryBadgesRow}>
              {summary.outOfStockCount > 0 ? (
                <View style={[styles.summaryPill, { backgroundColor: '#FEF2F2' }]}>
                  <Text style={[styles.summaryPillText, { color: '#991B1B' }]}>
                    {summary.outOfStockCount} Out of stock
                  </Text>
                </View>
              ) : null}

              {summary.criticalCount > 0 ? (
                <View style={[styles.summaryPill, { backgroundColor: '#FFF1F2' }]}>
                  <Text style={[styles.summaryPillText, { color: '#BE123C' }]}>
                    {summary.criticalCount} Critical
                  </Text>
                </View>
              ) : null}

              {summary.lowCount > 0 ? (
                <View style={[styles.summaryPill, { backgroundColor: '#FFF7ED' }]}>
                  <Text style={[styles.summaryPillText, { color: '#C2410C' }]}>
                    {summary.lowCount} Below threshold
                  </Text>
                </View>
              ) : null}
            </View>
          </View>
        ) : null}

        {/* Low Stock Items List */}
        {lowStockQuery.isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator color="#0D8A58" size="large" />
          </View>
        ) : rawLowStock.length > 0 ? (
          <View style={styles.cardsList}>
            {rawLowStock.map((item) => {
              const curQty = Number(item.currentQuantity || 0);
              const threshold = Number(item.lowStockThreshold || 0);
              const unit = item.unit?.code ?? item.material?.unit?.code ?? 'TON';
              const matName = item.material?.name ?? 'Raw Material';
              const severity = getItemSeverity(curQty, threshold);
              const shortageQty = Math.max(0, threshold - curQty);

              // Percentage for progress bar
              const percent = threshold > 0 ? Math.min(100, Math.max(0, (curQty / threshold) * 100)) : 0;

              return (
                <View key={item.id} style={[styles.stockCard, { borderColor: severity.borderColor }]}>
                  {/* Card Header */}
                  <View style={styles.cardHeader}>
                    <View style={styles.cardHeaderLeft}>
                      <View style={[styles.iconTile, { backgroundColor: severity.badgeBg }]}>
                        <IconMaterialSilo size={22} color={severity.badgeColor} />
                      </View>
                      <View>
                        <Text style={styles.materialName}>{matName}</Text>
                        <Text style={styles.unitText}>Unit: {unit}</Text>
                      </View>
                    </View>

                    <View style={[styles.severityBadge, { backgroundColor: severity.badgeBg }]}>
                      <Text style={[styles.severityText, { color: severity.badgeColor }]}>
                        {severity.label}
                      </Text>
                    </View>
                  </View>

                  {/* Stock Gauge Meter */}
                  <View style={styles.meterContainer}>
                    <View style={styles.meterTrack}>
                      <View
                        style={[
                          styles.meterFill,
                          {
                            width: `${percent}%`,
                            backgroundColor: severity.progressColor,
                          },
                        ]}
                      />
                    </View>
                    <View style={styles.meterLabelsRow}>
                      <Text style={styles.meterCurrentText}>
                        Current: {formatNumber(curQty, locale, 0)} {unit}
                      </Text>
                      <Text style={styles.meterThresholdText}>
                        Min Target: {formatNumber(threshold, locale, 0)} {unit}
                      </Text>
                    </View>
                  </View>

                  {/* Shortage Info Callout */}
                  <View style={styles.shortageBox}>
                    <Text style={styles.shortageLabel}>Estimated Deficit / Shortage</Text>
                    <Text style={styles.shortageValue}>
                      {formatNumber(shortageQty, locale, 0)} {unit} needed
                    </Text>
                  </View>

                  {/* Direct Action Buttons */}
                  <View style={styles.actionButtonsRow}>
                    <PressableMotion
                      scaleOnPress={0.97}
                      style={styles.btnPurchase}
                      onPress={() => router.push('/inventory/purchase')}
                    >
                      <IconTruckPurchase size={16} color="#FFFFFF" />
                      <Text style={styles.btnPurchaseText}>+ Record purchase</Text>
                    </PressableMotion>

                    <PressableMotion
                      scaleOnPress={0.97}
                      style={styles.btnAdjust}
                      onPress={() => router.push('/inventory/adjust')}
                    >
                      <IconScaleAdjust size={15} color="#334155" />
                      <Text style={styles.btnAdjustText}>Adjust stock</Text>
                    </PressableMotion>
                  </View>
                </View>
              );
            })}
          </View>
        ) : (
          /* Healthy All Good Empty State */
          <View style={styles.healthyContainer}>
            <View style={styles.healthyIconCircle}>
              <IconCheck size={36} color="#0D8A58" />
            </View>
            <Text style={styles.healthyTitle}>All materials healthy!</Text>
            <Text style={styles.healthySubtitle}>
              Every raw material stock in this plant is currently maintained above the safe minimum alert threshold.
            </Text>
          </View>
        )}
      </ScrollView>
    </Screen>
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
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 40,
    gap: 14,
  },

  /* Alert Summary Banner */
  summaryBanner: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#FCA5A5',
    padding: 16,
    gap: 10,
    shadowColor: '#DC2626',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  summaryHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  summaryTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#07152F',
  },
  summaryBadgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  summaryPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  summaryPillText: {
    fontSize: 12,
    fontWeight: '700',
  },

  /* Cards List */
  cardsList: {
    gap: 14,
  },
  stockCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1.2,
    padding: 16,
    gap: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  cardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  iconTile: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  materialName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#07152F',
  },
  unitText: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 1,
  },
  severityBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 6,
  },
  severityText: {
    fontSize: 11,
    fontWeight: '800',
  },

  /* Meter */
  meterContainer: {
    gap: 6,
  },
  meterTrack: {
    height: 7,
    backgroundColor: '#F1F5F9',
    borderRadius: 4,
    overflow: 'hidden',
  },
  meterFill: {
    height: '100%',
    borderRadius: 4,
  },
  meterLabelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  meterCurrentText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#07152F',
  },
  meterThresholdText: {
    fontSize: 12,
    color: '#64748B',
  },

  /* Shortage Box */
  shortageBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  shortageLabel: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  shortageValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#DC2626',
  },

  /* Action Buttons */
  actionButtonsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  btnPurchase: {
    flex: 1.2,
    backgroundColor: '#079447',
    height: 42,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  btnPurchaseText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  btnAdjust: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    height: 42,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  btnAdjustText: {
    color: '#334155',
    fontSize: 13,
    fontWeight: '600',
  },

  /* Loading & Healthy States */
  loadingContainer: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  healthyContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    padding: 36,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 10,
  },
  healthyIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#E8F8F0',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  healthyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#07152F',
  },
  healthySubtitle: {
    fontSize: 13.5,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 19,
    maxWidth: 280,
  },
});
