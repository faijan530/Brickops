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
import { vendorsApi, type VendorSync } from './api';

type VendorFilterTab = 'ALL' | 'PAYABLE' | 'ADVANCE' | 'SETTLED';

export function VendorListScreen() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const user = useAuthAccessStore((s) => s.user);
  const mode = useAuthAccessStore((s) => s.mode);
  const locale = (useAppStore((s) => s.locale) ?? 'en-IN') as SupportedLocale;

  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<VendorFilterTab>('ALL');
  const [refreshing, setRefreshing] = useState(false);
  const [cached, setCached] = useState<CachedRead<VendorSync> | null>(null);

  const cacheKey = `vendors:sync:${user?.tenantId ?? 'none'}:${user?.id ?? 'none'}`;

  // Query vendors master and balance sync
  const query = useQuery({
    queryKey: ['vendors', 'sync'],
    queryFn: vendorsApi.sync,
    enabled: mode === 'OPERATIONAL',
  });

  // Offline cache read/write
  useEffect(() => {
    if (user) {
      void readReadCache<VendorSync>(cacheKey, user.tenantId, user.id).then(setCached);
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
      await qc.invalidateQueries({ queryKey: ['vendors'] });
    } catch {
      // Graceful fallback
    } finally {
      setTimeout(() => setRefreshing(false), 400);
    }
  }, [qc]);

  const syncData = query.data ?? cached?.data;

  // Lookup map for vendor balances
  const summaryMap = useMemo(() => {
    return new Map((syncData?.summaries ?? []).map((x) => [x.vendorId, x]));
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
      totalVendors: syncData?.vendors?.length ?? 0,
      totalDue,
      totalAdvance,
      dueCount,
    };
  }, [syncData]);

  // Filtered vendor list
  const filteredVendors = useMemo(() => {
    const list = syncData?.vendors ?? [];
    const qLower = search.trim().toLowerCase();

    return list.filter((v) => {
      // 1. Search filter
      if (qLower) {
        const nameMatch = v.name?.toLowerCase().includes(qLower);
        const mobileMatch = v.mobile?.includes(qLower);
        const distMatch = v.district?.toLowerCase().includes(qLower);
        const gstinMatch = v.gstin?.toLowerCase().includes(qLower);
        if (!nameMatch && !mobileMatch && !distMatch && !gstinMatch) {
          return false;
        }
      }

      // 2. Tab filter
      const sm = summaryMap.get(v.id);
      const due = Number(sm?.currentOutstanding ?? 0);
      const adv = Number(sm?.availableAdvance ?? 0);

      if (activeTab === 'PAYABLE' && due <= 0) return false;
      if (activeTab === 'ADVANCE' && adv <= 0) return false;
      if (activeTab === 'SETTLED' && (due > 0 || adv > 0)) return false;

      return true;
    });
  }, [syncData, search, activeTab, summaryMap]);

  const tabs: { id: VendorFilterTab; label: string }[] = [
    { id: 'ALL', label: t('common.all', { defaultValue: 'All' }) },
    { id: 'PAYABLE', label: `Payable (${stats.dueCount})` },
    { id: 'ADVANCE', label: t('vendors.advance', { defaultValue: 'Advance' }) },
    { id: 'SETTLED', label: t('vendors.settled', { defaultValue: 'Settled' }) },
  ];

  // Render Header Component containing Header, Action Bar, KPI cards, Search, Filter Tabs & Directory Header
  const renderListHeader = () => (
    <View style={s.listHeaderWrapper}>
      {/* 1. Branded Mint Header */}
      <BrickScreenHeader
        title={t('vendors.title', { defaultValue: 'Vendors' })}
        subtitle="Vendor accounts, payable dues & supplier ledgers"
        illustration={<PeopleHeaderIllustration width={120} height={96} />}
        showBack={true}
        onBack={() => router.back()}
        delay={0}
      />

      {/* 2. Top Action Bar: Add Vendor CTA + Offline Indicator */}
      <View style={s.topActionsBar}>
        <PressableMotion
          scaleOnPress={0.97}
          style={s.addVendorBtn}
          onPress={() => router.push('/vendors/new')}
          accessibilityRole="button"
          accessibilityLabel="Add new vendor"
        >
          <View style={s.addIconCircle}>
            <IconPlus size={16} color="#FFFFFF" />
          </View>
          <Text style={s.addVendorBtnText}>
            {t('vendors.add', { defaultValue: 'Add vendor' })}
          </Text>
        </PressableMotion>

        {!query.data && cached && (
          <View style={s.offlineBadge}>
            <Text style={s.offlineBadgeText}>
              {t('sync.offline', { defaultValue: 'Offline Cache' })}
            </Text>
          </View>
        )}
      </View>

      {/* 3. Aggregate Financial KPI Summary */}
      <MotionView delay={30} duration={240} translateY={4}>
        <View style={s.kpiGrid}>
          {/* Total Payables (Dues We Owe) */}
          <View style={s.kpiCard}>
            <View style={[s.kpiIconWrapper, { backgroundColor: '#FEE2E2' }]}>
              <IconIndianRupee size={16} color="#DC2626" />
            </View>
            <Text style={s.kpiLabel}>TOTAL PAYABLES</Text>
            <Text
              style={[s.kpiValue, { color: stats.totalDue > 0 ? '#DC2626' : '#07152F' }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
            >
              {formatCurrencyINR(stats.totalDue, locale)}
            </Text>
            <Text style={s.kpiSub}>{stats.dueCount} with payables</Text>
          </View>

          {/* Total Active Vendors */}
          <View style={s.kpiCard}>
            <View style={[s.kpiIconWrapper, { backgroundColor: '#EFF6FF' }]}>
              <IconPeopleCustomersOutline size={16} color="#2563EB" />
            </View>
            <Text style={s.kpiLabel}>VENDORS</Text>
            <Text style={s.kpiValue} numberOfLines={1}>
              {formatNumber(stats.totalVendors, locale)}
            </Text>
            <Text style={s.kpiSub}>Registered suppliers</Text>
          </View>

          {/* Total Advance Paid */}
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
              <Text style={s.kpiSub}>Deposits held</Text>
            </View>
          )}
        </View>
      </MotionView>

      {/* 4. Search & Segmented Filter Bar */}
      <MotionView delay={50} duration={240} translateY={4}>
        <View style={s.searchFilterSection}>
          <View style={s.searchContainer}>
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

          {/* Segmented Filter Tabs */}
          <View style={s.filterTabsRow}>
            {tabs.map((tab) => {
              const isSelected = activeTab === tab.id;
              return (
                <PressableMotion
                  key={tab.id}
                  scaleOnPress={0.96}
                  style={[s.filterTab, isSelected && s.filterTabSelected]}
                  onPress={() => setActiveTab(tab.id)}
                >
                  <Text
                    style={[
                      s.filterTabText,
                      isSelected && s.filterTabTextSelected,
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
        <Text style={s.sectionHeaderTitle}>Supplier Directory</Text>
        {query.isFetching ? (
          <ActivityIndicator size="small" color="#0D8A58" />
        ) : (
          <View style={s.recordsCountPill}>
            <Text style={s.recordsCountText}>
              {filteredVendors.length}{' '}
              {filteredVendors.length === 1 ? 'vendor' : 'vendors'}
            </Text>
          </View>
        )}
      </View>
    </View>
  );

  // Render Empty / Loading / Error State when no vendors match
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
          <Text style={s.errorTitle}>Could not load vendors</Text>
          <Text style={s.errorDesc}>
            {t('vendors.loadFailed', {
              defaultValue: 'Vendor data could not be loaded. Check connection.',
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
        <Text style={s.emptyStateTitle}>No vendors found</Text>
        <Text style={s.emptyStateDesc}>
          {search || activeTab !== 'ALL'
            ? 'Try adjusting your search terms or active filter tab.'
            : 'No vendor accounts have been registered yet.'}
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
          <PressableMotion
            scaleOnPress={0.96}
            style={s.addVendorQuickBtn}
            onPress={() => router.push('/vendors/new')}
          >
            <Text style={s.addVendorQuickBtnText}>+ Add First Vendor</Text>
          </PressableMotion>
        </View>
      </View>
    );
  };

  return (
    <View style={s.outerContainer}>
      <Screen scroll={false} style={s.screenSafeArea} contentStyle={s.screenContent}>
        <FlatList
          data={filteredVendors}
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
                  style={s.vendorCard}
                  onPress={() =>
                    router.push({
                      pathname: '/vendors/[id]',
                      params: { id: item.id },
                    })
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`Vendor ${item.name}`}
                >
                  <View style={s.cardTopRow}>
                    {/* Avatar Initials */}
                    <View
                      style={[
                        s.avatarCircle,
                        { backgroundColor: avatarColor.bg },
                      ]}
                    >
                      <Text
                        style={[
                          s.avatarText,
                          { color: avatarColor.text },
                        ]}
                      >
                        {initials}
                      </Text>
                    </View>

                    {/* Name & Subtitle Meta */}
                    <View style={s.vendorInfoCol}>
                      <Text style={s.vendorName} numberOfLines={1}>
                        {item.name}
                      </Text>
                      <View style={s.metaRow}>
                        <Text style={s.vendorMobile}>
                          {item.mobile || t('vendors.noMobile', { defaultValue: 'No mobile' })}
                        </Text>
                        {item.district ? (
                          <>
                            <Text style={s.metaDot}>•</Text>
                            <Text style={s.vendorDistrict} numberOfLines={1}>
                              {item.district}
                            </Text>
                          </>
                        ) : null}
                      </View>
                    </View>

                    {/* Financial Balance & Status */}
                    <View style={s.balanceCol}>
                      {due > 0 ? (
                        <>
                          <Text style={[s.balanceAmount, s.balancePayable]}>
                            {formatCurrencyINR(due, locale)}
                          </Text>
                          <View style={[s.statusPill, s.statusPillPayable]}>
                            <Text style={[s.statusPillText, s.statusTextPayable]}>
                              {t('vendors.payable', { defaultValue: 'Payable' })}
                            </Text>
                          </View>
                        </>
                      ) : advance > 0 ? (
                        <>
                          <Text style={[s.balanceAmount, s.balanceAdvance]}>
                            {formatCurrencyINR(advance, locale)}
                          </Text>
                          <View style={[s.statusPill, s.statusPillAdvance]}>
                            <Text style={[s.statusPillText, s.statusTextAdvance]}>
                              {t('vendors.advance', { defaultValue: 'Advance' })}
                            </Text>
                          </View>
                        </>
                      ) : (
                        <>
                          <Text style={[s.balanceAmount, s.balanceSettled]}>
                            {formatCurrencyINR(0, locale)}
                          </Text>
                          <View style={[s.statusPill, s.statusPillSettled]}>
                            <Text style={[s.statusPillText, s.statusTextSettled]}>
                              {t('vendors.settled', { defaultValue: 'Settled' })}
                            </Text>
                          </View>
                        </>
                      )}
                    </View>

                    <View style={s.chevronWrapper}>
                      <IconChevronRight size={18} color="#94A3B8" />
                    </View>
                  </View>

                  {/* Card Bottom Actions Shortcut */}
                  <View style={s.cardActionsRow}>
                    <PressableMotion
                      scaleOnPress={0.96}
                      style={s.actionPayBtn}
                      onPress={() =>
                        router.push({
                          pathname: '/vendors/[id]/payment',
                          params: { id: item.id },
                        })
                      }
                    >
                      <IconHandRupeePayment size={14} color="#0D8A58" />
                      <Text style={s.actionPayText}>
                        {t('vendors.pay', { defaultValue: 'Pay Vendor' })}
                      </Text>
                    </PressableMotion>

                    <PressableMotion
                      scaleOnPress={0.96}
                      style={s.actionLedgerBtn}
                      onPress={() =>
                        router.push({
                          pathname: '/vendors/[id]/ledger',
                          params: { id: item.id },
                        })
                      }
                    >
                      <Text style={s.actionLedgerText}>
                        {t('vendors.ledger', { defaultValue: 'Ledger' })}
                      </Text>
                      <IconChevronRight size={14} color="#64748B" />
                    </PressableMotion>
                  </View>
                </Pressable>
              </MotionView>
            );
          }}
        />
      </Screen>

      {/* Shared Bottom Navigation */}
      <BrickBottomNav activeTab="people" />
    </View>
  );
}

// Helpers for initials and palette
function getInitials(name: string): string {
  if (!name) return 'VN';
  const clean = name.trim();
  if (clean.length === 0) return 'VN';
  const parts = clean.split(/\s+/).filter(Boolean);
  const first = parts[0] ?? 'V';
  const second = parts[1];
  if (second) {
    return `${first.charAt(0)}${second.charAt(0)}`.toUpperCase();
  }
  return first.slice(0, 2).toUpperCase();
}

const AVATAR_TONES = [
  { bg: '#E0F2FE', text: '#0369A1' }, // Sky
  { bg: '#FEE2E2', text: '#B91C1C' }, // Red
  { bg: '#E0E7FF', text: '#4338CA' }, // Indigo
  { bg: '#FEF3C7', text: '#B45309' }, // Amber
  { bg: '#ECFDF5', text: '#047857' }, // Emerald
  { bg: '#F3E8FF', text: '#7E22CE' }, // Purple
  { bg: '#FFEDD5', text: '#C2410C' }, // Orange
];

function getAvatarTone(index: number): { bg: string; text: string } {
  return AVATAR_TONES[index % AVATAR_TONES.length] ?? { bg: '#E0F2FE', text: '#0369A1' };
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
  listContainer: {
    paddingBottom: 110,
    backgroundColor: '#F8FAFC',
    flexGrow: 1,
  },
  listHeaderWrapper: {
    backgroundColor: '#F8FAFC',
    paddingBottom: 4,
  },
  topActionsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 6,
  },
  addVendorBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1E6E4E',
    height: 48,
    borderRadius: 14,
    shadowColor: '#1E6E4E',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.16,
    shadowRadius: 6,
    elevation: 3,
  },
  addIconCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  addVendorBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  offlineBadge: {
    marginLeft: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  offlineBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#92400E',
  },
  kpiGrid: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 4,
    gap: 8,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  kpiIconWrapper: {
    width: 28,
    height: 28,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  kpiLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  kpiValue: {
    fontSize: 15,
    fontWeight: '800',
    color: '#07152F',
    letterSpacing: -0.2,
  },
  kpiSub: {
    fontSize: 10.5,
    color: '#94A3B8',
    marginTop: 2,
    fontWeight: '500',
  },
  searchFilterSection: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 6,
  },
  searchContainer: {
    position: 'relative',
    justifyContent: 'center',
    marginBottom: 10,
  },
  searchInput: {
    backgroundColor: '#FFFFFF',
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 14,
    paddingRight: 40,
    fontSize: 14,
    color: '#0F172A',
    fontWeight: '500',
  },
  clearSearchBtn: {
    position: 'absolute',
    right: 12,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearSearchText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '700',
  },
  filterTabsRow: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    padding: 3,
    gap: 3,
  },
  filterTab: {
    flex: 1,
    paddingVertical: 7,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  filterTabSelected: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 1,
  },
  filterTabText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  filterTabTextSelected: {
    color: '#1E6E4E',
    fontWeight: '700',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 6,
  },
  sectionHeaderTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#334155',
    letterSpacing: -0.1,
  },
  recordsCountPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    backgroundColor: '#E2E8F0',
    borderRadius: 10,
  },
  recordsCountText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  cardWrapper: {
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  vendorCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  avatarText: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  vendorInfoCol: {
    flex: 1,
    paddingRight: 8,
  },
  vendorName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    letterSpacing: -0.1,
    marginBottom: 3,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  vendorMobile: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  metaDot: {
    marginHorizontal: 5,
    fontSize: 11,
    color: '#CBD5E1',
  },
  vendorDistrict: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
    flexShrink: 1,
  },
  balanceCol: {
    alignItems: 'flex-end',
    marginRight: 6,
  },
  balanceAmount: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
    marginBottom: 3,
  },
  balancePayable: {
    color: '#DC2626',
  },
  balanceAdvance: {
    color: '#0D8A58',
  },
  balanceSettled: {
    color: '#64748B',
  },
  statusPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  statusPillPayable: {
    backgroundColor: '#FEE2E2',
  },
  statusTextPayable: {
    fontSize: 10,
    fontWeight: '700',
    color: '#DC2626',
  },
  statusPillAdvance: {
    backgroundColor: '#E8F8F0',
  },
  statusTextAdvance: {
    fontSize: 10,
    fontWeight: '700',
    color: '#0D8A58',
  },
  statusPillSettled: {
    backgroundColor: '#F1F5F9',
  },
  statusTextSettled: {
    fontSize: 10,
    fontWeight: '600',
    color: '#64748B',
  },
  statusPillText: {
    fontSize: 10,
  },
  chevronWrapper: {
    marginLeft: 2,
  },
  cardActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  actionPayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 5,
  },
  actionPayText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0D8A58',
  },
  actionLedgerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 4,
  },
  actionLedgerText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  skeletonList: {
    paddingHorizontal: 16,
    paddingTop: 8,
    gap: 10,
  },
  skeletonCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  skeletonRowTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  skeletonActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  errorCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    marginHorizontal: 16,
    marginTop: 16,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FEE2E2',
  },
  errorIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  errorTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#991B1B',
    marginBottom: 4,
  },
  errorDesc: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    marginBottom: 16,
  },
  retryButton: {
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#1E6E4E',
  },
  retryButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  emptyStateCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    marginHorizontal: 16,
    marginTop: 16,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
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
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 6,
  },
  emptyStateDesc: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 18,
  },
  emptyActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  resetFilterBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  resetFilterBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  addVendorQuickBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#1E6E4E',
  },
  addVendorQuickBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  listFooterSpacing: {
    height: 24,
  },
});
