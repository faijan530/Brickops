import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  Check,
  ClipboardList,
  Layers,
  MinusCircle,
  Scale,
  Search,
  Truck,
  User,
  X,
} from 'lucide-react-native';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { MotionView } from '@/design-system/motion';
import {
  IconClipboardCheck,
  InventoryHeaderIllustration,
} from '@/design-system/components/BrickIcons';
import { useAppStore } from '@/core/state/app-store';
import { DEFAULT_LOCALE, formatDate, formatNumber, isSupportedLocale, type SupportedLocale } from '@/core/i18n';
import { inventoryApi, type MaterialLedgerEntry } from './api';

type MovementFilterType = 'ALL' | 'PURCHASE' | 'PRODUCTION' | 'ADJUSTMENT' | 'DAMAGE';

const PAGE_SIZE = 10;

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
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const handleSearchChange = (text: string) => {
    setSearch(text);
    setVisibleCount(PAGE_SIZE);
  };

  const handleMaterialChange = (matId: string) => {
    setSelectedMaterialId(matId);
    setVisibleCount(PAGE_SIZE);
  };

  const handleMovementFilterChange = (filter: MovementFilterType) => {
    setMovementFilter(filter);
    setVisibleCount(PAGE_SIZE);
  };

  // Fetch ledger entries
  const ledgerQuery = useQuery({
    queryKey: ['inventory', 'ledger', activePlantId],
    queryFn: () => inventoryApi.ledger(activePlantId ?? undefined),
  });

  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await ledgerQuery.refetch();
    } finally {
      setRefreshing(false);
    }
  };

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

  // Virtualized sliced entries for infinite scroll
  const visibleEntries = useMemo(() => {
    return filteredEntries.slice(0, visibleCount);
  }, [filteredEntries, visibleCount]);

  const hasMore = visibleCount < filteredEntries.length;

  const handleLoadMore = () => {
    if (hasMore) {
      setVisibleCount((prev) => Math.min(prev + PAGE_SIZE, filteredEntries.length));
    }
  };

  const getLedgerVisuals = (type: string, qty: number) => {
    switch (type) {
      case 'PURCHASE_IN':
        return {
          label: 'Purchase Received',
          isPositive: true,
          badgeBg: '#DCFCE7',
          badgeColor: '#047857',
          badgeBorder: '#BBF7D0',
          icon: <Truck size={17} color="#047857" strokeWidth={2.2} />,
        };
      case 'PRODUCTION_CONSUMPTION':
        return {
          label: 'Production Consumed',
          isPositive: false,
          badgeBg: '#EFF6FF',
          badgeColor: '#1D4ED8',
          badgeBorder: '#BFDBFE',
          icon: <Layers size={17} color="#1D4ED8" strokeWidth={2.2} />,
        };
      case 'MATERIAL_SALE_OUT':
      case 'SALE_OUT':
        return {
          label: 'Direct Material Sale',
          isPositive: false,
          badgeBg: '#FFF7ED',
          badgeColor: '#C2410C',
          badgeBorder: '#FFEDD5',
          icon: <ArrowDownRight size={17} color="#C2410C" strokeWidth={2.2} />,
        };
      case 'TRANSFER_IN':
        return {
          label: 'Transfer Inward',
          isPositive: true,
          badgeBg: '#F0FDF4',
          badgeColor: '#047857',
          badgeBorder: '#BBF7D0',
          icon: <ArrowUpRight size={17} color="#047857" strokeWidth={2.2} />,
        };
      case 'TRANSFER_OUT':
        return {
          label: 'Transfer Outward',
          isPositive: false,
          badgeBg: '#FFF7ED',
          badgeColor: '#C2410C',
          badgeBorder: '#FFEDD5',
          icon: <ArrowDownRight size={17} color="#C2410C" strokeWidth={2.2} />,
        };
      case 'DAMAGE_SCRAP':
      case 'DAMAGE_OUT':
        return {
          label: 'Scrap / Wastage',
          isPositive: false,
          badgeBg: '#FEF2F2',
          badgeColor: '#B91C1C',
          badgeBorder: '#FECACA',
          icon: <MinusCircle size={17} color="#B91C1C" strokeWidth={2.2} />,
        };
      case 'ADJUSTMENT_IN':
        return {
          label: 'Stock Adjusted (+)',
          isPositive: true,
          badgeBg: '#F5F3FF',
          badgeColor: '#6D28D9',
          badgeBorder: '#DDD6FE',
          icon: <Scale size={17} color="#6D28D9" strokeWidth={2.2} />,
        };
      case 'ADJUSTMENT_OUT':
        return {
          label: 'Stock Adjusted (-)',
          isPositive: false,
          badgeBg: '#FFF7ED',
          badgeColor: '#C2410C',
          badgeBorder: '#FFEDD5',
          icon: <Scale size={17} color="#C2410C" strokeWidth={2.2} />,
        };
      default: {
        const isPos = qty >= 0 && !type.includes('OUT') && !type.includes('CONSUMPTION');
        return {
          label: type.replace(/_/g, ' '),
          isPositive: isPos,
          badgeBg: isPos ? '#DCFCE7' : '#FFF7ED',
          badgeColor: isPos ? '#047857' : '#C2410C',
          badgeBorder: isPos ? '#BBF7D0' : '#FFEDD5',
          icon: <ClipboardList size={17} color="#64748B" strokeWidth={2.2} />,
        };
      }
    }
  };

  const renderLedgerItem = ({ item, index }: { item: MaterialLedgerEntry; index: number }) => {
    const qtyNum = Number(item.quantity || 0);
    const visuals = getLedgerVisuals(item.ledgerType, qtyNum);
    const matName = item.material?.name ?? 'Raw Material';
    const unit = item.material?.unit?.code ?? 'TON';
    const dateFormatted = item.createdAt
      ? formatDate(item.createdAt, locale)
      : 'Recent';
    const qtyDisplay = Math.abs(qtyNum);

    return (
      <MotionView delay={Math.min(index * 20, 100)} duration={200} translateY={3}>
        <View style={styles.ledgerCard}>
          {/* Top Row: Icon + Material & Type Badge */}
          <View style={styles.cardHeader}>
            <View style={styles.cardHeaderLeft}>
              <View style={[styles.iconTile, { backgroundColor: visuals.badgeBg }]}>
                {visuals.icon}
              </View>
              <View style={styles.cardTitleCol}>
                <Text style={styles.materialName} numberOfLines={1}>
                  {matName}
                </Text>
                <View
                  style={[
                    styles.typeBadge,
                    {
                      backgroundColor: visuals.badgeBg,
                      borderColor: visuals.badgeBorder,
                    },
                  ]}
                >
                  <Text style={[styles.typeBadgeText, { color: visuals.badgeColor }]}>
                    {visuals.label}
                  </Text>
                </View>
              </View>
            </View>

            {/* Quantity Change Delta */}
            <View style={styles.qtyContainer}>
              <Text
                style={[
                  styles.qtyValue,
                  visuals.isPositive ? styles.qtyPositive : styles.qtyNegative,
                ]}
              >
                {visuals.isPositive ? '+' : '-'}
                {formatNumber(qtyDisplay, locale, 0)} {unit}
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
                <View style={styles.notesBubble}>
                  <Text style={styles.notesValue} numberOfLines={2}>
                    {item.notes}
                  </Text>
                </View>
              </View>
            ) : null}
          </View>

          {/* Bottom Footer: Operator & Date */}
          <View style={styles.cardFooter}>
            <View style={styles.dateRow}>
              <Calendar size={13} color="#0D8A58" strokeWidth={2.2} />
              <Text style={styles.dateText}>{dateFormatted}</Text>
            </View>

            {item.createdByUser?.fullName ? (
              <View style={styles.operatorRow}>
                <User size={12} color="#94A3B8" />
                <Text style={styles.operatorText} numberOfLines={1}>
                  {item.createdByUser.fullName}
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      </MotionView>
    );
  };

  const renderHeader = () => (
    <View style={styles.listHeaderContainer}>
      {/* Top KPI Summary Cards */}
      <View style={styles.kpiRow}>
        <View style={[styles.kpiCard, styles.kpiCardInward]}>
          <View style={styles.kpiHeaderRow}>
            <Text style={styles.kpiLabel}>Total Inward</Text>
            <View style={styles.kpiIconTileInward}>
              <ArrowUpRight size={14} color="#047857" strokeWidth={2.5} />
            </View>
          </View>
          <Text style={[styles.kpiValue, styles.kpiValueInward]}>
            +{formatNumber(stats.totalIn, locale, 0)}{' '}
            <Text style={styles.kpiUnit}>Units</Text>
          </Text>
        </View>

        <View style={[styles.kpiCard, styles.kpiCardOutward]}>
          <View style={styles.kpiHeaderRow}>
            <Text style={styles.kpiLabel}>Total Outward</Text>
            <View style={styles.kpiIconTileOutward}>
              <ArrowDownRight size={14} color="#C2410C" strokeWidth={2.5} />
            </View>
          </View>
          <Text style={[styles.kpiValue, styles.kpiValueOutward]}>
            -{formatNumber(stats.totalOut, locale, 0)}{' '}
            <Text style={styles.kpiUnit}>Units</Text>
          </Text>
        </View>
      </View>

      {/* Search Input Bar */}
      <View style={styles.searchWrapper}>
        <View style={styles.searchIconBox}>
          <Search size={16} color="#0D8A58" strokeWidth={2.2} />
        </View>
        <TextInput
          style={styles.searchInput}
          placeholder={t('inventory.searchLedger', {
            defaultValue: 'Search by material, reason, operator…',
          })}
          placeholderTextColor="#94A3B8"
          value={search}
          onChangeText={handleSearchChange}
          autoCapitalize="none"
        />
        {search.length > 0 ? (
          <Pressable
            style={styles.searchClearBtn}
            onPress={() => handleSearchChange('')}
            hitSlop={8}
          >
            <X size={15} color="#64748B" />
          </Pressable>
        ) : null}
      </View>

      {/* Material Filter Horizontal Carousel */}
      {distinctMaterials.length > 0 ? (
        <View style={styles.filterGroup}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.filterRow}
          >
            <Pressable
              style={[
                styles.filterPill,
                selectedMaterialId === 'ALL' && styles.filterPillActive,
              ]}
              onPress={() => handleMaterialChange('ALL')}
            >
              <Text
                style={[
                  styles.filterPillText,
                  selectedMaterialId === 'ALL' && styles.filterPillTextActive,
                ]}
              >
                All Materials
              </Text>
            </Pressable>

            {distinctMaterials.map((mat) => {
              const isActive = selectedMaterialId === mat.id;
              return (
                <Pressable
                  key={mat.id}
                  style={[styles.filterPill, isActive && styles.filterPillActive]}
                  onPress={() => handleMaterialChange(mat.id)}
                >
                  <Text
                    style={[
                      styles.filterPillText,
                      isActive && styles.filterPillTextActive,
                    ]}
                  >
                    {mat.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {/* Movement Type Filter Horizontal Carousel */}
      <View style={styles.filterGroup}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.filterRow}
        >
          {(
            [
              { id: 'ALL', label: 'All Movements' },
              { id: 'PURCHASE', label: 'Purchases In' },
              { id: 'PRODUCTION', label: 'Production Consumed' },
              { id: 'ADJUSTMENT', label: 'Adjustments' },
              { id: 'DAMAGE', label: 'Scrap / Loss' },
            ] as { id: MovementFilterType; label: string }[]
          ).map((f) => {
            const isActive = movementFilter === f.id;
            return (
              <Pressable
                key={f.id}
                style={[
                  styles.filterPill,
                  isActive && styles.filterPillActive,
                ]}
                onPress={() => handleMovementFilterChange(f.id)}
              >
                <Text
                  style={[
                    styles.filterPillText,
                    isActive && styles.filterPillTextActive,
                  ]}
                >
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Results Count Header */}
      <View style={styles.resultsCountRow}>
        <Text style={styles.resultsCountText}>
          Showing{' '}
          <Text style={styles.resultsCountBold}>{visibleEntries.length}</Text> of{' '}
          <Text style={styles.resultsCountBold}>{filteredEntries.length}</Text> movements
        </Text>
        {hasMore ? (
          <View style={styles.pagedBadge}>
            <Text style={styles.pagedBadgeText}>10 per page</Text>
          </View>
        ) : null}
      </View>
    </View>
  );

  const renderFooter = () => {
    if (ledgerQuery.isLoading) {
      return (
        <View style={styles.loadingFooter}>
          <ActivityIndicator color="#0D8A58" size="small" />
          <Text style={styles.loadingFooterText}>Loading ledger audit trail…</Text>
        </View>
      );
    }

    if (hasMore) {
      return (
        <View style={styles.loadMoreContainer}>
          <ActivityIndicator color="#0D8A58" size="small" />
          <Text style={styles.loadMoreText}>
            Loading more movements ({visibleEntries.length}/{filteredEntries.length})…
          </Text>
        </View>
      );
    }

    if (filteredEntries.length > 0) {
      return (
        <View style={styles.endOfListContainer}>
          <View style={styles.endOfListCheckCircle}>
            <Check size={12} color="#047857" strokeWidth={3} />
          </View>
          <Text style={styles.endOfListText}>
            All {filteredEntries.length} movements loaded
          </Text>
        </View>
      );
    }

    return null;
  };

  const renderEmpty = () => {
    if (ledgerQuery.isLoading) return null;
    return (
      <View style={styles.emptyCard}>
        <View style={styles.emptyIconCircle}>
          <IconClipboardCheck size={36} color="#0D8A58" />
        </View>
        <Text style={styles.emptyTitle}>No ledger transactions found</Text>
        <Text style={styles.emptySubtitle}>
          {search || selectedMaterialId !== 'ALL' || movementFilter !== 'ALL'
            ? 'Try clearing your search keyword or switching movement filters.'
            : 'Material movements will automatically populate as purchases, production consumption, and adjustments are logged.'}
        </Text>
      </View>
    );
  };

  return (
    <Screen scroll={false} style={styles.screenSafeArea} contentStyle={styles.screenContent}>
      {/* 1. Mint Brand Header */}
      <BrickScreenHeader
        title={t('inventory.ledger', { defaultValue: 'Material ledger' })}
        subtitle={t('inventory.ledgerSubtitle', {
          defaultValue: 'Complete material movement and balance audit trail',
        })}
        illustration={<InventoryHeaderIllustration width={108} height={96} />}
        showBack={true}
        onBack={() => router.back()}
        delay={0}
      />

      {/* 2. FlatList for Progressive Infinite Scroll */}
      <FlatList
        data={visibleEntries}
        keyExtractor={(item) => item.id}
        renderItem={renderLedgerItem}
        ListHeaderComponent={renderHeader}
        ListFooterComponent={renderFooter}
        ListEmptyComponent={renderEmpty}
        contentContainerStyle={styles.flatListContent}
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.3}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing || ledgerQuery.isRefetching}
            onRefresh={handleRefresh}
            colors={['#078A45']}
            tintColor="#078A45"
          />
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenSafeArea: {
    backgroundColor: '#C8EAD9',
  },
  screenContent: {
    padding: 0,
    backgroundColor: '#F8FAFC',
    flex: 1,
  },
  flatListContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 36,
  },
  listHeaderContainer: {
    gap: 10,
    marginBottom: 12,
  },

  /* KPI Cards */
  kpiRow: {
    flexDirection: 'row',
    gap: 10,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    paddingVertical: 12,
    paddingHorizontal: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  kpiCardInward: {
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
  },
  kpiCardOutward: {
    backgroundColor: '#FFF7ED',
    borderColor: '#FFEDD5',
  },
  kpiHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  kpiLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: -0.1,
  },
  kpiIconTileInward: {
    width: 22,
    height: 22,
    borderRadius: 6,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiIconTileOutward: {
    width: 22,
    height: 22,
    borderRadius: 6,
    backgroundColor: '#FFEDD5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiValue: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  kpiValueInward: {
    color: '#047857',
  },
  kpiValueOutward: {
    color: '#C2410C',
  },
  kpiUnit: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },

  /* Search */
  searchWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    height: 46,
    gap: 8,
  },
  searchIconBox: {
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: '#0F172A',
    paddingVertical: 0,
  },
  searchClearBtn: {
    padding: 4,
  },

  /* Filter Carousels */
  filterGroup: {
    marginHorizontal: -16,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 2,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
  },
  filterPillActive: {
    backgroundColor: '#0D8A58',
    borderColor: '#0D8A58',
    shadowColor: '#0D8A58',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 2,
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  filterPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },

  /* Results count bar */
  resultsCountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    marginTop: 2,
  },
  resultsCountText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  resultsCountBold: {
    fontWeight: '800',
    color: '#0F172A',
  },
  pagedBadge: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 6,
  },
  pagedBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#475569',
  },

  /* Ledger Entries */
  ledgerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: 14,
    marginBottom: 10,
    gap: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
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
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitleCol: {
    flex: 1,
    gap: 3,
  },
  materialName: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.1,
  },
  typeBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  typeBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.1,
  },
  qtyContainer: {
    alignItems: 'flex-end',
    marginLeft: 8,
  },
  qtyValue: {
    fontSize: 15.5,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  qtyPositive: {
    color: '#047857',
  },
  qtyNegative: {
    color: '#C2410C',
  },
  cardDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
  },
  cardMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  balanceCol: {
    minWidth: 100,
  },
  notesCol: {
    flex: 1,
  },
  metaLabel: {
    fontSize: 10.5,
    color: '#94A3B8',
    fontWeight: '600',
    marginBottom: 2,
    textTransform: 'uppercase',
    letterSpacing: 0.2,
  },
  balanceValue: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  notesBubble: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  notesValue: {
    fontSize: 11.5,
    color: '#475569',
    lineHeight: 15,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 2,
    borderTopWidth: 1,
    borderTopColor: '#F8FAFC',
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dateText: {
    fontSize: 11.5,
    color: '#047857',
    fontWeight: '700',
  },
  operatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  operatorText: {
    fontSize: 11.5,
    color: '#64748B',
    fontWeight: '500',
  },

  /* Footer & Loaders */
  loadingFooter: {
    paddingVertical: 24,
    alignItems: 'center',
    gap: 8,
  },
  loadingFooterText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  loadMoreContainer: {
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  loadMoreText: {
    fontSize: 12,
    color: '#047857',
    fontWeight: '700',
  },
  endOfListContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 18,
  },
  endOfListCheckCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  endOfListText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
  },

  /* Empty State */
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: 28,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 16,
  },
  emptyIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  emptySubtitle: {
    fontSize: 12.5,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
  },
});
