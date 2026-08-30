import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { useAppStore } from '@/core/state/app-store';
import { formatCurrencyINR, formatDate, type SupportedLocale } from '@/core/i18n';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { BrickBrandFooter } from '@/design-system/components/BrickBrandFooter';
import { BrickConfirmModal } from '@/design-system/components/BrickConfirmModal';
import {
  ShimmerProvider,
  SkeletonBox,
} from '@/design-system/components/BrickSkeleton';
import { MotionView, PressableMotion } from '@/design-system/motion/BrickMotion';
import {
  AccountsHeaderIllustration,
  IconCheck,
  IconClock,
  IconIndianRupee,
  IconReceivePayment,
  IconShieldAlert,
  IconWallet,
} from '@/design-system/components/BrickIcons';
import { cashierApi, type CashierLedger } from './api';

const PAGE_SIZE = 15;

type TypeFilter =
  | 'ALL'
  | 'CUSTOMER_PAYMENT'
  | 'EXPENSE'
  | 'MANUAL_DEBIT'
  | 'OPENING_BALANCE'
  | 'REVERSAL';

function SearchIcon({ size = 15, color = '#64748B' }: { size?: number; color?: string }) {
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

function ArrowDownIcon({ size = 14, color = '#0D8A58' }: { size?: number; color?: string }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: 2, height: size * 0.7, backgroundColor: color, borderRadius: 1 }} />
      <View
        style={{
          position: 'absolute',
          bottom: size * 0.15,
          left: size * 0.25,
          width: size * 0.35,
          height: 2,
          backgroundColor: color,
          borderRadius: 1,
          transform: [{ rotate: '45deg' }],
        }}
      />
      <View
        style={{
          position: 'absolute',
          bottom: size * 0.15,
          right: size * 0.25,
          width: size * 0.35,
          height: 2,
          backgroundColor: color,
          borderRadius: 1,
          transform: [{ rotate: '-45deg' }],
        }}
      />
    </View>
  );
}

function ArrowUpIcon({ size = 14, color = '#DC2626' }: { size?: number; color?: string }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: 2, height: size * 0.7, backgroundColor: color, borderRadius: 1 }} />
      <View
        style={{
          position: 'absolute',
          top: size * 0.15,
          left: size * 0.25,
          width: size * 0.35,
          height: 2,
          backgroundColor: color,
          borderRadius: 1,
          transform: [{ rotate: '-45deg' }],
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: size * 0.15,
          right: size * 0.25,
          width: size * 0.35,
          height: 2,
          backgroundColor: color,
          borderRadius: 1,
          transform: [{ rotate: '45deg' }],
        }}
      />
    </View>
  );
}

export function CashierDetailScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const locale = (useAppStore((s) => s.locale) ?? 'en-IN') as SupportedLocale;
  const user = useAuthAccessStore((s) => s.user);
  const role = user?.role?.name;
  const canManage = role === 'Owner' || role === 'Manager';
  const qc = useQueryClient();

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('ALL');
  const [showReversed, setShowReversed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  // Queries
  const summaryQuery = useQuery({
    queryKey: ['cashier-summary', id],
    queryFn: () => cashierApi.summary(id!),
    enabled: Boolean(id),
  });

  const ledgerQuery = useQuery({
    queryKey: ['cashier-ledger', id],
    queryFn: () => cashierApi.ledger(id!),
    enabled: Boolean(id),
  });

  const listQuery = useQuery({
    queryKey: ['cashiers'],
    queryFn: () => cashierApi.list(),
  });

  const cashier = listQuery.data?.find((x) => x.id === id);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.allSettled([
        qc.invalidateQueries({ queryKey: ['cashier-summary', id] }),
        qc.invalidateQueries({ queryKey: ['cashier-ledger', id] }),
        qc.invalidateQueries({ queryKey: ['cashiers'] }),
      ]);
    } catch {
      // Graceful fallback
    } finally {
      setTimeout(() => setRefreshing(false), 400);
    }
  }, [qc, id]);

  const toggleStatus = () => {
    if (!cashier) return;
    setStatusError(null);
    setShowStatusModal(true);
  };

  const handleExecuteStatusToggle = async () => {
    if (!cashier) return;
    const newStatus = !cashier.isActive;
    setToggling(true);
    try {
      await cashierApi.update(cashier.id, newStatus);
      await Promise.allSettled([
        qc.invalidateQueries({ queryKey: ['cashiers'] }),
        qc.invalidateQueries({ queryKey: ['cashier-summary', id] }),
      ]);
      setShowStatusModal(false);
    } catch {
      setStatusError(
        t('cashier.statusUpdateFailed', { defaultValue: 'Failed to update cashier status.' })
      );
    } finally {
      setToggling(false);
    }
  };

  // Filter ledger rows
  const filteredRows = useMemo(() => {
    const raw = ledgerQuery.data?.rows ?? [];
    const qLower = search.trim().toLowerCase();

    return raw.filter((r) => {
      // 1. Reversed filter
      const isReversed = r.status === 'REVERSED' || r.transactionType.endsWith('_REVERSAL');
      if (!showReversed && isReversed) return false;

      // 2. Type filter
      if (typeFilter === 'CUSTOMER_PAYMENT' && r.transactionType !== 'CUSTOMER_PAYMENT') return false;
      if (typeFilter === 'EXPENSE' && r.transactionType !== 'EXPENSE') return false;
      if (typeFilter === 'MANUAL_DEBIT' && r.transactionType !== 'MANUAL_DEBIT') return false;
      if (typeFilter === 'OPENING_BALANCE' && r.transactionType !== 'OPENING_BALANCE') return false;
      if (typeFilter === 'REVERSAL' && !isReversed) return false;

      // 3. Search filter
      if (qLower) {
        const remarksMatch = r.remarks?.toLowerCase().includes(qLower);
        const typeMatch = r.transactionType?.toLowerCase().includes(qLower);
        const userMatch = r.createdByUser?.fullName?.toLowerCase().includes(qLower);
        if (!remarksMatch && !typeMatch && !userMatch) return false;
      }

      return true;
    });
  }, [ledgerQuery.data?.rows, showReversed, typeFilter, search]);

  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [loadingMore, setLoadingMore] = useState(false);

  const visibleRows = useMemo(
    () => filteredRows.slice(0, visibleCount),
    [filteredRows, visibleCount]
  );
  const hasMore = visibleCount < filteredRows.length;

  const handleLoadMore = useCallback(() => {
    if (loadingMore || !hasMore || ledgerQuery.isLoading) return;
    setLoadingMore(true);
    setTimeout(() => {
      setVisibleCount((prev) => Math.min(prev + PAGE_SIZE, filteredRows.length));
      setLoadingMore(false);
    }, 350);
  }, [loadingMore, hasMore, ledgerQuery.isLoading, filteredRows.length]);

  const renderFooter = useCallback(() => {
    if (ledgerQuery.isLoading) return null;

    if (loadingMore || (hasMore && filteredRows.length > PAGE_SIZE)) {
      return (
        <View style={styles.loadingFooter}>
          <ActivityIndicator size="small" color="#0D8A58" />
          <Text style={styles.loadingFooterText}>
            {t('common.loadingMore', {
              defaultValue: `Loading more transactions (${visibleRows.length}/${filteredRows.length})…`,
            })}
          </Text>
        </View>
      );
    }

    if (filteredRows.length > 0) {
      return (
        <>
          <View style={styles.endOfListContainer}>
            <View style={styles.endOfListCheckCircle}>
              <IconCheck size={12} color="#0D8A58" />
            </View>
            <Text style={styles.endOfListText}>
              {t('cashier.allLoaded', {
                defaultValue: `All ${filteredRows.length} transactions loaded`,
              })}
            </Text>
          </View>
          <BrickBrandFooter delay={100} />
        </>
      );
    }

    return <BrickBrandFooter delay={100} />;
  }, [ledgerQuery.isLoading, loadingMore, hasMore, filteredRows.length, visibleRows.length, t]);

  const summary = summaryQuery.data ?? {
    openingBalance: cashier?.openingBalance ?? '0',
    totalCredit: cashier?.totalCredit ?? '0',
    totalDebit: cashier?.totalDebit ?? '0',
    currentBalance: cashier?.currentBalance ?? '0',
  };

  const initials = useMemo(() => {
    const name = cashier?.user?.fullName?.trim() || '';
    if (!name) return 'CA';
    const parts = name.split(/\s+/);
    if (parts.length >= 2 && parts[0] && parts[1]) {
      return ((parts[0][0] || '') + (parts[1][0] || '')).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  }, [cashier?.user?.fullName]);

  return (
    <Screen
      scroll={false}
      style={styles.screenSafeArea}
      contentStyle={styles.screenContent}
    >
      {/* 1. Mint Screen Header */}
      <BrickScreenHeader
        title={cashier?.user?.fullName ?? t('cashier.title', { defaultValue: 'Cashier Account' })}
        subtitle={`${cashier?.plant?.name ?? 'Plant'} · ${
          cashier?.isActive
            ? t('cashier.active', { defaultValue: 'Active' })
            : t('cashier.inactive', { defaultValue: 'Inactive' })
        }`}
        illustration={<AccountsHeaderIllustration width={108} height={98} />}
        showBack={true}
        onBack={() => router.back()}
        delay={0}
      />

      {/* 2. Main Body */}
      <View style={styles.bodyContainer}>
        <FlatList
          data={visibleRows}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.3}
          initialNumToRender={PAGE_SIZE}
          maxToRenderPerBatch={PAGE_SIZE}
          windowSize={5}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              colors={['#0D8A58']}
              tintColor="#0D8A58"
            />
          }
          ListHeaderComponent={
            <View style={styles.headerContainer}>
              {/* Profile Card & Action Bar */}
              <View style={styles.profileCard}>
                <View style={styles.profileTop}>
                  <View
                    style={[
                      styles.avatarCircle,
                      !cashier?.isActive && styles.avatarCircleInactive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.avatarText,
                        !cashier?.isActive && styles.avatarTextInactive,
                      ]}
                    >
                      {initials}
                    </Text>
                  </View>

                  <View style={styles.profileMeta}>
                    <View style={styles.profileNameRow}>
                      <Text style={styles.profileName} numberOfLines={1}>
                        {cashier?.user?.fullName ?? 'Cashier'}
                      </Text>
                      <View
                        style={[
                          styles.statusBadge,
                          cashier?.isActive
                            ? styles.statusBadgeActive
                            : styles.statusBadgeInactive,
                        ]}
                      >
                        <View
                          style={[
                            styles.statusDot,
                            cashier?.isActive
                              ? styles.statusDotActive
                              : styles.statusDotInactive,
                          ]}
                        />
                        <Text
                          style={[
                            styles.statusBadgeText,
                            cashier?.isActive
                              ? styles.statusBadgeTextActive
                              : styles.statusBadgeTextInactive,
                          ]}
                        >
                          {cashier?.isActive
                            ? t('cashier.active', { defaultValue: 'Active' })
                            : t('cashier.inactive', { defaultValue: 'Inactive' })}
                        </Text>
                      </View>
                    </View>

                    <Text style={styles.profileSub}>
                      {cashier?.plant?.name}
                      {cashier?.user?.mobile ? ` · ${cashier.user.mobile}` : ''}
                    </Text>
                  </View>
                </View>

                {/* Primary Actions for Managers */}
                {canManage && (
                  <View style={styles.actionButtonGroup}>
                    {cashier?.isActive && (
                      <PressableMotion
                        style={styles.handoverPrimaryBtn}
                        scaleOnPress={0.98}
                        onPress={() =>
                          router.push({
                            pathname: '/cashiers/[id]/handover',
                            params: { id: id! },
                          })
                        }
                      >
                        <IconReceivePayment size={16} color="#FFFFFF" />
                        <Text style={styles.handoverPrimaryBtnText}>
                          {t('cashier.handover', { defaultValue: 'Cash Handover' })}
                        </Text>
                      </PressableMotion>
                    )}

                    <PressableMotion
                      style={[
                        styles.toggleStatusBtn,
                        !cashier?.isActive && styles.toggleStatusBtnActivate,
                      ]}
                      scaleOnPress={0.98}
                      disabled={toggling}
                      onPress={toggleStatus}
                    >
                      <Text
                        style={[
                          styles.toggleStatusBtnText,
                          !cashier?.isActive && styles.toggleStatusBtnTextActivate,
                        ]}
                      >
                        {cashier?.isActive
                          ? t('cashier.deactivate', { defaultValue: 'Deactivate' })
                          : t('cashier.activate', { defaultValue: 'Activate' })}
                      </Text>
                    </PressableMotion>
                  </View>
                )}
              </View>

              {/* 4 Summary Stat Cards */}
              <View style={styles.statsGrid}>
                {/* 1. Opening Balance */}
                <View style={styles.statCard}>
                  <View style={styles.statCardHeader}>
                    <Text style={styles.statLabel}>
                      {t('cashier.opening', { defaultValue: 'Opening Cash' })}
                    </Text>
                    <View style={[styles.statIconWrap, { backgroundColor: '#F3E8FF' }]}>
                      <IconWallet size={14} color="#7C3AED" />
                    </View>
                  </View>
                  <Text style={styles.statValue}>
                    {formatCurrencyINR(Number(summary.openingBalance), locale)}
                  </Text>
                  <Text style={styles.statSub}>
                    {t('cashier.openingNote', { defaultValue: 'Initial balance' })}
                  </Text>
                </View>

                {/* 2. Total Collections (Credit) */}
                <View style={styles.statCard}>
                  <View style={styles.statCardHeader}>
                    <Text style={styles.statLabel}>
                      {t('cashier.collections', { defaultValue: 'Collections' })}
                    </Text>
                    <View style={[styles.statIconWrap, { backgroundColor: '#E8F8F0' }]}>
                      <ArrowDownIcon size={14} color="#0D8A58" />
                    </View>
                  </View>
                  <Text style={[styles.statValue, styles.statCredit]}>
                    +{formatCurrencyINR(Number(summary.totalCredit), locale)}
                  </Text>
                  <Text style={styles.statSub}>
                    {t('cashier.collectionsNote', { defaultValue: 'Total cash received' })}
                  </Text>
                </View>

                {/* 3. Total Outflow (Debit) */}
                <View style={styles.statCard}>
                  <View style={styles.statCardHeader}>
                    <Text style={styles.statLabel}>
                      {t('cashier.outflow', { defaultValue: 'Outflow' })}
                    </Text>
                    <View style={[styles.statIconWrap, { backgroundColor: '#FEE2E2' }]}>
                      <ArrowUpIcon size={14} color="#DC2626" />
                    </View>
                  </View>
                  <Text style={[styles.statValue, styles.statDebit]}>
                    -{formatCurrencyINR(Number(summary.totalDebit), locale)}
                  </Text>
                  <Text style={styles.statSub}>
                    {t('cashier.outflowNote', { defaultValue: 'Expenses & handovers' })}
                  </Text>
                </View>

                {/* 4. Current Balance (Accountable Cash) */}
                <View style={[styles.statCard, styles.statCardHighlighted]}>
                  <View style={styles.statCardHeader}>
                    <Text style={[styles.statLabel, styles.statLabelHighlighted]}>
                      {t('cashier.balance', { defaultValue: 'Accountable Cash' })}
                    </Text>
                    <View style={[styles.statIconWrap, { backgroundColor: '#E0F2FE' }]}>
                      <IconIndianRupee size={14} color="#0284C7" />
                    </View>
                  </View>
                  <Text style={[styles.statValue, styles.statValueHighlighted]}>
                    {formatCurrencyINR(Number(summary.currentBalance), locale)}
                  </Text>
                  <Text style={[styles.statSub, styles.statSubHighlighted]}>
                    {t('cashier.balanceNote', { defaultValue: 'Current cash in hand' })}
                  </Text>
                </View>
              </View>

              {/* Ledger Section Header & Controls */}
              <View style={styles.ledgerHeaderSection}>
                <View style={styles.ledgerTitleRow}>
                  <Text style={styles.ledgerSectionTitle}>
                    {t('cashier.ledger', { defaultValue: 'Cashier ledger' })}
                  </Text>

                  {/* Show / Hide Reversed Vouchers Toggle */}
                  <PressableMotion
                    style={[
                      styles.reversedToggleBtn,
                      showReversed && styles.reversedToggleBtnActive,
                    ]}
                    scaleOnPress={0.96}
                    onPress={() => {
                      setShowReversed(!showReversed);
                      setVisibleCount(PAGE_SIZE);
                    }}
                  >
                    <IconClock size={13} color={showReversed ? '#7C3AED' : '#64748B'} />
                    <Text
                      style={[
                        styles.reversedToggleText,
                        showReversed && styles.reversedToggleTextActive,
                      ]}
                    >
                      {showReversed
                        ? t('cashier.hideReversed', { defaultValue: 'Hide Reversed' })
                        : t('cashier.showReversed', { defaultValue: 'Show Reversed' })}
                    </Text>
                  </PressableMotion>
                </View>

                {/* Search Bar */}
                <View style={styles.searchWrap}>
                  <SearchIcon size={15} color="#64748B" />
                  <TextInput
                    style={styles.searchInput}
                    placeholder={t('cashier.searchLedger', {
                      defaultValue: 'Search remarks, transactions...',
                    })}
                    placeholderTextColor="#94A3B8"
                    value={search}
                    onChangeText={(text) => {
                      setSearch(text);
                      setVisibleCount(PAGE_SIZE);
                    }}
                    autoCorrect={false}
                    clearButtonMode="while-editing"
                  />
                </View>

                {/* Transaction Type Filters */}
                <View style={styles.filterPillsRow}>
                  {(
                    [
                      { key: 'ALL', label: t('common.all', { defaultValue: 'All' }) },
                      { key: 'CUSTOMER_PAYMENT', label: t('cashier.typePayments', { defaultValue: 'Payments' }) },
                      { key: 'EXPENSE', label: t('cashier.typeExpenses', { defaultValue: 'Expenses' }) },
                      { key: 'MANUAL_DEBIT', label: t('cashier.typeHandovers', { defaultValue: 'Handovers' }) },
                      { key: 'OPENING_BALANCE', label: t('cashier.typeOpening', { defaultValue: 'Opening' }) },
                      { key: 'REVERSAL', label: t('cashier.typeReversals', { defaultValue: 'Reversals' }) },
                    ] as { key: TypeFilter; label: string }[]
                  ).map((filterItem) => {
                    const isSelected = typeFilter === filterItem.key;
                    return (
                      <PressableMotion
                        key={filterItem.key}
                        style={[
                          styles.filterPill,
                          isSelected && styles.filterPillSelected,
                        ]}
                        scaleOnPress={0.96}
                        onPress={() => {
                          setTypeFilter(filterItem.key);
                          setVisibleCount(PAGE_SIZE);
                        }}
                      >
                        <Text
                          style={[
                            styles.filterPillText,
                            isSelected && styles.filterPillTextSelected,
                          ]}
                        >
                          {filterItem.label}
                        </Text>
                      </PressableMotion>
                    );
                  })}
                </View>
              </View>
            </View>
          }
          ListEmptyComponent={
            ledgerQuery.isLoading ? (
              <ShimmerProvider>
                <View style={styles.loadingList}>
                  <SkeletonBox width="100%" height={90} borderRadius={14} style={styles.skeletonItem} />
                  <SkeletonBox width="100%" height={90} borderRadius={14} style={styles.skeletonItem} />
                  <SkeletonBox width="100%" height={90} borderRadius={14} style={styles.skeletonItem} />
                </View>
              </ShimmerProvider>
            ) : (
              <View style={styles.emptyLedger}>
                <IconClock size={36} color="#94A3B8" />
                <Text style={styles.emptyLedgerTitle}>
                  {t('cashier.noLedgerTitle', { defaultValue: 'No transactions found' })}
                </Text>
                <Text style={styles.emptyLedgerSub}>
                  {t('cashier.noLedgerSub', {
                    defaultValue: 'No cashier activity matches the selected filters.',
                  })}
                </Text>
              </View>
            )
          }
          renderItem={({ item, index }) => (
            <LedgerRowItem item={item} locale={locale} index={index} t={t} />
          )}
          ListFooterComponent={renderFooter}
        />
      </View>

      {/* Reusable Confirm Status Modal */}
      <BrickConfirmModal
        visible={showStatusModal}
        onClose={() => setShowStatusModal(false)}
        onConfirm={handleExecuteStatusToggle}
        variant={cashier?.isActive ? 'danger' : 'success'}
        title={
          cashier?.isActive
            ? t('cashier.deactivate', { defaultValue: 'Deactivate Cashier' })
            : t('cashier.activate', { defaultValue: 'Activate Cashier' })
        }
        subtitle={t('cashier.statusSubtitle', { defaultValue: 'Cashier Account Status' })}
        message={
          cashier?.isActive
            ? t('cashier.deactivateConfirm', {
                defaultValue: 'Are you sure you want to deactivate this cashier account?',
              })
            : t('cashier.activateConfirm', {
                defaultValue: 'Are you sure you want to activate this cashier account?',
              })
        }
        highlightLabel="CASHIER ACCOUNT"
        highlightAmount={formatCurrencyINR(Number(summaryQuery.data?.currentBalance ?? 0), locale)}
        highlightBadge={cashier?.isActive ? 'Status: Active' : 'Status: Inactive'}
        highlightRows={[
          {
            label: t('cashier.user', { defaultValue: 'Staff Member' }),
            value: cashier?.user?.fullName ?? 'Cashier Staff',
          },
          {
            label: t('management.plant', { defaultValue: 'Plant' }),
            value: cashier?.plant?.name ?? 'Assigned Plant',
          },
        ]}
        noticeText={
          statusError
            ? statusError
            : cashier?.isActive
            ? t('cashier.deactivateNotice', {
                defaultValue: 'Deactivating will prevent this cashier from recording new vouchers or receiving funds.',
              })
            : t('cashier.activateNotice', {
                defaultValue: 'Activating will allow this cashier to manage cash and handle plant vouchers.',
              })
        }
        noticeType={statusError || cashier?.isActive ? 'warning' : 'info'}
        confirmText={
          cashier?.isActive
            ? t('cashier.deactivate', { defaultValue: 'Deactivate' })
            : t('cashier.activate', { defaultValue: 'Activate' })
        }
        cancelText={t('common.cancel', { defaultValue: 'Cancel' })}
        loading={toggling}
      />
    </Screen>
  );
}

interface LedgerRowItemProps {
  item: CashierLedger;
  locale: SupportedLocale;
  index: number;
  t: (key: string, options?: any) => string;
}

function LedgerRowItem({ item, locale, index, t }: LedgerRowItemProps) {
  const isReversed = item.status === 'REVERSED' || item.transactionType.endsWith('_REVERSAL');
  const credit = Number(item.creditAmount) || 0;
  const debit = Number(item.debitAmount) || 0;
  const isCredit = credit > 0;
  const running = Number(item.runningBalance) || 0;

  // Pretty title
  const title = useMemo(() => {
    switch (item.transactionType) {
      case 'OPENING_BALANCE':
        return t('cashier.transOpening', { defaultValue: 'Opening Balance' });
      case 'CUSTOMER_PAYMENT':
        return t('cashier.transCustomerPayment', { defaultValue: 'Customer Payment' });
      case 'CUSTOMER_PAYMENT_REVERSAL':
        return t('cashier.transCustomerPaymentReversal', { defaultValue: 'Payment Reversal' });
      case 'EXPENSE':
        return t('cashier.transExpense', { defaultValue: 'Expense Voucher' });
      case 'EXPENSE_REVERSAL':
        return t('cashier.transExpenseReversal', { defaultValue: 'Expense Reversal' });
      case 'MANUAL_DEBIT':
        return t('cashier.transHandover', { defaultValue: 'Cash Handover' });
      case 'MANUAL_CREDIT':
        return t('cashier.transHandoverReceived', { defaultValue: 'Handover Received' });
      default:
        return item.transactionType.replaceAll('_', ' ');
    }
  }, [item.transactionType, t]);

  return (
    <MotionView delay={Math.min(index * 30, 200)} duration={240} translateY={6}>
      <View style={[styles.ledgerCard, isReversed && styles.ledgerCardReversed]}>
        <View style={styles.ledgerCardTop}>
          {/* Icon & Title */}
          <View style={styles.ledgerLeft}>
            <View
              style={[
                styles.ledgerIconWrap,
                isReversed
                  ? styles.ledgerIconReversed
                  : isCredit
                  ? styles.ledgerIconCredit
                  : styles.ledgerIconDebit,
              ]}
            >
              {isReversed ? (
                <IconShieldAlert size={14} color="#7C3AED" />
              ) : isCredit ? (
                <ArrowDownIcon size={14} color="#0D8A58" />
              ) : (
                <ArrowUpIcon size={14} color="#DC2626" />
              )}
            </View>

            <View style={styles.ledgerTitleWrap}>
              <View style={styles.ledgerTypeRow}>
                <Text style={styles.ledgerTitle} numberOfLines={1}>
                  {title}
                </Text>
                {isReversed && (
                  <View style={styles.reversedBadge}>
                    <Text style={styles.reversedBadgeText}>
                      {t('cashier.reversed', { defaultValue: 'REVERSED' })}
                    </Text>
                  </View>
                )}
              </View>
              <Text style={styles.ledgerDate}>
                {formatDate(item.transactionDate, locale)}
                {item.createdByUser?.fullName ? ` · by ${item.createdByUser.fullName}` : ''}
              </Text>
            </View>
          </View>

          {/* Amount & Running Balance */}
          <View style={styles.ledgerRight}>
            <Text
              style={[
                styles.ledgerAmount,
                isCredit ? styles.ledgerAmountCredit : styles.ledgerAmountDebit,
                isReversed && styles.ledgerAmountReversed,
              ]}
            >
              {isCredit ? '+' : '-'}
              {formatCurrencyINR(isCredit ? credit : debit, locale)}
            </Text>
            <Text style={styles.runningBalance}>
              {t('cashier.bal', { defaultValue: 'Bal:' })}{' '}
              {formatCurrencyINR(running, locale)}
            </Text>
          </View>
        </View>

        {/* Remarks / Reference Notes */}
        {item.remarks ? (
          <View style={styles.ledgerRemarksWrap}>
            <Text style={styles.ledgerRemarks} numberOfLines={2}>
              {item.remarks}
            </Text>
          </View>
        ) : null}
      </View>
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
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 32,
    gap: 10,
  },
  headerContainer: {
    gap: 14,
    marginBottom: 4,
  },
  profileCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    gap: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  profileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarCircle: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: '#E8F8F0',
    borderWidth: 2,
    borderColor: '#A7F3D0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarCircleInactive: {
    backgroundColor: '#F1F5F9',
    borderColor: '#CBD5E1',
  },
  avatarText: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0D8A58',
  },
  avatarTextInactive: {
    color: '#64748B',
  },
  profileMeta: {
    flex: 1,
  },
  profileNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  profileName: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 12,
    gap: 4,
  },
  statusBadgeActive: {
    backgroundColor: '#ECFDF5',
  },
  statusBadgeInactive: {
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
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  statusBadgeTextActive: {
    color: '#047857',
  },
  statusBadgeTextInactive: {
    color: '#64748B',
  },
  profileSub: {
    fontSize: 12,
    fontWeight: '500',
    color: '#64748B',
    marginTop: 2,
  },
  actionButtonGroup: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  handoverPrimaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#7C3AED',
    paddingVertical: 11,
    borderRadius: 12,
    gap: 6,
    shadowColor: '#7C3AED',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },
  handoverPrimaryBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  toggleStatusBtn: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleStatusBtnActivate: {
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
  },
  toggleStatusBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#DC2626',
  },
  toggleStatusBtnTextActivate: {
    color: '#0D8A58',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  statCard: {
    width: '48.5%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 13,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },
  statCardHighlighted: {
    backgroundColor: '#F0F9FF',
    borderColor: '#BAE6FD',
  },
  statCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  statLabelHighlighted: {
    color: '#0369A1',
  },
  statIconWrap: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statValue: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0F172A',
  },
  statValueHighlighted: {
    color: '#0369A1',
    fontSize: 17,
  },
  statCredit: {
    color: '#0D8A58',
  },
  statDebit: {
    color: '#DC2626',
  },
  statSub: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 2,
  },
  statSubHighlighted: {
    color: '#0284C7',
  },
  ledgerHeaderSection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    gap: 10,
  },
  ledgerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ledgerSectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  reversedToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    gap: 5,
  },
  reversedToggleBtnActive: {
    backgroundColor: '#F5F3FF',
    borderWidth: 1,
    borderColor: '#DDD6FE',
  },
  reversedToggleText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  reversedToggleTextActive: {
    color: '#7C3AED',
    fontWeight: '700',
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 11,
    paddingHorizontal: 11,
    height: 38,
    gap: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: '#0F172A',
    paddingVertical: 0,
  },
  filterPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  filterPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
  },
  filterPillSelected: {
    backgroundColor: '#0D8A58',
  },
  filterPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  filterPillTextSelected: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  ledgerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 13,
    gap: 8,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },
  ledgerCardReversed: {
    backgroundColor: '#FAF5FF',
    borderColor: '#E9D5FF',
    opacity: 0.85,
  },
  ledgerCardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  ledgerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  ledgerIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ledgerIconCredit: {
    backgroundColor: '#E8F8F0',
  },
  ledgerIconDebit: {
    backgroundColor: '#FEE2E2',
  },
  ledgerIconReversed: {
    backgroundColor: '#F3E8FF',
  },
  ledgerTitleWrap: {
    flex: 1,
  },
  ledgerTypeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  ledgerTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  reversedBadge: {
    backgroundColor: '#F3E8FF',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
  },
  reversedBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#7C3AED',
  },
  ledgerDate: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  ledgerRight: {
    alignItems: 'flex-end',
  },
  ledgerAmount: {
    fontSize: 14,
    fontWeight: '800',
  },
  ledgerAmountCredit: {
    color: '#0D8A58',
  },
  ledgerAmountDebit: {
    color: '#DC2626',
  },
  ledgerAmountReversed: {
    color: '#7C3AED',
  },
  runningBalance: {
    fontSize: 10,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 2,
  },
  ledgerRemarksWrap: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  ledgerRemarks: {
    fontSize: 11,
    color: '#475569',
    fontStyle: 'italic',
  },
  loadingList: {
    paddingVertical: 12,
    gap: 10,
  },
  skeletonItem: {
    marginBottom: 10,
  },
  emptyLedger: {
    padding: 28,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emptyLedgerTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  emptyLedgerSub: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
  },
  loadingFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 18,
  },
  loadingFooterText: {
    fontSize: 12,
    color: '#0D8A58',
    fontWeight: '700',
  },
  endOfListContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 16,
  },
  endOfListCheckCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#E8F8F0',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  endOfListText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
  },
});
