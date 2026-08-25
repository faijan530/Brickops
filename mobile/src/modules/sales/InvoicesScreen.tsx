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
  IconSalesInvoiceBadge,
} from '@/design-system/components/BrickIcons';
import { SkeletonBox } from '@/design-system/components/BrickSkeleton';
import { StatusBadge } from '@/design-system/components/StatusBadge';
import { useAppStore } from '@/core/state/app-store';
import { formatCurrencyINR, formatDate } from '@/core/i18n';
import { salesApi } from './api';

type InvoiceFilterTab = 'ALL' | 'DUE' | 'PAID';

export function InvoicesScreen() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const plantId = useAppStore((s) => s.activePlantId);
  const locale = useAppStore((s) => s.locale) ?? 'en-IN';

  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<InvoiceFilterTab>('ALL');
  const [refreshing, setRefreshing] = useState(false);

  const invoicesQuery = useQuery({
    queryKey: ['sales', 'invoices', plantId],
    queryFn: () => salesApi.invoices(plantId ?? undefined),
  });

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await qc.invalidateQueries({ queryKey: ['sales', 'invoices'] });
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
  }, [rawRows, searchQuery, activeTab]);

  const tabCounts = useMemo(() => {
    let due = 0;
    let paid = 0;
    for (const r of rawRows) {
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
    return { all: rawRows.length, due, paid };
  }, [rawRows]);

  const getInitials = (name?: string) => {
    if (!name) return 'IN';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1 && parts[0]) return parts[0].slice(0, 2).toUpperCase();
    if (parts[0] && parts[1]) return ((parts[0][0] ?? '') + (parts[1][0] ?? '')).toUpperCase();
    return parts[0]?.slice(0, 2).toUpperCase() || 'IN';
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
      {/* Curved Mint Header */}
      <BrickScreenHeader
        title={t('sales.invoices', { defaultValue: 'Invoices' })}
        subtitle="Customer billing documents & payment statuses"
        showBack={true}
        delay={0}
      />

      {/* Main Content Body */}
      <View style={styles.bodyContainer}>
        {/* Search Bar */}
        <MotionView delay={20} duration={240} translateY={6}>
          <View style={styles.searchBarContainer}>
            <TextInput
              style={styles.searchInput}
              placeholder="Search by customer or invoice..."
              placeholderTextColor="#94A3B8"
              value={searchQuery}
              onChangeText={setSearchQuery}
              clearButtonMode="while-editing"
            />
          </View>
        </MotionView>

        {/* Filter Tabs */}
        <MotionView delay={40} duration={260} translateY={8}>
          <View style={styles.filterTabsRow}>
            <PressableMotion
              scaleOnPress={0.95}
              style={[
                styles.filterTab,
                activeTab === 'ALL' && styles.filterTabActive,
              ]}
              onPress={() => setActiveTab('ALL')}
            >
              <Text
                style={[
                  styles.filterTabText,
                  activeTab === 'ALL' && styles.filterTabTextActive,
                ]}
              >
                All ({tabCounts.all})
              </Text>
            </PressableMotion>

            <PressableMotion
              scaleOnPress={0.95}
              style={[
                styles.filterTab,
                activeTab === 'DUE' && styles.filterTabDueActive,
              ]}
              onPress={() => setActiveTab('DUE')}
            >
              <Text
                style={[
                  styles.filterTabText,
                  activeTab === 'DUE' && styles.filterTabDueTextActive,
                ]}
              >
                Due ({tabCounts.due})
              </Text>
            </PressableMotion>

            <PressableMotion
              scaleOnPress={0.95}
              style={[
                styles.filterTab,
                activeTab === 'PAID' && styles.filterTabPaidActive,
              ]}
              onPress={() => setActiveTab('PAID')}
            >
              <Text
                style={[
                  styles.filterTabText,
                  activeTab === 'PAID' && styles.filterTabPaidTextActive,
                ]}
              >
                Paid ({tabCounts.paid})
              </Text>
            </PressableMotion>
          </View>
        </MotionView>

        {/* Invoice Rows List */}
        <MotionView delay={60} duration={280} translateY={10}>
          {invoicesQuery.isLoading && rawRows.length === 0 ? (
            <View style={styles.loadingContainer}>
              <SkeletonBox height={78} borderRadius={16} style={styles.skeletonItem} />
              <SkeletonBox height={78} borderRadius={16} style={styles.skeletonItem} />
            </View>
          ) : filteredRows.length > 0 ? (
            <View style={styles.invoicesList}>
              {filteredRows.map((item, index) => {
                const customerName =
                  item.customerName ||
                  item.customer?.name ||
                  item.customerId ||
                  'Customer';
                const totalAmount = Number(item.totalAmount ?? 0);
                const statusKind = getStatusKind(
                  item.paymentStatus,
                  item.salesStatus
                );
                const statusLabel =
                  item.salesStatus === 'CANCELLED'
                    ? 'CANCELLED'
                    : item.paymentStatus?.toUpperCase() || 'DUE';
                const dateFormatted = item.salesDate
                  ? formatDate(item.salesDate, locale)
                  : '';

                const avatarBgs = ['#EEF2FF', '#ECFDF5', '#FFF7ED', '#F5F3FF'];
                const avatarColors = ['#4F46E5', '#059669', '#EA580C', '#7C3AED'];
                const colorIndex = index % avatarBgs.length;

                return (
                  <PressableMotion
                    key={item.id}
                    scaleOnPress={0.985}
                    style={styles.invoiceCard}
                    onPress={() =>
                      router.push({
                        pathname: '/sales/[id]',
                        params: { id: item.saleId || item.id },
                      })
                    }
                    accessibilityRole="button"
                    accessibilityLabel={`${item.invoiceNumber}. ${customerName}. ${formatCurrencyINR(totalAmount, locale)}`}
                  >
                    {/* Monogram Avatar */}
                    <View
                      style={[
                        styles.avatarCircle,
                        { backgroundColor: avatarBgs[colorIndex] },
                      ]}
                    >
                      <Text
                        style={[
                          styles.avatarText,
                          { color: avatarColors[colorIndex] },
                        ]}
                      >
                        {getInitials(customerName)}
                      </Text>
                    </View>

                    {/* Content */}
                    <View style={styles.invoiceMainInfo}>
                      <Text style={styles.customerName} numberOfLines={1}>
                        {customerName}
                      </Text>
                      <View style={styles.invoiceMetaRow}>
                        <Text style={styles.invoiceNumber} numberOfLines={1}>
                          {item.invoiceNumber}
                        </Text>
                        {dateFormatted ? (
                          <>
                            <Text style={styles.metaDot}>•</Text>
                            <Text style={styles.invoiceDate}>{dateFormatted}</Text>
                          </>
                        ) : null}
                      </View>
                    </View>

                    {/* Right Amount & Badge */}
                    <View style={styles.invoiceRightInfo}>
                      <Text style={styles.invoiceTotalAmount} numberOfLines={1}>
                        {formatCurrencyINR(totalAmount, locale)}
                      </Text>
                      <View style={styles.statusBadgeWrapper}>
                        <StatusBadge tone={statusKind} label={statusLabel} />
                      </View>
                    </View>

                    {/* Chevron */}
                    <View style={styles.chevron}>
                      <IconChevronRight size={15} color="#94A3B8" />
                    </View>
                  </PressableMotion>
                );
              })}
            </View>
          ) : (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconCircle}>
                <IconSalesInvoiceBadge size={28} color="#059669" />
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
          )}
        </MotionView>
      </View>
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
    flexGrow: 1,
    gap: 0,
  },
  bodyContainer: {
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 36,
    gap: 14,
  },

  /* Search Bar */
  searchBarContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    paddingHorizontal: 14,
    height: 46,
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.02,
    shadowRadius: 4,
    elevation: 1,
  },
  searchInput: {
    fontSize: 14.5,
    color: '#0F172A',
    padding: 0,
  },

  /* Filter Tabs */
  filterTabsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterTab: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#ECEEF2',
  },
  filterTabActive: {
    backgroundColor: '#ECFDF5',
    borderColor: '#059669',
  },
  filterTabDueActive: {
    backgroundColor: '#FFF7ED',
    borderColor: '#EA580C',
  },
  filterTabPaidActive: {
    backgroundColor: '#ECFDF5',
    borderColor: '#059669',
  },
  filterTabText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#64748B',
  },
  filterTabTextActive: {
    color: '#059669',
    fontWeight: '700',
  },
  filterTabDueTextActive: {
    color: '#EA580C',
    fontWeight: '700',
  },
  filterTabPaidTextActive: {
    color: '#059669',
    fontWeight: '700',
  },

  /* Invoices List */
  invoicesList: {
    gap: 10,
  },
  invoiceCard: {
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
  invoiceMainInfo: {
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
  invoiceRightInfo: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 3,
  },
  invoiceTotalAmount: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  statusBadgeWrapper: {
    marginTop: 1,
  },
  chevron: {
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
    marginTop: 8,
  },
  emptyIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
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
  },

  /* Skeletons */
  loadingContainer: {
    gap: 10,
  },
  skeletonItem: {
    marginBottom: 2,
  },
});
