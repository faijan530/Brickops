import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Search } from 'lucide-react-native';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { BrickBottomNav } from '@/design-system/components/BrickBottomNav';
import {
  ShimmerProvider,
  SkeletonBox,
} from '@/design-system/components/BrickSkeleton';
import { MotionView, PressableMotion } from '@/design-system/motion';
import {
  IconChevronRight,
  IconHandRupeePayment,
  IconIndianRupee,
  IconPeopleCustomersOutline,
  IconPlus,
  IconShieldAlert,
  IconWallet,
  PeopleHeaderIllustration,
} from '@/design-system/components/BrickIcons';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { useAppStore } from '@/core/state/app-store';
import {
  readReadCache,
  writeReadCache,
  type CachedRead,
} from '@/core/storage/read-cache';
import {
  formatCurrencyINR,
  formatNumber,
  type SupportedLocale,
} from '@/core/i18n';
import { customersApi, type CustomerSync } from './api';

type CustomerFilterTab = 'ALL' | 'DUE' | 'ADVANCE' | 'SETTLED';

export function CustomerListScreen() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const user = useAuthAccessStore((s) => s.user);
  const mode = useAuthAccessStore((s) => s.mode);
  const canManageCustomers = user?.role.name === 'Owner' || user?.role.name === 'Manager';
  const locale = (useAppStore((s) => s.locale) ?? 'en-IN') as SupportedLocale;

  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<CustomerFilterTab>('ALL');
  const [refreshing, setRefreshing] = useState(false);
  const [cached, setCached] = useState<CachedRead<CustomerSync> | null>(null);

  const cacheKey = `customers:sync:${user?.tenantId ?? 'none'}:${user?.id ?? 'none'}`;

  // Query customers master and balance sync
  const query = useQuery({
    queryKey: ['customers', 'sync'],
    queryFn: customersApi.sync,
    enabled: mode === 'OPERATIONAL',
  });

  // Offline cache read/write
  useEffect(() => {
    if (user) {
      void readReadCache<CustomerSync>(cacheKey, user.tenantId, user.id).then(setCached);
    }
  }, [cacheKey, user]);

  useEffect(() => {
    if (query.data && user) {
      void writeReadCache({
        key: cacheKey,
        tenantId: user.tenantId,
        userId: user.id,
        data: query.data,
      }).then(() =>
        setCached({ data: query.data!, updatedAt: new Date().toISOString() })
      );
    }
  }, [query.data, user, cacheKey]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await qc.invalidateQueries({ queryKey: ['customers'] });
    } catch {
      // Graceful fallback
    } finally {
      setTimeout(() => setRefreshing(false), 400);
    }
  }, [qc]);

  const syncData = query.data ?? cached?.data;

  // Lookup map for customer balances
  const summaryMap = useMemo(() => {
    return new Map((syncData?.summaries ?? []).map((x) => [x.customerId, x]));
  }, [syncData]);

  // Aggregate KPI metrics
  const stats = useMemo(() => {
    let totalDue = 0;
    let totalAdvance = 0;
    let dueCount = 0;

    (syncData?.summaries ?? []).forEach((sm) => {
      const due = Number(sm.currentOutstanding) || 0;
      const adv = Number(sm.availableAdvance) || 0;
      if (due > 0) {
        totalDue += due;
        dueCount++;
      }
      if (adv > 0) {
        totalAdvance += adv;
      }
    });

    return {
      totalCustomers: syncData?.customers?.length ?? 0,
      totalDue,
      totalAdvance,
      dueCount,
    };
  }, [syncData]);

  // Filtered customer list
  const filteredCustomers = useMemo(() => {
    const list = syncData?.customers ?? [];
    const qLower = search.trim().toLowerCase();

    return list.filter((c) => {
      // 1. Search filter
      if (qLower) {
        const nameMatch = c.name?.toLowerCase().includes(qLower);
        const mobileMatch = c.mobile?.includes(qLower);
        const distMatch = c.district?.toLowerCase().includes(qLower);
        const gstinMatch = c.gstin?.toLowerCase().includes(qLower);
        if (!nameMatch && !mobileMatch && !distMatch && !gstinMatch) {
          return false;
        }
      }

      // 2. Tab filter
      const sm = summaryMap.get(c.id);
      const due = Number(sm?.currentOutstanding ?? 0);
      const adv = Number(sm?.availableAdvance ?? 0);

      if (activeTab === 'DUE' && due <= 0) return false;
      if (activeTab === 'ADVANCE' && adv <= 0) return false;
      if (activeTab === 'SETTLED' && (due > 0 || adv > 0)) return false;

      return true;
    });
  }, [syncData, search, activeTab, summaryMap]);

  const tabs: { id: CustomerFilterTab; label: string }[] = [
    { id: 'ALL', label: t('common.all', { defaultValue: 'All' }) },
    { id: 'DUE', label: `Due (${stats.dueCount})` },
    { id: 'ADVANCE', label: t('customers.advance', { defaultValue: 'Advance' }) },
    { id: 'SETTLED', label: t('customers.settled', { defaultValue: 'Settled' }) },
  ];

  // Render Header Component containing Header, Action Bar, KPI cards, Search, Filter Tabs & Directory Header
  const renderListHeader = () => (
    <View style={s.listHeaderWrapper}>
      {/* 1. Branded Mint Header */}
      <BrickScreenHeader
        title={t('customers.title', { defaultValue: 'Customers' })}
        subtitle="Customer accounts, receivable dues & payment receipts"
        illustration={<PeopleHeaderIllustration width={120} height={96} />}
        showBack={true}
        onBack={() => router.back()}
        delay={0}
      />

      {/* 2. Top Action Bar: Add Customer CTA + Offline/Status Indicator */}
      <View style={s.topActionsBar}>
        {canManageCustomers ? (
          <PressableMotion
            scaleOnPress={0.97}
            style={s.addCustomerBtn}
            onPress={() => router.push('/customers/new')}
            accessibilityRole="button"
            accessibilityLabel="Add new customer"
          >
            <View style={s.addIconCircle}>
              <IconPlus size={15} color="#FFFFFF" />
            </View>
            <Text style={s.addCustomerBtnText}>
              {t('customers.add', { defaultValue: 'Add customer' })}
            </Text>
          </PressableMotion>
        ) : null}

        {!query.data && cached ? (
          <View style={s.offlineBadge}>
            <Text style={s.offlineBadgeText}>
              {t('sync.offline', { defaultValue: 'Offline Cache' })}
            </Text>
          </View>
        ) : (
          <View style={s.topStatsPill}>
            <Text style={s.topStatsPillText}>
              {stats.totalCustomers} {stats.totalCustomers === 1 ? 'account' : 'accounts'}
            </Text>
          </View>
        )}
      </View>

      {/* 3. Aggregate Financial KPI Summary */}
      <MotionView delay={30} duration={240} translateY={4}>
        <View style={s.kpiGrid}>
          {/* Total Receivables (Dues) */}
          <View style={s.kpiCard}>
            <View style={[s.kpiIconWrapper, { backgroundColor: '#FEE2E2' }]}>
              <IconIndianRupee size={16} color="#DC2626" />
            </View>
            <Text style={s.kpiLabel}>TOTAL RECEIVABLES</Text>
            <Text
              style={[s.kpiValue, { color: stats.totalDue > 0 ? '#DC2626' : '#07152F' }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
            >
              {formatCurrencyINR(stats.totalDue, locale)}
            </Text>
            <Text style={s.kpiSub}>
              {stats.dueCount > 0 ? `${stats.dueCount} with dues` : 'All dues settled'}
            </Text>
          </View>

          {/* Total Active Customers */}
          <View style={s.kpiCard}>
            <View style={[s.kpiIconWrapper, { backgroundColor: '#EFF6FF' }]}>
              <IconPeopleCustomersOutline size={16} color="#2563EB" />
            </View>
            <Text style={s.kpiLabel}>CUSTOMERS</Text>
            <Text style={s.kpiValue} numberOfLines={1}>
              {formatNumber(stats.totalCustomers, locale)}
            </Text>
            <Text style={s.kpiSub}>Registered accounts</Text>
          </View>

          {/* Total Advance Held */}
          {stats.totalAdvance > 0 && (
            <View style={s.kpiCard}>
              <View style={[s.kpiIconWrapper, { backgroundColor: '#E8F8F0' }]}>
                <IconWallet size={16} color="#0D8A58" />
              </View>
              <Text style={s.kpiLabel}>ADVANCE</Text>
              <Text
                style={[s.kpiValue, { color: '#0D8A58' }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
              >
                {formatCurrencyINR(stats.totalAdvance, locale)}
              </Text>
              <Text style={s.kpiSub}>Deposits</Text>
            </View>
          )}
        </View>
      </MotionView>

      {/* 4. Search & Segmented Filter Bar */}
      <MotionView delay={50} duration={240} translateY={4}>
        <View style={s.searchFilterSection}>
          <View style={s.searchContainer}>
            <Search size={16} color="#64748B" strokeWidth={2.2} />
            <TextInput
              style={s.searchInput}
              placeholder="Search name, mobile, district, GSTIN…"
              placeholderTextColor="#94A3B8"
              value={search}
              onChangeText={setSearch}
              clearButtonMode="while-editing"
            />
            {search.length > 0 && (
              <Pressable onPress={() => setSearch('')} style={s.clearSearchBtn}>
                <Text style={s.clearSearchText}>✕</Text>
              </Pressable>
            )}
          </View>

          {/* Segmented Filter Control */}
          <View style={s.segmentedControlWrapper}>
            {tabs.map((tab) => {
              const isSelected = activeTab === tab.id;
              return (
                <PressableMotion
                  key={tab.id}
                  scaleOnPress={0.96}
                  style={[s.segmentedTab, isSelected && s.segmentedTabSelected]}
                  onPress={() => setActiveTab(tab.id)}
                >
                  <Text
                    style={[
                      s.segmentedTabText,
                      isSelected && s.segmentedTabTextSelected,
                    ]}
                  >
                    {tab.label}
                  </Text>
                </PressableMotion>
              );
            })}
          </View>
        </View>
      </MotionView>

      {/* 5. Directory Section Header */}
      <View style={s.sectionHeaderRow}>
        <Text style={s.sectionHeaderTitle}>Customer Directory</Text>
        {query.isFetching ? (
          <ActivityIndicator size="small" color="#0D8A58" />
        ) : (
          <View style={s.recordsCountPill}>
            <Text style={s.recordsCountText}>
              {filteredCustomers.length}{' '}
              {filteredCustomers.length === 1 ? 'customer' : 'customers'}
            </Text>
          </View>
        )}
      </View>
    </View>
  );

  // Render Empty / Loading / Error State when no customers match
  const renderEmptyComponent = () => {
    if (query.isLoading && !syncData) {
      return (
        <ShimmerProvider>
          <View style={s.skeletonList}>
            {[1, 2, 3].map((k) => (
              <View key={k} style={s.skeletonCard}>
                <View style={s.skeletonRowTop}>
                  <SkeletonBox width={44} height={44} borderRadius={22} />
                  <View style={{ flex: 1, marginLeft: 12, gap: 6 }}>
                    <SkeletonBox width="60%" height={16} borderRadius={6} />
                    <SkeletonBox width="40%" height={13} borderRadius={4} />
                  </View>
                  <SkeletonBox width={80} height={24} borderRadius={6} />
                </View>
                <View style={s.skeletonActions}>
                  <SkeletonBox width="45%" height={32} borderRadius={8} />
                  <SkeletonBox width="30%" height={32} borderRadius={8} />
                </View>
              </View>
            ))}
          </View>
        </ShimmerProvider>
      );
    }

    if (query.isError && !syncData) {
      return (
        <View style={s.errorCard}>
          <View style={s.errorIconCircle}>
            <IconShieldAlert size={28} color="#DC2626" />
          </View>
          <Text style={s.errorTitle}>Could not load customers</Text>
          <Text style={s.errorDesc}>
            {t('customers.loadFailed', {
              defaultValue: 'Customer data could not be loaded. Check connection.',
            })}
          </Text>
          <PressableMotion
            scaleOnPress={0.96}
            style={s.retryButton}
            onPress={() => void query.refetch()}
          >
            <Text style={s.retryButtonText}>
              {t('common.retry', { defaultValue: 'Retry' })}
            </Text>
          </PressableMotion>
        </View>
      );
    }

    return (
      <View style={s.emptyStateCard}>
        <View style={s.emptyIconCircle}>
          <IconPeopleCustomersOutline size={36} color="#94A3B8" />
        </View>
        <Text style={s.emptyStateTitle}>No customers found</Text>
        <Text style={s.emptyStateDesc}>
          {search || activeTab !== 'ALL'
            ? 'Try adjusting your search terms or active filter tab.'
            : 'No customer accounts have been registered yet.'}
        </Text>
        <View style={s.emptyActionsRow}>
          {(search || activeTab !== 'ALL') && (
            <PressableMotion
              scaleOnPress={0.96}
              style={s.resetFilterBtn}
              onPress={() => {
                setSearch('');
                setActiveTab('ALL');
              }}
            >
              <Text style={s.resetFilterBtnText}>Clear Filters</Text>
            </PressableMotion>
          )}
          {canManageCustomers ? (
            <PressableMotion
              scaleOnPress={0.96}
              style={s.addCustomerQuickBtn}
              onPress={() => router.push('/customers/new')}
            >
              <Text style={s.addCustomerQuickBtnText}>+ Add First Customer</Text>
            </PressableMotion>
          ) : null}
        </View>
      </View>
    );
  };

  return (
    <View style={s.outerContainer}>
      <Screen scroll={false} style={s.screenSafeArea} contentStyle={s.screenContent}>
        <FlatList
          data={filteredCustomers}
          keyExtractor={(x) => x.id}
          ListHeaderComponent={renderListHeader}
          ListEmptyComponent={renderEmptyComponent}
          ListFooterComponent={<View style={s.listFooterSpacing} />}
          contentContainerStyle={s.listContainer}
          showsVerticalScrollIndicator={false}
          initialNumToRender={10}
          windowSize={7}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              colors={['#0D8A58']}
              tintColor="#0D8A58"
            />
          }
          renderItem={({ item, index }) => {
            const sm = summaryMap.get(item.id);
            const due = Number(sm?.currentOutstanding ?? 0);
            const advance = Number(sm?.availableAdvance ?? 0);
            const initials = getInitials(item.name);
            const avatarColor = getAvatarTone(index);

            return (
              <MotionView
                delay={Math.min(index * 20, 180)}
                duration={220}
                translateY={4}
                style={s.cardWrapper}
              >
                <Pressable
                  style={s.customerCard}
                  onPress={() =>
                    router.push({
                      pathname: '/customers/[id]',
                      params: { id: item.id },
                    })
                  }
                >
                  {/* Top Row: Avatar + Details + Balance Amount */}
                  <View style={s.cardTopRow}>
                    <View style={[s.avatarCircle, { backgroundColor: avatarColor.bg }]}>
                      <Text style={[s.avatarText, { color: avatarColor.color }]}>
                        {initials}
                      </Text>
                    </View>

                    <View style={s.customerInfoCol}>
                      <Text style={s.customerName} numberOfLines={1}>
                        {item.name}
                      </Text>
                      <View style={s.customerMetaRow}>
                        <Text style={s.customerMetaText}>
                          {item.mobile ? `📞 ${item.mobile}` : t('customers.noMobile', { defaultValue: 'No mobile' })}
                        </Text>
                        {item.district ? (
                          <Text style={s.customerDistrictText}>
                            · {item.district}
                          </Text>
                        ) : null}
                      </View>
                    </View>

                    <View style={s.balanceCol}>
                      <Text
                        style={[
                          s.balanceAmount,
                          due > 0
                            ? { color: '#DC2626' }
                            : advance > 0
                            ? { color: '#0D8A58' }
                            : { color: '#07152F' },
                        ]}
                        numberOfLines={1}
                      >
                        {formatCurrencyINR(due > 0 ? due : advance, locale)}
                      </Text>
                      <View
                        style={[
                          s.statusPill,
                          due > 0
                            ? { backgroundColor: '#FEE2E2' }
                            : advance > 0
                            ? { backgroundColor: '#E8F8F0' }
                            : { backgroundColor: '#F1F5F9' },
                        ]}
                      >
                        <Text
                          style={[
                            s.statusPillText,
                            due > 0
                              ? { color: '#DC2626' }
                              : advance > 0
                              ? { color: '#0D8A58' }
                              : { color: '#64748B' },
                          ]}
                        >
                          {due > 0
                            ? t('customers.outstanding', { defaultValue: 'OUTSTANDING' })
                            : advance > 0
                            ? t('customers.advance', { defaultValue: 'ADVANCE' })
                            : t('customers.settled', { defaultValue: 'SETTLED' })}
                        </Text>
                      </View>
                    </View>
                  </View>

                  {/* Bottom Action Strip: Quick Receive Payment + Statement */}
                  <View style={s.cardActionsStrip}>
                    {canManageCustomers ? (
                      <PressableMotion
                        scaleOnPress={0.96}
                        style={s.receiveMoneyBtn}
                        onPress={() =>
                          router.push({
                            pathname: '/customers/[id]/payment',
                            params: { id: item.id },
                          })
                        }
                      >
                        <IconHandRupeePayment size={14} color="#0D8A58" />
                        <Text style={s.receiveMoneyBtnText}>
                          {t('customers.receive', { defaultValue: 'Receive money' })}
                        </Text>
                      </PressableMotion>
                    ) : null}

                    <PressableMotion
                      scaleOnPress={0.96}
                      style={s.statementBtn}
                      onPress={() =>
                        router.push({
                          pathname: '/customers/[id]/statement',
                          params: { id: item.id },
                        })
                      }
                    >
                      <Text style={s.statementBtnText}>
                        {t('customers.statement', { defaultValue: 'Statement' })}
                      </Text>
                      <IconChevronRight size={13} color="#64748B" />
                    </PressableMotion>
                  </View>
                </Pressable>
              </MotionView>
            );
          }}
        />
      </Screen>

      {/* Bottom Navigation */}
      <BrickBottomNav activeTab="more" />
    </View>
  );
}

// Helpers
function getInitials(name: string): string {
  if (!name || typeof name !== 'string') return 'CU';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CU';
  if (parts.length === 1) {
    const first = parts[0] ?? '';
    return first.slice(0, 2).toUpperCase() || 'CU';
  }
  const first = parts[0] ?? '';
  const second = parts[1] ?? '';
  return ((first[0] ?? '') + (second[0] ?? '')).toUpperCase() || 'CU';
}

const AVATAR_TONES = [
  { bg: '#E8F8F0', color: '#0D8A58' },
  { bg: '#EFF6FF', color: '#2563EB' },
  { bg: '#FFF7ED', color: '#EA580C' },
  { bg: '#F5F3FF', color: '#7C3AED' },
  { bg: '#FEF3C7', color: '#D97706' },
  { bg: '#FCE7F3', color: '#DB2777' },
];

function getAvatarTone(idx: number): { bg: string; color: string } {
  return AVATAR_TONES[Math.abs(idx) % AVATAR_TONES.length] ?? AVATAR_TONES[0]!;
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
    padding: 0,
    backgroundColor: '#F8FAFC',
    flex: 1,
  },
  listContainer: {
    flexGrow: 1,
    paddingBottom: 96,
  },
  listHeaderWrapper: {
    backgroundColor: '#F8FAFC',
  },
  listFooterSpacing: {
    height: 32,
  },

  /* Top Action Bar */
  topActionsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 4,
    maxWidth: 620,
    width: '100%',
    alignSelf: 'center',
  },
  addCustomerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0D8A58',
    borderRadius: 12,
    paddingVertical: 9,
    paddingHorizontal: 15,
    gap: 7,
    shadowColor: '#0D8A58',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.16,
    shadowRadius: 6,
    elevation: 2.5,
  },
  addIconCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addCustomerBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: -0.1,
  },
  offlineBadge: {
    backgroundColor: '#FEF3C7',
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  offlineBadgeText: {
    color: '#B45309',
    fontSize: 11,
    fontWeight: '700',
  },
  topStatsPill: {
    backgroundColor: '#E8F8F0',
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  topStatsPillText: {
    color: '#0D8A58',
    fontSize: 11.5,
    fontWeight: '700',
  },

  /* KPI Grid */
  kpiGrid: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 6,
    maxWidth: 620,
    width: '100%',
    alignSelf: 'center',
  },
  kpiCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 13,
    minHeight: 112,
    justifyContent: 'space-between',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 1,
  },
  kpiIconWrapper: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  kpiLabel: {
    color: '#64748B',
    fontSize: 9.5,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    marginBottom: 2,
  },
  kpiValue: {
    color: '#07152F',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: -0.3,
    marginBottom: 2,
  },
  kpiSub: {
    color: '#94A3B8',
    fontSize: 10.5,
    fontWeight: '600',
  },

  /* Search & Filter Section */
  searchFilterSection: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 6,
    maxWidth: 620,
    width: '100%',
    alignSelf: 'center',
    gap: 8,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    height: 46,
    gap: 8,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.025,
    shadowRadius: 6,
    elevation: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: '#07152F',
    paddingVertical: 0,
  },
  clearSearchBtn: {
    padding: 4,
  },
  clearSearchText: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '700',
  },
  segmentedControlWrapper: {
    flexDirection: 'row',
    backgroundColor: '#EEF2F6',
    borderRadius: 12,
    padding: 3,
    gap: 3,
  },
  segmentedTab: {
    flex: 1,
    paddingVertical: 7,
    minHeight: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9,
  },
  segmentedTabSelected: {
    backgroundColor: '#0D8A58',
    shadowColor: '#0D8A58',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
    elevation: 2,
  },
  segmentedTabText: {
    color: '#475569',
    fontSize: 12,
    fontWeight: '700',
  },
  segmentedTabTextSelected: {
    color: '#FFFFFF',
    fontWeight: '800',
  },

  /* Section Header */
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 6,
    maxWidth: 620,
    width: '100%',
    alignSelf: 'center',
  },
  sectionHeaderTitle: {
    color: '#07152F',
    fontSize: 15.5,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  recordsCountPill: {
    backgroundColor: '#E8F8F0',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  recordsCountText: {
    color: '#0D8A58',
    fontSize: 11.5,
    fontWeight: '700',
  },

  /* List & Cards */
  cardWrapper: {
    paddingHorizontal: 14,
    marginBottom: 10,
    maxWidth: 620,
    width: '100%',
    alignSelf: 'center',
  },
  customerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 1.5,
    gap: 11,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatarCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 14.5,
    fontWeight: '900',
    letterSpacing: 0.2,
  },
  customerInfoCol: {
    flex: 1,
  },
  customerName: {
    color: '#07152F',
    fontSize: 15.5,
    fontWeight: '800',
    letterSpacing: -0.2,
    marginBottom: 2,
  },
  customerMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  customerMetaText: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '500',
  },
  customerDistrictText: {
    color: '#94A3B8',
    fontSize: 12,
    marginLeft: 2,
  },
  balanceCol: {
    alignItems: 'flex-end',
    gap: 3,
  },
  balanceAmount: {
    fontSize: 15.5,
    fontWeight: '900',
    letterSpacing: -0.2,
  },
  statusPill: {
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 5,
  },
  statusPillText: {
    fontSize: 9.5,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.2,
  },

  /* Card Action Strip */
  cardActionsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 10,
    gap: 8,
  },
  receiveMoneyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E8F8F0',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    gap: 5,
  },
  receiveMoneyBtnText: {
    color: '#0D8A58',
    fontSize: 12,
    fontWeight: '700',
  },
  statementBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 8,
    gap: 4,
  },
  statementBtnText: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '600',
  },

  /* Skeletons */
  skeletonList: {
    paddingHorizontal: 14,
    gap: 10,
  },
  skeletonCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.06)',
    padding: 14,
    gap: 12,
  },
  skeletonRowTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  skeletonActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 10,
  },

  /* Empty State */
  emptyStateCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.06)',
    padding: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 14,
    marginVertical: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.03,
    shadowRadius: 12,
    elevation: 1,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyStateTitle: {
    color: '#07152F',
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 6,
    textAlign: 'center',
  },
  emptyStateDesc: {
    color: '#64748B',
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    maxWidth: 260,
    marginBottom: 16,
  },
  emptyActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
  },
  resetFilterBtn: {
    backgroundColor: '#E8F8F0',
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: 10,
  },
  resetFilterBtnText: {
    color: '#0D8A58',
    fontSize: 13,
    fontWeight: '700',
  },
  addCustomerQuickBtn: {
    backgroundColor: '#0D8A58',
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: 10,
  },
  addCustomerQuickBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },

  /* Error State */
  errorCard: {
    backgroundColor: '#FEF2F2',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#FECACA',
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 14,
    marginVertical: 16,
  },
  errorIconCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  errorTitle: {
    color: '#991B1B',
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 6,
    textAlign: 'center',
  },
  errorDesc: {
    color: '#B91C1C',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 16,
    maxWidth: 260,
  },
  retryButton: {
    backgroundColor: '#DC2626',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 10,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
});
