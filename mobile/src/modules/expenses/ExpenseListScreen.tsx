import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
  AccountsHeaderIllustration,
  IconChartBar,
  IconChevronRight,
  IconExpensesReceipt,
  IconIndianRupee,
  IconPlus,
  IconShieldAlert,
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
  formatDate,
  type SupportedLocale,
} from '@/core/i18n';
import { expensesApi, type Expense, type ExpenseSync } from './api';
import { getCategoryVisual, getPaymentMethodInfo } from './model';
import { CategoryLucideIcon, PaymentMethodLucideIcon } from './ExpenseIcons';

type StatusFilterTab = 'ALL' | 'ACTIVE' | 'CANCELLED';

export function ExpenseListScreen() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const user = useAuthAccessStore((s) => s.user);
  const mode = useAuthAccessStore((s) => s.mode);
  const p = useAppStore((s) => s.activePlantId);
  const locale = (useAppStore((s) => s.locale) ?? 'en-IN') as SupportedLocale;

  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<StatusFilterTab>('ALL');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [cached, setCached] = useState<CachedRead<ExpenseSync> | null>(null);

  const key = `expense:sync:${user?.tenantId ?? 'none'}:${user?.id ?? 'none'}:${p ?? 'all'}`;

  const query = useQuery({
    queryKey: ['expenses', 'sync', p],
    queryFn: () => expensesApi.sync(p ?? undefined),
    enabled: mode === 'OPERATIONAL',
  });

  // Offline cache read/write
  useEffect(() => {
    if (user) {
      void readReadCache<ExpenseSync>(key, user.tenantId, user.id).then(setCached);
    }
  }, [key, user]);

  useEffect(() => {
    if (query.data && user) {
      void writeReadCache({
        key,
        tenantId: user.tenantId,
        userId: user.id,
        plantId: p,
        data: query.data,
      }).then(() =>
        setCached({ data: query.data!, updatedAt: new Date().toISOString() })
      );
    }
  }, [query.data, user, key, p]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await qc.invalidateQueries({ queryKey: ['expenses'] });
    } catch {
      // Graceful fallback
    } finally {
      setTimeout(() => setRefreshing(false), 400);
    }
  }, [qc]);

  const syncData = query.data ?? cached?.data;
  const recentExpenses = useMemo(() => syncData?.recentExpenses ?? [], [syncData]);
  const categories = useMemo(() => syncData?.categories ?? [], [syncData]);
  const dashboard = syncData?.dashboard;

  // Filtered expense list
  const filteredExpenses = useMemo(() => {
    const qLower = search.trim().toLowerCase();

    return recentExpenses.filter((item) => {
      // 1. Search filter
      if (qLower) {
        const catName = item.category?.name?.toLowerCase() ?? '';
        const notes = item.notes?.toLowerCase() ?? '';
        const method = item.paymentMethod?.toLowerCase() ?? '';
        const amount = String(item.amount);
        const date = item.expenseDate ?? '';
        if (
          !catName.includes(qLower) &&
          !notes.includes(qLower) &&
          !method.includes(qLower) &&
          !amount.includes(qLower) &&
          !date.includes(qLower)
        ) {
          return false;
        }
      }

      // 2. Status Tab filter
      if (activeTab === 'ACTIVE' && item.status !== 'ACTIVE') return false;
      if (activeTab === 'CANCELLED' && item.status !== 'CANCELLED') return false;

      // 3. Category filter chip
      if (selectedCategory && item.categoryId !== selectedCategory) {
        return false;
      }

      return true;
    });
  }, [recentExpenses, search, activeTab, selectedCategory]);

  const tabs: { id: StatusFilterTab; label: string }[] = [
    { id: 'ALL', label: t('common.all', { defaultValue: 'All' }) },
    { id: 'ACTIVE', label: t('expenses.active', { defaultValue: 'Active' }) },
    { id: 'CANCELLED', label: t('expenses.cancelledFilter', { defaultValue: 'Cancelled' }) },
  ];

  const renderListHeader = () => (
    <View style={s.listHeaderWrapper}>
      {/* 1. Mint Header */}
      <BrickScreenHeader
        title={t('expenses.title', { defaultValue: 'Expenses' })}
        subtitle="Operational expenditure, vouchers & reports"
        illustration={<AccountsHeaderIllustration width={120} height={96} />}
        showBack={true}
        onBack={() => router.back()}
        delay={0}
      />

      {/* 2. Top Action Buttons Bar */}
      <View style={s.topActionsBar}>
        <PressableMotion
          scaleOnPress={0.97}
          style={s.addExpenseBtn}
          onPress={() => router.push('/expenses/new')}
          accessibilityRole="button"
          accessibilityLabel="Add new expense"
        >
          <View style={s.addIconCircle}>
            <IconPlus size={16} color="#FFFFFF" />
          </View>
          <Text style={s.addExpenseBtnText}>
            {t('expenses.add', { defaultValue: 'Record Expense' })}
          </Text>
        </PressableMotion>

        <PressableMotion
          scaleOnPress={0.97}
          style={s.reportsBtn}
          onPress={() => router.push('/expenses/reports')}
          accessibilityRole="button"
          accessibilityLabel="Expense reports"
        >
          <IconChartBar size={16} color="#1E293B" />
          <Text style={s.reportsBtnText}>
            {t('expenses.reports', { defaultValue: 'Reports' })}
          </Text>
        </PressableMotion>

        {!query.data && cached && (
          <View style={s.offlineBadge}>
            <Text style={s.offlineBadgeText}>
              {t('sync.offline', { defaultValue: 'Offline' })}
            </Text>
          </View>
        )}
      </View>

      {/* 3. Aggregate Financial Summary KPI Grid */}
      <MotionView delay={30} duration={240} translateY={4}>
        <View style={s.kpiGrid}>
          {/* Today's Expense */}
          <View style={s.kpiCard}>
            <View style={[s.kpiIconWrapper, { backgroundColor: '#FEE2E2' }]}>
              <IconIndianRupee size={15} color="#DC2626" />
            </View>
            <Text style={s.kpiLabel}>TODAY&#39;S SPEND</Text>
            <Text
              style={[
                s.kpiValue,
                { color: (dashboard?.todayExpense ?? 0) > 0 ? '#DC2626' : '#07152F' },
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
            >
              {formatCurrencyINR(dashboard?.todayExpense ?? 0, locale)}
            </Text>
            <Text style={s.kpiSub}>
              {dashboard?.todayExpenseCount ?? 0}{' '}
              {(dashboard?.todayExpenseCount ?? 0) === 1 ? 'voucher' : 'vouchers'}
            </Text>
          </View>

          {/* This Month's Expense */}
          <View style={s.kpiCard}>
            <View style={[s.kpiIconWrapper, { backgroundColor: '#EFF6FF' }]}>
              <IconExpensesReceipt size={15} color="#2563EB" />
            </View>
            <Text style={s.kpiLabel}>THIS MONTH</Text>
            <Text
              style={s.kpiValue}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
            >
              {formatCurrencyINR(dashboard?.monthlyExpense ?? 0, locale)}
            </Text>
            <Text style={s.kpiSub}>
              {dashboard?.monthlyExpenseCount ?? 0} vouchers logged
            </Text>
          </View>

          {/* Top Category (if available) */}
          {dashboard?.topCategory && (
            <View style={s.kpiCard}>
              <View style={[s.kpiIconWrapper, { backgroundColor: '#FEF3C7' }]}>
                <Text style={{ fontSize: 13 }}>⭐</Text>
              </View>
              <Text style={s.kpiLabel}>TOP CATEGORY</Text>
              <Text
                style={[s.kpiValue, { fontSize: 13.5, color: '#B45309' }]}
                numberOfLines={1}
              >
                {dashboard.topCategory.categoryName}
              </Text>
              <Text style={s.kpiSub} numberOfLines={1}>
                {formatCurrencyINR(dashboard.topCategory.amount, locale)}
              </Text>
            </View>
          )}
        </View>
      </MotionView>

      {/* 4. Search & Filter Section */}
      <MotionView delay={50} duration={240} translateY={4}>
        <View style={s.searchFilterSection}>
          <View style={s.searchContainer}>
            <TextInput
              style={s.searchInput}
              placeholder="Search category, notes, amount, method…"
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

          {/* Segmented Status Tabs */}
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

          {/* Optional Category Quick Chips Horizontal Scroller */}
          {categories.length > 1 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={s.categoryChipsScroll}
            >
              <PressableMotion
                scaleOnPress={0.96}
                style={[
                  s.categoryChip,
                  selectedCategory === null && s.categoryChipSelected,
                ]}
                onPress={() => setSelectedCategory(null)}
              >
                <Text
                  style={[
                    s.categoryChipText,
                    selectedCategory === null && s.categoryChipTextSelected,
                  ]}
                >
                  All Categories
                </Text>
              </PressableMotion>
              {categories.map((c) => {
                const isSelected = selectedCategory === c.id;
                const visual = getCategoryVisual(c.name);
                return (
                  <PressableMotion
                    key={c.id}
                    scaleOnPress={0.96}
                    style={[
                      s.categoryChip,
                      isSelected && s.categoryChipSelected,
                    ]}
                    onPress={() =>
                      setSelectedCategory(isSelected ? null : c.id)
                    }
                  >
                    <CategoryLucideIcon iconName={visual.iconName} size={13} color={isSelected ? '#0D8A58' : visual.textColor} />
                    <Text
                      style={[
                        s.categoryChipText,
                        isSelected && s.categoryChipTextSelected,
                      ]}
                    >
                      {c.name}
                    </Text>
                  </PressableMotion>
                );
              })}
            </ScrollView>
          )}
        </View>
      </MotionView>

      {/* 5. Section Header */}
      <View style={s.sectionHeaderRow}>
        <Text style={s.sectionHeaderTitle}>Recent Expense Vouchers</Text>
        {query.isFetching ? (
          <ActivityIndicator size="small" color="#1E6E4E" />
        ) : (
          <View style={s.recordsCountPill}>
            <Text style={s.recordsCountText}>
              {filteredExpenses.length}{' '}
              {filteredExpenses.length === 1 ? 'entry' : 'entries'}
            </Text>
          </View>
        )}
      </View>
    </View>
  );

  const renderEmptyComponent = () => {
    if (query.isLoading && !syncData) {
      return (
        <ShimmerProvider>
          <View style={s.skeletonList}>
            {[1, 2, 3].map((k) => (
              <View key={k} style={s.skeletonCard}>
                <View style={s.skeletonRowTop}>
                  <SkeletonBox width={44} height={44} borderRadius={12} />
                  <View style={{ flex: 1, marginLeft: 12, gap: 6 }}>
                    <SkeletonBox width="60%" height={16} borderRadius={6} />
                    <SkeletonBox width="40%" height={13} borderRadius={4} />
                  </View>
                  <SkeletonBox width={80} height={24} borderRadius={6} />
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
          <Text style={s.errorTitle}>Could not load expenses</Text>
          <Text style={s.errorDesc}>
            {t('expenses.loadFailed', {
              defaultValue: 'Expense vouchers could not be loaded. Check connection.',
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
          <IconExpensesReceipt size={36} color="#94A3B8" />
        </View>
        <Text style={s.emptyStateTitle}>No expense vouchers found</Text>
        <Text style={s.emptyStateDesc}>
          {search || activeTab !== 'ALL' || selectedCategory
            ? 'Try adjusting your search query, status tab or category filters.'
            : 'No operational expense vouchers have been recorded yet.'}
        </Text>
        <View style={s.emptyActionsRow}>
          {(search || activeTab !== 'ALL' || selectedCategory) && (
            <PressableMotion
              scaleOnPress={0.96}
              style={s.resetFilterBtn}
              onPress={() => {
                setSearch('');
                setActiveTab('ALL');
                setSelectedCategory(null);
              }}
            >
              <Text style={s.resetFilterBtnText}>Clear Filters</Text>
            </PressableMotion>
          )}
          <PressableMotion
            scaleOnPress={0.96}
            style={s.addExpenseQuickBtn}
            onPress={() => router.push('/expenses/new')}
          >
            <Text style={s.addExpenseQuickBtnText}>+ Record First Expense</Text>
          </PressableMotion>
        </View>
      </View>
    );
  };

  const renderExpenseItem = ({ item, index }: { item: Expense; index: number }) => {
    const categoryName = item.category?.name ?? t('expenses.expense', { defaultValue: 'Expense' });
    const visual = getCategoryVisual(categoryName);
    const methodInfo = getPaymentMethodInfo(item.paymentMethod);
    const isCancelled = item.status === 'CANCELLED';

    return (
      <MotionView
        delay={Math.min(index * 20, 180)}
        duration={220}
        translateY={4}
        style={s.cardWrapper}
      >
        <Pressable
          style={[s.expenseCard, isCancelled && s.expenseCardCancelled]}
          onPress={() =>
            router.push({
              pathname: '/expenses/[id]',
              params: { id: item.id },
            })
          }
          accessibilityRole="button"
          accessibilityLabel={`Expense ${categoryName} ${formatCurrencyINR(Number(item.amount), locale)}`}
        >
          <View style={s.cardTopRow}>
            {/* Category Icon Tile */}
            <View style={[s.categoryIconTile, { backgroundColor: visual.bgColor }]}>
              <CategoryLucideIcon iconName={visual.iconName} size={18} color={visual.textColor} strokeWidth={2} />
            </View>

            {/* Title & Metadata */}
            <View style={s.expenseInfoCol}>
              <View style={s.categoryNameRow}>
                <Text
                  style={[s.categoryNameText, isCancelled && s.textMutedLineThrough]}
                  numberOfLines={1}
                >
                  {categoryName}
                </Text>
                {isCancelled && (
                  <View style={s.cancelledBadge}>
                    <Text style={s.cancelledBadgeText}>CANCELLED</Text>
                  </View>
                )}
              </View>

              <View style={s.metaRow}>
                <Text style={s.dateText}>
                  {formatDate(item.expenseDate, locale)}
                </Text>
                <Text style={s.metaDot}>•</Text>
                <View style={s.methodBadge}>
                  <PaymentMethodLucideIcon iconName={methodInfo.iconName} size={12} color="#64748B" strokeWidth={2} />
                  <Text style={s.methodBadgeText}>{methodInfo.label}</Text>
                </View>
              </View>

              {item.notes ? (
                <Text style={s.notesSnippet} numberOfLines={1}>
                  {item.notes}
                </Text>
              ) : null}
            </View>

            {/* Amount & Chevron */}
            <View style={s.amountCol}>
              <Text
                style={[
                  s.amountText,
                  isCancelled ? s.amountTextCancelled : s.amountTextActive,
                ]}
                numberOfLines={1}
              >
                {formatCurrencyINR(Number(item.amount), locale)}
              </Text>
              <View style={s.chevronRow}>
                <IconChevronRight size={16} color="#94A3B8" />
              </View>
            </View>
          </View>
        </Pressable>
      </MotionView>
    );
  };

  return (
    <View style={s.outerContainer}>
      <Screen scroll={false} style={s.screenSafeArea} contentStyle={s.screenContent}>
        <FlatList
          data={filteredExpenses}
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
              colors={['#1E6E4E']}
              tintColor="#1E6E4E"
            />
          }
          renderItem={renderExpenseItem}
        />
      </Screen>

      {/* Shared Bottom Navigation */}
      <BrickBottomNav activeTab="accounts" />
    </View>
  );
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
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 6,
    gap: 10,
  },
  addExpenseBtn: {
    flex: 1.4,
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
  addExpenseBtnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  reportsBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  reportsBtnText: {
    color: '#1E293B',
    fontSize: 14,
    fontWeight: '700',
  },
  offlineBadge: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  offlineBadgeText: {
    fontSize: 11,
    fontWeight: '700',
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
    fontSize: 9.5,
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
    marginBottom: 8,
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
  categoryChipsScroll: {
    gap: 6,
    paddingVertical: 2,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 5,
  },
  categoryChipSelected: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  categoryChipEmoji: {
    fontSize: 12,
  },
  categoryChipText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#475569',
  },
  categoryChipTextSelected: {
    color: '#065F46',
    fontWeight: '700',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 8,
  },
  sectionHeaderTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#0F172A',
    letterSpacing: -0.1,
  },
  recordsCountPill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  recordsCountText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  cardWrapper: {
    paddingHorizontal: 16,
    marginBottom: 9,
  },
  expenseCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  expenseCardCancelled: {
    backgroundColor: '#FAFAFA',
    borderColor: '#E5E7EB',
    opacity: 0.75,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  categoryIconTile: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  categoryEmoji: {
    fontSize: 20,
  },
  expenseInfoCol: {
    flex: 1,
    paddingRight: 6,
  },
  categoryNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 3,
  },
  categoryNameText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    letterSpacing: -0.1,
  },
  textMutedLineThrough: {
    textDecorationLine: 'line-through',
    color: '#94A3B8',
  },
  cancelledBadge: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  cancelledBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#DC2626',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dateText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  metaDot: {
    fontSize: 10,
    color: '#CBD5E1',
  },
  methodBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  methodBadgeEmoji: {
    fontSize: 10,
  },
  methodBadgeText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#475569',
  },
  notesSnippet: {
    fontSize: 11.5,
    color: '#94A3B8',
    marginTop: 3,
  },
  amountCol: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  amountText: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
    marginBottom: 3,
  },
  amountTextActive: {
    color: '#07152F',
  },
  amountTextCancelled: {
    color: '#94A3B8',
    textDecorationLine: 'line-through',
  },
  chevronRow: {
    paddingLeft: 4,
  },
  skeletonList: {
    paddingHorizontal: 16,
    gap: 10,
    marginTop: 6,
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
  errorCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FEE2E2',
    marginHorizontal: 16,
    marginTop: 12,
  },
  errorIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  errorTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#991B1B',
    marginBottom: 6,
  },
  errorDesc: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    marginBottom: 16,
  },
  retryButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: '#1E6E4E',
    borderRadius: 10,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  emptyStateCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginHorizontal: 16,
    marginTop: 12,
  },
  emptyIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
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
    marginBottom: 16,
  },
  emptyActionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  resetFilterBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 9,
    backgroundColor: '#F1F5F9',
  },
  resetFilterBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  addExpenseQuickBtn: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 9,
    backgroundColor: '#1E6E4E',
  },
  addExpenseQuickBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  listFooterSpacing: {
    height: 24,
  },
});
