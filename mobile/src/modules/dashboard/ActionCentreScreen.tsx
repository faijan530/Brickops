import React, { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  Building2,
  Calendar,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock,
  HardHat,
  Layers,
  Lightbulb,
  ListFilter,
  Package,
  Store,
  TrendingUp,
  User,
} from 'lucide-react-native';
import { useAppStore } from '@/core/state/app-store';
import { Screen } from '@/design-system/components/Screen';
import { ActionCentreSkeleton } from '@/design-system/components/BrickSkeleton';
import { MotionView, PressableMotion } from '@/design-system/motion/BrickMotion';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { BrickBrandFooter } from '@/design-system/components/BrickBrandFooter';
import { BrickBottomNav } from '@/design-system/components/BrickBottomNav';
import { formatCurrencyINR, formatDate, formatNumber, type SupportedLocale } from '@/core/i18n';
import { ActionCentreIllustration } from '@/design-system/components/BrickIcons';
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
  icon: React.ComponentType<{ size: number; color: string; strokeWidth?: number }>;
}[] = [
  { type: 'ALL', labelKey: 'dashboard.filterAll', defaultLabel: 'All', icon: ListFilter },
  { type: 'OVERDUE', labelKey: 'dashboard.filterOverdue', defaultLabel: 'Overdue', icon: Clock },
  { type: 'TODAY', labelKey: 'dashboard.filterToday', defaultLabel: 'Today', icon: Calendar },
  { type: 'UPCOMING', labelKey: 'dashboard.filterUpcoming', defaultLabel: 'Upcoming', icon: CalendarDays },
];

function getCategoryTheme(category: ActionItem['category']) {
  switch (category) {
    case 'customerDue':
      return { icon: '#0D8A58', bg: '#DCFCE7', border: '#BBF7D0' };
    case 'vendorPayable':
      return { icon: '#2563EB', bg: '#DBEAFE', border: '#BFDBFE' };
    case 'labourOutstanding':
      return { icon: '#0D9488', bg: '#CCFBF1', border: '#99F6E4' };
    case 'lowStock':
      return { icon: '#EA580C', bg: '#FFEDD5', border: '#FED7AA' };
    case 'alert':
      return { icon: '#E11D48', bg: '#FFE4E6', border: '#FECDD3' };
    case 'recentSales':
      return { icon: '#0D8A58', bg: '#DCFCE7', border: '#BBF7D0' };
    case 'recentPurchases':
      return { icon: '#EA580C', bg: '#FFEDD5', border: '#FED7AA' };
    case 'recentCollections':
      return { icon: '#0D8A58', bg: '#DCFCE7', border: '#BBF7D0' };
    case 'recentVendorPayments':
      return { icon: '#2563EB', bg: '#DBEAFE', border: '#BFDBFE' };
    default:
      return { icon: '#64748B', bg: '#F1F5F9', border: '#E2E8F0' };
  }
}

function getStatusTheme(statusType: ActionItem['statusType']) {
  switch (statusType) {
    case 'overdue':
      return { bg: '#FEF2F2', border: '#FECACA', dot: '#DC2626', text: '#DC2626' };
    case 'today':
      return { bg: '#F0FDF4', border: '#BBF7D0', dot: '#0D8A58', text: '#0D8A58' };
    case 'critical':
      return { bg: '#FFF1F2', border: '#FECDD3', dot: '#E11D48', text: '#E11D48' };
    case 'upcoming':
      return { bg: '#EFF6FF', border: '#BFDBFE', dot: '#2563EB', text: '#2563EB' };
  }
}

function ActionCategoryIcon({ category, size = 18, color }: { category: ActionItem['category']; size?: number; color: string }) {
  switch (category) {
    case 'customerDue':
    case 'recentCollections':
      return <User size={size} color={color} strokeWidth={2.2} />;
    case 'vendorPayable':
    case 'recentVendorPayments':
      return <Store size={size} color={color} strokeWidth={2.2} />;
    case 'labourOutstanding':
      return <HardHat size={size} color={color} strokeWidth={2.2} />;
    case 'lowStock':
      return <Layers size={size} color={color} strokeWidth={2.2} />;
    case 'alert':
      return <AlertTriangle size={size} color={color} strokeWidth={2.2} />;
    case 'recentSales':
      return <TrendingUp size={size} color={color} strokeWidth={2.2} />;
    case 'recentPurchases':
      return <Package size={size} color={color} strokeWidth={2.2} />;
    default:
      return <Building2 size={size} color={color} strokeWidth={2.2} />;
  }
}

export function ActionCentreScreen() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const plantId = useAppStore((s) => s.activePlantId);
  const locale = (useAppStore((s) => s.locale) ?? 'en-IN') as SupportedLocale;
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
            defaultValue: 'Track and manage important tasks that need your attention.',
          })}
          illustration={<ActionCentreIllustration width={108} height={98} />}
          delay={0}
        />

        {/* 2. Main Body Container */}
        <View style={styles.bodyContainer}>
          {/* 4-Segment Capsule Filter Navigation Bar */}
          <MotionView delay={30} duration={240} translateY={4}>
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
                      scaleOnPress={0.97}
                      style={[
                        styles.filterSegment,
                        isSelected && styles.filterSegmentSelected,
                      ]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      accessibilityLabel={label}
                    >
                      <IconComp
                        size={13}
                        color={isSelected ? '#FFFFFF' : '#64748B'}
                        strokeWidth={isSelected ? 2.5 : 2}
                      />
                      <Text
                        style={[
                          styles.filterText,
                          isSelected && styles.filterTextSelected,
                        ]}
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
          <MotionView delay={50} duration={240} translateY={4}>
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
          <MotionView delay={70} duration={240} translateY={4}>
            {filteredItems.length === 0 ? (
              <View style={styles.emptyCard}>
                <View style={styles.emptyIconTile}>
                  <CheckCircle2 size={24} color="#0D8A58" strokeWidth={2.2} />
                </View>
                <Text style={styles.emptyTitle}>All Caught Up!</Text>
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
                      scaleOnPress={0.98}
                      onPress={() => handleItemPress(item)}
                    >
                      {/* Card Top: Icon + Title + Amount */}
                      <View style={styles.cardTopRow}>
                        <View style={styles.cardTopLeft}>
                          <View
                            style={[
                              styles.entityIconTile,
                              { backgroundColor: catTheme.bg, borderColor: catTheme.border },
                            ]}
                          >
                            <ActionCategoryIcon
                              category={item.category}
                              size={18}
                              color={catTheme.icon}
                            />
                          </View>
                          <View style={styles.entityTitleCol}>
                            <Text style={styles.entityName} numberOfLines={1}>
                              {item.title}
                            </Text>
                            <Text style={styles.actionType} numberOfLines={1}>
                              {item.actionType}
                            </Text>
                          </View>
                        </View>

                        <View style={styles.cardTopRight}>
                          <Text style={styles.amountText} numberOfLines={1}>
                            {item.amountText}
                          </Text>
                          <Text style={styles.amountLabel} numberOfLines={1}>
                            {item.amountLabel}
                          </Text>
                        </View>
                      </View>

                      {/* Divider */}
                      <View style={styles.cardDivider} />

                      {/* Card Bottom: Due Date + Status Pill + Action Chevron */}
                      <View style={styles.cardBottomRow}>
                        <View style={styles.dateBlock}>
                          <View style={styles.calendarTile}>
                            <Calendar size={13} color="#64748B" strokeWidth={2} />
                          </View>
                          <View style={styles.dateCol}>
                            <Text style={styles.dueOnLabel}>
                              {t('dashboard.dueOn', { defaultValue: 'Due on' })}
                            </Text>
                            <Text style={styles.dueDateText}>
                              {item.dateText}
                            </Text>
                          </View>
                        </View>

                        <View style={styles.cardBottomRight}>
                          <View
                            style={[
                              styles.statusPill,
                              { backgroundColor: statusTheme.bg, borderColor: statusTheme.border },
                            ]}
                          >
                            <View
                              style={[
                                styles.statusDot,
                                { backgroundColor: statusTheme.dot },
                              ]}
                            />
                            <Text
                              style={[
                                styles.statusText,
                                { color: statusTheme.text },
                              ]}
                            >
                              {item.statusLabel}
                            </Text>
                          </View>

                          <View style={styles.chevronWrapper}>
                            <ChevronRight size={16} color="#0D8A58" strokeWidth={2.4} />
                          </View>
                        </View>
                      </View>
                    </PressableMotion>
                  );
                })}
              </View>
            )}
          </MotionView>

          {/* Proactive Tip / Summary Card Banner */}
          <MotionView delay={90} duration={240} translateY={4}>
            <View style={styles.infoBanner}>
              <View style={styles.bannerIconTile}>
                <Lightbulb size={20} color="#0D8A58" strokeWidth={2.2} />
              </View>
              <View style={styles.bannerTextCol}>
                <Text style={styles.bannerTitle}>
                  {t('dashboard.stayOnTop', { defaultValue: 'Stay on top of your business' })}
                </Text>
                <Text style={styles.bannerSubtitle}>
                  {t('dashboard.stayOnTopDesc', {
                    defaultValue: 'Keep track of dues, follow-ups and important tasks in one place.',
                  })}
                </Text>
              </View>
              <View style={styles.bannerChevronWrapper}>
                <ChevronRight size={16} color="#0D8A58" strokeWidth={2.4} />
              </View>
            </View>
          </MotionView>

          {/* 3. Reusable BrickOps Bottom Brand Section */}
          <BrickBrandFooter delay={110} />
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
    backgroundColor: '#F8FAFC',
  },
  screenSafeArea: {
    backgroundColor: '#C8EAD9',
  },
  screenContent: {
    padding: 0,
    backgroundColor: '#F8FAFC',
    flexGrow: 1,
  },
  bodyContainer: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 24,
    flexGrow: 1,
    gap: 12,
  },

  /* 4-Segment Capsule Filter Navigation Bar */
  filterContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: 3,
    height: 42,
    shadowColor: '#0F172A',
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
    height: 14,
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
    shadowColor: '#0D8A58',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },
  filterText: {
    color: '#475569',
    fontSize: 12,
    fontWeight: '700',
  },
  filterTextSelected: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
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
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  itemCountBadge: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 10,
  },
  itemCountText: {
    color: '#0D8A58',
    fontSize: 11.5,
    fontWeight: '800',
  },

  /* Action Card Component */
  cardListContainer: {
    gap: 10,
  },
  actionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardTopLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    marginRight: 8,
  },
  entityIconTile: {
    width: 38,
    height: 38,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  entityTitleCol: {
    flex: 1,
    justifyContent: 'center',
  },
  entityName: {
    color: '#0F172A',
    fontSize: 15.5,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  actionType: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 1,
  },
  cardTopRight: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  amountText: {
    color: '#0F172A',
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  amountLabel: {
    color: '#64748B',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 1,
  },
  cardDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 10,
  },
  cardBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dateBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  calendarTile: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateCol: {
    justifyContent: 'center',
  },
  dueOnLabel: {
    color: '#64748B',
    fontSize: 10.5,
    fontWeight: '600',
  },
  dueDateText: {
    color: '#0F172A',
    fontSize: 12.5,
    fontWeight: '700',
  },
  cardBottomRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  statusDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  statusText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  chevronWrapper: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#F0FDF4',
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Empty State */
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    paddingVertical: 32,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyIconTile: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 2,
  },
  emptyText: {
    color: '#64748B',
    fontSize: 13,
    textAlign: 'center',
  },

  /* Informational Banner */
  infoBanner: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    borderRadius: 16,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  bannerIconTile: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerTextCol: {
    flex: 1,
  },
  bannerTitle: {
    color: '#0F172A',
    fontSize: 13.5,
    fontWeight: '800',
  },
  bannerSubtitle: {
    color: '#475569',
    fontSize: 11.5,
    lineHeight: 16,
    marginTop: 1,
  },
  bannerChevronWrapper: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
