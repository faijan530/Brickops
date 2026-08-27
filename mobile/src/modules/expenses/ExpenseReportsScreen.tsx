import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '@/core/state/app-store';
import { formatCurrencyINR, type SupportedLocale } from '@/core/i18n';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import {
  ShimmerProvider,
  SkeletonBox,
} from '@/design-system/components/BrickSkeleton';
import { MotionView, PressableMotion } from '@/design-system/motion';
import {
  AccountsHeaderIllustration,
  IconCalendar,
  IconChartBar,
  IconIndianRupee,
  IconShieldAlert,
} from '@/design-system/components/BrickIcons';
import { expensesApi } from './api';

type ReportTimeframe = 'DAILY' | 'MONTHLY';

export function ExpenseReportsScreen() {
  const { t } = useTranslation();
  const p = useAppStore((s) => s.activePlantId);
  const locale = (useAppStore((s) => s.locale) ?? 'en-IN') as SupportedLocale;

  const [activeTab, setActiveTab] = useState<ReportTimeframe>('DAILY');
  const [refreshing, setRefreshing] = useState(false);

  const daily = useQuery({
    queryKey: ['expenses', 'report', 'daily', p],
    queryFn: () => expensesApi.daily(p ?? undefined),
  });

  const monthly = useQuery({
    queryKey: ['expenses', 'report', 'monthly', p],
    queryFn: () => expensesApi.monthly(p ?? undefined),
  });

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.allSettled([daily.refetch(), monthly.refetch()]);
    } finally {
      setTimeout(() => setRefreshing(false), 400);
    }
  };

  const dailyRows = daily.data ?? [];
  const monthlyRows = monthly.data ?? [];

  const currentRows = activeTab === 'DAILY' ? dailyRows : monthlyRows;
  const isLoading = activeTab === 'DAILY' ? daily.isLoading : monthly.isLoading;
  const isError = activeTab === 'DAILY' ? daily.isError : monthly.isError;
  const isFetching = daily.isFetching || monthly.isFetching;

  // Aggregate metrics
  const stats = useMemo(() => {
    let total = 0;
    let max = 0;
    let totalCount = 0;

    currentRows.forEach((row) => {
      const amount = Number(row.totalAmount) || 0;
      total += amount;
      if (amount > max) max = amount;
      totalCount += row.expenseCount || 0;
    });

    const avg = currentRows.length > 0 ? total / currentRows.length : 0;

    return { total, max: max || 1, avg, totalCount, count: currentRows.length };
  }, [currentRows]);

  return (
    <View style={s.outerContainer}>
      <Screen scroll={false} style={s.screenSafeArea} contentStyle={s.screenContent}>
        {/* 1. Header */}
        <BrickScreenHeader
          title={t('expenses.reports', { defaultValue: 'Expense Reports' })}
          subtitle="Daily breakdowns, monthly trends & expenditure summaries"
          illustration={<AccountsHeaderIllustration width={120} height={96} />}
          showBack={true}
          onBack={() => router.back()}
          delay={0}
        />

        <ScrollView
          style={s.scrollView}
          contentContainerStyle={s.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void handleRefresh()}
              colors={['#1E6E4E']}
              tintColor="#1E6E4E"
            />
          }
        >
          {/* 2. Segmented Timeframe Switcher */}
          <MotionView delay={30} duration={240} translateY={4}>
            <View style={s.filterTabsRow}>
              <PressableMotion
                scaleOnPress={0.96}
                style={[s.filterTab, activeTab === 'DAILY' && s.filterTabSelected]}
                onPress={() => setActiveTab('DAILY')}
              >
                <Text
                  style={[
                    s.filterTabText,
                    activeTab === 'DAILY' && s.filterTabTextSelected,
                  ]}
                >
                  {t('expenses.daily', { defaultValue: 'Daily Breakdown' })}
                </Text>
              </PressableMotion>

              <PressableMotion
                scaleOnPress={0.96}
                style={[s.filterTab, activeTab === 'MONTHLY' && s.filterTabSelected]}
                onPress={() => setActiveTab('MONTHLY')}
              >
                <Text
                  style={[
                    s.filterTabText,
                    activeTab === 'MONTHLY' && s.filterTabTextSelected,
                  ]}
                >
                  {t('expenses.monthly', { defaultValue: 'Monthly Overview' })}
                </Text>
              </PressableMotion>
            </View>
          </MotionView>

          {/* 3. Summary Stats KPI Grid */}
          <MotionView delay={50} duration={240} translateY={4}>
            <View style={s.kpiGrid}>
              {/* Total Spending */}
              <View style={s.kpiCard}>
                <View style={[s.kpiIconWrapper, { backgroundColor: '#FEE2E2' }]}>
                  <IconIndianRupee size={15} color="#DC2626" />
                </View>
                <Text style={s.kpiLabel}>TOTAL SPENT</Text>
                <Text
                  style={[
                    s.kpiValue,
                    { color: stats.total > 0 ? '#DC2626' : '#07152F' },
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.75}
                >
                  {formatCurrencyINR(stats.total, locale)}
                </Text>
                <Text style={s.kpiSub}>
                  {stats.totalCount} vouchers in {stats.count}{' '}
                  {activeTab === 'DAILY' ? 'days' : 'months'}
                </Text>
              </View>

              {/* Average Spend */}
              <View style={s.kpiCard}>
                <View style={[s.kpiIconWrapper, { backgroundColor: '#EFF6FF' }]}>
                  <IconChartBar size={15} color="#2563EB" />
                </View>
                <Text style={s.kpiLabel}>
                  {activeTab === 'DAILY' ? 'DAILY AVG' : 'MONTHLY AVG'}
                </Text>
                <Text
                  style={s.kpiValue}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.75}
                >
                  {formatCurrencyINR(stats.avg, locale)}
                </Text>
                <Text style={s.kpiSub}>Average burn rate</Text>
              </View>
            </View>
          </MotionView>

          {/* 4. Section List Header */}
          <View style={s.sectionHeaderRow}>
            <Text style={s.sectionHeaderTitle}>
              {activeTab === 'DAILY' ? 'Day-wise Expenditure' : 'Month-wise Expenditure'}
            </Text>
            {isFetching ? (
              <ActivityIndicator size="small" color="#1E6E4E" />
            ) : (
              <View style={s.recordsCountPill}>
                <Text style={s.recordsCountText}>
                  {currentRows.length} {currentRows.length === 1 ? 'period' : 'periods'}
                </Text>
              </View>
            )}
          </View>

          {/* 5. Breakdown List Rows */}
          {isLoading ? (
            <ShimmerProvider>
              <View style={s.skeletonList}>
                {[1, 2, 3, 4].map((k) => (
                  <View key={k} style={s.skeletonCard}>
                    <SkeletonBox width="100%" height={18} borderRadius={4} />
                    <SkeletonBox width="100%" height={8} borderRadius={4} />
                  </View>
                ))}
              </View>
            </ShimmerProvider>
          ) : isError ? (
            <View style={s.errorCard}>
              <View style={s.errorIconCircle}>
                <IconShieldAlert size={28} color="#DC2626" />
              </View>
              <Text style={s.errorTitle}>Could not load report</Text>
              <Text style={s.errorDesc}>
                {t('reports.loadFailed', {
                  defaultValue: 'Report data could not be loaded.',
                })}
              </Text>
              <PressableMotion
                scaleOnPress={0.96}
                style={s.retryBtn}
                onPress={() => void handleRefresh()}
              >
                <Text style={s.retryBtnText}>Retry</Text>
              </PressableMotion>
            </View>
          ) : currentRows.length === 0 ? (
            <View style={s.emptyStateCard}>
              <View style={s.emptyIconCircle}>
                <IconCalendar size={36} color="#94A3B8" />
              </View>
              <Text style={s.emptyStateTitle}>No report records</Text>
              <Text style={s.emptyStateDesc}>
                {t('reports.empty', {
                  defaultValue: 'No expense records found for this period.',
                })}
              </Text>
            </View>
          ) : (
            <View style={s.rowsListWrapper}>
              {currentRows.map((item, idx) => {
                const label = 'date' in item ? item.date : item.month;
                const amount = Number(item.totalAmount) || 0;
                const ratio = Math.min(Math.max(amount / stats.max, 0.04), 1);

                return (
                  <MotionView
                    key={label}
                    delay={Math.min(idx * 20, 160)}
                    duration={200}
                    translateY={4}
                  >
                    <View style={s.reportItemCard}>
                      <View style={s.reportItemTopRow}>
                        <View style={s.reportItemLeft}>
                          <View style={s.calendarIconTile}>
                            <IconCalendar size={14} color="#1E6E4E" />
                          </View>
                          <Text style={s.reportDateLabel}>{label}</Text>
                        </View>

                        <View style={s.reportItemRight}>
                          <Text style={s.reportAmountText}>
                            {formatCurrencyINR(amount, locale)}
                          </Text>
                          <View style={s.entryCountPill}>
                            <Text style={s.entryCountText}>
                              {item.expenseCount} {item.expenseCount === 1 ? 'voucher' : 'vouchers'}
                            </Text>
                          </View>
                        </View>
                      </View>

                      {/* Visual Spend Proportion Bar */}
                      <View style={s.progressBarTrack}>
                        <View
                          style={[
                            s.progressBarFill,
                            { width: `${Math.round(ratio * 100)}%` },
                          ]}
                        />
                      </View>
                    </View>
                  </MotionView>
                );
              })}
            </View>
          )}

          <View style={s.bottomSpacer} />
        </ScrollView>
      </Screen>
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
  scrollView: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 40,
  },
  filterTabsRow: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    padding: 3,
    gap: 3,
    marginBottom: 12,
  },
  filterTab: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9,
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
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  filterTabTextSelected: {
    color: '#1E6E4E',
    fontWeight: '700',
  },
  kpiGrid: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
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
    fontSize: 16,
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
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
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
  rowsListWrapper: {
    gap: 9,
    marginTop: 4,
  },
  reportItemCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  reportItemTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  reportItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  calendarIconTile: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#E8F8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  reportDateLabel: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#0F172A',
    letterSpacing: -0.1,
  },
  reportItemRight: {
    alignItems: 'flex-end',
  },
  reportAmountText: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#07152F',
    letterSpacing: -0.2,
    marginBottom: 2,
  },
  entryCountPill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  entryCountText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#64748B',
  },
  progressBarTrack: {
    height: 5,
    backgroundColor: '#F1F5F9',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#1E6E4E',
    borderRadius: 3,
  },
  skeletonList: {
    gap: 10,
    marginTop: 6,
  },
  skeletonCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  errorCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FEE2E2',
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
  retryBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: '#1E6E4E',
    borderRadius: 10,
  },
  retryBtnText: {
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
  },
  bottomSpacer: {
    height: 32,
  },
});
