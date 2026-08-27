import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { MotionView, PressableMotion } from '@/design-system/motion';
import {
  IconCalendarGreen,
  IconClipboardCheck,
  IconMaterialSilo,
  IconScaleAdjust,
  IconTruckPurchase,
  InventoryHeaderIllustration,
} from '@/design-system/components/BrickIcons';
import { useAppStore } from '@/core/state/app-store';
import { DEFAULT_LOCALE, formatDate, formatNumber, isSupportedLocale, type SupportedLocale } from '@/core/i18n';
import { inventoryApi, type MaterialLedgerEntry } from './api';

type MovementFilterType = 'ALL' | 'PURCHASE' | 'PRODUCTION' | 'ADJUSTMENT' | 'DAMAGE';

export function MaterialLedgerScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ materialId?: string }>();
  const activePlantId = useAppStore((s) => s.activePlantId);
  const rawLocale = useAppStore((s) => s.locale);
  const locale: SupportedLocale = isSupportedLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE;

  const [selectedMaterialId, setSelectedMaterialId] = useState<string>(
    params.materialId ?? 'ALL'
  );
  const [movementFilter, setMovementFilter] = useState<MovementFilterType>('ALL');
  const [search, setSearch] = useState('');

  // Fetch ledger entries
  const ledgerQuery = useQuery({
    queryKey: ['inventory', 'ledger', activePlantId],
    queryFn: () => inventoryApi.ledger(activePlantId ?? undefined),
  });

  const rawEntries: MaterialLedgerEntry[] = useMemo(() => {
    const data = ledgerQuery.data;
    if (Array.isArray(data)) return data;
    if (data && Array.isArray((data as any).items)) return (data as any).items;
    return [];
  }, [ledgerQuery.data]);

  // Extract all distinct materials from entries for the filter chips
  const distinctMaterials = useMemo(() => {
    const map = new Map<string, string>();
    rawEntries.forEach((e) => {
      if (e.materialId && e.material?.name) {
        map.set(e.materialId, e.material.name);
      }
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [rawEntries]);

  // Calculate top KPI statistics
  const stats = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;

    rawEntries.forEach((item) => {
      const q = Math.abs(Number(item.quantity) || 0);
      const type = item.ledgerType;
      if (
        type === 'PURCHASE_IN' ||
        type === 'ADJUSTMENT_IN' ||
        type === 'TRANSFER_IN' ||
        (type === 'ADJUSTMENT' && Number(item.quantity) > 0)
      ) {
        totalIn += q;
      } else {
        totalOut += q;
      }
    });

    return { totalIn, totalOut, count: rawEntries.length };
  }, [rawEntries]);

  // Filtered entries
  const filteredEntries = useMemo(() => {
    const qLower = search.trim().toLowerCase();

    return rawEntries.filter((item) => {
      // 1. Material Filter
      if (selectedMaterialId !== 'ALL' && item.materialId !== selectedMaterialId) {
        return false;
      }

      // 2. Movement Type Filter
      const t = item.ledgerType;
      if (movementFilter === 'PURCHASE' && t !== 'PURCHASE_IN') {
        return false;
      }
      if (movementFilter === 'PRODUCTION' && t !== 'PRODUCTION_CONSUMPTION') {
        return false;
      }
      if (movementFilter === 'DAMAGE' && t !== 'DAMAGE_SCRAP' && t !== 'DAMAGE_OUT') {
        return false;
      }
      if (
        movementFilter === 'ADJUSTMENT' &&
        t !== 'ADJUSTMENT_IN' &&
        t !== 'ADJUSTMENT_OUT' &&
        t !== 'ADJUSTMENT'
      ) {
        return false;
      }

      // 3. Search Filter
      if (qLower) {
        const mat = item.material?.name?.toLowerCase() ?? '';
        const notes = item.notes?.toLowerCase() ?? '';
        const ref = item.referenceId?.toLowerCase() ?? '';
        const user = item.createdByUser?.fullName?.toLowerCase() ?? '';
        if (
          !mat.includes(qLower) &&
          !notes.includes(qLower) &&
          !ref.includes(qLower) &&
          !user.includes(qLower)
        ) {
          return false;
        }
      }

      return true;
    });
  }, [rawEntries, selectedMaterialId, movementFilter, search]);

  const getLedgerVisuals = (type: string, qty: number) => {
    switch (type) {
      case 'PURCHASE_IN':
        return {
          label: 'Purchase Received',
          isPositive: true,
          badgeBg: '#E8F8F0',
          badgeColor: '#0D8A58',
          icon: <IconTruckPurchase size={20} color="#0D8A58" />,
        };
      case 'PRODUCTION_CONSUMPTION':
        return {
          label: 'Production Consumed',
          isPositive: false,
          badgeBg: '#EFF6FF',
          badgeColor: '#2563EB',
          icon: <IconMaterialSilo size={20} color="#2563EB" />,
        };
      case 'DAMAGE_SCRAP':
      case 'DAMAGE_OUT':
        return {
          label: 'Scrap / Wastage',
          isPositive: false,
          badgeBg: '#FEF2F2',
          badgeColor: '#DC2626',
          icon: <IconMaterialSilo size={20} color="#DC2626" />,
        };
      case 'ADJUSTMENT_IN':
        return {
          label: 'Stock Adjusted (+)',
          isPositive: true,
          badgeBg: '#FAF5FF',
          badgeColor: '#7C3AED',
          icon: <IconScaleAdjust size={20} color="#7C3AED" />,
        };
      case 'ADJUSTMENT_OUT':
        return {
          label: 'Stock Adjusted (-)',
          isPositive: false,
          badgeBg: '#FFF4EC',
          badgeColor: '#EA580C',
          icon: <IconScaleAdjust size={20} color="#EA580C" />,
        };
      default:
        return {
          label: type.replace('_', ' '),
          isPositive: qty >= 0,
          badgeBg: qty >= 0 ? '#E8F8F0' : '#FFF4EC',
          badgeColor: qty >= 0 ? '#0D8A58' : '#EA580C',
          icon: <IconClipboardCheck size={20} color="#64748B" />,
        };
    }
  };

  return (
    <Screen style={styles.screenSafeArea} contentStyle={styles.screenContent}>
      {/* 1. Header */}
      <BrickScreenHeader
        title={t('inventory.ledger', { defaultValue: 'Material ledger' })}
        subtitle={t('inventory.ledgerSubtitle', {
          defaultValue: 'Complete material movement and balance audit trail',
        })}
        illustration={<InventoryHeaderIllustration width={108} height={96} />}
        showBack={true}
        onBack={() => router.back()}
      />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* Top KPI Cards */}
        <View style={styles.kpiRow}>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>Total Inward</Text>
            <Text style={[styles.kpiValue, { color: '#0D8A58' }]}>
              +{formatNumber(stats.totalIn, locale, 0)} Units
            </Text>
          </View>

          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>Total Consumed / Out</Text>
            <Text style={[styles.kpiValue, { color: '#EA580C' }]}>
              -{formatNumber(stats.totalOut, locale, 0)} Units
            </Text>
          </View>
        </View>

        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <TextInput
            style={styles.searchInput}
            placeholder={t('inventory.searchLedger', {
              defaultValue: 'Search by material, invoice, reason...',
            })}
            placeholderTextColor="#94A3B8"
            value={search}
            onChangeText={setSearch}
          />
        </View>

        {/* Material Filter Horizontal Chips */}
        {distinctMaterials.length > 0 ? (
          <View style={styles.filterSection}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
              <PressableMotion
                scaleOnPress={0.96}
                style={[
                  styles.materialPill,
                  selectedMaterialId === 'ALL' && styles.materialPillActive,
                ]}
                onPress={() => setSelectedMaterialId('ALL')}
              >
                <Text
                  style={[
                    styles.materialPillText,
                    selectedMaterialId === 'ALL' && styles.materialPillTextActive,
                  ]}
                >
                  All Materials
                </Text>
              </PressableMotion>

              {distinctMaterials.map((mat) => (
                <PressableMotion
                  key={mat.id}
                  scaleOnPress={0.96}
                  style={[
                    styles.materialPill,
                    selectedMaterialId === mat.id && styles.materialPillActive,
                  ]}
                  onPress={() => setSelectedMaterialId(mat.id)}
                >
                  <Text
                    style={[
                      styles.materialPillText,
                      selectedMaterialId === mat.id && styles.materialPillTextActive,
                    ]}
                  >
                    {mat.name}
                  </Text>
                </PressableMotion>
              ))}
            </ScrollView>
          </View>
        ) : null}

        {/* Movement Type Filter Horizontal Chips */}
        <View style={styles.filterSection}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
            {(
              [
                { id: 'ALL', label: 'All Movements' },
                { id: 'PURCHASE', label: 'Purchases In' },
                { id: 'PRODUCTION', label: 'Production Consumed' },
                { id: 'ADJUSTMENT', label: 'Adjustments' },
                { id: 'DAMAGE', label: 'Scrap / Loss' },
              ] as { id: MovementFilterType; label: string }[]
            ).map((f) => (
              <PressableMotion
                key={f.id}
                scaleOnPress={0.96}
                style={[
                  styles.movementPill,
                  movementFilter === f.id && styles.movementPillActive,
                ]}
                onPress={() => setMovementFilter(f.id)}
              >
                <Text
                  style={[
                    styles.movementPillText,
                    movementFilter === f.id && styles.movementPillTextActive,
                  ]}
                >
                  {f.label}
                </Text>
              </PressableMotion>
            ))}
          </ScrollView>
        </View>

        {/* Ledger Entries List */}
        {ledgerQuery.isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator color="#0D8A58" size="large" />
          </View>
        ) : filteredEntries.length > 0 ? (
          <View style={styles.entriesList}>
            {filteredEntries.map((item) => {
              const qtyNum = Number(item.quantity || 0);
              const visuals = getLedgerVisuals(item.ledgerType, qtyNum);
              const matName = item.material?.name ?? 'Raw Material';
              const unit = item.material?.unit?.code ?? 'TON';
              const dateFormatted = item.createdAt
                ? formatDate(item.createdAt, locale)
                : 'Recent';

              return (
                <View key={item.id} style={styles.ledgerCard}>
                  {/* Top Row: Icon + Material & Type Badge */}
                  <View style={styles.cardHeader}>
                    <View style={styles.cardHeaderLeft}>
                      <View style={styles.iconTile}>{visuals.icon}</View>
                      <View>
                        <Text style={styles.materialName}>{matName}</Text>
                        <View
                          style={[
                            styles.typeBadge,
                            { backgroundColor: visuals.badgeBg },
                          ]}
                        >
                          <Text
                            style={[
                              styles.typeBadgeText,
                              { color: visuals.badgeColor },
                            ]}
                          >
                            {visuals.label}
                          </Text>
                        </View>
                      </View>
                    </View>

                    {/* Quantity Change */}
                    <View style={styles.qtyContainer}>
                      <Text
                        style={[
                          styles.qtyValue,
                          visuals.isPositive ? styles.qtyPositive : styles.qtyNegative,
                        ]}
                      >
                        {visuals.isPositive ? '+' : ''}
                        {formatNumber(qtyNum, locale, 0)} {unit}
                      </Text>
                    </View>
                  </View>

                  {/* Divider */}
                  <View style={styles.cardDivider} />

                  {/* Middle Row: Balance Progression & Notes */}
                  <View style={styles.cardMetaRow}>
                    <View style={styles.balanceCol}>
                      <Text style={styles.metaLabel}>Balance after</Text>
                      <Text style={styles.balanceValue}>
                        {formatNumber(Number(item.balanceAfter || 0), locale, 0)} {unit}
                      </Text>
                    </View>

                    {item.notes ? (
                      <View style={styles.notesCol}>
                        <Text style={styles.metaLabel}>Reason / Remarks</Text>
                        <Text style={styles.notesValue} numberOfLines={2}>
                          {item.notes}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  {/* Bottom Footer: Operator & Date */}
                  <View style={styles.cardFooter}>
                    <View style={styles.dateRow}>
                      <IconCalendarGreen size={13} color="#0D8A58" />
                      <Text style={styles.dateText}>{dateFormatted}</Text>
                    </View>

                    {item.createdByUser?.fullName ? (
                      <Text style={styles.operatorText}>
                        By: {item.createdByUser.fullName}
                      </Text>
                    ) : null}
                  </View>
                </View>
              );
            })}
          </View>
        ) : (
          <View style={styles.emptyContainer}>
            <IconClipboardCheck size={44} color="#94A3B8" />
            <Text style={styles.emptyTitle}>No ledger transactions found</Text>
            <Text style={styles.emptySubtitle}>
              {search || selectedMaterialId !== 'ALL' || movementFilter !== 'ALL'
                ? 'Try adjusting your filters or search term.'
                : 'Material movements will appear here automatically as purchases, production, and adjustments are logged.'}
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

  /* KPI Cards */
  kpiRow: {
    flexDirection: 'row',
    gap: 12,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    padding: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 5,
    elevation: 1,
  },
  kpiLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
    marginBottom: 4,
  },
  kpiValue: {
    fontSize: 18,
    fontWeight: '800',
  },

  /* Search */
  searchContainer: {
    width: '100%',
  },
  searchInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
  },

  /* Filters */
  filterSection: {
    marginHorizontal: -18,
    paddingHorizontal: 18,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    paddingRight: 18,
  },
  materialPill: {
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  materialPillActive: {
    backgroundColor: '#0D8A58',
    borderColor: '#0D8A58',
  },
  materialPillText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#64748B',
  },
  materialPillTextActive: {
    color: '#FFFFFF',
  },
  movementPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  movementPillActive: {
    backgroundColor: '#07152F',
    borderColor: '#07152F',
  },
  movementPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  movementPillTextActive: {
    color: '#FFFFFF',
  },

  /* Ledger Entries */
  entriesList: {
    gap: 12,
  },
  ledgerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    padding: 16,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 5,
    elevation: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  iconTile: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  materialName: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#07152F',
    marginBottom: 2,
  },
  typeBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 6,
  },
  typeBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  qtyContainer: {
    alignItems: 'flex-end',
  },
  qtyValue: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  qtyPositive: {
    color: '#0D8A58',
  },
  qtyNegative: {
    color: '#EA580C',
  },
  cardDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
  },
  cardMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 16,
  },
  balanceCol: {
    flex: 1,
  },
  notesCol: {
    flex: 1.5,
  },
  metaLabel: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '500',
    marginBottom: 2,
  },
  balanceValue: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  notesValue: {
    fontSize: 12.5,
    color: '#475569',
    lineHeight: 16,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 2,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  dateText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  operatorText: {
    fontSize: 11.5,
    color: '#94A3B8',
  },
  loadingContainer: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#07152F',
    marginTop: 6,
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
  },
});
