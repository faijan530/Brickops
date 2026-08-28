import React, { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '@/core/state/app-store';
import { Screen } from '@/design-system/components/Screen';
import { ActionCentreSkeleton } from '@/design-system/components/BrickSkeleton';
import { MotionView, PressableMotion } from '@/design-system/motion/BrickMotion';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { BrickBrandFooter } from '@/design-system/components/BrickBrandFooter';
import { BrickBottomNav } from '@/design-system/components/BrickBottomNav';
import { formatCurrencyINR, formatDate, formatNumber } from '@/core/i18n';
import {
  ActionCentreIllustration,
  IconCalendar,
  IconCalendarCheck,
  IconChevronRight,
  IconClock,
  IconCustomerEntity,
  IconFactory,
  IconLightbulb,
  IconList,
  IconStore,
  IconTarget,
  IconUsers,
} from '@/design-system/components/BrickIcons';
import { dashboardApi } from './api';
import { customersApi } from '../customers/api';
import { vendorsApi } from '../vendors/api';
import { classifyDateStatus, resolveActionCenterDestination } from './action-navigation';

type FilterType = 'ALL' | 'OVERDUE' | 'TODAY' | 'UPCOMING';

interface ActionItem {
  id: string;
  category:
    | 'customerDue'
    | 'vendorPayable'
    | 'labourOutstanding'
    | 'lowStock'
    | 'alert'
    | 'recentSales'
    | 'recentPurchases'
    | 'recentCollections'
    | 'recentVendorPayments';
  entityId?: string;
  customerId?: string;
  vendorId?: string;
  labourId?: string;
  saleId?: string;
  title: string;
  actionType: string;
  amountText: string;
  amountLabel: string;
  dateText: string;
  statusLabel: string;
  statusType: 'overdue' | 'today' | 'upcoming' | 'critical';
}

const ACTION_FILTERS: {
  type: FilterType;
  labelKey: string;
  defaultLabel: string;
  icon: (props: { size: number; color: string }) => React.ReactElement;
}[] = [
  { type: 'ALL', labelKey: 'dashboard.filterAll', defaultLabel: 'All', icon: IconList },
  { type: 'OVERDUE', labelKey: 'dashboard.filterOverdue', defaultLabel: 'Overdue', icon: IconClock },
  { type: 'TODAY', labelKey: 'dashboard.filterToday', defaultLabel: 'Today', icon: IconCalendar },
  { type: 'UPCOMING', labelKey: 'dashboard.filterUpcoming', defaultLabel: 'Upcoming', icon: IconCalendarCheck },
];

function getCategoryTheme(category: ActionItem['category']) {
  switch (category) {
    case 'customerDue':
      return { icon: '#0D8A58', bg: '#E8F8F0' };
    case 'vendorPayable':
      return { icon: '#2563EB', bg: '#EFF6FF' };
    case 'labourOutstanding':
      return { icon: '#0D9488', bg: '#E6FAF8' };
    case 'lowStock':
      return { icon: '#EA580C', bg: '#FFF4EC' };
    case 'alert':
      return { icon: '#E11D48', bg: '#FFF1F2' };
    case 'recentSales':
      return { icon: '#0D8A58', bg: '#E8F8F0' };
    case 'recentPurchases':
      return { icon: '#EA580C', bg: '#FFF4EC' };
    case 'recentCollections':
      return { icon: '#0D8A58', bg: '#E8F8F0' };
    case 'recentVendorPayments':
      return { icon: '#2563EB', bg: '#EFF6FF' };
    default:
      return { icon: '#64748B', bg: '#F1F5F9' };
  }
}

function getStatusTheme(statusType: ActionItem['statusType']) {
  switch (statusType) {
    case 'overdue':
      return { bg: '#FEF2F2', dot: '#DC2626', text: '#DC2626' };
    case 'today':
      return { bg: '#E8F8F0', dot: '#0D8A58', text: '#0D8A58' };
    case 'critical':
      return { bg: '#FFF1F2', dot: '#E11D48', text: '#E11D48' };
    case 'upcoming':
      return { bg: '#EFF6FF', dot: '#2563EB', text: '#2563EB' };
  }
}

export function ActionCentreScreen() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const plantId = useAppStore((s) => s.activePlantId);
  const locale = useAppStore((s) => s.locale) ?? 'en-IN';
  const [activeFilter, setActiveFilter] = useState<FilterType>('ALL');
  const [refreshing, setRefreshing] = useState(false);

  const query = useQuery({
    queryKey: ['dashboard', 'actions', plantId],
    queryFn: () => dashboardApi.actionItems({ ...(plantId ? { plantId } : {}), period: 'TODAY' }),
  });

  const vendorSyncQuery = useQuery({
    queryKey: ['vendors', 'sync'],
    queryFn: () => vendorsApi.sync(),
  });

  const customerSyncQuery = useQuery({
    queryKey: ['customers', 'sync'],
    queryFn: () => customersApi.sync(),
  });

  useFocusEffect(
    useCallback(() => {
      void query.refetch();
      void vendorSyncQuery.refetch();
      void customerSyncQuery.refetch();
    }, [query, vendorSyncQuery, customerSyncQuery])
  );

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.allSettled([
        query.refetch(),
        vendorSyncQuery.refetch(),
        customerSyncQuery.refetch(),
        qc.invalidateQueries({ queryKey: ['dashboard', 'actions'] }),
      ]);
    } catch {
      // Graceful offline behavior
    } finally {
      setTimeout(() => setRefreshing(false), 450);
    }
  }, [query, vendorSyncQuery, customerSyncQuery, qc]);

  const rawData = query.data;

  // Transform dynamic action items into unified card items
  const allItems: ActionItem[] = useMemo(() => {
    if (!rawData) return [];
    const items: ActionItem[] = [];

    // 1. Customer Dues (only positive authoritative outstanding balances)
    rawData.customerDue.forEach((c) => {
      const custSummary = customerSyncQuery.data?.summaries?.find((s) => s.customerId === c.customer.id);
      const effectiveAmount = custSummary ? Math.min(c.amount, Number(custSummary.currentOutstanding)) : c.amount;
      if (effectiveAmount <= 0) return; // Exclude settled dues (e.g. Ajmal)

      const { statusType } = classifyDateStatus(c.dueDate);
      const dateText = c.dueDate ? formatDate(c.dueDate, locale) : t('dashboard.asOfToday', { defaultValue: 'Pending' });
      const statusLabel =
        statusType === 'overdue'
          ? t('dashboard.overdue', { defaultValue: 'Overdue' })
          : statusType === 'today'
          ? t('dashboard.dueToday', { defaultValue: 'Due today' })
          : t('dashboard.upcoming', { defaultValue: 'Upcoming' });

      items.push({
        id: `c-${c.customer.id}`,
        category: 'customerDue',
        entityId: c.customer.id,
        customerId: c.customer.id,
        title: c.customer.name,
        actionType: t('dashboard.customerDue', { defaultValue: 'Customer due' }),
        amountText: formatCurrencyINR(effectiveAmount, locale),
        amountLabel: t('dashboard.dueAmount', { defaultValue: 'Due amount' }),
        dateText,
        statusLabel,
        statusType,
      });
    });

    // 2. Vendor Payables (only positive authoritative outstanding balances)
    rawData.vendorPayable.forEach((v) => {
      const vendSummary = vendorSyncQuery.data?.summaries?.find((s) => s.vendorId === v.vendor.id);
      const effectiveAmount = vendSummary ? Math.min(v.amount, Number(vendSummary.currentOutstanding)) : v.amount;
      if (effectiveAmount <= 0) return; // Exclude settled payables (e.g. MD IRFAN)

      const { statusType } = classifyDateStatus(v.dueDate);
      const dateText = v.dueDate ? formatDate(v.dueDate, locale) : t('dashboard.asOfToday', { defaultValue: 'Pending' });
      const statusLabel =
        statusType === 'overdue'
          ? t('dashboard.overdue', { defaultValue: 'Overdue' })
          : statusType === 'today'
          ? t('dashboard.dueToday', { defaultValue: 'Due today' })
          : t('dashboard.upcoming', { defaultValue: 'Upcoming' });

      items.push({
        id: `v-${v.vendor.id}`,
        category: 'vendorPayable',
        entityId: v.vendor.id,
        vendorId: v.vendor.id,
        title: v.vendor.name,
        actionType: t('dashboard.vendorPayable', { defaultValue: 'Vendor payable' }),
        amountText: formatCurrencyINR(effectiveAmount, locale),
        amountLabel: t('dashboard.dueAmount', { defaultValue: 'Due amount' }),
        dateText,
        statusLabel,
        statusType,
      });
    });

    // 3. Labour Outstanding (only positive outstanding balances)
    rawData.labourOutstanding.forEach((l) => {
      if (l.currentOutstanding <= 0) return;
      const { statusType } = classifyDateStatus(l.dueDate ?? l.updatedAt);
      const dateText = l.dueDate ? formatDate(l.dueDate, locale) : 'Today';
      const statusLabel =
        statusType === 'overdue'
          ? t('dashboard.overdue', { defaultValue: 'Overdue' })
          : statusType === 'today'
          ? t('dashboard.dueToday', { defaultValue: 'Due today' })
          : t('dashboard.upcoming', { defaultValue: 'Upcoming' });

      items.push({
        id: `l-${l.labour.id}-${l.plant.id}`,
        category: 'labourOutstanding',
        entityId: l.labour.id,
        labourId: l.labour.id,
        title: l.labour.name,
        actionType: t('dashboard.labourOutstanding', { defaultValue: 'Labour outstanding' }),
        amountText: formatCurrencyINR(l.currentOutstanding, locale),
        amountLabel: t('dashboard.outstanding', { defaultValue: 'Outstanding' }),
        dateText,
        statusLabel,
        statusType,
      });
    });

    // 4. Low Stock
    rawData.lowStock.forEach((s) => {
      items.push({
        id: `s-${s.id}`,
        category: 'lowStock',
        entityId: s.id,
        title: s.material.name,
        actionType: t('dashboard.lowStock', { defaultValue: 'Low raw material' }),
        amountText: `${formatNumber(s.currentQuantity, locale)} ${s.unit.code}`,
        amountLabel: t('dashboard.currentStock', { defaultValue: 'Current stock' }),
        dateText: 'Immediate',
        statusLabel: t('dashboard.reorder', { defaultValue: 'Reorder' }),
        statusType: 'critical',
      });
    });

    // 5. System Alerts
    rawData.alerts.forEach((a) => {
      items.push({
        id: `a-${a.id}`,
        category: 'alert',
        entityId: a.id,
        title: a.message,
        actionType: t('dashboard.attention', { defaultValue: 'System alert' }),
        amountText: a.severity,
        amountLabel: t('dashboard.severity', { defaultValue: 'Severity' }),
        dateText: 'Active',
        statusLabel: a.severity === 'CRITICAL' ? 'Critical' : 'Attention',
        statusType: 'critical',
      });
    });

    return items;
  }, [rawData, customerSyncQuery.data?.summaries, vendorSyncQuery.data?.summaries, locale, t]);

  // Filter items based on active tab
  const filteredItems = useMemo(() => {
    if (activeFilter === 'ALL') return allItems;
    if (activeFilter === 'OVERDUE') return allItems.filter((i) => i.statusType === 'overdue');
    if (activeFilter === 'TODAY') return allItems.filter((i) => i.statusType === 'today' || i.statusType === 'critical');
    if (activeFilter === 'UPCOMING') return allItems.filter((i) => i.statusType === 'upcoming');
    return allItems;
  }, [allItems, activeFilter]);

  const itemCountText = `${filteredItems.length} ${filteredItems.length === 1 ? 'item' : 'items'}`;

  const handleItemPress = useCallback((item: ActionItem) => {
    const destination = resolveActionCenterDestination({
      category: item.category,
      entityId: item.entityId,
      customerId: item.customerId,
      vendorId: item.vendorId,
      labourId: item.labourId,
      saleId: item.saleId,
    });
    if (destination) {
      router.push(destination.pathname as any);
    }
  }, []);

  if (!rawData && query.isLoading) {
    return (
      <Screen
        style={styles.screenSafeArea}
        contentStyle={styles.screenContent}
        refreshing={refreshing}
        onRefresh={handleRefresh}
      >
        <ActionCentreSkeleton />
      </Screen>
    );
  }

  return (
    <View style={styles.outerContainer}>
      <Screen
        style={styles.screenSafeArea}
        contentStyle={styles.screenContent}
        refreshing={refreshing}
        onRefresh={handleRefresh}
      >
        {/* 1. Reusable Mint Header */}
        <BrickScreenHeader
          title={t('dashboard.actionCentre', { defaultValue: 'Action centre' })}
          subtitle={t('dashboard.actionCentreDesc', {
            defaultValue: 'Track and manage important tasks\nthat need your attention.',
          })}
          illustration={<ActionCentreIllustration width={108} height={98} />}
          delay={0}
        />

        {/* 2. Main Body Container */}
        <View style={styles.bodyContainer}>
          {/* 4-Segment Capsule Filter Navigation Bar Matching Dashboard Control */}
          <MotionView delay={40} duration={260} translateY={8}>
            <View style={styles.filterContainer}>
              {ACTION_FILTERS.map((item, index) => {
                const isSelected = activeFilter === item.type;
                const label = t(item.labelKey, { defaultValue: item.defaultLabel });
                const IconComp = item.icon;
                return (
                  <View key={item.type} style={styles.filterSegmentWrapper}>
                    {index > 0 && !isSelected && activeFilter !== ACTION_FILTERS[index - 1]?.type && (
                      <View style={styles.filterDivider} />
                    )}
                    <PressableMotion
                      onPress={() => setActiveFilter(item.type)}
                      scaleOnPress={0.98}
                      style={[
                        styles.filterSegment,
                        isSelected && styles.filterSegmentSelected,
                      ]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      accessibilityLabel={label}
                    >
                      <View style={styles.segmentIcon}>
                        <IconComp size={14} color={isSelected ? '#FFFFFF' : '#64748B'} />
                      </View>
                      <Text
                        style={isSelected ? styles.filterTextSelected : styles.filterText}
                        numberOfLines={1}
                      >
                        {label}
                      </Text>
                    </PressableMotion>
                  </View>
                );
              })}
            </View>
          </MotionView>

          {/* Dynamic Status / Count Header */}
          <MotionView delay={80} duration={260} translateY={8}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionHeading}>
                {activeFilter === 'ALL' && (t('dashboard.pendingActions', { defaultValue: 'All pending tasks' }))}
                {activeFilter === 'OVERDUE' && (t('dashboard.overdueTasks', { defaultValue: 'Overdue tasks' }))}
                {activeFilter === 'TODAY' && (t('dashboard.todayTasks', { defaultValue: 'Tasks due today' }))}
                {activeFilter === 'UPCOMING' && (t('dashboard.upcomingTasks', { defaultValue: 'Upcoming tasks' }))}
              </Text>
              <View style={styles.itemCountBadge}>
                <Text style={styles.itemCountText}>{itemCountText}</Text>
              </View>
            </View>
          </MotionView>

          {/* Action Items List */}
          <MotionView delay={120} duration={260} translateY={8}>
            {filteredItems.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyText}>
                  {t('dashboard.noAttention', { defaultValue: 'No pending actions in this view.' })}
                </Text>
              </View>
            ) : (
              <View style={styles.cardListContainer}>
                {filteredItems.map((item) => {
                  const catTheme = getCategoryTheme(item.category);
                  const statusTheme = getStatusTheme(item.statusType);
                  return (
                    <PressableMotion
                      key={item.id}
                      style={styles.actionCard}
                      scaleOnPress={0.985}
                      onPress={() => handleItemPress(item)}
                    >
                      <View style={styles.cardTopRow}>
                        <View style={styles.cardTopLeft}>
                          <View style={[styles.entityIconTile, { backgroundColor: catTheme.bg }]}>
                            {item.category === 'customerDue' && <IconCustomerEntity size={24} color={catTheme.icon} />}
                            {item.category === 'vendorPayable' && <IconStore size={24} color={catTheme.icon} />}
                            {item.category === 'labourOutstanding' && <IconUsers size={24} color={catTheme.icon} />}
                            {item.category === 'lowStock' && <IconFactory size={24} color={catTheme.icon} />}
                            {item.category === 'alert' && <IconTarget size={24} color={catTheme.icon} />}
                            {item.category === 'recentSales' && <IconCustomerEntity size={24} color={catTheme.icon} />}
                            {item.category === 'recentPurchases' && <IconFactory size={24} color={catTheme.icon} />}
                            {item.category === 'recentCollections' && <IconCustomerEntity size={24} color={catTheme.icon} />}
                            {item.category === 'recentVendorPayments' && <IconStore size={24} color={catTheme.icon} />}
                          </View>
                          <View style={styles.entityTitleCol}>
                            <Text style={styles.entityName} numberOfLines={1}>{item.title}</Text>
                            <Text style={styles.actionType} numberOfLines={1}>{item.actionType}</Text>
                          </View>
                        </View>
                        <View style={styles.cardTopRight}>
                          <Text style={styles.amountText} numberOfLines={1}>{item.amountText}</Text>
                          <Text style={styles.amountLabel} numberOfLines={1}>{item.amountLabel}</Text>
                        </View>
                      </View>
                      <View style={styles.cardDivider} />
                      <View style={styles.cardBottomRow}>
                        <View style={styles.dateBlock}>
                          <View style={styles.calendarTile}><IconCalendar size={18} color="#475569" /></View>
                          <View style={styles.dateCol}>
                            <Text style={styles.dueOnLabel}>{t('dashboard.dueOn', { defaultValue: 'Due on' })}</Text>
                            <Text style={styles.dueDateText}>{item.dateText}</Text>
                          </View>
                        </View>
                        <View style={styles.cardBottomRight}>
                          <View style={[styles.statusPill, { backgroundColor: statusTheme.bg }]}>
                            <View style={[styles.statusDot, { backgroundColor: statusTheme.dot }]} />
                            <Text style={[styles.statusText, { color: statusTheme.text }]}>{item.statusLabel}</Text>
                          </View>
                          <View style={styles.chevronWrapper}><IconChevronRight size={16} color="#0D8A58" /></View>
                        </View>
                      </View>
                    </PressableMotion>
                  );
                })}
              </View>
            )}
          </MotionView>

          {/* Proactive Tip / Summary Card Banner */}
          <MotionView delay={160} duration={260} translateY={8}>
            <View style={styles.infoBanner}>
              <View style={styles.bannerIconTile}>
                <IconLightbulb size={22} color="#0D8A58" />
              </View>
              <View style={styles.bannerTextCol}>
                <Text style={styles.bannerTitle}>
                  {t('dashboard.stayOnTop', { defaultValue: 'Stay on top of your business' })}
                </Text>
                <Text style={styles.bannerSubtitle}>
                  {t('dashboard.stayOnTopDesc', {
                    defaultValue: 'Keep track of dues, follow-ups and\nimportant tasks in one place.',
                  })}
                </Text>
              </View>
              <View style={styles.bannerChevronWrapper}>
                <IconChevronRight size={16} color="#0D8A58" />
              </View>
            </View>
          </MotionView>

          {/* 3. Reusable BrickOps Bottom Brand Section */}
          <BrickBrandFooter delay={200} />
        </View>
      </Screen>

      {/* 4. Reusable Bottom Navigation Tab Bar */}
      <BrickBottomNav activeTab="home" />
    </View>
  );
}

const styles = StyleSheet.create({
  outerContainer: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },
  screenSafeArea: {
    backgroundColor: '#C8EAD9',
  },
  screenContent: {
    padding: 0,
    backgroundColor: '#F8F9FA',
    flexGrow: 1,
    gap: 0,
  },
  bodyContainer: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 0,
    flexGrow: 1,
    gap: 12,
  },
  /* 4-Segment Capsule Filter Navigation Bar Matching Dashboard */
  filterContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 4,
    height: 44,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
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
    paddingHorizontal: 2,
    gap: 4,
  },
  filterSegmentSelected: {
    backgroundColor: '#0D8A58',
  },
  segmentIcon: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterText: {
    color: '#334155',
    fontSize: 12.5,
    fontWeight: '600',
  },
  filterTextSelected: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },

  /* Section Header */
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 2,
  },
  sectionHeading: {
    color: '#0F172A',
    fontSize: 18.5,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  itemCountBadge: {
    backgroundColor: '#E8F8F0',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
  },
  itemCountText: {
    color: '#0D8A58',
    fontSize: 12.5,
    fontWeight: '700',
  },

  /* Action Card Component */
  cardListContainer: {
    gap: 10,
  },
  actionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    padding: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardTopLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  entityIconTile: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  entityTitleCol: {
    flex: 1,
    justifyContent: 'center',
  },
  entityName: {
    color: '#0F172A',
    fontSize: 16.5,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  actionType: {
    color: '#64748B',
    fontSize: 13.5,
    fontWeight: '500',
    marginTop: 2,
  },
  cardTopRight: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  amountText: {
    color: '#0F172A',
    fontSize: 18.5,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  amountLabel: {
    color: '#64748B',
    fontSize: 12.5,
    fontWeight: '500',
    marginTop: 2,
  },
  cardDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 12,
  },
  cardBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dateBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  calendarTile: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateCol: {
    justifyContent: 'center',
  },
  dueOnLabel: {
    color: '#64748B',
    fontSize: 11.5,
    fontWeight: '500',
  },
  dueDateText: {
    color: '#0F172A',
    fontSize: 13.5,
    fontWeight: '700',
  },
  cardBottomRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  statusPill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  chevronWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    color: '#64748B',
    fontSize: 14,
    textAlign: 'center',
  },

  /* Informational Banner */
  infoBanner: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#DCFCE7',
    borderRadius: 14,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  bannerIconTile: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#E8F8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerTextCol: {
    flex: 1,
  },
  bannerTitle: {
    color: '#0F172A',
    fontSize: 14.5,
    fontWeight: '700',
  },
  bannerSubtitle: {
    color: '#64748B',
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 2,
  },
  bannerChevronWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
