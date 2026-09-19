import React, { useCallback, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Calendar,
  Check,
  ChevronRight,
  Clock,
  FileText,
  Layers,
  Plus,
  TrendingUp,
  X,
} from 'lucide-react-native';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { MotionView, PressableMotion } from '@/design-system/motion/BrickMotion';
import {
  IconSalesInvoiceBadge,
  SalesHeaderIllustration,
} from '@/design-system/components/BrickIcons';
import { SkeletonBox } from '@/design-system/components/BrickSkeleton';
import { useAppStore } from '@/core/state/app-store';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { formatCurrencyINR, formatDate, type SupportedLocale } from '@/core/i18n';
import { refreshOfflineProfile } from '@/core/sync/offline-profile';
import { refreshSyncSummary } from '@/core/sync/outbox';
import { salesApi, type Sale } from './api';

type SalesFilterTab = 'ALL' | 'DUE' | 'PAID' | 'CANCELLED';

export function SalesHubScreen() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const user = useAuthAccessStore((s) => s.user);
  const canManageSales = user?.role.name === 'Owner' || user?.role.name === 'Manager';
  const plantId = useAppStore((s) => s.activePlantId);
  const locale: SupportedLocale = useAppStore((s) => s.locale) ?? 'en-IN';

  const [activeTab, setActiveTab] = useState<SalesFilterTab>('ALL');
  const [refreshing, setRefreshing] = useState(false);

  // TanStack Query for live dynamic sales data
  const salesQuery = useQuery({
    queryKey: ['sales', 'list', plantId],
    queryFn: () => salesApi.listAllWithCancelled(plantId ?? undefined),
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
  const rows = useMemo(() => salesData?.rows ?? [], [salesData]);

  // Summary Metrics
  const totalBilling = Number(salesData?.summary?.totalBilling ?? 0);
  const totalDue = Number(salesData?.summary?.totalDue ?? 0);
  const totalReceived = Number(salesData?.summary?.totalReceived ?? 0);
  const totalRecords = salesData?.summary?.salesRecords ?? rows.length;

  // Filtered rows for fast scanning
  const filteredRows = useMemo(() => {
    let list = rows;

    if (activeTab === 'DUE') {
      list = list.filter(
        (x) =>
          x.salesStatus !== 'CANCELLED' &&
          (x.paymentStatus === 'DUE' ||
            x.paymentStatus === 'PARTIAL' ||
            Number(x.dueAmount) > 0)
      );
    } else if (activeTab === 'PAID') {
      list = list.filter(
        (x) =>
          x.salesStatus !== 'CANCELLED' &&
          (x.paymentStatus === 'PAID' || Number(x.dueAmount) === 0)
      );
    } else if (activeTab === 'CANCELLED') {
      list = list.filter((x) => x.salesStatus === 'CANCELLED');
    }

    return list;
  }, [rows, activeTab]);

  const RECENT_SALES_LIMIT = 5;
  const recentRows = useMemo(
    () => filteredRows.slice(0, RECENT_SALES_LIMIT),
    [filteredRows]
  );

  // Tab counts
  const tabCounts = useMemo(() => {
    let due = 0;
    let paid = 0;
    let cancelled = 0;
    for (const r of rows) {
      if (r.salesStatus === 'CANCELLED') {
        cancelled++;
      } else if (
        r.paymentStatus === 'DUE' ||
        r.paymentStatus === 'PARTIAL' ||
        Number(r.dueAmount) > 0
      ) {
        due++;
      } else if (
        r.paymentStatus === 'PAID' ||
        Number(r.dueAmount) === 0
      ) {
        paid++;
      }
    }
    return { all: rows.length, due, paid, cancelled };
  }, [rows]);

  // Customer initials monogram generator
  const getInitials = (name?: string) => {
    if (!name) return 'CU';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1 && parts[0]) return parts[0].slice(0, 2).toUpperCase();
    if (parts[0] && parts[1]) return ((parts[0][0] ?? '') + (parts[1][0] ?? '')).toUpperCase();
    return parts[0]?.slice(0, 2).toUpperCase() || 'CU';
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
        {canManageSales ? (
          <MotionView delay={20} duration={240} translateY={6}>
            <PressableMotion
              scaleOnPress={0.98}
              style={styles.primaryActionButton}
              onPress={() => router.push('/sales/new')}
              accessibilityRole="button"
              accessibilityLabel={t('sales.newSale', { defaultValue: 'New sale' })}
            >
              <View style={styles.plusCircle}>
                <Plus size={16} color="#0D8A58" strokeWidth={3} />
              </View>
              <Text style={styles.primaryActionText}>
                {t('sales.newSale', { defaultValue: 'New sale' })}
              </Text>
            </PressableMotion>
          </MotionView>
        ) : null}

        {/* 3. Financial Performance Summary (2 Metric Cards) */}
        <MotionView delay={40} duration={260} translateY={8}>
          <View style={styles.metricsContainer}>
            {/* Total Billing Card */}
            <View style={[styles.metricCard, styles.metricCardBilling]}>
              <View style={styles.metricHeaderRow}>
                <View style={styles.metricIconTileBilling}>
                  <TrendingUp size={15} color="#047857" strokeWidth={2.5} />
                </View>
                <Text style={styles.metricTagBilling}>
                  {t('sales.totalBilling', { defaultValue: 'Total billing' })}
                </Text>
              </View>
              <Text style={styles.metricMainValueBilling} numberOfLines={1}>
                {formatCurrencyINR(totalBilling, locale)}
              </Text>
              <View style={styles.metricFooterRow}>
                <Text style={styles.metricSubLabel}>
                  {totalRecords} {totalRecords === 1 ? 'sale record' : 'sale records'}
                </Text>
              </View>
            </View>

            {/* Total Due Card */}
            <View style={[styles.metricCard, styles.metricCardDue]}>
              <View style={styles.metricHeaderRow}>
                <View style={styles.metricIconTileDue}>
                  <Clock size={15} color="#C2410C" strokeWidth={2.5} />
                </View>
                <Text style={styles.metricTagDue}>
                  {t('sales.totalDue', { defaultValue: 'Total due' })}
                </Text>
              </View>
              <Text style={styles.metricMainValueDue} numberOfLines={1}>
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
                <IconSalesInvoiceBadge size={22} color="#EA580C" />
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
              <ChevronRight size={18} color="#0D8A58" strokeWidth={2.5} />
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
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterTabsRow}
            >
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
                activeColor="#0D8A58"
              />
              <FilterPill
                label={`Cancelled (${tabCounts.cancelled})`}
                active={activeTab === 'CANCELLED'}
                onPress={() => setActiveTab('CANCELLED')}
                activeColor="#E11D48"
              />
            </ScrollView>
          ) : null}

          {/* Sales List Container (Top 5 Recent Transactions) */}
          {salesQuery.isLoading && rows.length === 0 ? (
            <View style={styles.loadingContainer}>
              <SkeletonBox height={90} borderRadius={16} style={styles.skeletonItem} />
              <SkeletonBox height={90} borderRadius={16} style={styles.skeletonItem} />
            </View>
          ) : recentRows.length > 0 ? (
            <View style={styles.salesList}>
              {recentRows.map((item, index) => (
                <SaleItemCard
                  key={item.id}
                  sale={item}
                  locale={locale}
                  index={index}
                  getInitials={getInitials}
                />
              ))}

              {filteredRows.length > RECENT_SALES_LIMIT ? (
                <PressableMotion
                  scaleOnPress={0.98}
                  style={styles.moreSalesCard}
                  onPress={() => router.push('/sales/invoices')}
                  accessibilityRole="button"
                >
                  <View style={styles.moreSalesLeft}>
                    <Text style={styles.moreSalesTitle}>
                      +{filteredRows.length - RECENT_SALES_LIMIT} more transactions
                    </Text>
                    <Text style={styles.moreSalesSubtitle}>
                      View all in invoice register with search & filters
                    </Text>
                  </View>
                  <View style={styles.moreSalesChevron}>
                    <Text style={styles.moreSalesActionText}>View all</Text>
                    <ChevronRight size={14} color="#0D8A58" strokeWidth={2.5} />
                  </View>
                </PressableMotion>
              ) : null}
            </View>
          ) : (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconCircle}>
                <FileText size={32} color="#0D8A58" />
              </View>
              <Text style={styles.emptyTitle}>
                {activeTab !== 'ALL'
                  ? 'No matching sales found'
                  : 'No sales recorded yet'}
              </Text>
              <Text style={styles.emptyDescription}>
                {activeTab !== 'ALL'
                  ? 'Try choosing a different filter tab.'
                  : 'Create your first customer sale and invoice now.'}
              </Text>
              {activeTab === 'ALL' && canManageSales ? (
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
  activeColor = '#0D8A58',
}: FilterPillProps) {
  return (
    <Pressable
      style={[
        styles.filterPill,
        active && {
          backgroundColor: activeColor,
          borderColor: activeColor,
        },
      ]}
      onPress={onPress}
    >
      <Text
        style={[
          styles.filterPillText,
          active && styles.filterPillTextActive,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

interface SaleItemCardProps {
  sale: Sale;
  locale: SupportedLocale;
  index: number;
  getInitials: (name?: string) => string;
}

function SaleItemCard({
  sale,
  locale,
  index,
  getInitials,
}: SaleItemCardProps) {
  const customerName = sale.customer?.name ?? sale.customerName ?? sale.customerId ?? 'Customer';
  const totalAmount = Number(sale.totalAmount ?? 0);
  const paidAmount = Number(sale.paidAmount ?? 0);
  const dueAmount = Number(sale.dueAmount ?? (totalAmount - paidAmount));
  const isCancelled = sale.salesStatus === 'CANCELLED';
  const isPaid = !isCancelled && (sale.paymentStatus === 'PAID' || dueAmount <= 0);
  const isPartial = !isCancelled && (sale.paymentStatus === 'PARTIAL' || (paidAmount > 0 && dueAmount > 0));

  // Format date if available
  const dateFormatted = sale.salesDate
    ? formatDate(sale.salesDate, locale)
    : '';

  const avatarPalettes = [
    { bg: '#EFF6FF', text: '#1D4ED8', border: '#DBEAFE' },
    { bg: '#F0FDF4', text: '#047857', border: '#DCFCE7' },
    { bg: '#FFF7ED', text: '#C2410C', border: '#FFEDD5' },
    { bg: '#FAF5FF', text: '#6D28D9', border: '#F3E8FF' },
  ] as const;
  const palette = avatarPalettes[index % avatarPalettes.length] ?? {
    bg: '#EFF6FF',
    text: '#1D4ED8',
    border: '#DBEAFE',
  };

  // Item preview details
  const itemsCount = sale.items?.length ?? 0;
  const firstItem = sale.items?.[0];
  const firstItemName =
    firstItem?.brickSize?.name ??
    firstItem?.itemName ??
    firstItem?.itemNameSnapshot ??
    (firstItem?.itemType === 'MATERIAL' ? 'Raw Material' : null);
  const firstItemQty = firstItem?.quantity ? Number(firstItem.quantity) : 0;
  const firstItemUnit = firstItem?.unitCodeSnapshot ?? firstItem?.unitCode ?? 'Pcs';

  return (
    <MotionView delay={Math.min(index * 25, 120)} duration={220} translateY={4}>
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
        accessibilityLabel={`${customerName}. ${sale.invoiceNumber}. ${formatCurrencyINR(totalAmount, locale)}`}
      >
        {/* Top Header Row: Avatar + Customer & Invoice Pill + Total Amount */}
        <View style={styles.cardTopRow}>
          <View style={styles.customerAvatarCol}>
            <View
              style={[
                styles.avatarCircle,
                { backgroundColor: palette.bg, borderColor: palette.border },
              ]}
            >
              <Text style={[styles.avatarText, { color: palette.text }]}>
                {getInitials(customerName)}
              </Text>
            </View>
            <View style={styles.customerInfoCol}>
              <Text style={styles.customerName} numberOfLines={1}>
                {customerName}
              </Text>
              <View style={styles.invoicePillRow}>
                <View style={styles.invoiceNumberPill}>
                  <FileText size={10} color="#64748B" strokeWidth={2.2} />
                  <Text style={styles.invoiceNumberText}>{sale.invoiceNumber}</Text>
                </View>
                {sale.invoiceType === 'GST' ? (
                  <View style={styles.gstTag}>
                    <Text style={styles.gstTagText}>GST</Text>
                  </View>
                ) : null}
              </View>
            </View>
          </View>

          {/* Right: Total Amount & Status Pill */}
          <View style={styles.amountCol}>
            <Text style={styles.saleTotalAmount}>
              {formatCurrencyINR(totalAmount, locale)}
            </Text>
            <View
              style={[
                styles.statusBadgePill,
                isCancelled && styles.statusBadgeCancelled,
                isPaid && styles.statusBadgePaid,
                isPartial && styles.statusBadgePartial,
                !isPaid && !isPartial && !isCancelled && styles.statusBadgeDue,
              ]}
            >
              {isPaid ? (
                <Check size={10.5} color="#047857" strokeWidth={3} />
              ) : isPartial ? (
                <Clock size={10.5} color="#1D4ED8" strokeWidth={2.5} />
              ) : isCancelled ? null : (
                <Clock size={10.5} color="#C2410C" strokeWidth={2.5} />
              )}
              <Text
                style={[
                  styles.statusBadgeText,
                  isCancelled && styles.statusBadgeTextCancelled,
                  isPaid && styles.statusBadgeTextPaid,
                  isPartial && styles.statusBadgeTextPartial,
                  !isPaid && !isPartial && !isCancelled && styles.statusBadgeTextDue,
                ]}
              >
                {isCancelled
                  ? 'CANCELLED'
                  : isPaid
                  ? 'PAID'
                  : isPartial
                  ? 'PARTIAL'
                  : 'DUE'}
              </Text>
            </View>
          </View>
        </View>

        {/* Divider */}
        <View style={styles.cardDivider} />

        {/* Middle Row: Payment Financial Breakdown */}
        <View style={[styles.cardMiddleRow, isCancelled && styles.cardMiddleRowCancelled]}>
          {isCancelled ? (
            <View style={styles.cancelledRow}>
              <View style={styles.cancelledCircle}>
                <X size={10} color="#E11D48" strokeWidth={3} />
              </View>
              <Text style={styles.cancelledText}>
                Cancelled sale · Voided invoice
              </Text>
            </View>
          ) : isPaid ? (
            <View style={styles.settledRow}>
              <View style={styles.settledCheckCircle}>
                <Check size={10} color="#047857" strokeWidth={3} />
              </View>
              <Text style={styles.settledText}>
                Fully settled ({formatCurrencyINR(totalAmount, locale)})
              </Text>
            </View>
          ) : isPartial ? (
            <View style={styles.splitPaymentRow}>
              <View style={styles.paidSnippet}>
                <Text style={styles.splitLabel}>Paid:</Text>
                <Text style={styles.paidValue}>
                  {formatCurrencyINR(paidAmount, locale)}
                </Text>
              </View>
              <View style={styles.splitDivider} />
              <View style={styles.dueSnippet}>
                <Text style={styles.splitLabelDue}>Due:</Text>
                <Text style={styles.dueValue}>
                  {formatCurrencyINR(dueAmount, locale)}
                </Text>
              </View>
            </View>
          ) : (
            <View style={styles.unpaidDueRow}>
              <Clock size={11.5} color="#C2410C" strokeWidth={2.4} />
              <Text style={styles.unpaidDueLabel}>Payment pending:</Text>
              <Text style={styles.unpaidDueValue}>
                {formatCurrencyINR(dueAmount > 0 ? dueAmount : totalAmount, locale)}
              </Text>
            </View>
          )}
        </View>

        {/* Bottom Footer: Date, Item Snippet & Details Action */}
        <View style={styles.cardFooterRow}>
          <View style={styles.footerLeftCol}>
            <View style={styles.dateCol}>
              <Calendar size={12} color="#0D8A58" strokeWidth={2.2} />
              <Text style={styles.dateText}>{dateFormatted || 'Recent'}</Text>
            </View>

            {itemsCount > 0 && firstItemName ? (
              <View style={styles.itemSnippetBadge}>
                <Layers size={10.5} color="#64748B" strokeWidth={2.2} />
                <Text style={styles.itemSnippetText} numberOfLines={1}>
                  {itemsCount > 1
                    ? `${itemsCount} items`
                    : `${firstItemQty ? firstItemQty + ' ' + firstItemUnit + ' ' : ''}${firstItemName}`}
                </Text>
              </View>
            ) : null}
          </View>

          <View style={styles.viewInvoiceAction}>
            <Text style={styles.viewInvoiceText}>View details</Text>
            <ChevronRight size={13} color="#0D8A58" strokeWidth={2.5} />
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
    backgroundColor: '#F8FAFC',
    flexGrow: 1,
    gap: 0,
  },

  /* Body Container */
  bodyContainer: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 36,
    gap: 14,
  },

  /* Primary Action Button */
  primaryActionButton: {
    backgroundColor: '#0D8A58',
    height: 48,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    gap: 8,
    shadowColor: '#0D8A58',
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
  },
  primaryActionText: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },

  /* Metrics Summary Cards Grid */
  metricsContainer: {
    flexDirection: 'row',
    gap: 10,
  },
  metricCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1.5,
    paddingVertical: 12,
    paddingHorizontal: 13,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
    justifyContent: 'space-between',
    minHeight: 102,
  },
  metricCardBilling: {
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
  },
  metricCardDue: {
    backgroundColor: '#FFF7ED',
    borderColor: '#FFEDD5',
  },
  metricHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  metricIconTileBilling: {
    width: 22,
    height: 22,
    borderRadius: 6,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricIconTileDue: {
    width: 22,
    height: 22,
    borderRadius: 6,
    backgroundColor: '#FFEDD5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricTagBilling: {
    fontSize: 11,
    fontWeight: '800',
    color: '#047857',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    flex: 1,
  },
  metricTagDue: {
    fontSize: 11,
    fontWeight: '800',
    color: '#C2410C',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    flex: 1,
  },
  metricMainValueBilling: {
    fontSize: 18,
    fontWeight: '800',
    color: '#047857',
    letterSpacing: -0.3,
  },
  metricMainValueDue: {
    fontSize: 18,
    fontWeight: '800',
    color: '#C2410C',
    letterSpacing: -0.3,
  },
  metricFooterRow: {
    marginTop: 3,
  },
  metricSubLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },

  /* Navigation Tool Card */
  navToolCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  navToolLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  navToolIconTile: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FFEDD5',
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
    gap: 7,
    marginBottom: 2,
  },
  navToolTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  countPill: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 6.5,
    paddingVertical: 1.5,
    borderRadius: 8,
  },
  countPillText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#047857',
  },
  navToolSubtitle: {
    fontSize: 11.5,
    fontWeight: '500',
    color: '#64748B',
    lineHeight: 15,
  },
  chevronTile: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 4,
  },

  /* Section Header */
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginBottom: 8,
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.3,
  },
  sectionSubtitle: {
    fontSize: 11.5,
    fontWeight: '500',
    color: '#64748B',
    marginTop: 1,
  },
  viewAllText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0D8A58',
  },

  /* Filter Tabs */
  filterTabsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  filterPill: {
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
  },
  filterPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#64748B',
  },
  filterPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },

  /* Sales List */
  salesList: {
    gap: 10,
  },
  saleCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: 13,
    gap: 9,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  customerAvatarCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  avatarCircle: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  customerInfoCol: {
    flex: 1,
    gap: 2.5,
  },
  customerName: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  invoicePillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  invoiceNumberPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3.5,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 5.5,
    paddingVertical: 1.5,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  invoiceNumberText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#64748B',
  },
  gstTag: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 4.5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  gstTagText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#047857',
  },
  amountCol: {
    alignItems: 'flex-end',
    gap: 3,
    marginLeft: 8,
  },
  saleTotalAmount: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  statusBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3.5,
    paddingHorizontal: 6.5,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  statusBadgePaid: {
    backgroundColor: '#DCFCE7',
    borderColor: '#BBF7D0',
  },
  statusBadgePartial: {
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
  },
  statusBadgeDue: {
    backgroundColor: '#FFF7ED',
    borderColor: '#FFEDD5',
  },
  statusBadgeCancelled: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  statusBadgeTextPaid: {
    color: '#047857',
  },
  statusBadgeTextPartial: {
    color: '#1D4ED8',
  },
  statusBadgeTextDue: {
    color: '#C2410C',
  },
  statusBadgeTextCancelled: {
    color: '#B91C1C',
  },
  cardDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
  },
  cardMiddleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    paddingHorizontal: 9,
    paddingVertical: 6,
    gap: 8,
  },
  cardMiddleRowCancelled: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECDD3',
  },
  cancelledRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  cancelledCircle: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelledText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#E11D48',
  },
  settledRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flex: 1,
  },
  settledCheckCircle: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  settledText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#047857',
  },
  splitPaymentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  paidSnippet: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  splitLabel: {
    fontSize: 10,
    color: '#94A3B8',
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  paidValue: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#047857',
  },
  splitDivider: {
    width: 1,
    height: 12,
    backgroundColor: '#CBD5E1',
  },
  dueSnippet: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  splitLabelDue: {
    fontSize: 10,
    color: '#EA580C',
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  dueValue: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#C2410C',
  },
  unpaidDueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flex: 1,
  },
  unpaidDueLabel: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '600',
  },
  unpaidDueValue: {
    fontSize: 12,
    fontWeight: '800',
    color: '#C2410C',
  },
  cardFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 1,
  },
  footerLeftCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  dateCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dateText: {
    fontSize: 11,
    color: '#047857',
    fontWeight: '700',
  },
  itemSnippetBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3.5,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    maxWidth: 140,
  },
  itemSnippetText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#475569',
  },
  viewInvoiceAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  viewInvoiceText: {
    fontSize: 11,
    color: '#0D8A58',
    fontWeight: '800',
  },

  /* More Sales Card (CTA to View All) */
  moreSalesCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
    marginTop: 2,
  },
  moreSalesLeft: {
    flex: 1,
    gap: 2,
  },
  moreSalesTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  moreSalesSubtitle: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '500',
  },
  moreSalesChevron: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  moreSalesActionText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0D8A58',
  },

  /* Empty State */
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 4,
  },
  emptyDescription: {
    fontSize: 12.5,
    color: '#64748B',
    textAlign: 'center',
    maxWidth: 240,
    lineHeight: 18,
    marginBottom: 14,
  },
  emptyActionBtn: {
    backgroundColor: '#0D8A58',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
  },
  emptyActionBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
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
