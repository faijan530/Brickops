import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  ClipboardList,
  Layers,
  MessageSquare,
  Plus,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  User,
} from 'lucide-react-native';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { MotionView, PressableMotion } from '@/design-system/motion';
import {
  ProductionHeaderIllustration,
} from '@/design-system/components/BrickIcons';
import { useAppStore } from '@/core/state/app-store';
import { formatDate, formatNumber } from '@/core/i18n';
import { productionApi } from './api';

type FilterType = 'ALL' | 'PRODUCTION_IN' | 'DAMAGE_OUT' | 'SALE_OUT' | 'ADJUSTMENT';

export function ProductionLedgerScreen() {
  const { t } = useTranslation();
  const activePlantId = useAppStore((s) => s.activePlantId);
  const locale = useAppStore((s) => s.locale) ?? 'en-IN';

  const [activeFilter, setActiveFilter] = useState<FilterType>('ALL');
  const [search, setSearch] = useState('');

  const ledgerQuery = useQuery({
    queryKey: ['production', 'ledger', activePlantId],
    queryFn: () => productionApi.ledger(activePlantId ?? undefined),
  });

  const rawEntries = useMemo(() => {
    const data = ledgerQuery.data;
    if (Array.isArray(data)) return data;
    if (data && Array.isArray((data as any).items)) return (data as any).items;
    return [];
  }, [ledgerQuery.data]);

  // Calculate top KPI totals
  const stats = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;

    rawEntries.forEach((item: any) => {
      const q = Math.abs(Number(item.quantity) || 0);
      const type = item.ledgerType;
      if (type === 'PRODUCTION_IN' || type === 'ADJUSTMENT_IN' || type === 'TRANSFER_IN') {
        totalIn += q;
      } else {
        totalOut += q;
      }
    });

    return { totalIn, totalOut, count: rawEntries.length };
  }, [rawEntries]);

  // Filtered and searched records
  const filteredEntries = useMemo(() => {
    const qLower = search.trim().toLowerCase();

    return rawEntries.filter((item: any) => {
      // Type filtering
      if (activeFilter === 'PRODUCTION_IN' && item.ledgerType !== 'PRODUCTION_IN') {
        return false;
      }
      if (activeFilter === 'DAMAGE_OUT' && item.ledgerType !== 'DAMAGE_OUT') {
        return false;
      }
      if (activeFilter === 'SALE_OUT' && item.ledgerType !== 'SALE_OUT') {
        return false;
      }
      if (
        activeFilter === 'ADJUSTMENT' &&
        item.ledgerType !== 'ADJUSTMENT_IN' &&
        item.ledgerType !== 'ADJUSTMENT_OUT'
      ) {
        return false;
      }

      // Search filtering
      if (qLower) {
        const brickName = item.brickSize?.name?.toLowerCase() ?? '';
        const sizeLabel = item.brickSize?.sizeLabel?.toLowerCase() ?? '';
        const notes = item.notes?.toLowerCase() ?? '';
        const user = item.createdByUser?.fullName?.toLowerCase() ?? '';
        if (
          !brickName.includes(qLower) &&
          !sizeLabel.includes(qLower) &&
          !notes.includes(qLower) &&
          !user.includes(qLower)
        ) {
          return false;
        }
      }

      return true;
    });
  }, [rawEntries, activeFilter, search]);

  const getLedgerTypeDetails = (type: string) => {
    switch (type) {
      case 'PRODUCTION_IN':
        return {
          label: t('production.productionIn', { defaultValue: 'Production In' }),
          isPositive: true,
          badgeBg: '#E6F7EE',
          badgeColor: '#0B8F52',
          pillBg: '#F0FDF4',
          pillColor: '#078A45',
          sign: '+',
          icon: <Layers size={22} color="#0B8F52" strokeWidth={2.2} />,
        };
      case 'DAMAGE_OUT':
        return {
          label: t('production.damageOut', { defaultValue: 'Damage Out' }),
          isPositive: false,
          badgeBg: '#FEE2E2',
          badgeColor: '#DC2626',
          pillBg: '#FEF2F2',
          pillColor: '#DC2626',
          sign: '-',
          icon: <ShieldAlert size={22} color="#DC2626" strokeWidth={2.2} />,
        };
      case 'SALE_OUT':
        return {
          label: t('production.saleOut', { defaultValue: 'Sale Dispatch' }),
          isPositive: false,
          badgeBg: '#E0F2FE',
          badgeColor: '#0284C7',
          pillBg: '#F0F9FF',
          pillColor: '#0284C7',
          sign: '-',
          icon: <ClipboardList size={22} color="#0284C7" strokeWidth={2.2} />,
        };
      case 'ADJUSTMENT_IN':
        return {
          label: t('production.adjustmentIn', { defaultValue: 'Stock Adjustment (+)' }),
          isPositive: true,
          badgeBg: '#EDE9FE',
          badgeColor: '#7C3AED',
          pillBg: '#F5F3FF',
          pillColor: '#7C3AED',
          sign: '+',
          icon: <Layers size={22} color="#7C3AED" strokeWidth={2.2} />,
        };
      case 'ADJUSTMENT_OUT':
        return {
          label: t('production.adjustmentOut', { defaultValue: 'Stock Adjustment (-)' }),
          isPositive: false,
          badgeBg: '#FEF3C7',
          badgeColor: '#D97706',
          pillBg: '#FFFBEB',
          pillColor: '#D97706',
          sign: '-',
          icon: <SlidersHorizontal size={22} color="#D97706" strokeWidth={2.2} />,
        };
      default:
        return {
          label: type.replace('_', ' '),
          isPositive: !type.includes('OUT'),
          badgeBg: '#F1F5F9',
          badgeColor: '#475569',
          pillBg: '#F8FAFC',
          pillColor: '#475569',
          sign: type.includes('OUT') ? '-' : '+',
          icon: <Layers size={22} color="#475569" strokeWidth={2.2} />,
        };
    }
  };

  const filterTabs: { id: FilterType; label: string }[] = [
    { id: 'ALL', label: t('common.all', { defaultValue: 'All' }) },
    { id: 'PRODUCTION_IN', label: t('production.production', { defaultValue: 'Production' }) },
    { id: 'DAMAGE_OUT', label: t('production.damage', { defaultValue: 'Damage' }) },
    { id: 'SALE_OUT', label: t('sales.title', { defaultValue: 'Sales' }) },
    { id: 'ADJUSTMENT', label: t('inventory.adjustment', { defaultValue: 'Adjustments' }) },
  ];

  return (
    <Screen style={s.screenSafeArea} contentStyle={s.screenContent}>
      {/* 1. Reusable Mint Screen Header */}
      <BrickScreenHeader
        title={t('production.ledger', { defaultValue: 'Production ledger' })}
        subtitle={t('production.ledgerDesc', {
          defaultValue: 'Track brick stock movements\nand live balances',
        })}
        illustration={<ProductionHeaderIllustration width={128} height={102} />}
        showBack={true}
        onBack={() => router.back()}
        delay={0}
      />

      <View style={s.bodyContainer}>
        {/* 2. Top Summary KPI Card */}
        <MotionView delay={30} duration={260} translateY={6}>
          <View style={s.summaryCard}>
            <View style={s.summaryStatsRow}>
              <View style={s.summaryStatCol}>
                <Text style={s.summaryStatLabel}>
                  {t('production.totalProduced', { defaultValue: 'Total Added' })}
                </Text>
                <View style={s.statValueRow}>
                  <ArrowUpRight size={16} color="#078A45" strokeWidth={2.5} />
                  <Text style={[s.summaryStatValue, s.statValuePositive]}>
                    {formatNumber(stats.totalIn, locale)}
                  </Text>
                </View>
              </View>

              <View style={s.summaryDivider} />

              <View style={s.summaryStatCol}>
                <Text style={s.summaryStatLabel}>
                  {t('production.totalDeducted', { defaultValue: 'Total Out' })}
                </Text>
                <View style={s.statValueRow}>
                  <ArrowDownRight size={16} color="#DC2626" strokeWidth={2.5} />
                  <Text style={[s.summaryStatValue, s.statValueNegative]}>
                    {formatNumber(stats.totalOut, locale)}
                  </Text>
                </View>
              </View>

              <View style={s.summaryDivider} />

              <View style={s.summaryStatCol}>
                <Text style={s.summaryStatLabel}>
                  {t('production.entries', { defaultValue: 'Entries' })}
                </Text>
                <Text style={s.summaryStatValue}>{stats.count}</Text>
              </View>
            </View>

            <View style={s.quickActionsRow}>
              <PressableMotion
                scaleOnPress={0.97}
                style={s.newProductionBtn}
                onPress={() => router.push('/production/new')}
                accessibilityRole="button"
                accessibilityLabel="Record production"
              >
                <Plus size={16} color="#FFFFFF" strokeWidth={2.5} />
                <Text style={s.newProductionBtnText}>
                  {t('production.recordProduction', { defaultValue: 'Record production' })}
                </Text>
              </PressableMotion>

              <PressableMotion
                scaleOnPress={0.97}
                style={s.recordDamageBtn}
                onPress={() => router.push('/production/damage')}
                accessibilityRole="button"
                accessibilityLabel="Record damage"
              >
                <ShieldAlert size={16} color="#DC2626" strokeWidth={2.2} />
                <Text style={s.recordDamageBtnText}>
                  {t('production.recordDamage', { defaultValue: 'Damage entry' })}
                </Text>
              </PressableMotion>
            </View>
          </View>
        </MotionView>

        {/* 3. Search & Filter Bar */}
        <View style={s.filterSection}>
          <View style={s.searchContainer}>
            <Search size={18} color="#94A3B8" strokeWidth={2} style={s.searchIcon} />
            <TextInput
              style={s.searchInput}
              placeholder={t('common.search', { defaultValue: 'Search brick, notes, user…' })}
              placeholderTextColor="#94A3B8"
              value={search}
              onChangeText={setSearch}
            />
          </View>

          <View style={s.filterContainer}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              showsVerticalScrollIndicator={false}
              overScrollMode="never"
              contentContainerStyle={s.filterScrollContent}
              style={s.filterScrollView}
            >
              {filterTabs.map((tab, index) => {
                const isSelected = activeFilter === tab.id;
                return (
                  <View key={tab.id} style={s.filterSegmentWrapper}>
                    {index > 0 && !isSelected && activeFilter !== filterTabs[index - 1]?.id && (
                      <View style={s.filterDivider} />
                    )}
                    <PressableMotion
                      onPress={() => setActiveFilter(tab.id)}
                      scaleOnPress={0.97}
                      style={[
                        s.filterSegment,
                        isSelected && s.filterSegmentSelected,
                      ]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      accessibilityLabel={tab.label}
                    >
                      <Text
                        style={isSelected ? s.filterTextSelected : s.filterText}
                        numberOfLines={1}
                      >
                        {tab.label}
                      </Text>
                    </PressableMotion>
                  </View>
                );
              })}
            </ScrollView>
          </View>
        </View>

        {/* 4. Section Title & Live Refresh */}
        <View style={s.sectionHeaderRow}>
          <Text style={s.sectionTitle}>
            {t('production.ledgerHistory', { defaultValue: 'Stock Movement Ledger' })}
          </Text>
          {ledgerQuery.isFetching ? (
            <ActivityIndicator size="small" color="#0B8F52" />
          ) : (
            <Text style={s.countBadge}>
              {filteredEntries.length} {filteredEntries.length === 1 ? 'record' : 'records'}
            </Text>
          )}
        </View>

        {/* 5. Loading / Error / Empty / List State */}
        {ledgerQuery.isLoading ? (
          <View style={s.loadingContainer}>
            <ActivityIndicator size="large" color="#0B8F52" />
            <Text style={s.loadingText}>
              {t('common.loading', { defaultValue: 'Loading stock transactions…' })}
            </Text>
          </View>
        ) : ledgerQuery.isError ? (
          <View style={s.errorCard}>
            <Text style={s.errorText}>
              {t('common.errorLoading', { defaultValue: 'Could not load ledger entries.' })}
            </Text>
            <Pressable
              style={s.retryBtn}
              onPress={() => void ledgerQuery.refetch()}
            >
              <Text style={s.retryBtnText}>
                {t('common.retry', { defaultValue: 'Retry' })}
              </Text>
            </Pressable>
          </View>
        ) : filteredEntries.length === 0 ? (
          <MotionView delay={40} duration={240} translateY={6}>
            <View style={s.emptyCard}>
              <View style={s.emptyIconTile}>
                <Layers size={36} color="#0B8F52" strokeWidth={2.2} />
              </View>
              <Text style={s.emptyTitle}>
                {search || activeFilter !== 'ALL'
                  ? t('common.noMatchingResults', { defaultValue: 'No matching ledger records' })
                  : t('production.noLedger', { defaultValue: 'No ledger movements recorded yet' })}
              </Text>
              <Text style={s.emptySubtitle}>
                {t('production.noLedgerDesc', {
                  defaultValue: 'Production batches, sales dispatches, and damaged brick entries will appear here automatically.',
                })}
              </Text>
              <PressableMotion
                scaleOnPress={0.97}
                style={s.emptyCtaBtn}
                onPress={() => router.push('/production/new')}
              >
                <Plus size={16} color="#FFFFFF" strokeWidth={2.5} />
                <Text style={s.emptyCtaText}>
                  {t('production.recordProduction', { defaultValue: 'Record production' })}
                </Text>
              </PressableMotion>
            </View>
          </MotionView>
        ) : (
          filteredEntries.map((item: any, idx: number) => {
            const details = getLedgerTypeDetails(item.ledgerType);
            const brickName = item.brickSize?.name ?? 'Standard Brick';
            const sizeLabel = item.brickSize?.sizeLabel ? ` (${item.brickSize.sizeLabel})` : '';
            const qtyNum = Math.abs(Number(item.quantity) || 0);
            const balanceBefore = Number(item.balanceBefore);
            const balanceAfter = Number(item.balanceAfter);

            return (
              <MotionView
                key={item.id ?? idx}
                delay={40 + Math.min(idx * 20, 200)}
                duration={220}
                translateY={6}
              >
                <View style={s.card}>
                  {/* Top Row: Icon + Title/Badge + Quantity Pill */}
                  <View style={s.cardTopRow}>
                    <View style={[s.cardIconTile, { backgroundColor: details.badgeBg }]}>
                      {details.icon}
                    </View>

                    <View style={s.cardTitleCol}>
                      <Text style={s.cardBrickName} numberOfLines={1}>
                        {brickName}
                        {sizeLabel}
                      </Text>
                      <View
                        style={[
                          s.typeBadge,
                          { backgroundColor: details.badgeBg },
                        ]}
                      >
                        <Text
                          style={[
                            s.typeBadgeText,
                            { color: details.badgeColor },
                          ]}
                          numberOfLines={1}
                        >
                          {details.label}
                        </Text>
                      </View>
                    </View>

                    <View style={[s.qtyPill, { backgroundColor: details.pillBg }]}>
                      <Text
                        style={[
                          s.qtyPillText,
                          { color: details.pillColor },
                        ]}
                      >
                        {details.sign}
                        {formatNumber(qtyNum, locale)}
                      </Text>
                    </View>
                  </View>

                  {/* Stock Progression Row (Before -> After) */}
                  {Number.isFinite(balanceAfter) ? (
                    <View style={s.balanceProgressSurface}>
                      <Text style={s.balanceProgressLabel}>
                        {t('production.balance', { defaultValue: 'Stock balance' })}:
                      </Text>
                      <Text style={s.balanceProgressValues}>
                        {Number.isFinite(balanceBefore)
                          ? `${formatNumber(balanceBefore, locale)} → `
                          : ''}
                        <Text style={s.balanceHighlight}>
                          {formatNumber(balanceAfter, locale)} pcs
                        </Text>
                      </Text>
                    </View>
                  ) : null}

                  {/* Footer Row: Date, User, Notes */}
                  <View style={s.cardFooterRow}>
                    <View style={s.footerItem}>
                      <Calendar size={13} color="#0B8F52" strokeWidth={2} />
                      <Text style={s.footerText}>
                        {item.createdAt ? formatDate(item.createdAt, locale) : 'Recent'}
                      </Text>
                    </View>

                    {item.createdByUser?.fullName ? (
                      <>
                        <View style={s.footerDividerDot} />
                        <View style={s.footerItem}>
                          <User size={13} color="#64748B" strokeWidth={2} />
                          <Text style={s.footerText} numberOfLines={1}>
                            {item.createdByUser.fullName}
                          </Text>
                        </View>
                      </>
                    ) : null}
                  </View>

                  {item.notes ? (
                    <View style={s.notesContainer}>
                      <MessageSquare size={13} color="#64748B" strokeWidth={2} style={s.notesIcon} />
                      <Text style={s.notesText} numberOfLines={2}>
                        {item.notes}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </MotionView>
            );
          })
        )}
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  screenSafeArea: {
    backgroundColor: '#C8EAD9',
  },
  screenContent: {
    padding: 0,
    backgroundColor: '#FFFFFF',
    flexGrow: 1,
    gap: 0,
    paddingBottom: 88,
  },
  bodyContainer: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 32,
    flexGrow: 1,
  },

  /* Summary Card */
  summaryCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 18,
    marginBottom: 20,
  },
  summaryStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    marginBottom: 16,
  },
  summaryStatCol: {
    alignItems: 'center',
    flex: 1,
  },
  summaryStatLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#64748B',
    marginBottom: 4,
  },
  statValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  summaryStatValue: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.3,
  },
  statValuePositive: {
    color: '#078A45',
  },
  statValueNegative: {
    color: '#DC2626',
  },
  summaryDivider: {
    width: 1,
    height: 32,
    backgroundColor: '#E2E8F0',
  },
  quickActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  newProductionBtn: {
    flex: 1.3,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#078A45',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  newProductionBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  recordDamageBtn: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  recordDamageBtnText: {
    color: '#DC2626',
    fontSize: 13.5,
    fontWeight: '700',
  },

  /* Search & Filter */
  filterSection: {
    marginBottom: 18,
    gap: 10,
  },
  searchContainer: {
    position: 'relative',
    justifyContent: 'center',
  },
  searchIcon: {
    position: 'absolute',
    left: 14,
    zIndex: 2,
  },
  searchInput: {
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    paddingLeft: 40,
    paddingRight: 16,
    fontSize: 14,
    color: '#0F172A',
  },
  filterContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 4,
    height: 46,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
    justifyContent: 'center',
  },
  filterScrollView: {
    flex: 1,
    height: '100%',
    borderRadius: 20,
    overflow: 'hidden',
  },
  filterScrollContent: {
    flexDirection: 'row',
    alignItems: 'center',
    height: '100%',
    paddingHorizontal: 2,
  },
  filterSegmentWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    height: '100%',
  },
  filterDivider: {
    width: 1,
    height: 16,
    backgroundColor: '#E2E8F0',
  },
  filterSegment: {
    height: '100%',
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  filterSegmentSelected: {
    backgroundColor: '#0D8A58',
    shadowColor: '#0D8A58',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
    elevation: 2,
  },
  filterText: {
    color: '#334155',
    fontSize: 13,
    fontWeight: '600',
  },
  filterTextSelected: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },

  /* Section Header */
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
  },
  countBadge: {
    fontSize: 12.5,
    color: '#64748B',
    fontWeight: '600',
  },

  /* Empty State */
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 22,
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  emptyIconTile: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: '#E6F7EE',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 6,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
    paddingHorizontal: 16,
  },
  emptyCtaBtn: {
    backgroundColor: '#078A45',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  emptyCtaText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },

  /* Loading & Error */
  loadingContainer: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '500',
  },
  errorCard: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    gap: 10,
  },
  errorText: {
    color: '#991B1B',
    fontSize: 14,
    fontWeight: '600',
  },
  retryBtn: {
    backgroundColor: '#DC2626',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },

  /* Card */
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    marginBottom: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cardIconTile: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  cardTitleCol: {
    flex: 1,
    justifyContent: 'center',
  },
  cardBrickName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 4,
  },
  typeBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 6,
  },
  typeBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  qtyPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    marginLeft: 8,
  },
  qtyPillText: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },

  /* Balance Progression */
  balanceProgressSurface: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  balanceProgressLabel: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '500',
  },
  balanceProgressValues: {
    fontSize: 13,
    color: '#475569',
    fontWeight: '600',
  },
  balanceHighlight: {
    color: '#0F172A',
    fontWeight: '800',
  },

  /* Card Footer */
  cardFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    gap: 8,
  },
  footerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  footerText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  footerDividerDot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: '#CBD5E1',
  },
  notesContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 5,
    marginTop: 8,
  },
  notesIcon: {
    marginTop: 2,
  },
  notesText: {
    flex: 1,
    fontSize: 12,
    color: '#64748B',
    fontStyle: 'italic',
  },
});
