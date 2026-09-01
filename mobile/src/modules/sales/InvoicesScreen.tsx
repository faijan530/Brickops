import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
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
  Search,
  X,
} from 'lucide-react-native';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { PressableMotion } from '@/design-system/motion/BrickMotion';
import {
  IconSalesInvoiceBadge,
} from '@/design-system/components/BrickIcons';
import { SkeletonBox } from '@/design-system/components/BrickSkeleton';
import { useAppStore } from '@/core/state/app-store';
import { formatCurrencyINR, formatDate, type SupportedLocale } from '@/core/i18n';
import { salesApi, type Sale } from './api';

type InvoiceFilterTab = 'ALL' | 'DUE' | 'PAID' | 'CANCELLED';

const PAGE_SIZE = 10;

export function InvoicesScreen() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const plantId = useAppStore((s) => s.activePlantId);
  const locale: SupportedLocale = useAppStore((s) => s.locale) ?? 'en-IN';

  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<InvoiceFilterTab>('ALL');
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);
  const [refreshing, setRefreshing] = useState(false);

  const invoicesQuery = useQuery({
    queryKey: ['sales', 'invoices', plantId],
    queryFn: () => salesApi.listAllWithCancelled(plantId ?? undefined),
  });

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    setVisibleCount(PAGE_SIZE);
    try {
      await qc.invalidateQueries({ queryKey: ['sales'] });
    } catch {
      // Graceful offline fallback
    } finally {
      setTimeout(() => setRefreshing(false), 400);
    }
  }, [qc]);

  const rawRows = useMemo(
    () => invoicesQuery.data?.rows ?? [],
    [invoicesQuery.data?.rows]
  );

  // Handlers to reset pagination on filter change
  const handleSearchChange = (text: string) => {
    setSearchQuery(text);
    setVisibleCount(PAGE_SIZE);
  };

  const handleTabChange = (tab: InvoiceFilterTab) => {
    setActiveTab(tab);
    setVisibleCount(PAGE_SIZE);
  };

  // Filtered rows
  const filteredRows = useMemo(() => {
    let list = rawRows;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter((item) => {
        const name = item.customerName || item.customer?.name || '';
        const customerMatch = name.toLowerCase().includes(q);
        const invMatch = item.invoiceNumber?.toLowerCase().includes(q);
        return customerMatch || invMatch;
      });
    }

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
  }, [rawRows, searchQuery, activeTab]);

  // Progressive slice for infinite scrolling (10 items per batch)
  const visibleRows = useMemo(
    () => filteredRows.slice(0, visibleCount),
    [filteredRows, visibleCount]
  );

  const hasMore = visibleCount < filteredRows.length;

  const handleLoadMore = useCallback(() => {
    if (hasMore) {
      setVisibleCount((prev) => Math.min(prev + PAGE_SIZE, filteredRows.length));
    }
  }, [hasMore, filteredRows.length]);

  const tabCounts = useMemo(() => {
    let due = 0;
    let paid = 0;
    let cancelled = 0;
    for (const r of rawRows) {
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
    return { all: rawRows.length, due, paid, cancelled };
  }, [rawRows]);

  const getInitials = (name?: string) => {
    if (!name) return 'IN';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1 && parts[0]) return parts[0].slice(0, 2).toUpperCase();
    if (parts[0] && parts[1]) return ((parts[0][0] ?? '') + (parts[1][0] ?? '')).toUpperCase();
    return parts[0]?.slice(0, 2).toUpperCase() || 'IN';
  };

  const renderHeader = () => (
    <View style={styles.listHeaderContainer}>
      {/* Search Bar */}
      <View style={styles.searchBarContainer}>
        <Search size={16} color="#0D8A58" strokeWidth={2.5} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search by customer or invoice..."
          placeholderTextColor="#94A3B8"
          value={searchQuery}
          onChangeText={handleSearchChange}
        />
        {searchQuery ? (
          <Pressable
            onPress={() => handleSearchChange('')}
            hitSlop={8}
            style={styles.clearBtn}
          >
            <X size={14} color="#64748B" strokeWidth={2.5} />
          </Pressable>
        ) : null}
      </View>

      {/* Filter Tabs */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterTabsRow}
      >
        <Pressable
          style={[
            styles.filterTab,
            activeTab === 'ALL' && styles.filterTabActive,
          ]}
          onPress={() => handleTabChange('ALL')}
        >
          <Text
            style={[
              styles.filterTabText,
              activeTab === 'ALL' && styles.filterTabTextActive,
            ]}
          >
            All ({tabCounts.all})
          </Text>
        </Pressable>

        <Pressable
          style={[
            styles.filterTab,
            activeTab === 'DUE' && styles.filterTabDueActive,
          ]}
          onPress={() => handleTabChange('DUE')}
        >
          <Text
            style={[
              styles.filterTabText,
              activeTab === 'DUE' && styles.filterTabDueTextActive,
            ]}
          >
            Due ({tabCounts.due})
          </Text>
        </Pressable>

        <Pressable
          style={[
            styles.filterTab,
            activeTab === 'PAID' && styles.filterTabPaidActive,
          ]}
          onPress={() => handleTabChange('PAID')}
        >
          <Text
            style={[
              styles.filterTabText,
              activeTab === 'PAID' && styles.filterTabPaidTextActive,
            ]}
          >
            Paid ({tabCounts.paid})
          </Text>
        </Pressable>

        <Pressable
          style={[
            styles.filterTab,
            activeTab === 'CANCELLED' && styles.filterTabCancelledActive,
          ]}
          onPress={() => handleTabChange('CANCELLED')}
        >
          <Text
            style={[
              styles.filterTabText,
              activeTab === 'CANCELLED' && styles.filterTabCancelledTextActive,
            ]}
          >
            Cancelled ({tabCounts.cancelled})
          </Text>
        </Pressable>
      </ScrollView>

      {/* Result Count Status Bar */}
      {filteredRows.length > 0 ? (
        <View style={styles.resultCountRow}>
          <Text style={styles.resultCountText}>
            Showing {visibleRows.length} of {filteredRows.length} invoices
            {hasMore ? ' (10 per page)' : ''}
          </Text>
        </View>
      ) : null}
    </View>
  );

  const renderFooter = () => {
    if (invoicesQuery.isLoading && rawRows.length === 0) return null;
    if (hasMore) {
      return (
        <View style={styles.footerLoading}>
          <ActivityIndicator size="small" color="#0D8A58" />
          <Text style={styles.footerLoadingText}>
            Loading more invoices ({visibleRows.length}/{filteredRows.length})…
          </Text>
        </View>
      );
    }
    if (filteredRows.length > 0) {
      return (
        <View style={styles.footerEndBadge}>
          <View style={styles.footerCheckCircle}>
            <Check size={11} color="#047857" strokeWidth={3} />
          </View>
          <Text style={styles.footerEndText}>
            All {filteredRows.length} invoices loaded
          </Text>
        </View>
      );
    }
    return null;
  };

  const renderEmpty = () => {
    if (invoicesQuery.isLoading && rawRows.length === 0) {
      return (
        <View style={styles.loadingContainer}>
          <SkeletonBox height={90} borderRadius={16} style={styles.skeletonItem} />
          <SkeletonBox height={90} borderRadius={16} style={styles.skeletonItem} />
          <SkeletonBox height={90} borderRadius={16} style={styles.skeletonItem} />
        </View>
      );
    }
    return (
      <View style={styles.emptyCard}>
        <View style={styles.emptyIconCircle}>
          <IconSalesInvoiceBadge size={28} color="#0D8A58" />
        </View>
        <Text style={styles.emptyTitle}>
          {searchQuery || activeTab !== 'ALL'
            ? 'No matching invoices'
            : 'No invoices available'}
        </Text>
        <Text style={styles.emptyDescription}>
          {searchQuery || activeTab !== 'ALL'
            ? 'Try changing your search term or filter selection.'
            : 'Invoices created from sales will appear here automatically.'}
        </Text>
      </View>
    );
  };

  return (
    <Screen
      style={styles.screenSafeArea}
      contentStyle={styles.screenContent}
      refreshing={refreshing}
      onRefresh={handleRefresh}
      scroll={false}
    >
      {/* Curved Mint Header */}
      <BrickScreenHeader
        title={t('sales.invoices', { defaultValue: 'Invoices' })}
        subtitle="Customer billing documents & payment statuses"
        showBack={true}
        delay={0}
      />

      <FlatList
        data={visibleRows}
        extraData={[activeTab, searchQuery, visibleCount]}
        keyExtractor={(item) => item.id}
        renderItem={({ item, index }) => (
          <InvoiceCardItem
            sale={item}
            locale={locale}
            index={index}
            getInitials={getInitials}
          />
        )}
        ListHeaderComponent={renderHeader()}
        ListFooterComponent={renderFooter()}
        ListEmptyComponent={renderEmpty()}
        contentContainerStyle={styles.flatListContent}
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.3}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      />
    </Screen>
  );
}

interface InvoiceCardItemProps {
  sale: Sale;
  locale: SupportedLocale;
  index: number;
  getInitials: (name?: string) => string;
}

function InvoiceCardItem({
  sale,
  locale,
  index,
  getInitials,
}: InvoiceCardItemProps) {
  const customerName =
    sale.customer?.name ?? sale.customerName ?? sale.customerId ?? 'Customer';
  const totalAmount = Number(sale.totalAmount ?? 0);
  const paidAmount = Number(sale.paidAmount ?? 0);
  const dueAmount = Number(sale.dueAmount ?? (totalAmount - paidAmount));
  const isCancelled = sale.salesStatus === 'CANCELLED';
  const isPaid = sale.paymentStatus === 'PAID' || (dueAmount <= 0 && !isCancelled);
  const isPartial = sale.paymentStatus === 'PARTIAL' || (paidAmount > 0 && dueAmount > 0 && !isCancelled);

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
    <PressableMotion
      scaleOnPress={0.985}
      style={styles.invoiceCard}
      onPress={() =>
        router.push({
          pathname: '/sales/[id]',
          params: { id: sale.saleId || sale.id },
        })
      }
      accessibilityRole="button"
      accessibilityLabel={`${sale.invoiceNumber}. ${customerName}. ${formatCurrencyINR(totalAmount, locale)}`}
    >
      {/* Top Header Row */}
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
          <Text style={styles.invoiceTotalAmount}>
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

      {/* Middle Row: Financial Breakdown */}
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
  );
}

const styles = StyleSheet.create({
  screenSafeArea: {
    backgroundColor: '#C8EAD9',
  },
  screenContent: {
    padding: 0,
    backgroundColor: '#F8FAFC',
    flex: 1,
    gap: 0,
  },
  flatListContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 40,
    gap: 10,
  },
  listHeaderContainer: {
    gap: 10,
    marginBottom: 4,
  },

  /* Search Bar */
  searchBarContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    paddingHorizontal: 14,
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0F172A',
    padding: 0,
    fontWeight: '500',
  },
  clearBtn: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Filter Tabs */
  filterTabsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterTab: {
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
  },
  filterTabActive: {
    backgroundColor: '#0D8A58',
    borderColor: '#0D8A58',
  },
  filterTabDueActive: {
    backgroundColor: '#EA580C',
    borderColor: '#EA580C',
  },
  filterTabPaidActive: {
    backgroundColor: '#0D8A58',
    borderColor: '#0D8A58',
  },
  filterTabCancelledActive: {
    backgroundColor: '#E11D48',
    borderColor: '#E11D48',
  },
  filterTabText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#64748B',
  },
  filterTabTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  filterTabDueTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  filterTabPaidTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  filterTabCancelledTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },

  /* Result Count Row */
  resultCountRow: {
    paddingHorizontal: 2,
    marginTop: 2,
  },
  resultCountText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },

  /* Invoices List Card */
  invoiceCard: {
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
  invoiceTotalAmount: {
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

  /* Loading and End Badges */
  footerLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
  },
  footerLoadingText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  footerEndBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    marginVertical: 4,
  },
  footerCheckCircle: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerEndText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#475569',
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
    marginTop: 8,
  },
  emptyIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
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
  },

  /* Skeletons */
  loadingContainer: {
    gap: 10,
  },
  skeletonItem: {
    marginBottom: 2,
  },
});
