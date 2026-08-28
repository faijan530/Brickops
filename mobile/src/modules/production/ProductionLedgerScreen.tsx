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
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  Layers,
  MessageSquare,
  PackagePlus,
  Plus,
  Search,
  ShieldAlert,
  ShoppingBag,
  SlidersHorizontal,
  TrendingDown,
  TrendingUp,
  Truck,
  User,
  X,
} from 'lucide-react-native';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { MotionView, PressableMotion } from '@/design-system/motion';
import { ProductionHeaderIllustration } from '@/design-system/components/BrickIcons';
import { useAppStore } from '@/core/state/app-store';
import { formatDate, formatNumber } from '@/core/i18n';
import { productionApi } from './api';

type FilterType = 'ALL' | 'PRODUCTION_IN' | 'DAMAGE_OUT' | 'SALE_OUT' | 'ADJUSTMENT';

/**
 * Sanitizes backend raw boilerplate / UUID strings from notes
 * e.g. "Sale completed e559776d-acb2-416c-9345-e81cce3ffddb" -> "" (or meaningful user notes)
 */
function cleanLedgerNote(rawNotes?: string | null): string | null {
  if (!rawNotes) return null;
  const raw = rawNotes.trim();
  if (!raw) return null;

  const cleaned = raw
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '')
    .replace(/\b[a-f0-9]{24,}\b/gi, '')
    .replace(/\b(?:sale|production|purchase|adjustment|payment|transaction|reference|internal|database|db)\s+id:?\s*/gi, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([,.:;])/g, '$1')
    .trim();

  if (!cleaned) return null;
  if (/^(sale completed|production completed|adjustment completed|damage recorded)$/i.test(cleaned)) {
    return null;
  }
  return cleaned;
}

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

  // Calculate top KPI totals and counts per category
  const stats = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;
    let prodCount = 0;
    let damageCount = 0;
    let saleCount = 0;
    let adjCount = 0;

    rawEntries.forEach((item: any) => {
      const q = Math.abs(Number(item.quantity) || 0);
      const type = item.ledgerType;
      if (type === 'PRODUCTION_IN' || type === 'ADJUSTMENT_IN' || type === 'TRANSFER_IN') {
        totalIn += q;
      } else {
        totalOut += q;
      }

      if (type === 'PRODUCTION_IN') prodCount += 1;
      else if (type === 'DAMAGE_OUT') damageCount += 1;
      else if (type === 'SALE_OUT') saleCount += 1;
      else if (type === 'ADJUSTMENT_IN' || type === 'ADJUSTMENT_OUT') adjCount += 1;
    });

    return {
      totalIn,
      totalOut,
      netMovement: totalIn - totalOut,
      count: rawEntries.length,
      prodCount,
      damageCount,
      saleCount,
      adjCount,
    };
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
        const refType = item.referenceType?.toLowerCase() ?? '';
        if (
          !brickName.includes(qLower) &&
          !sizeLabel.includes(qLower) &&
          !notes.includes(qLower) &&
          !user.includes(qLower) &&
          !refType.includes(qLower)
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
          badgeBg: '#ECFDF5',
          badgeBorder: '#A7F3D0',
          badgeColor: '#047857',
          iconBg: '#DCFCE7',
          iconColor: '#059669',
          qtyColor: '#047857',
          sign: '+',
          icon: <PackagePlus size={20} color="#059669" strokeWidth={2.3} />,
        };
      case 'DAMAGE_OUT':
        return {
          label: t('production.damageOut', { defaultValue: 'Damage / Breakage' }),
          isPositive: false,
          badgeBg: '#FFF1F2',
          badgeBorder: '#FECDD3',
          badgeColor: '#BE123C',
          iconBg: '#FFE4E6',
          iconColor: '#E11D48',
          qtyColor: '#E11D48',
          sign: '-',
          icon: <ShieldAlert size={20} color="#E11D48" strokeWidth={2.3} />,
        };
      case 'SALE_OUT':
        return {
          label: t('production.saleOut', { defaultValue: 'Sale Dispatch' }),
          isPositive: false,
          badgeBg: '#EFF6FF',
          badgeBorder: '#BFDBFE',
          badgeColor: '#1D4ED8',
          iconBg: '#DBEAFE',
          iconColor: '#2563EB',
          qtyColor: '#1D4ED8',
          sign: '-',
          icon: <ShoppingBag size={20} color="#2563EB" strokeWidth={2.3} />,
        };
      case 'ADJUSTMENT_IN':
        return {
          label: t('production.adjustmentIn', { defaultValue: 'Adjustment (+)' }),
          isPositive: true,
          badgeBg: '#FAF5FF',
          badgeBorder: '#E9D5FF',
          badgeColor: '#6D28D9',
          iconBg: '#F3E8FF',
          iconColor: '#7C3AED',
          qtyColor: '#6D28D9',
          sign: '+',
          icon: <SlidersHorizontal size={20} color="#7C3AED" strokeWidth={2.3} />,
        };
      case 'ADJUSTMENT_OUT':
        return {
          label: t('production.adjustmentOut', { defaultValue: 'Adjustment (-)' }),
          isPositive: false,
          badgeBg: '#FFFBEB',
          badgeBorder: '#FDE68A',
          badgeColor: '#B45309',
          iconBg: '#FEF3C7',
          iconColor: '#D97706',
          qtyColor: '#B45309',
          sign: '-',
          icon: <SlidersHorizontal size={20} color="#D97706" strokeWidth={2.3} />,
        };
      default:
        return {
          label: type.replace(/_/g, ' '),
          isPositive: !type.includes('OUT'),
          badgeBg: '#F8FAFC',
          badgeBorder: '#E2E8F0',
          badgeColor: '#475569',
          iconBg: '#F1F5F9',
          iconColor: '#64748B',
          qtyColor: type.includes('OUT') ? '#DC2626' : '#047857',
          sign: type.includes('OUT') ? '-' : '+',
          icon: <Layers size={20} color="#64748B" strokeWidth={2.3} />,
        };
    }
  };

  const filterTabs: { id: FilterType; label: string; count: number }[] = [
    { id: 'ALL', label: t('common.all', { defaultValue: 'All' }), count: stats.count },
    {
      id: 'PRODUCTION_IN',
      label: t('production.productionIn', { defaultValue: 'Production' }),
      count: stats.prodCount,
    },
    {
      id: 'DAMAGE_OUT',
      label: t('production.damage', { defaultValue: 'Damage' }),
      count: stats.damageCount,
    },
    {
      id: 'SALE_OUT',
      label: t('sales.title', { defaultValue: 'Sales' }),
      count: stats.saleCount,
    },
    {
      id: 'ADJUSTMENT',
      label: t('inventory.adjustment', { defaultValue: 'Adjustments' }),
      count: stats.adjCount,
    },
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
        {/* 2. Top Summary & KPI Card */}
        <MotionView delay={30} duration={260} translateY={6}>
          <View style={s.summaryCard}>
            {/* KPI Metric Tiles */}
            <View style={s.kpiGridRow}>
              {/* Total In Tile */}
              <View style={[s.kpiTile, s.kpiTileIn]}>
                <View style={s.kpiHeaderRow}>
                  <View style={[s.kpiIconBadge, { backgroundColor: '#DCFCE7' }]}>
                    <TrendingUp size={14} color="#059669" strokeWidth={2.5} />
                  </View>
                  <Text style={s.kpiLabel}>
                    {t('production.totalProduced', { defaultValue: 'Total Added' })}
                  </Text>
                </View>
                <Text style={[s.kpiValue, s.kpiValueIn]}>
                  +{formatNumber(stats.totalIn, locale)}
                  <Text style={s.kpiUnit}> pcs</Text>
                </Text>
              </View>

              {/* Total Out Tile */}
              <View style={[s.kpiTile, s.kpiTileOut]}>
                <View style={s.kpiHeaderRow}>
                  <View style={[s.kpiIconBadge, { backgroundColor: '#FFE4E6' }]}>
                    <TrendingDown size={14} color="#E11D48" strokeWidth={2.5} />
                  </View>
                  <Text style={s.kpiLabel}>
                    {t('production.totalDeducted', { defaultValue: 'Total Out' })}
                  </Text>
                </View>
                <Text style={[s.kpiValue, s.kpiValueOut]}>
                  -{formatNumber(stats.totalOut, locale)}
                  <Text style={s.kpiUnit}> pcs</Text>
                </Text>
              </View>
            </View>

            {/* Quick Actions Row */}
            <View style={s.quickActionsRow}>
              <PressableMotion
                scaleOnPress={0.98}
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
                scaleOnPress={0.98}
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

        {/* 3. Search & Horizontal Filter Bar */}
        <View style={s.filterSection}>
          {/* Search Box with Clear Button */}
          <View style={s.searchContainer}>
            <Search size={18} color="#94A3B8" strokeWidth={2} style={s.searchIcon} />
            <TextInput
              style={s.searchInput}
              placeholder={t('common.search', { defaultValue: 'Search brick, notes, user…' })}
              placeholderTextColor="#94A3B8"
              value={search}
              onChangeText={setSearch}
            />
            {search.length > 0 ? (
              <Pressable
                onPress={() => setSearch('')}
                hitSlop={8}
                style={s.searchClearBtn}
                accessibilityLabel="Clear search"
              >
                <X size={16} color="#64748B" strokeWidth={2.2} />
              </Pressable>
            ) : null}
          </View>

          {/* Clean Modern Scrolling Filter Pills */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={s.filterScrollContent}
            style={s.filterScrollView}
          >
            {filterTabs.map((tab) => {
              const isSelected = activeFilter === tab.id;
              return (
                <Pressable
                  key={tab.id}
                  onPress={() => setActiveFilter(tab.id)}
                  style={[s.filterPill, isSelected && s.filterPillSelected]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={`${tab.label}, ${tab.count} records`}
                >
                  <Text style={[s.filterPillText, isSelected && s.filterPillTextSelected]}>
                    {tab.label}
                  </Text>
                  <View style={[s.filterPillCountBadge, isSelected && s.filterPillCountBadgeSelected]}>
                    <Text
                      style={[
                        s.filterPillCountText,
                        isSelected && s.filterPillCountTextSelected,
                      ]}
                    >
                      {tab.count}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* 4. Section Header Row */}
        <View style={s.sectionHeaderRow}>
          <View style={s.sectionHeaderLeft}>
            <Text style={s.sectionTitle}>
              {t('production.ledgerHistory', { defaultValue: 'Stock Movement Ledger' })}
            </Text>
          </View>
          {ledgerQuery.isFetching ? (
            <ActivityIndicator size="small" color="#0B8F52" />
          ) : (
            <View style={s.countBadgeWrap}>
              <Text style={s.countBadgeText}>
                {filteredEntries.length} {filteredEntries.length === 1 ? 'record' : 'records'}
              </Text>
            </View>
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
            <AlertTriangle size={28} color="#DC2626" strokeWidth={2.2} />
            <Text style={s.errorText}>
              {t('common.errorLoading', { defaultValue: 'Could not load ledger entries.' })}
            </Text>
            <Pressable style={s.retryBtn} onPress={() => void ledgerQuery.refetch()}>
              <Text style={s.retryBtnText}>{t('common.retry', { defaultValue: 'Retry' })}</Text>
            </Pressable>
          </View>
        ) : filteredEntries.length === 0 ? (
          <MotionView delay={40} duration={240} translateY={6}>
            <View style={s.emptyCard}>
              <View style={s.emptyIconTile}>
                <Layers size={32} color="#0B8F52" strokeWidth={2.2} />
              </View>
              <Text style={s.emptyTitle}>
                {search || activeFilter !== 'ALL'
                  ? t('common.noMatchingResults', { defaultValue: 'No matching ledger records' })
                  : t('production.noLedger', { defaultValue: 'No ledger movements recorded yet' })}
              </Text>
              <Text style={s.emptySubtitle}>
                {search || activeFilter !== 'ALL'
                  ? 'Try adjusting your search query or selecting another movement filter above.'
                  : 'Production batches, sales dispatches, and damaged brick entries will appear here automatically.'}
              </Text>
              {search || activeFilter !== 'ALL' ? (
                <Pressable
                  style={s.clearFiltersBtn}
                  onPress={() => {
                    setSearch('');
                    setActiveFilter('ALL');
                  }}
                >
                  <Text style={s.clearFiltersBtnText}>Reset filters</Text>
                </Pressable>
              ) : (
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
              )}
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
            const cleanedNote = cleanLedgerNote(item.notes);

            return (
              <MotionView
                key={item.id ?? idx}
                delay={20 + Math.min(idx * 15, 180)}
                duration={220}
                translateY={6}
              >
                <View style={s.card}>
                  {/* Top Card Row: Visual Icon + Brick Name + Movement Tag + Quantity */}
                  <View style={s.cardTopRow}>
                    <View style={[s.cardIconTile, { backgroundColor: details.iconBg }]}>
                      {details.icon}
                    </View>

                    <View style={s.cardTitleCol}>
                      <Text style={s.cardBrickName} numberOfLines={1}>
                        {brickName}
                        <Text style={s.cardBrickSizeDim}>{sizeLabel}</Text>
                      </Text>

                      <View
                        style={[
                          s.typeBadge,
                          {
                            backgroundColor: details.badgeBg,
                            borderColor: details.badgeBorder,
                          },
                        ]}
                      >
                        <Text style={[s.typeBadgeText, { color: details.badgeColor }]}>
                          {details.label}
                        </Text>
                      </View>
                    </View>

                    {/* Quantity Pill */}
                    <View
                      style={[
                        s.qtyPill,
                        {
                          backgroundColor: details.badgeBg,
                          borderColor: details.badgeBorder,
                        },
                      ]}
                    >
                      <Text style={[s.qtyPillText, { color: details.qtyColor }]}>
                        {details.sign}
                        {formatNumber(qtyNum, locale)}
                      </Text>
                    </View>
                  </View>

                  {/* Stock Progression Surface */}
                  {Number.isFinite(balanceAfter) ? (
                    <View style={s.balanceProgressSurface}>
                      <View style={s.balanceProgressLeft}>
                        <Text style={s.balanceProgressLabel}>
                          {t('production.balance', { defaultValue: 'Stock balance' })}:
                        </Text>
                      </View>

                      <View style={s.balanceProgressRight}>
                        {Number.isFinite(balanceBefore) ? (
                          <Text style={s.balanceBeforeValue}>
                            {formatNumber(balanceBefore, locale)} →{' '}
                          </Text>
                        ) : null}
                        <Text style={s.balanceHighlight}>
                          {formatNumber(balanceAfter, locale)} pcs
                        </Text>
                      </View>
                    </View>
                  ) : null}

                  {/* Metadata Row: Date, User */}
                  <View style={s.cardFooterRow}>
                    <View style={s.footerItem}>
                      <Calendar size={13} color="#0B8F52" strokeWidth={2.2} />
                      <Text style={s.footerDateText}>
                        {item.createdAt ? formatDate(item.createdAt, locale) : 'Recent'}
                      </Text>
                    </View>

                    {item.createdByUser?.fullName ? (
                      <>
                        <View style={s.footerDividerDot} />
                        <View style={s.footerItem}>
                          <User size={13} color="#64748B" strokeWidth={2.2} />
                          <Text style={s.footerUserText} numberOfLines={1}>
                            {item.createdByUser.fullName}
                          </Text>
                        </View>
                      </>
                    ) : null}
                  </View>

                  {/* Clean User Notes Callout */}
                  {cleanedNote ? (
                    <View style={s.notesContainer}>
                      <MessageSquare size={13} color="#64748B" strokeWidth={2.2} style={s.notesIcon} />
                      <Text style={s.notesText} numberOfLines={3}>
                        {cleanedNote}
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
    backgroundColor: '#F8F9FA',
    flexGrow: 1,
    gap: 0,
    paddingBottom: 96,
  },
  bodyContainer: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 32,
    flexGrow: 1,
  },

  /* 2. Top Summary KPI Card */
  summaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    padding: 16,
    marginBottom: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  kpiGridRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  kpiTile: {
    flex: 1,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderWidth: 1,
  },
  kpiTileIn: {
    backgroundColor: '#F0FDF4',
    borderColor: '#DCFCE7',
  },
  kpiTileOut: {
    backgroundColor: '#FFF1F2',
    borderColor: '#FFE4E6',
  },
  kpiHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  kpiIconBadge: {
    width: 22,
    height: 22,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  kpiValue: {
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  kpiValueIn: {
    color: '#059669',
  },
  kpiValueOut: {
    color: '#E11D48',
  },
  kpiUnit: {
    fontSize: 12,
    fontWeight: '500',
    color: '#64748B',
  },
  quickActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  newProductionBtn: {
    flex: 1.25,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#078A45',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    shadowColor: '#078A45',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.16,
    shadowRadius: 4,
    elevation: 2,
  },
  newProductionBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  recordDamageBtn: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#FFF1F2',
    borderWidth: 1,
    borderColor: '#FECDD3',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  recordDamageBtnText: {
    color: '#E11D48',
    fontSize: 13.5,
    fontWeight: '700',
  },

  /* 3. Search & Filters */
  filterSection: {
    marginBottom: 16,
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
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    backgroundColor: '#FFFFFF',
    paddingLeft: 42,
    paddingRight: 40,
    fontSize: 14,
    color: '#0F172A',
    fontWeight: '500',
  },
  searchClearBtn: {
    position: 'absolute',
    right: 12,
    zIndex: 2,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterScrollView: {
    marginHorizontal: -4,
  },
  filterScrollContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#ECEEF2',
  },
  filterPillSelected: {
    backgroundColor: '#0D8A58',
    borderColor: '#0D8A58',
    shadowColor: '#0D8A58',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },
  filterPillText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  filterPillTextSelected: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  filterPillCountBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 10,
  },
  filterPillCountBadgeSelected: {
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  filterPillCountText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  filterPillCountTextSelected: {
    color: '#FFFFFF',
  },

  /* 4. Section Header */
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  countBadgeWrap: {
    backgroundColor: '#E8F8F0',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 8,
  },
  countBadgeText: {
    fontSize: 12,
    color: '#0B8F52',
    fontWeight: '700',
  },

  /* 5. Cards */
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    padding: 15,
    marginBottom: 10,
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
    width: 44,
    height: 44,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  cardTitleCol: {
    flex: 1,
    justifyContent: 'center',
  },
  cardBrickName: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#0F172A',
    letterSpacing: -0.2,
    marginBottom: 4,
  },
  cardBrickSizeDim: {
    fontSize: 13.5,
    fontWeight: '500',
    color: '#64748B',
  },
  typeBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  typeBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  qtyPill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 9,
    borderWidth: 1,
    marginLeft: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyPillText: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.3,
  },

  /* Balance Progression Surface */
  balanceProgressSurface: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    paddingHorizontal: 12,
    paddingVertical: 7,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  balanceProgressLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  balanceProgressLabel: {
    fontSize: 12.5,
    color: '#64748B',
    fontWeight: '500',
  },
  balanceProgressRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  balanceBeforeValue: {
    fontSize: 12.5,
    color: '#94A3B8',
    fontWeight: '500',
  },
  balanceHighlight: {
    color: '#0F172A',
    fontWeight: '800',
    fontSize: 13,
  },

  /* Card Footer */
  cardFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F8FAFC',
    gap: 8,
  },
  footerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  footerDateText: {
    fontSize: 12,
    color: '#0B8F52',
    fontWeight: '600',
  },
  footerUserText: {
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

  /* Notes */
  notesContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginTop: 8,
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#ECEEF2',
  },
  notesIcon: {
    marginTop: 2,
  },
  notesText: {
    flex: 1,
    fontSize: 12,
    color: '#475569',
    fontWeight: '500',
    lineHeight: 16,
  },

  /* Empty & Error */
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#ECEEF2',
    borderRadius: 20,
    padding: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  emptyIconTile: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: '#E8F8F0',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 4,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 16,
    paddingHorizontal: 12,
  },
  emptyCtaBtn: {
    backgroundColor: '#078A45',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  emptyCtaText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  clearFiltersBtn: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
  },
  clearFiltersBtnText: {
    color: '#0F172A',
    fontSize: 13,
    fontWeight: '700',
  },
  loadingContainer: {
    padding: 36,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 13.5,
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
    fontSize: 13.5,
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
});
