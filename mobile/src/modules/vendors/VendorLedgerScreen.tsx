import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Banknote,
  Calendar,
  Check,
  IndianRupee,
  Package,
  Receipt,
  RotateCcw,
  Scale,
  ShoppingBag,
  Wallet,
} from 'lucide-react-native';
import { useAppStore } from '@/core/state/app-store';
import { formatCurrencyINR, formatDate, type SupportedLocale } from '@/core/i18n';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import {
  ShimmerProvider,
  SkeletonBox,
} from '@/design-system/components/BrickSkeleton';
import { MotionView } from '@/design-system/motion';
import {
  IconOpenBook,
  PeopleHeaderIllustration,
} from '@/design-system/components/BrickIcons';
import { vendorsApi, type VendorLedger } from './api';

const PAGE_SIZE = 10;
type FilterTab = 'ALL' | 'PURCHASES' | 'PAYMENTS' | 'ADVANCE';

export function VendorLedgerScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const locale = (useAppStore((s) => s.locale) ?? 'en-IN') as SupportedLocale;

  const [activeTab, setActiveTab] = useState<FilterTab>('ALL');
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);

  const vendor = useQuery({
    queryKey: ['vendors', 'detail', id],
    queryFn: () => vendorsApi.get(id!),
    enabled: Boolean(id),
  });

  const sm = useQuery({
    queryKey: ['vendors', 'summary', id],
    queryFn: () => vendorsApi.summary(id!),
    enabled: Boolean(id),
  });

  const q = useQuery({
    queryKey: ['vendors', 'ledger', id],
    queryFn: () => vendorsApi.ledger(id!),
    enabled: Boolean(id),
  });

  const due = Number(sm.data?.currentOutstanding ?? 0);
  const advance = Number(sm.data?.availableAdvance ?? 0);
  const allRows = useMemo(() => q.data?.rows ?? [], [q.data?.rows]);

  // Filtered rows
  const filteredRows = useMemo(() => {
    return allRows.filter((r) => {
      if (activeTab === 'PURCHASES') {
        return r.entryType === 'MATERIAL_PURCHASE' || Number(r.debit) > 0;
      }
      if (activeTab === 'PAYMENTS') {
        return r.entryType === 'VENDOR_PAYMENT' || (Number(r.credit) > 0 && r.entryType !== 'ADVANCE_SETTLEMENT');
      }
      if (activeTab === 'ADVANCE') {
        return (
          r.entryType === 'ADVANCE_SETTLEMENT' ||
          r.entryType === 'PAYMENT_REVERSAL' ||
          r.entryType === 'OPENING_BALANCE'
        );
      }
      return true;
    });
  }, [allRows, activeTab]);

  // Sliced for infinite scrolling / lazy load
  const visibleRows = useMemo(() => {
    return filteredRows.slice(0, visibleCount);
  }, [filteredRows, visibleCount]);

  const hasMore = visibleCount < filteredRows.length;

  const handleTabChange = (tab: FilterTab) => {
    setActiveTab(tab);
    setVisibleCount(PAGE_SIZE);
  };

  const handleLoadMore = () => {
    if (hasMore && !loadingMore && !q.isLoading) {
      setLoadingMore(true);
      setTimeout(() => {
        setVisibleCount((prev) => Math.min(prev + PAGE_SIZE, filteredRows.length));
        setLoadingMore(false);
      }, 200);
    }
  };

  const getInitials = (name?: string) => {
    if (!name) return 'VN';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1 && parts[0]) return parts[0].slice(0, 2).toUpperCase();
    if (parts[0] && parts[1]) return ((parts[0][0] ?? '') + (parts[1][0] ?? '')).toUpperCase();
    return parts[0]?.slice(0, 2).toUpperCase() || 'VN';
  };

  const vendorName = vendor.data?.name || 'Vendor';
  const vendorMobile = vendor.data?.mobile;

  // Header above the list (Vendor Snapshot + Account Balance + Filter Tabs + Section Header)
  const renderHeader = () => (
    <View style={s.listHeaderContainer}>
      {/* 1. Account Balance Position Card */}
      <MotionView delay={30} duration={240} translateY={4}>
        <View style={s.vendorSnapshotCard}>
          <View style={s.snapshotTopRow}>
            <View style={s.vendorAvatarCircle}>
              <Text style={s.vendorAvatarText}>{getInitials(vendorName)}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.snapshotVendorName} numberOfLines={1}>
                {vendorName}
              </Text>
              <Text style={s.snapshotSub}>
                {vendorMobile ? `📱 +91 ${vendorMobile}` : 'Account Running Statement'}
              </Text>
            </View>
            <View
              style={[
                s.statusPill,
                due > 0 ? s.statusPillPayable : s.statusPillSettled,
              ]}
            >
              <Text
                style={[
                  s.statusPillText,
                  due > 0 ? s.statusPillTextPayable : s.statusPillTextSettled,
                ]}
              >
                {due > 0 ? 'PENDING PAYABLE' : 'CLEAR PAYABLE'}
              </Text>
            </View>
          </View>

          {/* Dual Metrics */}
          <View style={s.balanceMetricsRow}>
            <View style={s.metricItem}>
              <View style={s.metricIconRow}>
                <View style={s.payableIconBox}>
                  <IndianRupee size={12} color="#DC2626" strokeWidth={2.5} />
                </View>
                <Text style={s.metricLabel}>
                  {t('vendors.payable', { defaultValue: 'CURRENT PAYABLE' }).toUpperCase()}
                </Text>
              </View>
              <Text
                style={[
                  s.metricValue,
                  { color: due > 0 ? '#DC2626' : '#07152F' },
                ]}
              >
                {formatCurrencyINR(due, locale)}
              </Text>
            </View>

            <View style={s.metricDivider} />

            <View style={s.metricItem}>
              <View style={s.metricIconRow}>
                <View style={s.advanceIconBox}>
                  <Wallet size={12} color="#0D8A58" strokeWidth={2.5} />
                </View>
                <Text style={s.metricLabel}>
                  {t('vendors.advance', { defaultValue: 'ADVANCE BALANCE' }).toUpperCase()}
                </Text>
              </View>
              <Text
                style={[
                  s.metricValue,
                  { color: advance > 0 ? '#0D8A58' : '#64748B' },
                ]}
              >
                {formatCurrencyINR(advance, locale)}
              </Text>
            </View>
          </View>
        </View>
      </MotionView>

      {/* 2. Filter Carousel Tabs */}
      <View style={s.tabsWrapper}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={s.tabsScrollContent}
        >
          <Pressable
            style={[s.filterTab, activeTab === 'ALL' && s.filterTabActive]}
            onPress={() => handleTabChange('ALL')}
          >
            <Text style={[s.filterTabText, activeTab === 'ALL' && s.filterTabTextActive]}>
              All ({allRows.length})
            </Text>
          </Pressable>

          <Pressable
            style={[s.filterTab, activeTab === 'PURCHASES' && s.filterTabActive]}
            onPress={() => handleTabChange('PURCHASES')}
          >
            <Text style={[s.filterTabText, activeTab === 'PURCHASES' && s.filterTabTextActive]}>
              Purchases
            </Text>
          </Pressable>

          <Pressable
            style={[s.filterTab, activeTab === 'PAYMENTS' && s.filterTabActive]}
            onPress={() => handleTabChange('PAYMENTS')}
          >
            <Text style={[s.filterTabText, activeTab === 'PAYMENTS' && s.filterTabTextActive]}>
              Payments
            </Text>
          </Pressable>

          <Pressable
            style={[s.filterTab, activeTab === 'ADVANCE' && s.filterTabActive]}
            onPress={() => handleTabChange('ADVANCE')}
          >
            <Text style={[s.filterTabText, activeTab === 'ADVANCE' && s.filterTabTextActive]}>
              Settlements
            </Text>
          </Pressable>
        </ScrollView>
      </View>

      {/* 3. Section Header with Entry Count */}
      <View style={s.sectionHeaderRow}>
        <View style={s.sectionTitleGroup}>
          <Text style={s.sectionHeaderTitle}>Transaction History</Text>
          <Text style={s.showingCountSub}>
            Showing {visibleRows.length} of {filteredRows.length} {filteredRows.length === 1 ? 'entry' : 'entries'}
          </Text>
        </View>
        {hasMore && (
          <View style={s.pagedPill}>
            <Text style={s.pagedPillText}>10 per scroll</Text>
          </View>
        )}
      </View>
    </View>
  );

  // List Footer (Scroll Loading Indicator & End-of-List)
  const renderFooter = () => {
    if (q.isLoading) return null;

    if (loadingMore || hasMore) {
      return (
        <View style={s.loadingFooter}>
          <ActivityIndicator size="small" color="#0D8A58" />
          <Text style={s.loadingFooterText}>
            Loading more entries ({visibleRows.length}/{filteredRows.length})…
          </Text>
        </View>
      );
    }

    if (filteredRows.length > 0) {
      return (
        <View style={s.endOfListContainer}>
          <View style={s.endOfListCheckCircle}>
            <Check size={12} color="#0D8A58" strokeWidth={3} />
          </View>
          <Text style={s.endOfListText}>
            All {filteredRows.length} transactions loaded
          </Text>
        </View>
      );
    }

    return null;
  };

  // Empty state
  const renderEmpty = () => {
    if (q.isLoading) {
      return (
        <ShimmerProvider>
          <View style={s.skeletonStack}>
            <SkeletonBox width="100%" height={120} borderRadius={18} />
            <SkeletonBox width="100%" height={120} borderRadius={18} />
            <SkeletonBox width="100%" height={120} borderRadius={18} />
          </View>
        </ShimmerProvider>
      );
    }

    return (
      <View style={s.emptyBox}>
        <View style={s.emptyIconCircle}>
          <IconOpenBook size={32} color="#0D8A58" />
        </View>
        <Text style={s.emptyTitle}>No ledger transactions found</Text>
        <Text style={s.emptySub}>
          {activeTab !== 'ALL'
            ? 'No entries match the selected filter. Switch to "All" to view the full ledger.'
            : 'Purchases, vendor payments, and advance adjustments will automatically build the vendor ledger audit trail.'}
        </Text>
      </View>
    );
  };

  // Render Item
  const renderItem = ({ item: r, index: idx }: { item: VendorLedger; index: number }) => {
    const debit = Number(r.debit || 0);
    const credit = Number(r.credit || 0);
    const balance = Number(r.balanceAfter || 0);
    const badge = getEntryBadgeConfig(r.entryType);
    const BadgeIcon = badge.IconComp;

    return (
      <MotionView
        key={r.id || idx}
        delay={Math.min(idx * 20, 140)}
        duration={220}
        translateY={4}
      >
        <View style={s.ledgerCard}>
          {/* Top Row: Type Badge + Balance After */}
          <View style={s.ledgerTopRow}>
            <View style={[s.entryTypeBadge, { backgroundColor: badge.bg, borderColor: badge.border }]}>
              <BadgeIcon size={12} color={badge.color} strokeWidth={2.4} />
              <Text style={[s.entryTypeText, { color: badge.color }]}>
                {badge.label}
              </Text>
            </View>

            <View style={s.balanceAfterContainer}>
              <Text style={s.balanceAfterLabel}>Balance</Text>
              <Text style={s.balanceAfterValue}>
                {formatCurrencyINR(balance, locale)}
              </Text>
            </View>
          </View>

          {/* Middle Row: Debit / Credit Amounts & Date */}
          <View style={s.amountsRow}>
            {debit > 0 && (
              <View style={s.debitPill}>
                <Text style={s.debitText}>
                  + {formatCurrencyINR(debit, locale)} (Debit)
                </Text>
              </View>
            )}
            {credit > 0 && (
              <View style={s.creditPill}>
                <Text style={s.creditText}>
                  - {formatCurrencyINR(credit, locale)} (Credit)
                </Text>
              </View>
            )}

            <View style={s.dateRow}>
              <Calendar size={12} color="#64748B" strokeWidth={2} />
              <Text style={s.entryDateText}>
                {formatDate(r.createdAt, locale)}
              </Text>
            </View>
          </View>

          {/* Purchase Material Meta if available */}
          {r.purchaseMeta?.materialName ? (
            <View style={s.metaBox}>
              <View style={s.metaHeaderRow}>
                <View style={s.metaIconBox}>
                  <Package size={13} color="#0D8A58" strokeWidth={2.2} />
                </View>
                <Text style={s.metaBoxTitle} numberOfLines={1}>
                  {r.purchaseMeta.materialName}
                  {r.purchaseMeta.invoiceNumber
                    ? ` · Invoice #${r.purchaseMeta.invoiceNumber}`
                    : ''}
                </Text>
              </View>
              {(r.purchaseMeta.quantity !== undefined || r.purchaseMeta.rate !== undefined) ? (
                <View style={s.metaDetailsRow}>
                  <Text style={s.metaBoxSub}>
                    Qty: <Text style={s.metaBold}>{r.purchaseMeta.quantity ?? '-'}</Text>
                  </Text>
                  <Text style={s.metaDot}>•</Text>
                  <Text style={s.metaBoxSub}>
                    Rate: <Text style={s.metaBold}>₹{r.purchaseMeta.rate ?? '-'}</Text>
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}

          {/* Notes / Remarks */}
          {r.notes ? (
            <View style={s.notesRow}>
              <Text style={s.notesText}>📝 {r.notes}</Text>
            </View>
          ) : null}
        </View>
      </MotionView>
    );
  };

  return (
    <View style={s.outerContainer}>
      <Screen scroll={false} style={s.screenSafeArea} contentStyle={s.screenContent}>
        {/* Mint Brand Header */}
        <BrickScreenHeader
          title={t('vendors.ledger', { defaultValue: 'Vendor ledger' })}
          subtitle={vendor.data?.name ? `${vendor.data.name} · Running Statement` : 'Account statement & audit trail'}
          illustration={<PeopleHeaderIllustration width={120} height={96} />}
          showBack={true}
          onBack={() => router.back()}
          delay={0}
        />

        <FlatList
          style={s.flatListStyle}
          data={visibleRows}
          keyExtractor={(item, index) => item.id || String(index)}
          renderItem={renderItem}
          ListHeaderComponent={renderHeader}
          ListFooterComponent={renderFooter}
          ListEmptyComponent={renderEmpty}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.3}
          contentContainerStyle={s.listContent}
          showsVerticalScrollIndicator={false}
          initialNumToRender={PAGE_SIZE}
          maxToRenderPerBatch={PAGE_SIZE}
          windowSize={5}
        />
      </Screen>
    </View>
  );
}

// Entry Type Badge Config with icons and specific colors
function getEntryBadgeConfig(type: string) {
  switch (type) {
    case 'OPENING_BALANCE':
      return {
        label: 'OPENING BALANCE',
        bg: '#EFF6FF',
        border: '#BFDBFE',
        color: '#1D4ED8',
        IconComp: Scale,
      };
    case 'MATERIAL_PURCHASE':
      return {
        label: 'PURCHASE',
        bg: '#FEE2E2',
        border: '#FECACA',
        color: '#B91C1C',
        IconComp: ShoppingBag,
      };
    case 'VENDOR_PAYMENT':
      return {
        label: 'PAYMENT',
        bg: '#DCFCE7',
        border: '#86EFAC',
        color: '#15803D',
        IconComp: Banknote,
      };
    case 'ADVANCE_SETTLEMENT':
      return {
        label: 'ADVANCE SETTLEMENT',
        bg: '#FEF3C7',
        border: '#FDE68A',
        color: '#B45309',
        IconComp: Wallet,
      };
    case 'PAYMENT_REVERSAL':
      return {
        label: 'PAYMENT REVERSAL',
        bg: '#F3E8FF',
        border: '#E9D5FF',
        color: '#7E22CE',
        IconComp: RotateCcw,
      };
    default:
      return {
        label: type.replaceAll('_', ' '),
        bg: '#F1F5F9',
        border: '#E2E8F0',
        color: '#475569',
        IconComp: Receipt,
      };
  }
}

const s = StyleSheet.create({
  outerContainer: {
    flex: 1,
    backgroundColor: '#C8EAD9',
  },
  screenSafeArea: {
    backgroundColor: '#C8EAD9',
  },
  screenContent: {
    paddingHorizontal: 0,
    paddingTop: 0,
    paddingBottom: 0,
    backgroundColor: '#F8FAFC',
    flex: 1,
  },
  flatListStyle: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 48,
    gap: 12,
  },
  listHeaderContainer: {
    gap: 12,
    marginBottom: 4,
  },

  /* Vendor Snapshot Card */
  vendorSnapshotCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
    gap: 14,
  },
  snapshotTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  vendorAvatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#DCFCE7',
    borderWidth: 1,
    borderColor: '#86EFAC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  vendorAvatarText: {
    color: '#15803D',
    fontSize: 16,
    fontWeight: '900',
  },
  snapshotVendorName: {
    color: '#07152F',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: -0.2,
  },
  snapshotSub: {
    color: '#64748B',
    fontSize: 12,
    marginTop: 2,
    fontWeight: '600',
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusPillPayable: {
    backgroundColor: '#FEE2E2',
  },
  statusPillSettled: {
    backgroundColor: '#DCFCE7',
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  statusPillTextPayable: {
    color: '#DC2626',
  },
  statusPillTextSettled: {
    color: '#15803D',
  },

  /* Balance Metrics */
  balanceMetricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  metricItem: {
    flex: 1,
  },
  metricIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  payableIconBox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  advanceIconBox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.3,
  },
  metricValue: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  metricDivider: {
    width: 1,
    height: 34,
    backgroundColor: '#E2E8F0',
    marginHorizontal: 14,
  },

  /* Filter Tabs */
  tabsWrapper: {
    marginTop: 2,
  },
  tabsScrollContent: {
    flexDirection: 'row',
    gap: 8,
  },
  filterTab: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterTabActive: {
    backgroundColor: '#0D8A58',
    borderColor: '#0D8A58',
  },
  filterTabText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#64748B',
  },
  filterTabTextActive: {
    color: '#FFFFFF',
  },

  /* Section Header */
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
    paddingTop: 4,
  },
  sectionTitleGroup: {
    gap: 2,
  },
  sectionHeaderTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#07152F',
    letterSpacing: -0.2,
  },
  showingCountSub: {
    fontSize: 11.5,
    color: '#64748B',
    fontWeight: '600',
  },
  pagedPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    backgroundColor: '#E2E8F0',
    borderRadius: 8,
  },
  pagedPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },

  /* Ledger Card */
  ledgerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 15,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1.5,
    gap: 10,
  },
  ledgerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  entryTypeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    gap: 5,
  },
  entryTypeText: {
    fontSize: 10.5,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  balanceAfterContainer: {
    alignItems: 'flex-end',
  },
  balanceAfterLabel: {
    fontSize: 9.5,
    color: '#94A3B8',
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  balanceAfterValue: {
    fontSize: 15,
    fontWeight: '900',
    color: '#07152F',
    letterSpacing: -0.2,
  },
  amountsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  debitPill: {
    backgroundColor: '#EFF6FF',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  debitText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#2563EB',
  },
  creditPill: {
    backgroundColor: '#ECFDF5',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  creditText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#047857',
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  entryDateText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
  },

  /* Meta Box */
  metaBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    gap: 6,
  },
  metaHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaIconBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaBoxTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#07152F',
    flex: 1,
  },
  metaDetailsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 28,
  },
  metaBoxSub: {
    fontSize: 11.5,
    color: '#64748B',
    fontWeight: '500',
  },
  metaBold: {
    fontWeight: '800',
    color: '#334155',
  },
  metaDot: {
    fontSize: 11,
    color: '#CBD5E1',
  },

  /* Notes */
  notesRow: {
    paddingTop: 2,
  },
  notesText: {
    fontSize: 12,
    color: '#64748B',
    fontStyle: 'italic',
    fontWeight: '500',
  },

  /* Loading & End of List Footers */
  loadingFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
    gap: 8,
  },
  loadingFooterText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0D8A58',
  },
  endOfListContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
    gap: 8,
  },
  endOfListCheckCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#86EFAC',
  },
  endOfListText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#64748B',
  },

  /* Skeletons & Empty State */
  skeletonStack: {
    gap: 12,
  },
  emptyBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginTop: 8,
    gap: 8,
  },
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#07152F',
  },
  emptySub: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
  },
});
