import React, { useCallback, useMemo, useState } from 'react';
import {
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
import { MotionView, PressableMotion } from '@/design-system/motion/BrickMotion';
import {
  IconChevronRight,
  IconClock,
  IconReceipt,
  IconSalesInvoiceBadge,
  IconTrendingUp,
  SalesHeaderIllustration,
} from '@/design-system/components/BrickIcons';
import { SkeletonBox } from '@/design-system/components/BrickSkeleton';
import { StatusBadge } from '@/design-system/components/StatusBadge';
import { useAppStore } from '@/core/state/app-store';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { formatCurrencyINR, formatDate, type SupportedLocale } from '@/core/i18n';
import { refreshOfflineProfile } from '@/core/sync/offline-profile';
import { refreshSyncSummary } from '@/core/sync/outbox';
import { salesApi, type Sale } from './api';

type SalesFilterTab = 'ALL' | 'DUE' | 'PAID';

export function SalesHubScreen() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const user = useAuthAccessStore((s) => s.user);
  const plantId = useAppStore((s) => s.activePlantId);
  const locale: SupportedLocale = useAppStore((s) => s.locale) ?? 'en-IN';

  const [activeTab, setActiveTab] = useState<SalesFilterTab>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  // TanStack Query for live dynamic sales data
  const salesQuery = useQuery({
    queryKey: ['sales', 'list', plantId],
    queryFn: () => salesApi.list(plantId ?? undefined),
  });

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const tasks: Promise<unknown>[] = [
        qc.invalidateQueries({ queryKey: ['sales'] }),
      ];
      if (user?.tenantId && user?.id) {
        tasks.push(refreshSyncSummary(user.tenantId, user.id));
        if (plantId) {
          tasks.push(
            refreshOfflineProfile({
              tenantId: user.tenantId,
              userId: user.id,
              plantId,
            })
          );
        }
      }
      await Promise.allSettled(tasks);
    } catch {
      // Graceful offline fallback
    } finally {
      setTimeout(() => setRefreshing(false), 450);
    }
  }, [qc, user, plantId]);

  const salesData = salesQuery.data;
  const rows = salesData?.rows ?? [];

  // Summary Metrics
  const totalBilling = Number(salesData?.summary?.totalBilling ?? 0);
  const totalDue = Number(salesData?.summary?.totalDue ?? 0);
  const totalReceived = Number(salesData?.summary?.totalReceived ?? 0);
  const totalRecords = salesData?.summary?.salesRecords ?? rows.length;

  // Filtered rows for fast scanning
  const filteredRows = useMemo(() => {
    let list = rows;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter((x) => {
        const customerName = x.customer?.name?.toLowerCase() ?? '';
        const inv = x.invoiceNumber?.toLowerCase() ?? '';
        return customerName.includes(q) || inv.includes(q);
      });
    }

    if (activeTab === 'DUE') {
      list = list.filter(
        (x) =>
          x.paymentStatus === 'DUE' ||
          x.paymentStatus === 'PARTIAL' ||
          Number(x.dueAmount) > 0
      );
    } else if (activeTab === 'PAID') {
      list = list.filter(
        (x) =>
          x.paymentStatus === 'PAID' ||
          (Number(x.dueAmount) === 0 && x.salesStatus !== 'CANCELLED')
      );
    }

    return list;
  }, [rows, searchQuery, activeTab]);

  // Tab counts
  const tabCounts = useMemo(() => {
    let due = 0;
    let paid = 0;
    for (const r of rows) {
      if (
        r.paymentStatus === 'DUE' ||
        r.paymentStatus === 'PARTIAL' ||
        Number(r.dueAmount) > 0
      ) {
        due++;
      } else if (
        r.paymentStatus === 'PAID' ||
        (Number(r.dueAmount) === 0 && r.salesStatus !== 'CANCELLED')
      ) {
        paid++;
      }
    }
    return { all: rows.length, due, paid };
  }, [rows]);

  // Customer initials monogram generator
  const getInitials = (name?: string) => {
    if (!name) return 'CU';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1 && parts[0]) return parts[0].slice(0, 2).toUpperCase();
    if (parts[0] && parts[1]) return ((parts[0][0] ?? '') + (parts[1][0] ?? '')).toUpperCase();
    return parts[0]?.slice(0, 2).toUpperCase() || 'CU';
  };

  const getStatusKind = (
    paymentStatus?: string,
    salesStatus?: string
  ): 'success' | 'warning' | 'info' | 'danger' | 'neutral' => {
    if (salesStatus === 'CANCELLED') return 'danger';
    const s = paymentStatus?.toUpperCase();
    if (s === 'PAID') return 'success';
    if (s === 'DUE') return 'warning';
    if (s === 'PARTIAL') return 'info';
    return 'neutral';
  };

  return (
    <Screen
      style={styles.screenSafeArea}
      contentStyle={styles.screenContent}
      refreshing={refreshing}
      onRefresh={handleRefresh}
      scroll={true}
    >
      {/* 1. Curved Mint Screen Header */}
      <BrickScreenHeader
        title={t('sales.title', { defaultValue: 'Sales & billing' })}
        subtitle={t('operations.salesDescription', {
          defaultValue: 'Create invoices, manage sales and billing activities.',
        })}
        illustration={<SalesHeaderIllustration width={118} height={104} />}
        showBack={true}
        delay={0}
      />

      {/* 2. Main Content Body */}
      <View style={styles.bodyContainer}>
        {/* Primary Action Button: + New Sale */}
        <MotionView delay={20} duration={240} translateY={6}>
          <PressableMotion
            scaleOnPress={0.98}
            style={styles.primaryActionButton}
            onPress={() => router.push('/sales/new')}
            accessibilityRole="button"
            accessibilityLabel={t('sales.newSale', { defaultValue: 'New sale' })}
          >
            <View style={styles.plusCircle}>
              <View style={styles.plusH} />
              <View style={styles.plusV} />
            </View>
            <Text style={styles.primaryActionText}>
              {t('sales.newSale', { defaultValue: 'New sale' })}
            </Text>
          </PressableMotion>
        </MotionView>

        {/* 3. Financial Performance Summary (2 Metric Cards) */}
        <MotionView delay={40} duration={260} translateY={8}>
          <View style={styles.metricsContainer}>
            {/* Total Billing Card */}
            <View style={styles.metricCard}>
              <View style={styles.metricHeaderRow}>
                <View style={[styles.metricIconTile, { backgroundColor: '#ECFDF5' }]}>
                  <IconTrendingUp size={18} color="#059669" />
                </View>
                <Text style={styles.metricTag}>
                  {t('sales.totalBilling', { defaultValue: 'Total billing' })}
                </Text>
              </View>
              <Text style={styles.metricMainValue} numberOfLines={1}>
                {formatCurrencyINR(totalBilling, locale)}
              </Text>
              <View style={styles.metricFooterRow}>
                <Text style={styles.metricSubLabel}>
                  {totalRecords} {totalRecords === 1 ? 'sale record' : 'sale records'}
                </Text>
              </View>
            </View>

            {/* Total Due Card */}
            <View style={styles.metricCard}>
              <View style={styles.metricHeaderRow}>
                <View style={[styles.metricIconTile, { backgroundColor: '#FFF7ED' }]}>
                  <IconClock size={18} color="#EA580C" />
                </View>
                <Text style={[styles.metricTag, { color: '#C2410C' }]}>
                  {t('sales.totalDue', { defaultValue: 'Total due' })}
                </Text>
              </View>
              <Text
                style={[
                  styles.metricMainValue,
                  { color: totalDue > 0 ? '#EA580C' : '#0F172A' },
                ]}
                numberOfLines={1}
              >
                {formatCurrencyINR(totalDue, locale)}
              </Text>
              <View style={styles.metricFooterRow}>
                <Text style={styles.metricSubLabel}>
                  {formatCurrencyINR(totalReceived, locale)} collected
                </Text>
              </View>
            </View>
          </View>
        </MotionView>

        {/* 4. Tools / Quick Navigation Hub Card */}
        <MotionView delay={60} duration={260} translateY={8}>
          <PressableMotion
            scaleOnPress={0.985}
            style={styles.navToolCard}
            onPress={() => router.push('/sales/invoices')}
            accessibilityRole="button"
            accessibilityLabel={t('sales.invoices', { defaultValue: 'Invoices' })}
          >
            <View style={styles.navToolLeft}>
              <View style={styles.navToolIconTile}>
                <IconSalesInvoiceBadge size={24} color="#EA580C" />
              </View>
              <View style={styles.navToolTextCol}>
                <View style={styles.navToolTitleRow}>
                  <Text style={styles.navToolTitle}>
                    {t('sales.invoices', { defaultValue: 'Invoices' })}
                  </Text>
                  <View style={styles.countPill}>
                    <Text style={styles.countPillText}>{rows.length}</Text>
                  </View>
                </View>
                <Text style={styles.navToolSubtitle}>
                  View all invoices, settlement statuses & PDF shares
                </Text>
              </View>
            </View>
            <View style={styles.chevronTile}>
              <IconChevronRight size={18} color="#0D8A58" />
            </View>
          </PressableMotion>
        </MotionView>

        {/* 5. Recent Sales Section */}
        <MotionView delay={80} duration={280} translateY={10}>
          <View style={styles.sectionHeaderRow}>
            <View>
              <Text style={styles.sectionTitle}>
                {t('sales.recentSales', { defaultValue: 'Recent sales' })}
              </Text>
              <Text style={styles.sectionSubtitle}>
                Latest customer orders & billing records
              </Text>
            </View>
            {rows.length > 0 ? (
              <PressableMotion
                scaleOnPress={0.96}
                onPress={() => router.push('/sales/invoices')}
              >
                <Text style={styles.viewAllText}>
                  {t('common.viewAll', { defaultValue: 'View all' })} ›
                </Text>
              </PressableMotion>
            ) : null}
          </View>

          {/* Quick Filter Tabs */}
          {rows.length > 0 ? (
            <View style={styles.filterTabsRow}>
              <FilterPill
                label={`All (${tabCounts.all})`}
                active={activeTab === 'ALL'}
                onPress={() => setActiveTab('ALL')}
              />
              <FilterPill
                label={`Due (${tabCounts.due})`}
                active={activeTab === 'DUE'}
                onPress={() => setActiveTab('DUE')}
                activeColor="#EA580C"
              />
              <FilterPill
                label={`Paid (${tabCounts.paid})`}
                active={activeTab === 'PAID'}
                onPress={() => setActiveTab('PAID')}
                activeColor="#059669"
              />
            </View>
          ) : null}

          {/* Sales List Container */}
          {salesQuery.isLoading && rows.length === 0 ? (
            <View style={styles.loadingContainer}>
              <SkeletonBox height={78} borderRadius={16} style={styles.skeletonItem} />
              <SkeletonBox height={78} borderRadius={16} style={styles.skeletonItem} />
            </View>
          ) : filteredRows.length > 0 ? (
            <View style={styles.salesList}>
              {filteredRows.map((item, index) => (
                <SaleItemCard
                  key={item.id}
                  sale={item}
                  locale={locale}
                  index={index}
                  getInitials={getInitials}
                  getStatusKind={getStatusKind}
                />
              ))}
            </View>
          ) : (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconCircle}>
                <IconReceipt size={32} color="#059669" />
              </View>
              <Text style={styles.emptyTitle}>
                {searchQuery || activeTab !== 'ALL'
                  ? 'No matching sales found'
                  : 'No sales recorded yet'}
              </Text>
              <Text style={styles.emptyDescription}>
                {searchQuery || activeTab !== 'ALL'
                  ? 'Try clearing your search or choosing a different filter.'
                  : 'Create your first customer sale and invoice now.'}
              </Text>
              {!searchQuery && activeTab === 'ALL' ? (
                <PressableMotion
                  scaleOnPress={0.96}
                  style={styles.emptyActionBtn}
                  onPress={() => router.push('/sales/new')}
                >
                  <Text style={styles.emptyActionBtnText}>
                    {t('sales.newSale', { defaultValue: '+ Create new sale' })}
                  </Text>
                </PressableMotion>
              ) : null}
            </View>
          )}
        </MotionView>
      </View>
    </Screen>
  );
}

interface FilterPillProps {
  label: string;
  active: boolean;
  onPress: () => void;
  activeColor?: string;
}

function FilterPill({
  label,
  active,
  onPress,
  activeColor = '#059669',
}: FilterPillProps) {
  return (
    <PressableMotion
      scaleOnPress={0.95}
      style={[
        styles.filterPill,
        active && {
          backgroundColor: activeColor === '#EA580C' ? '#FFF7ED' : '#ECFDF5',
          borderColor: activeColor,
        },
      ]}
      onPress={onPress}
    >
      <Text
        style={[
          styles.filterPillText,
          active && { color: activeColor, fontWeight: '700' },
        ]}
      >
        {label}
      </Text>
    </PressableMotion>
  );
}

interface SaleItemCardProps {
  sale: Sale;
  locale: SupportedLocale;
  index: number;
  getInitials: (name?: string) => string;
  getStatusKind: (
    paymentStatus?: string,
    salesStatus?: string
  ) => 'success' | 'warning' | 'info' | 'danger' | 'neutral';
}

function SaleItemCard({
  sale,
  locale,
  index,
  getInitials,
  getStatusKind,
}: SaleItemCardProps) {
  const customerName = sale.customer?.name ?? sale.customerId ?? 'Customer';
  const totalAmount = Number(sale.totalAmount ?? 0);
  const statusKind = getStatusKind(sale.paymentStatus, sale.salesStatus);
  const statusLabel =
    sale.salesStatus === 'CANCELLED'
      ? 'CANCELLED'
      : sale.paymentStatus?.toUpperCase() || 'DUE';

  // Format date if available
  const dateFormatted = sale.salesDate
    ? formatDate(sale.salesDate, locale)
    : '';

  // Avatar pastel background colors
  const avatarBgs = ['#EEF2FF', '#ECFDF5', '#FFF7ED', '#F5F3FF'];
  const avatarColors = ['#4F46E5', '#059669', '#EA580C', '#7C3AED'];
  const colorIndex = index % avatarBgs.length;

  return (
    <PressableMotion
      scaleOnPress={0.985}
      style={styles.saleCard}
      onPress={() =>
        router.push({
          pathname: '/sales/[id]',
          params: { id: sale.id },
        })
      }
      accessibilityRole="button"
      accessibilityLabel={`${customerName}. ${sale.invoiceNumber}. ${formatCurrencyINR(totalAmount, locale)}. ${statusLabel}`}
    >
      {/* Left: Avatar Monogram */}
      <View
        style={[
          styles.avatarCircle,
          { backgroundColor: avatarBgs[colorIndex] },
        ]}
      >
        <Text style={[styles.avatarText, { color: avatarColors[colorIndex] }]}>
          {getInitials(customerName)}
        </Text>
      </View>

      {/* Middle: Customer & Invoice Details */}
      <View style={styles.saleMainInfo}>
        <Text style={styles.customerName} numberOfLines={1}>
          {customerName}
        </Text>
        <View style={styles.invoiceMetaRow}>
          <Text style={styles.invoiceNumber} numberOfLines={1}>
            {sale.invoiceNumber}
          </Text>
          {dateFormatted ? (
            <>
              <Text style={styles.metaDot}>•</Text>
              <Text style={styles.invoiceDate}>{dateFormatted}</Text>
            </>
          ) : null}
        </View>
      </View>

      {/* Right: Amount & Status Badge */}
      <View style={styles.saleRightInfo}>
        <Text style={styles.saleTotalAmount} numberOfLines={1}>
          {formatCurrencyINR(totalAmount, locale)}
        </Text>
        <View style={styles.statusBadgeWrapper}>
          <StatusBadge tone={statusKind} label={statusLabel} />
        </View>
      </View>

      {/* Chevron affordance */}
      <View style={styles.saleChevron}>
        <IconChevronRight size={15} color="#94A3B8" />
      </View>
    </PressableMotion>
  );
}

const styles = StyleSheet.create({
  screenSafeArea: {
    backgroundColor: '#C8EAD9',
  },
  screenContent: {
    padding: 0,
    backgroundColor: '#F8F9FA',
    flexGrow: 1,
    gap: 0,
  },

  /* Body Container */
  bodyContainer: {
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 36,
    gap: 16,
  },

  /* Primary Action Button */
  primaryActionButton: {
    backgroundColor: '#079447',
    height: 50,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    gap: 10,
    shadowColor: '#079447',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
  },
  plusCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  plusH: {
    position: 'absolute',
    width: 10,
    height: 2,
    borderRadius: 1,
    backgroundColor: '#079447',
  },
  plusV: {
    position: 'absolute',
    width: 2,
    height: 10,
    borderRadius: 1,
    backgroundColor: '#079447',
  },
  primaryActionText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },

  /* Metrics Summary Cards Grid */
  metricsContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  metricCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    padding: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
    justifyContent: 'space-between',
    minHeight: 106,
  },
  metricHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  metricIconTile: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricTag: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#059669',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    flex: 1,
  },
  metricMainValue: {
    fontSize: 19,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.4,
  },
  metricFooterRow: {
    marginTop: 4,
  },
  metricSubLabel: {
    fontSize: 11.5,
    fontWeight: '500',
    color: '#64748B',
  },

  /* Navigation Tool Card */
  navToolCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  navToolLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    flex: 1,
  },
  navToolIconTile: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#FFF4EC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navToolTextCol: {
    flex: 1,
    justifyContent: 'center',
  },
  navToolTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  navToolTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  countPill: {
    backgroundColor: '#E8F8F0',
    paddingHorizontal: 7,
    paddingVertical: 1.5,
    borderRadius: 10,
  },
  countPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0D8A58',
  },
  navToolSubtitle: {
    fontSize: 12.5,
    fontWeight: '400',
    color: '#64748B',
    lineHeight: 16,
  },
  chevronTile: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 6,
  },

  /* Section Header */
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginBottom: 8,
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.3,
  },
  sectionSubtitle: {
    fontSize: 12,
    fontWeight: '400',
    color: '#64748B',
    marginTop: 2,
  },
  viewAllText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0D8A58',
  },

  /* Filter Tabs */
  filterTabsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#ECEEF2',
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },

  /* Sales List */
  salesList: {
    gap: 10,
  },
  saleCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    padding: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.02,
    shadowRadius: 4,
    elevation: 1,
  },
  avatarCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  saleMainInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  customerName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    letterSpacing: -0.2,
    marginBottom: 2,
  },
  invoiceMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  invoiceNumber: {
    fontSize: 12,
    fontWeight: '500',
    color: '#64748B',
  },
  metaDot: {
    fontSize: 10,
    color: '#94A3B8',
  },
  invoiceDate: {
    fontSize: 11.5,
    fontWeight: '400',
    color: '#94A3B8',
  },
  saleRightInfo: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 3,
  },
  saleTotalAmount: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  statusBadgeWrapper: {
    marginTop: 1,
  },
  saleChevron: {
    marginLeft: 2,
  },

  /* Empty State */
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 4,
  },
  emptyDescription: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    maxWidth: 240,
    lineHeight: 18,
    marginBottom: 14,
  },
  emptyActionBtn: {
    backgroundColor: '#079447',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
  },
  emptyActionBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  /* Skeletons */
  loadingContainer: {
    gap: 10,
  },
  skeletonItem: {
    marginBottom: 2,
  },
});
