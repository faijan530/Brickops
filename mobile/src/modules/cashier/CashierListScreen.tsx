import React, { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { useAppStore } from '@/core/state/app-store';
import { formatCurrencyINR, type SupportedLocale } from '@/core/i18n';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { BrickBrandFooter } from '@/design-system/components/BrickBrandFooter';
import {
  ShimmerProvider,
  SkeletonBox,
} from '@/design-system/components/BrickSkeleton';
import { MotionView, PressableMotion } from '@/design-system/motion/BrickMotion';
import {
  AccountsHeaderIllustration,
  IconCashierCard,
  IconChevronRight,
  IconPlus,
  IconReceivePayment,
  IconShieldAlert,
  IconUser,
  IconWallet,
} from '@/design-system/components/BrickIcons';
import { cashierApi, type Cashier } from './api';

type CashierTab = 'ALL' | 'ACTIVE' | 'INACTIVE';

function SearchIcon({ size = 16, color = '#64748B' }: { size?: number; color?: string }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: size * 0.7,
          height: size * 0.7,
          borderRadius: (size * 0.7) / 2,
          borderWidth: 1.8,
          borderColor: color,
        }}
      />
      <View
        style={{
          position: 'absolute',
          right: size * 0.05,
          bottom: size * 0.05,
          width: size * 0.35,
          height: 1.8,
          backgroundColor: color,
          borderRadius: 1,
          transform: [{ rotate: '45deg' }],
        }}
      />
    </View>
  );
}

export function CashierListScreen() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const plantId = useAppStore((s) => s.activePlantId);
  const locale = (useAppStore((s) => s.locale) ?? 'en-IN') as SupportedLocale;
  const user = useAuthAccessStore((s) => s.user);
  const role = user?.role?.name;
  const canManage = role === 'Owner' || role === 'Manager';

  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<CashierTab>('ALL');
  const [refreshing, setRefreshing] = useState(false);

  const { data: cashiers = [], isLoading, error } = useQuery({
    queryKey: ['cashiers', plantId],
    queryFn: () => cashierApi.list(plantId ?? undefined),
  });

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await qc.invalidateQueries({ queryKey: ['cashiers'] });
    } catch {
      // Graceful fallback
    } finally {
      setTimeout(() => setRefreshing(false), 400);
    }
  }, [qc]);

  // Aggregate KPI stats
  const stats = useMemo(() => {
    let totalBalance = 0;
    let activeCount = 0;
    let inactiveCount = 0;

    cashiers.forEach((c) => {
      const bal = Number(c.currentBalance) || 0;
      totalBalance += bal;
      if (c.isActive) {
        activeCount++;
      } else {
        inactiveCount++;
      }
    });

    return {
      totalCount: cashiers.length,
      activeCount,
      inactiveCount,
      totalBalance,
    };
  }, [cashiers]);

  // Filtered cashiers list
  const filteredList = useMemo(() => {
    const qLower = search.trim().toLowerCase();
    return cashiers.filter((c) => {
      // 1. Tab filter
      if (tab === 'ACTIVE' && !c.isActive) return false;
      if (tab === 'INACTIVE' && c.isActive) return false;

      // 2. Search filter
      if (qLower) {
        const nameMatch = c.user?.fullName?.toLowerCase().includes(qLower);
        const mobileMatch = c.user?.mobile?.includes(qLower);
        const plantMatch = c.plant?.name?.toLowerCase().includes(qLower);
        if (!nameMatch && !mobileMatch && !plantMatch) return false;
      }

      return true;
    });
  }, [cashiers, search, tab]);

  return (
    <Screen
      scroll={false}
      style={styles.screenSafeArea}
      contentStyle={styles.screenContent}
    >
      {/* 1. Header with Mint Background */}
      <BrickScreenHeader
        title={t('cashier.title', { defaultValue: 'Cashier accounts' })}
        subtitle={t('cashier.subtitle', {
          defaultValue: 'Manage cash balances, accountability & cash handovers',
        })}
        illustration={<AccountsHeaderIllustration width={108} height={98} />}
        showBack={true}
        onBack={() => router.back()}
        delay={0}
      />

      {/* 2. Main Body Container */}
      <View style={styles.bodyContainer}>
        {/* Top Control Bar: Add Button & Summary */}
        <View style={styles.topControlBar}>
          {canManage && (
            <PressableMotion
              style={styles.addCashierButton}
              scaleOnPress={0.98}
              onPress={() => router.push('/cashiers/new')}
              accessibilityRole="button"
              accessibilityLabel={t('cashier.add', { defaultValue: 'Add cashier' })}
            >
              <IconPlus size={18} color="#FFFFFF" />
              <Text style={styles.addCashierButtonText}>
                {t('cashier.add', { defaultValue: 'Add cashier' })}
              </Text>
            </PressableMotion>
          )}

          {/* Quick Metrics Cards */}
          <View style={styles.metricsContainer}>
            <View style={[styles.metricCard, styles.metricCardCash]}>
              <View style={styles.metricCardHeader}>
                <Text style={styles.metricLabel}>
                  {t('cashier.totalCash', { defaultValue: 'Cash in Hand' })}
                </Text>
                <View style={styles.metricIconWrap}>
                  <IconWallet size={16} color="#0D8A58" />
                </View>
              </View>
              <Text style={styles.metricValue} numberOfLines={1}>
                {formatCurrencyINR(stats.totalBalance, locale)}
              </Text>
              <Text style={styles.metricHelpText}>
                {t('cashier.totalCashDesc', { defaultValue: 'Total plant accountability' })}
              </Text>
            </View>

            <View style={[styles.metricCard, styles.metricCardCashiers]}>
              <View style={styles.metricCardHeader}>
                <Text style={[styles.metricLabel, { color: '#6D28D9' }]}>
                  {t('cashier.activeCashiers', { defaultValue: 'Active Cashiers' })}
                </Text>
                <View style={[styles.metricIconWrap, { backgroundColor: '#EDE9FE' }]}>
                  <IconUser size={16} color="#7C3AED" />
                </View>
              </View>
              <Text style={[styles.metricValue, { color: '#7C3AED' }]}>
                {stats.activeCount}
                <Text style={styles.metricSub}> / {stats.totalCount}</Text>
              </Text>
              <Text style={[styles.metricHelpText, { color: '#7C3AED' }]}>
                {t('cashier.assignedDesks', { defaultValue: 'Configured desk cashiers' })}
              </Text>
            </View>
          </View>

          {/* Search & Filter Bar */}
          <View style={styles.searchRow}>
            <View style={styles.searchInputWrap}>
              <SearchIcon size={16} color="#64748B" />
              <TextInput
                style={styles.searchInput}
                placeholder={t('common.search', { defaultValue: 'Search cashier, mobile, plant...' })}
                placeholderTextColor="#94A3B8"
                value={search}
                onChangeText={setSearch}
                autoCorrect={false}
                clearButtonMode="while-editing"
              />
            </View>
          </View>

          {/* Filter Pills */}
          <View style={styles.tabsRow}>
            {(['ALL', 'ACTIVE', 'INACTIVE'] as CashierTab[]).map((tKey) => {
              const isActiveTab = tab === tKey;
              const count =
                tKey === 'ALL'
                  ? stats.totalCount
                  : tKey === 'ACTIVE'
                  ? stats.activeCount
                  : stats.inactiveCount;

              const label =
                tKey === 'ALL'
                  ? t('common.all', { defaultValue: 'All' })
                  : tKey === 'ACTIVE'
                  ? t('cashier.active', { defaultValue: 'Active' })
                  : tKey === 'INACTIVE'
                  ? t('cashier.inactive', { defaultValue: 'Inactive' })
                  : tKey;

              return (
                <PressableMotion
                  key={tKey}
                  style={[
                    styles.tabPill,
                    isActiveTab && styles.tabPillActive,
                  ]}
                  onPress={() => setTab(tKey)}
                  scaleOnPress={0.97}
                >
                  <Text
                    style={[
                      styles.tabPillText,
                      isActiveTab && styles.tabPillTextActive,
                    ]}
                  >
                    {label} ({count})
                  </Text>
                </PressableMotion>
              );
            })}
          </View>
        </View>

        {/* List Content */}
        {isLoading && !refreshing ? (
          <ShimmerProvider>
            <View style={styles.loadingContainer}>
              <SkeletonBox width="100%" height={110} borderRadius={16} style={styles.skeletonCard} />
              <SkeletonBox width="100%" height={110} borderRadius={16} style={styles.skeletonCard} />
              <SkeletonBox width="100%" height={110} borderRadius={16} style={styles.skeletonCard} />
            </View>
          </ShimmerProvider>
        ) : error ? (
          <View style={styles.emptyContainer}>
            <IconShieldAlert size={44} color="#EF4444" />
            <Text style={styles.emptyTitle}>
              {t('common.loadFailed', { defaultValue: 'Unable to load cashiers' })}
            </Text>
            <Text style={styles.emptySubtitle}>
              {t('common.retryPrompt', { defaultValue: 'Please check your connection and pull down to refresh.' })}
            </Text>
          </View>
        ) : filteredList.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconCircle}>
              <IconCashierCard size={36} color="#0D8A58" />
            </View>
            <Text style={styles.emptyTitle}>
              {search
                ? t('common.noSearchResults', { defaultValue: 'No cashiers match your search' })
                : t('cashier.emptyTitle', { defaultValue: 'No cashiers found' })}
            </Text>
            <Text style={styles.emptySubtitle}>
              {search
                ? t('common.noSearchSub', { defaultValue: 'Try searching with another name or clearing filters.' })
                : t('cashier.emptySub', { defaultValue: 'Assign a staff member as a cashier to manage plant cash.' })}
            </Text>
            {canManage && !search && (
              <PressableMotion
                style={styles.emptyActionButton}
                onPress={() => router.push('/cashiers/new')}
                scaleOnPress={0.98}
              >
                <IconPlus size={16} color="#FFFFFF" />
                <Text style={styles.emptyActionText}>
                  {t('cashier.add', { defaultValue: 'Add cashier' })}
                </Text>
              </PressableMotion>
            )}
          </View>
        ) : (
          <FlatList
            data={filteredList}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={handleRefresh}
                colors={['#0D8A58']}
                tintColor="#0D8A58"
              />
            }
            renderItem={({ item, index }) => (
              <CashierCard
                cashier={item}
                locale={locale}
                canManage={canManage}
                index={index}
                t={t}
              />
            )}
            ListFooterComponent={<BrickBrandFooter delay={120} />}
          />
        )}
      </View>
    </Screen>
  );
}

interface CashierCardProps {
  cashier: Cashier;
  locale: SupportedLocale;
  canManage: boolean;
  index: number;
  t: (key: string, options?: any) => string;
}

function CashierCard({ cashier, locale, canManage, index, t }: CashierCardProps) {
  const initials = useMemo(() => {
    const name = cashier.user?.fullName?.trim() || '';
    if (!name) return 'CA';
    const parts = name.split(/\s+/);
    if (parts.length >= 2 && parts[0] && parts[1]) {
      return ((parts[0][0] || '') + (parts[1][0] || '')).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  }, [cashier.user?.fullName]);

  const balance = Number(cashier.currentBalance) || 0;
  const opening = Number(cashier.openingBalance) || 0;
  const collections = Number(cashier.totalCredit) || 0;
  const outflow = Number(cashier.totalDebit) || 0;

  return (
    <MotionView delay={Math.min(index * 40, 240)} duration={280} translateY={8}>
      <PressableMotion
        style={[styles.card, !cashier.isActive && styles.cardInactive]}
        scaleOnPress={0.985}
        onPress={() =>
          router.push({
            pathname: '/cashiers/[id]',
            params: { id: cashier.id },
          })
        }
        accessibilityRole="button"
        accessibilityLabel={`${cashier.user?.fullName}, ${cashier.plant?.name}`}
      >
        {/* Top Card Row */}
        <View style={styles.cardHeader}>
          <View style={styles.cardHeaderLeft}>
            <View
              style={[
                styles.avatarCircle,
                !cashier.isActive && styles.avatarCircleInactive,
              ]}
            >
              <Text
                style={[
                  styles.avatarText,
                  !cashier.isActive && styles.avatarTextInactive,
                ]}
              >
                {initials}
              </Text>
            </View>

            <View style={styles.cardUserMeta}>
              <View style={styles.nameStatusRow}>
                <Text style={styles.cashierName} numberOfLines={1}>
                  {cashier.user?.fullName}
                </Text>
                <View
                  style={[
                    styles.statusPill,
                    cashier.isActive
                      ? styles.statusPillActive
                      : styles.statusPillInactive,
                  ]}
                >
                  <View
                    style={[
                      styles.statusDot,
                      cashier.isActive
                        ? styles.statusDotActive
                        : styles.statusDotInactive,
                    ]}
                  />
                  <Text
                    style={[
                      styles.statusText,
                      cashier.isActive
                        ? styles.statusTextActive
                        : styles.statusTextInactive,
                    ]}
                  >
                    {cashier.isActive
                      ? t('cashier.active', { defaultValue: 'Active' })
                      : t('cashier.inactive', { defaultValue: 'Inactive' })}
                  </Text>
                </View>
              </View>

              <Text style={styles.plantSubtitle} numberOfLines={1}>
                {cashier.plant?.name}
                {cashier.user?.mobile ? ` · ${cashier.user.mobile}` : ''}
              </Text>
            </View>
          </View>

          {/* Balance Display */}
          <View style={styles.balanceRight}>
            <Text style={styles.balanceLabel}>
              {t('cashier.balanceLabel', { defaultValue: 'Cash in Hand' })}
            </Text>
            <Text style={styles.balanceAmount} numberOfLines={1}>
              {formatCurrencyINR(balance, locale)}
            </Text>
          </View>
        </View>

        {/* Breakdown Row */}
        <View style={styles.breakdownRow}>
          <View style={styles.breakdownItem}>
            <Text style={styles.breakdownLabel}>
              {t('cashier.opening', { defaultValue: 'Opening' })}
            </Text>
            <Text style={styles.breakdownValue}>
              {formatCurrencyINR(opening, locale)}
            </Text>
          </View>

          <View style={styles.breakdownDivider} />

          <View style={styles.breakdownItem}>
            <Text style={styles.breakdownLabel}>
              {t('cashier.collections', { defaultValue: 'Inflow' })}
            </Text>
            <Text style={[styles.breakdownValue, styles.inflowText]}>
              +{formatCurrencyINR(collections, locale)}
            </Text>
          </View>

          <View style={styles.breakdownDivider} />

          <View style={styles.breakdownItem}>
            <Text style={styles.breakdownLabel}>
              {t('cashier.outflow', { defaultValue: 'Outflow' })}
            </Text>
            <Text style={[styles.breakdownValue, styles.outflowText]}>
              -{formatCurrencyINR(outflow, locale)}
            </Text>
          </View>
        </View>

        {/* Card Footer Actions */}
        <View style={styles.cardFooter}>
          {canManage && cashier.isActive ? (
            <PressableMotion
              style={styles.handoverShortcut}
              scaleOnPress={0.96}
              onPress={(e) => {
                e?.stopPropagation?.();
                router.push({
                  pathname: '/cashiers/[id]/handover',
                  params: { id: cashier.id },
                });
              }}
            >
              <IconReceivePayment size={14} color="#7C3AED" />
              <Text style={styles.handoverShortcutText}>
                {t('cashier.handover', { defaultValue: 'Cash Handover' })}
              </Text>
            </PressableMotion>
          ) : (
            <View />
          )}

          <View style={styles.viewLedgerLink}>
            <Text style={styles.viewLedgerText}>
              {t('cashier.viewLedger', { defaultValue: 'View Ledger' })}
            </Text>
            <IconChevronRight size={14} color="#0D8A58" />
          </View>
        </View>
      </PressableMotion>
    </MotionView>
  );
}

const styles = StyleSheet.create({
  screenSafeArea: {
    backgroundColor: '#C8EAD9',
  },
  screenContent: {
    padding: 0,
    flex: 1,
  },
  bodyContainer: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
  },
  topControlBar: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  addCashierButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0D8A58',
    borderRadius: 14,
    paddingVertical: 13,
    paddingHorizontal: 18,
    gap: 8,
    marginBottom: 12,
    shadowColor: '#0D8A58',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
  },
  addCashierButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
  metricsContainer: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  metricCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    minHeight: 106,
    justifyContent: 'space-between',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },
  metricCardCash: {
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
  },
  metricCardCashiers: {
    backgroundColor: '#FAF5FF',
    borderColor: '#E9D5FF',
  },
  metricCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  metricIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#E8F8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#065F46',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  metricValue: {
    fontSize: 17,
    fontWeight: '900',
    color: '#0F172A',
  },
  metricSub: {
    fontSize: 12,
    fontWeight: '700',
    color: '#94A3B8',
  },
  metricHelpText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#047857',
    marginTop: 2,
  },
  searchRow: {
    marginBottom: 10,
  },
  searchInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
    gap: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0F172A',
    paddingVertical: 0,
  },
  tabsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  tabPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  tabPillActive: {
    backgroundColor: '#E8F8F0',
    borderColor: '#A7F3D0',
  },
  tabPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  tabPillTextActive: {
    color: '#0D8A58',
    fontWeight: '700',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 28,
    gap: 12,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
    gap: 12,
  },
  cardInactive: {
    backgroundColor: '#FAFAFA',
    opacity: 0.85,
    borderColor: '#E2E8F0',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  cardHeaderLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#E8F8F0',
    borderWidth: 1.5,
    borderColor: '#A7F3D0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarCircleInactive: {
    backgroundColor: '#F1F5F9',
    borderColor: '#CBD5E1',
  },
  avatarText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0D8A58',
  },
  avatarTextInactive: {
    color: '#64748B',
  },
  cardUserMeta: {
    flex: 1,
  },
  nameStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  cashierName: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  plantSubtitle: {
    fontSize: 12,
    fontWeight: '500',
    color: '#64748B',
    marginTop: 2,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 12,
    gap: 4,
  },
  statusPillActive: {
    backgroundColor: '#ECFDF5',
  },
  statusPillInactive: {
    backgroundColor: '#F1F5F9',
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusDotActive: {
    backgroundColor: '#10B981',
  },
  statusDotInactive: {
    backgroundColor: '#94A3B8',
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  statusTextActive: {
    color: '#047857',
  },
  statusTextInactive: {
    color: '#64748B',
  },
  balanceRight: {
    alignItems: 'flex-end',
  },
  balanceLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  balanceAmount: {
    fontSize: 17,
    fontWeight: '900',
    color: '#0F172A',
    marginTop: 1,
  },
  breakdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  breakdownItem: {
    flex: 1,
    alignItems: 'center',
  },
  breakdownLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#64748B',
    marginBottom: 2,
  },
  breakdownValue: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  inflowText: {
    color: '#0D8A58',
  },
  outflowText: {
    color: '#DC2626',
  },
  breakdownDivider: {
    width: 1,
    height: 20,
    backgroundColor: '#E2E8F0',
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  handoverShortcut: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F3FF',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    gap: 5,
    borderWidth: 1,
    borderColor: '#DDD6FE',
  },
  handoverShortcutText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#7C3AED',
  },
  viewLedgerLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginLeft: 'auto',
  },
  viewLedgerText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0D8A58',
  },
  loadingContainer: {
    padding: 16,
    gap: 12,
  },
  skeletonCard: {
    marginBottom: 12,
  },
  emptyContainer: {
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 32,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#E8F8F0',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
    maxWidth: 280,
  },
  emptyActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0D8A58',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
    gap: 6,
    marginTop: 8,
  },
  emptyActionText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
