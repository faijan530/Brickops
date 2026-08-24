import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { useAppStore } from '@/core/state/app-store';
import { readReadCache, writeReadCache, type CachedRead } from '@/core/storage/read-cache';
import { refreshOfflineProfile } from '@/core/sync/offline-profile';
import { refreshSyncSummary } from '@/core/sync/outbox';
import { Screen } from '@/design-system/components/Screen';
import { BrickDatePickerModal } from '@/design-system/components/BrickDatePickerModal';
import { BrickLoadingSpinner } from '@/design-system/components/BrickLoadingSpinner';
import { HomeSkeleton } from '@/design-system/components/BrickSkeleton';
import { ExpandableMotionView, MotionView, PressableMotion } from '@/design-system/motion/BrickMotion';
import { colors } from '@/design-system/tokens';
import {
  IconBrickOpsLogo,
  IconCalendar,
  IconCheckBadge,
  IconChevronRight,
  IconFactory,
  IconFileChart,
  IconFilter,
  IconGlobe,
  IconTag,
  IconTargetArrow,
  IconTrendLine,
  IconUser,
  IconWallet,
} from '@/design-system/components/BrickIcons';
import { dashboardApi, type DashboardOverview, type DashboardPeriod } from './api';
import { buildDashboardCards, isValidCustomPeriod, orderDashboardCards } from './model';
import { KpiCard } from './KpiCard';

const periods: DashboardPeriod[] = ['TODAY', 'MTD', 'YTD', 'CUSTOM'];

export function DashboardHomeScreen() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const activePlantId = useAppStore((state) => state.activePlantId);
  const user = useAuthAccessStore((state) => state.user);
  const accessMode = useAuthAccessStore((state) => state.mode);
  const [period, setPeriod] = useState<DashboardPeriod>('TODAY');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [activePicker, setActivePicker] = useState<'from' | 'to' | null>(null);
  const [cached, setCached] = useState<CachedRead<DashboardOverview> | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const params = useMemo(
    () => ({
      ...(activePlantId ? { plantId: activePlantId } : {}),
      period,
      ...(period === 'CUSTOM' ? { dateFrom, dateTo } : {}),
    }),
    [activePlantId, period, dateFrom, dateTo]
  );

  const valid = isValidCustomPeriod(period, dateFrom, dateTo);
  const cacheKey = `dashboard:overview:${user?.tenantId ?? 'none'}:${user?.id ?? 'none'}:${activePlantId ?? 'all'}:${period}:${dateFrom}:${dateTo}`;
  const query = useQuery({
    queryKey: ['dashboard', 'overview', params],
    queryFn: () => dashboardApi.overview(params),
    enabled: valid && accessMode === 'OPERATIONAL',
  });
  const actions = useQuery({
    queryKey: ['dashboard', 'actions', params],
    queryFn: () => dashboardApi.actionItems(params),
    enabled: valid && accessMode === 'OPERATIONAL',
  });

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.allSettled([
        query.refetch(),
        actions.refetch(),
        qc.invalidateQueries({ queryKey: ['dashboard'] }),
      ]);
      if (user?.tenantId && user?.id) {
        const tasks: Promise<unknown>[] = [refreshSyncSummary(user.tenantId, user.id)];
        if (activePlantId) {
          tasks.push(
            refreshOfflineProfile({
              tenantId: user.tenantId,
              userId: user.id,
              plantId: activePlantId,
            }),
          );
        }
        await Promise.allSettled(tasks);
      }
    } catch {
      // Graceful offline behavior
    } finally {
      setTimeout(() => setRefreshing(false), 450);
    }
  }, [query, actions, qc, user, activePlantId]);

  useEffect(() => {
    if (user) void readReadCache<DashboardOverview>(cacheKey, user.tenantId, user.id).then(setCached);
  }, [cacheKey, user]);

  useEffect(() => {
    if (query.data && user) {
      void writeReadCache({
        key: cacheKey,
        tenantId: user.tenantId,
        userId: user.id,
        plantId: activePlantId,
        data: query.data,
      }).then(() => setCached({ data: query.data, updatedAt: new Date().toISOString() }));
    }
  }, [query.data, user, cacheKey, activePlantId]);

  const [expandedCards, setExpandedCards] = useState(false);

  const overview = query.data ?? cached?.data;
  const cards = overview ? orderDashboardCards(buildDashboardCards(overview), user?.role.name) : [];
  const visibleCards = expandedCards ? cards : cards.slice(0, 6);
  const attentionCount = actions.data
    ? actions.data.lowStock.length +
      actions.data.alerts.length +
      actions.data.labourOutstanding.length +
      actions.data.customerDue.length +
      actions.data.vendorPayable.length
    : 0;

  const isInitialLoading = !overview && query.isLoading;

  if (isInitialLoading) {
    return (
      <Screen
        style={styles.screenSafeArea}
        contentStyle={styles.screenContent}
        refreshing={refreshing}
        onRefresh={handleRefresh}
      >
        <HomeSkeleton />
      </Screen>
    );
  }

  return (
    <Screen
      style={styles.screenSafeArea}
      contentStyle={styles.screenContent}
      refreshing={refreshing}
      onRefresh={handleRefresh}
    >
      {/* Header Container with darker green background & compact height */}
      <MotionView delay={0} duration={260} translateY={6}>
        <View style={styles.headerContainer}>
          <View style={styles.headerTitles}>
            <Text style={styles.welcomeText}>
              {t('dashboard.welcomeBack', { defaultValue: 'Welcome back,' })}
            </Text>
            <Text style={styles.title}>{t('dashboard.title')}</Text>
            <View style={styles.userBadgePill}>
              <Text style={styles.subtitle}>{user?.fullName || 'testing'}</Text>
              <IconCheckBadge size={15} color="#0D8A58" />
            </View>
          </View>

          <PressableMotion
            accessibilityRole="button"
            accessibilityLabel={t('language.changeTitle')}
            style={styles.globeButton}
            scaleOnPress={0.96}
            onPress={() => router.push('/language')}
          >
            <IconGlobe size={22} color="#101828" />
          </PressableMotion>
        </View>
      </MotionView>

      {/* Main Body */}
      <View style={styles.bodyContainer}>
        {/* Date Filter Control */}
        <MotionView delay={40} duration={260} translateY={8}>
          <View style={styles.filterContainer}>
            {periods.map((item, index) => {
              const isSelected = period === item;
              const label = t(`dashboard.${item.toLowerCase()}`);
              return (
                <View key={item} style={styles.filterSegmentWrapper}>
                  {index > 0 && !isSelected && period !== periods[index - 1] && (
                    <View style={styles.filterDivider} />
                  )}
                  <PressableMotion
                    onPress={() => setPeriod(item)}
                    scaleOnPress={0.98}
                    style={[
                      styles.filterSegment,
                      isSelected && styles.filterSegmentSelected,
                      !isSelected && item === 'CUSTOM' && styles.filterSegmentCustom,
                    ]}
                  >
                    {isSelected && item === 'TODAY' && (
                      <View style={styles.segmentIcon}>
                        <IconCalendar size={14} color="#FFFFFF" />
                      </View>
                    )}
                    <Text style={isSelected ? styles.filterTextSelected : styles.filterText}>
                      {label}
                    </Text>
                    {isSelected && query.isFetching && (
                      <View style={{ marginLeft: 4 }}>
                        <BrickLoadingSpinner size="sm" color="#FFFFFF" trackColor="rgba(255,255,255,0.3)" />
                      </View>
                    )}
                    {!isSelected && item === 'CUSTOM' && (
                      <View style={styles.segmentIconRight}>
                        <IconCalendar size={14} color="#64748B" />
                      </View>
                    )}
                    {isSelected && item === 'CUSTOM' && !query.isFetching && (
                      <View style={styles.segmentIconRight}>
                        <IconCalendar size={14} color="#FFFFFF" />
                      </View>
                    )}
                  </PressableMotion>
                </View>
              );
            })}
          </View>
        </MotionView>

        {/* Custom Date Range Picker Inputs */}
        <ExpandableMotionView expanded={period === 'CUSTOM'}>
          {period === 'CUSTOM' ? (
            <View style={styles.customContainer}>
              <View style={styles.customInputsRow}>
                <View style={styles.customInputWrapper}>
                  <Text style={styles.customInputLabel}>
                    {t('dashboard.from', { defaultValue: 'From (YYYY-MM-DD)' })}
                  </Text>
                  <PressableMotion
                    style={styles.customInputBox}
                    onPress={() => setActivePicker('from')}
                    scaleOnPress={0.985}
                    accessibilityRole="button"
                    accessibilityLabel={t('dashboard.selectStartDate', { defaultValue: 'Select start date' })}
                  >
                    <IconCalendar size={15} color="#0D8A58" />
                    <Text
                      style={[
                        styles.customDateText,
                        !dateFrom && styles.customPlaceholderText,
                      ]}
                      numberOfLines={1}
                    >
                      {dateFrom || t('dashboard.selectStartDate', { defaultValue: 'Select start date' })}
                    </Text>
                  </PressableMotion>
                </View>

                <View style={styles.customInputWrapper}>
                  <Text style={styles.customInputLabel}>
                    {t('dashboard.to', { defaultValue: 'To (YYYY-MM-DD)' })}
                  </Text>
                  <PressableMotion
                    style={styles.customInputBox}
                    onPress={() => setActivePicker('to')}
                    scaleOnPress={0.985}
                    accessibilityRole="button"
                    accessibilityLabel={t('dashboard.selectEndDate', { defaultValue: 'Select end date' })}
                  >
                    <IconCalendar size={15} color="#0D8A58" />
                    <Text
                      style={[
                        styles.customDateText,
                        !dateTo && styles.customPlaceholderText,
                      ]}
                      numberOfLines={1}
                    >
                      {dateTo || t('dashboard.selectEndDate', { defaultValue: 'Select end date' })}
                    </Text>
                  </PressableMotion>
                </View>
              </View>

              <PressableMotion
                style={styles.applyFilterButton}
                scaleOnPress={0.985}
                onPress={() => {
                  if (valid) {
                    void query.refetch();
                    void actions.refetch();
                  }
                }}
              >
                {query.isFetching ? (
                  <BrickLoadingSpinner size="sm" color="#0D8A58" />
                ) : (
                  <IconFilter size={15} color="#0D8A58" />
                )}
                <Text style={styles.applyFilterText}>
                  {t('dashboard.applyFilter', { defaultValue: 'Apply Filter' })}
                </Text>
              </PressableMotion>
            </View>
          ) : null}
        </ExpandableMotionView>

        {!query.data && cached ? (
          <Text style={styles.cached}>
            {t('dashboard.cached', { time: new Date(cached.updatedAt).toLocaleTimeString() })}
          </Text>
        ) : null}
        {query.isError && !overview ? (
          <Text style={styles.error}>{t('dashboard.loadFailed')}</Text>
        ) : null}

        {/* 2-Column KPI Grid - 6 cards default */}
        <MotionView delay={80} duration={260} translateY={8}>
          <View style={[styles.grid, query.isFetching && { opacity: 0.88 }]}>
            {visibleCards.map((card) => (
              <KpiCard key={card.key} card={card} label={t(`dashboard.${card.key}`)} />
            ))}
          </View>
        </MotionView>

        {/* Show More / Show Less Toggle Button */}
        {cards.length > 6 ? (
          <PressableMotion
            style={styles.toggleCardsButton}
            scaleOnPress={0.985}
            onPress={() => setExpandedCards(!expandedCards)}
          >
            <Text style={styles.toggleCardsText}>
              {expandedCards
                ? t('dashboard.showLess', { defaultValue: 'Show less' })
                : t('dashboard.showMore', { defaultValue: `Show more (${cards.length - 6})` })}
            </Text>
            <Text style={styles.toggleCardsIcon}>{expandedCards ? '▲' : '▼'}</Text>
          </PressableMotion>
        ) : null}

        {/* Action Centre & Reports Cards */}
        <MotionView delay={120} duration={260} translateY={8}>
          <View style={styles.actionRow}>
            <PressableMotion
              style={styles.actionCard}
              scaleOnPress={0.985}
              onPress={() => router.push('/action-centre')}
            >
              <View style={styles.actionCardHeader}>
                <View style={styles.actionIconBoxOrange}>
                  <IconTargetArrow size={18} color="#EA580C" />
                </View>
                <View style={styles.circularChevronNeutral}>
                  <IconChevronRight size={11} color="#64748B" />
                </View>
              </View>

              <View style={styles.actionCardMiddle}>
                <Text style={styles.actionCardTitle}>
                  {t('dashboard.actionCentre', { defaultValue: 'Action centre' })}
                </Text>
                <Text style={styles.actionCardSubtitle} numberOfLines={2}>
                  {t('dashboard.actionSubtitle', {
                    defaultValue: 'Track and manage your pending actions',
                  })}
                </Text>
              </View>

              <View style={styles.actionDivider} />

              <View style={styles.actionFooterRow}>
                <View style={styles.actionBadgeBoxOrange}>
                  <Text style={styles.actionBadgeNumber}>{attentionCount || 1}</Text>
                </View>
                <View style={styles.actionFooterTextCol}>
                  <Text style={styles.actionFooterTitle} numberOfLines={1}>
                    {t('dashboard.pendingActions', { defaultValue: 'Pending actions' })}
                  </Text>
                  <Text style={styles.actionFooterSubtitle} numberOfLines={1}>
                    {t('dashboard.needsAttention', { defaultValue: 'Needs your attention' })}
                  </Text>
                </View>
              </View>
            </PressableMotion>

            <PressableMotion
              style={styles.actionCard}
              scaleOnPress={0.985}
              onPress={() => router.push('/reports')}
            >
              <View style={styles.actionCardHeader}>
                <View style={styles.actionIconBoxPurple}>
                  <IconFileChart size={18} color="#6366F1" />
                </View>
                <View style={styles.circularChevronNeutral}>
                  <IconChevronRight size={11} color="#64748B" />
                </View>
              </View>

              <View style={styles.actionCardMiddle}>
                <Text style={styles.actionCardTitle}>
                  {t('dashboard.reports', { defaultValue: 'Reports' })}
                </Text>
                <Text style={styles.actionCardSubtitle} numberOfLines={2}>
                  {t('dashboard.reportsSubtitle', {
                    defaultValue: 'Insights and performance at a glance',
                  })}
                </Text>
              </View>

              <View style={styles.reportsFooterContainer}>
                <View style={styles.reportsIconCirclePurple}>
                  <IconTrendLine size={14} color="#6366F1" />
                </View>
                <View style={styles.actionFooterTextCol}>
                  <Text style={styles.actionFooterTitle} numberOfLines={1}>
                    {t('dashboard.viewAllReports', { defaultValue: 'View all reports' })}
                  </Text>
                  <Text style={styles.actionFooterSubtitle} numberOfLines={1}>
                    {t('dashboard.exploreInsights', { defaultValue: 'Explore detailed insights' })}
                  </Text>
                </View>
              </View>
            </PressableMotion>
          </View>
        </MotionView>

        {/* Quick Actions 2-Column Grid */}
        <MotionView delay={160} duration={260} translateY={8}>
          <View style={styles.quickSection}>
            <Text style={styles.sectionTitle}>{t('dashboard.quickActions')}</Text>
            <View style={styles.quickGrid}>
              <PressableMotion
                style={styles.quickCard}
                scaleOnPress={0.985}
                onPress={() => router.push('/(tabs)/operations')}
              >
                <View style={styles.quickIconTile}>
                  <IconFactory size={20} color="#0D8A58" />
                </View>
                <Text style={styles.quickLabel} numberOfLines={2}>
                  {t('dashboard.recordProduction')}
                </Text>
                <View style={styles.circularChevronSm}>
                  <IconChevronRight size={12} color="#0D8A58" />
                </View>
              </PressableMotion>

              <PressableMotion
                style={styles.quickCard}
                scaleOnPress={0.985}
                onPress={() => router.push('/(tabs)/operations')}
              >
                <View style={styles.quickIconTile}>
                  <IconTag size={20} color="#0D8A58" />
                </View>
                <Text style={styles.quickLabel} numberOfLines={2}>
                  {t('dashboard.newSale')}
                </Text>
                <View style={styles.circularChevronSm}>
                  <IconChevronRight size={12} color="#0D8A58" />
                </View>
              </PressableMotion>

              <PressableMotion
                style={styles.quickCard}
                scaleOnPress={0.985}
                onPress={() => router.push('/(tabs)/accounts')}
              >
                <View style={styles.quickIconTile}>
                  <IconUser size={20} color="#0D8A58" />
                </View>
                <Text style={styles.quickLabel} numberOfLines={2}>
                  {t('dashboard.customerPayment')}
                </Text>
                <View style={styles.circularChevronSm}>
                  <IconChevronRight size={12} color="#0D8A58" />
                </View>
              </PressableMotion>

              <PressableMotion
                style={styles.quickCard}
                scaleOnPress={0.985}
                onPress={() => router.push('/(tabs)/accounts')}
              >
                <View style={styles.quickIconTile}>
                  <IconWallet size={20} color="#0D8A58" />
                </View>
                <Text style={styles.quickLabel} numberOfLines={2}>
                  {t('dashboard.addExpense')}
                </Text>
                <View style={styles.circularChevronSm}>
                  <IconChevronRight size={12} color="#0D8A58" />
                </View>
              </PressableMotion>
            </View>
          </View>
        </MotionView>

        {/* BrickOps Marketing / Operations Hero Banner Card */}
        <MotionView delay={200} duration={260} translateY={8}>
          <View style={styles.bannerCard}>
            <Image
              source={require('../../../assets/hero_banner.jpg')}
              style={styles.bannerImage}
              resizeMode="cover"
            />
            <View style={styles.bannerOverlay} />
            <View style={styles.bannerContent}>
              <View style={styles.bannerLogoRow}>
                <IconBrickOpsLogo size={20} color="#0D8A58" />
                <Text style={styles.bannerLogoText}>BrickOps</Text>
              </View>
              <Text style={styles.bannerHeadline}>
                Manufacture better.
                {'\n'}
                Operate smarter.
              </Text>
              <Text style={styles.bannerSubtext}>Fly ash bricks. Stronger tomorrow.</Text>
              <View style={styles.bannerAccentBar} />
            </View>
          </View>
        </MotionView>
      </View>

      {/* Date Picker Modal */}
      <BrickDatePickerModal
        visible={activePicker !== null}
        onClose={() => setActivePicker(null)}
        title={
          activePicker === 'from'
            ? t('dashboard.selectStartDate', { defaultValue: 'Select start date' })
            : t('dashboard.selectEndDate', { defaultValue: 'Select end date' })
        }
        selectedDate={activePicker === 'from' ? dateFrom : dateTo}
        onSelectDate={(dateStr) => {
          if (activePicker === 'from') {
            setDateFrom(dateStr);
          } else if (activePicker === 'to') {
            setDateTo(dateStr);
          }
        }}
        minDate={activePicker === 'to' && dateFrom ? dateFrom : undefined}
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
    backgroundColor: '#F8F9FA',
  },
  headerContainer: {
    backgroundColor: '#C8EAD9',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 22,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitles: {
    gap: 3,
  },
  welcomeText: {
    color: '#0D8A58',
    fontSize: 13.5,
    fontWeight: '700',
  },
  title: {
    color: '#0F172A',
    fontSize: 27,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  userBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 3.5,
    borderRadius: 16,
    alignSelf: 'flex-start',
    gap: 6,
    marginTop: 2,
    borderWidth: 1,
    borderColor: '#D1FAE5',
    shadowColor: '#0D8A58',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  subtitle: {
    color: '#0F172A',
    fontSize: 13.5,
    fontWeight: '700',
  },
  globeButton: {
    width: 48,
    height: 48,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#A7D9BF',
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0D8A58',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
  },
  bodyContainer: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 88,
    gap: 12,
  },
  filterContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 4,
    height: 46,
  },
  filterSegmentWrapper: {
    flex: 1,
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
    flex: 1,
    height: '100%',
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  filterSegmentCustom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  filterSegmentSelected: {
    backgroundColor: '#0D8A58',
  },
  segmentIcon: {
    marginRight: 5,
  },
  segmentIconRight: {
    marginLeft: 5,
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
  customContainer: {
    gap: 10,
  },
  customInputsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  customInputWrapper: {
    flex: 1,
    gap: 6,
  },
  customInputLabel: {
    color: '#0F172A',
    fontSize: 12.5,
    fontWeight: '700',
  },
  customInputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    height: 48,
    paddingHorizontal: 12,
    gap: 8,
  },
  customDateText: {
    flex: 1,
    color: '#0F172A',
    fontSize: 13,
    fontWeight: '600',
  },
  customPlaceholderText: {
    color: '#94A3B8',
    fontWeight: '500',
  },
  applyFilterButton: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#DCFCE7',
    borderRadius: 14,
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  applyFilterText: {
    color: '#0D8A58',
    fontSize: 14,
    fontWeight: '700',
  },
  cached: {
    color: colors.warning,
    fontSize: 13,
  },
  error: {
    color: colors.danger,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  toggleCardsButton: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 2,
    elevation: 1,
  },
  toggleCardsText: {
    color: '#0D8A58',
    fontSize: 13.5,
    fontWeight: '700',
  },
  toggleCardsIcon: {
    color: '#0D8A58',
    fontSize: 10,
    fontWeight: '700',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 4,
  },
  actionCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    padding: 12,
    justifyContent: 'space-between',
    minHeight: 144,
  },
  actionCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
  },
  actionIconBoxOrange: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: '#FFF4ED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionIconBoxPurple: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: '#F0EEFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  circularChevronNeutral: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionCardMiddle: {
    gap: 2,
    marginTop: 8,
  },
  actionCardTitle: {
    color: '#0F172A',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  actionCardSubtitle: {
    color: '#64748B',
    fontSize: 10.5,
    fontWeight: '500',
    lineHeight: 14,
  },
  actionDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 8,
  },
  actionFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  actionBadgeBoxOrange: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#FFF4ED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBadgeNumber: {
    color: '#EA580C',
    fontSize: 15,
    fontWeight: '800',
  },
  actionFooterTextCol: {
    flex: 1,
    gap: 1,
  },
  actionFooterTitle: {
    color: '#0F172A',
    fontSize: 11,
    fontWeight: '700',
  },
  actionFooterSubtitle: {
    color: '#64748B',
    fontSize: 9.5,
    fontWeight: '500',
  },
  reportsFooterContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8F9FE',
    borderRadius: 10,
    paddingHorizontal: 7,
    paddingVertical: 5,
    marginTop: 8,
    gap: 7,
  },
  reportsIconCirclePurple: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  circularChevronSm: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 4,
  },
  quickSection: {
    gap: 10,
    marginTop: 8,
  },
  sectionTitle: {
    color: '#0F172A',
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  quickCard: {
    width: '48%',
    minHeight: 64,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#F0F2F5',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 2,
    elevation: 1,
  },
  quickIconTile: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickLabel: {
    flex: 1,
    color: '#0F172A',
    fontSize: 13,
    fontWeight: '700',
    marginLeft: 10,
  },
  bannerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
    marginTop: 8,
    minHeight: 146,
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  bannerImage: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: '52%',
    height: '100%',
    borderTopRightRadius: 20,
    borderBottomRightRadius: 20,
  },
  bannerOverlay: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: '52%',
    backgroundColor: '#FFFFFF',
  },
  bannerContent: {
    padding: 16,
    width: '54%',
    zIndex: 2,
    gap: 3,
  },
  bannerLogoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  bannerLogoText: {
    color: '#0F172A',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  bannerHeadline: {
    color: '#0F172A',
    fontSize: 15.5,
    fontWeight: '800',
    lineHeight: 20,
    letterSpacing: -0.2,
  },
  bannerSubtext: {
    color: '#64748B',
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  bannerAccentBar: {
    width: 32,
    height: 3.5,
    backgroundColor: '#0D8A58',
    borderRadius: 2,
    marginTop: 6,
  },
});
