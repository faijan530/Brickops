import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { BrickBottomNav } from '@/design-system/components/BrickBottomNav';
import { BrickDatePickerModal } from '@/design-system/components/BrickDatePickerModal';
import {
  ShimmerProvider,
  SkeletonBox,
} from '@/design-system/components/BrickSkeleton';
import { MotionView, PressableMotion } from '@/design-system/motion';
import { Sparkles } from 'lucide-react-native';
import { ApiRequestError } from '@/core/api/client';
import {
  IconCalendar,
  IconCalendarGreen,
  IconCart,
  IconCashRegister,
  IconChevronDown,
  IconClipboardCheck,
  IconFactory,
  IconHandRupeePayment,
  IconIndianRupee,
  IconIsometricBricksStack,
  IconIsometricCube,
  IconLabourWorkerOutline,
  IconPeopleCustomersOutline,
  IconShieldAlert,
  IconShoppingBag,
  IconVendorPayments,
  IconVendorsHandshakeOutline,
  IconWallet,
  ReportsHeaderIllustration,
} from '@/design-system/components/BrickIcons';
import { useAppStore } from '@/core/state/app-store';
import {
  formatCurrencyINR,
  formatDate,
  formatNumber,
  type SupportedLocale,
} from '@/core/i18n';
import {
  currentMonthRange,
  dateRangePresets,
  isFlowReport,
  reportsApi,
  type ProductionReportRow,
  type ReportType,
} from './api';

type ShiftFilter = 'ALL' | 'FULL_DAY' | 'DAY' | 'NIGHT';
type InventoryFilter = 'ALL' | 'RAW' | 'FINISHED';

export function ReportDetailScreen() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const { type } = useLocalSearchParams<{ type: string }>();
  const activePlantId = useAppStore((s) => s.activePlantId);
  const locale = (useAppStore((s) => s.locale) ?? 'en-IN') as SupportedLocale;

  const reportType = (type || 'production') as ReportType;
  const isFlow = isFlowReport(reportType);

  // Filter and search states
  const [search, setSearch] = useState('');
  const [shiftFilter, setShiftFilter] = useState<ShiftFilter>('ALL');
  const [inventoryFilter, setInventoryFilter] = useState<InventoryFilter>('ALL');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>({});
  const [refreshing, setRefreshing] = useState(false);

  // Date range presets and state
  const presets = useMemo(() => dateRangePresets(), []);
  const [activePresetId, setActivePresetId] = useState<string>('THIS_MONTH');
  const [dateRange, setDateRange] = useState(() => currentMonthRange());
  const [dateLabel, setDateLabel] = useState('This Month');

  // Query report data from TanStack Query
  const query = useQuery({
    queryKey: [
      'reports',
      reportType,
      activePlantId,
      isFlow ? dateRange.dateFrom : 'all',
      isFlow ? dateRange.dateTo : 'all',
    ],
    queryFn: () =>
      reportsApi.get(
        reportType,
        activePlantId,
        isFlow
          ? {
              dateFrom: dateRange.dateFrom,
              dateTo: dateRange.dateTo,
            }
          : undefined
      ),
  });

  const isPlanUpgradeRequired = useMemo(() => {
    if (!query.error) return false;
    if (query.error instanceof ApiRequestError) {
      return (
        query.error.detail.status === 403 ||
        query.error.detail.code === 'PLAN_FEATURE_NOT_AVAILABLE' ||
        query.error.detail.message?.includes('not included in the current plan') ||
        query.error.detail.message?.includes('advancedReports')
      );
    }
    return false;
  }, [query.error]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await qc.invalidateQueries({ queryKey: ['reports', reportType] });
    } catch {
      // Graceful offline fallback
    } finally {
      setTimeout(() => setRefreshing(false), 400);
    }
  }, [qc, reportType]);

  const toggleCardExpand = useCallback((id: string) => {
    setExpandedCards((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  const handleSelectPreset = useCallback(
    (preset: { id: string; label: string; dateFrom: string; dateTo: string }) => {
      setActivePresetId(preset.id);
      setDateRange({ dateFrom: preset.dateFrom, dateTo: preset.dateTo });
      setDateLabel(preset.label);
    },
    []
  );

  // Data parsers for each report kind
  const reportData = query.data as any;

  // 1. Production Rows
  const productionRows = useMemo<ProductionReportRow[]>(() => {
    if (!reportData) return [];
    if (Array.isArray(reportData)) return reportData;
    if (Array.isArray(reportData.rows)) return reportData.rows;
    if (Array.isArray(reportData.items)) return reportData.items;
    return [];
  }, [reportData]);

  // 2. Inventory Items (Raw Materials & Finished Goods)
  const inventoryData = useMemo(() => {
    if (!reportData) return { rawMaterials: [], finishedGoods: [] };
    const raw = Array.isArray(reportData.rawMaterials) ? reportData.rawMaterials : [];
    const finished = Array.isArray(reportData.finishedGoods) ? reportData.finishedGoods : [];
    return { rawMaterials: raw, finishedGoods: finished };
  }, [reportData]);

  // 3. Generic/Other Report Rows
  const genericRows = useMemo<any[]>(() => {
    if (!reportData) return [];
    if (Array.isArray(reportData)) return reportData;
    if (Array.isArray(reportData.rows)) return reportData.rows;
    if (Array.isArray(reportData.items)) return reportData.items;
    return [];
  }, [reportData]);

  // Aggregate KPI stats for production
  const productionStats = useMemo(() => {
    let totalOutput = 0;
    let totalMaterialCost = 0;
    let totalLabourCost = 0;

    productionRows.forEach((row) => {
      totalOutput += Number(row.quantityProduced) || 0;

      if (row.costSnapshot?.totalMaterialCost) {
        totalMaterialCost += Number(row.costSnapshot.totalMaterialCost) || 0;
      }

      if (Array.isArray(row.labourEntries)) {
        row.labourEntries.forEach((l) => {
          totalLabourCost += Number(l.wageAmount) || 0;
        });
      }
    });

    const avgCostPerBrick =
      totalOutput > 0 && (totalMaterialCost > 0 || totalLabourCost > 0)
        ? (totalMaterialCost + totalLabourCost) / totalOutput
        : 0;

    return {
      totalOutput,
      batchCount: productionRows.length,
      totalMaterialCost,
      totalLabourCost,
      avgCostPerBrick,
    };
  }, [productionRows]);

  // Filter production rows by search and shift
  const filteredProductionRows = useMemo(() => {
    const qLower = search.trim().toLowerCase();

    return productionRows.filter((row) => {
      // Shift filter
      if (shiftFilter !== 'ALL') {
        const rowShift = (row.shift ?? '').toUpperCase().replace(/\s+/g, '_');
        if (shiftFilter === 'FULL_DAY' && !rowShift.includes('FULL')) return false;
        if (shiftFilter === 'DAY' && (rowShift.includes('NIGHT') || rowShift.includes('FULL'))) return false;
        if (shiftFilter === 'NIGHT' && !rowShift.includes('NIGHT')) return false;
      }

      // Search filter
      if (qLower) {
        const brickName = (row.brickSize?.name ?? '').toLowerCase();
        const recipeName = (row.recipeName ?? '').toLowerCase();
        const plantName = (row.plant?.name ?? '').toLowerCase();
        const shiftName = (row.shift ?? '').toLowerCase();
        const id = (row.id ?? '').toLowerCase();

        if (
          !brickName.includes(qLower) &&
          !recipeName.includes(qLower) &&
          !plantName.includes(qLower) &&
          !shiftName.includes(qLower) &&
          !id.includes(qLower)
        ) {
          return false;
        }
      }

      return true;
    });
  }, [productionRows, search, shiftFilter]);

  // Filter inventory items by category and search
  const filteredInventory = useMemo(() => {
    const qLower = search.trim().toLowerCase();

    const raw = inventoryData.rawMaterials.filter((item: any) => {
      if (inventoryFilter === 'FINISHED') return false;
      if (!qLower) return true;
      const mName = (item.material?.name ?? '').toLowerCase();
      const pName = (item.plant?.name ?? '').toLowerCase();
      return mName.includes(qLower) || pName.includes(qLower);
    });

    const finished = inventoryData.finishedGoods.filter((item: any) => {
      if (inventoryFilter === 'RAW') return false;
      if (!qLower) return true;
      const bName = (item.brickSize?.name ?? '').toLowerCase();
      const pName = (item.plant?.name ?? '').toLowerCase();
      return bName.includes(qLower) || pName.includes(qLower);
    });

    return { raw, finished, total: raw.length + finished.length };
  }, [inventoryData, inventoryFilter, search]);

  // Filter generic rows by search query
  const filteredGenericRows = useMemo(() => {
    const qLower = search.trim().toLowerCase();
    if (!qLower) return genericRows;

    return genericRows.filter((item: any) => {
      const name = (item.name ?? '').toLowerCase();
      const invoice = (item.invoiceNumber ?? '').toLowerCase();
      const customer = (item.customer?.name ?? '').toLowerCase();
      const vendor = (item.vendor?.name ?? '').toLowerCase();
      const plant = (item.plant?.name ?? '').toLowerCase();
      const mobile = (item.mobile ?? '').toLowerCase();
      const user = (item.user?.fullName ?? '').toLowerCase();
      const labour = (item.labour?.name ?? '').toLowerCase();
      const category = (item.category?.name ?? '').toLowerCase();

      return (
        name.includes(qLower) ||
        invoice.includes(qLower) ||
        customer.includes(qLower) ||
        vendor.includes(qLower) ||
        plant.includes(qLower) ||
        mobile.includes(qLower) ||
        user.includes(qLower) ||
        labour.includes(qLower) ||
        category.includes(qLower)
      );
    });
  }, [genericRows, search]);

  // Dynamic titles and subtitles per report
  const reportMeta = useMemo(() => {
    switch (reportType) {
      case 'production':
        return {
          title: t('reports.production', { defaultValue: 'Production Report' }),
          subtitle: t('reports.productionSubtitle', {
            defaultValue: 'Batch output volume, shift logs, recipes & material economics',
          }),
          icon: (props: any) => <IconFactory {...props} />,
          color: '#0D8A58',
          bg: '#E8F8F0',
        };
      case 'inventory':
        return {
          title: t('reports.inventory', { defaultValue: 'Inventory Report' }),
          subtitle: t('reports.inventorySubtitle', {
            defaultValue: 'Raw material stock, finished bricks & reorder thresholds',
          }),
          icon: (props: any) => <IconIsometricCube {...props} />,
          color: '#2563EB',
          bg: '#EFF6FF',
        };
      case 'sales':
        return {
          title: t('reports.sales', { defaultValue: 'Sales Report' }),
          subtitle: t('reports.salesSubtitle', {
            defaultValue: 'Invoices, customer dispatch, payment collection & dues',
          }),
          icon: (props: any) => <IconCart {...props} />,
          color: '#EA580C',
          bg: '#FFF7ED',
        };
      case 'financial':
        return {
          title: t('reports.financial', { defaultValue: 'Financial Summary' }),
          subtitle: t('reports.financialSubtitle', {
            defaultValue: 'Receivables, payables, collections & financial health',
          }),
          icon: (props: any) => <IconIndianRupee {...props} />,
          color: '#0D8A58',
          bg: '#E8F8F0',
        };
      case 'expenses':
        return {
          title: t('reports.expenses', { defaultValue: 'Expense Report' }),
          subtitle: t('reports.expensesSubtitle', {
            defaultValue: 'Operational disbursements, categories & cost tracking',
          }),
          icon: (props: any) => <IconWallet {...props} />,
          color: '#7C3AED',
          bg: '#F5F3FF',
        };
      case 'customers':
        return {
          title: t('reports.customers', { defaultValue: 'Customer Financials' }),
          subtitle: t('reports.customersSubtitle', {
            defaultValue: 'Account balances, sales volume, advances & dues',
          }),
          icon: (props: any) => <IconPeopleCustomersOutline {...props} />,
          color: '#2563EB',
          bg: '#EFF6FF',
        };
      case 'vendors':
        return {
          title: t('reports.vendors', { defaultValue: 'Vendor Financials' }),
          subtitle: t('reports.vendorsSubtitle', {
            defaultValue: 'Material purchases, payments made & outstanding payables',
          }),
          icon: (props: any) => <IconVendorsHandshakeOutline {...props} />,
          color: '#EA580C',
          bg: '#FFF7ED',
        };
      case 'labour':
        return {
          title: t('reports.labour', { defaultValue: 'Labour Report' }),
          subtitle: t('reports.labourSubtitle', {
            defaultValue: 'Worker groups, piece-rate wages & labour cost tracking',
          }),
          icon: (props: any) => <IconLabourWorkerOutline {...props} />,
          color: '#0D8A58',
          bg: '#E8F8F0',
        };
      case 'cashiers':
        return {
          title: t('reports.cashiers', { defaultValue: 'Cashier Report' }),
          subtitle: t('reports.cashiersSubtitle', {
            defaultValue: 'Cash register transactions, handovers & drawer balances',
          }),
          icon: (props: any) => <IconCashRegister {...props} />,
          color: '#7C3AED',
          bg: '#F5F3FF',
        };
      case 'purchases':
        return {
          title: t('reports.purchases', { defaultValue: 'Purchase Report' }),
          subtitle: t('reports.purchasesSubtitle', {
            defaultValue: 'Material procurement, vendor orders & invoice amounts',
          }),
          icon: (props: any) => <IconShoppingBag {...props} />,
          color: '#2563EB',
          bg: '#EFF6FF',
        };
      case 'collections':
        return {
          title: t('reports.collections', { defaultValue: 'Collections Report' }),
          subtitle: t('reports.collectionsSubtitle', {
            defaultValue: 'Customer payment inflows, payment methods & receipts',
          }),
          icon: (props: any) => <IconHandRupeePayment {...props} />,
          color: '#EA580C',
          bg: '#FFF7ED',
        };
      case 'vendor-payments':
        return {
          title: t('reports.vendorPayments', { defaultValue: 'Vendor Payments' }),
          subtitle: t('reports.vendorPaymentsSubtitle', {
            defaultValue: 'Supplier disbursements, payouts & remittance history',
          }),
          icon: (props: any) => <IconVendorPayments {...props} />,
          color: '#7C3AED',
          bg: '#F5F3FF',
        };
      default:
        return {
          title: t(`reports.${reportType}`, { defaultValue: reportType }),
          subtitle: t('reports.generalSubtitle', {
            defaultValue: 'Detailed reports and business analytics',
          }),
          icon: (props: any) => <IconClipboardCheck {...props} />,
          color: '#0D8A58',
          bg: '#E8F8F0',
        };
    }
  }, [reportType, t]);

  const shiftTabs: { id: ShiftFilter; label: string }[] = [
    { id: 'ALL', label: t('common.all', { defaultValue: 'All' }) },
    { id: 'FULL_DAY', label: t('production.fullDay', { defaultValue: 'Full Day' }) },
    { id: 'DAY', label: t('production.dayShift', { defaultValue: 'Day Shift' }) },
    { id: 'NIGHT', label: t('production.nightShift', { defaultValue: 'Night Shift' }) },
  ];

  const inventoryTabs: { id: InventoryFilter; label: string }[] = [
    { id: 'ALL', label: 'All Items' },
    { id: 'RAW', label: 'Raw Materials' },
    { id: 'FINISHED', label: 'Finished Bricks' },
  ];

  return (
    <View style={s.outerContainer}>
      <Screen style={s.screenSafeArea} contentStyle={s.screenContent}>
        {/* 1. Reusable Mint Screen Header */}
        <BrickScreenHeader
          title={reportMeta.title}
          subtitle={reportMeta.subtitle}
          illustration={<ReportsHeaderIllustration width={124} height={98} />}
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
              onRefresh={handleRefresh}
              colors={['#0D8A58']}
              tintColor="#0D8A58"
            />
          }
        >
          {/* 2. Controls Bar: Date Presets for Flow Reports OR Live Snapshot Pill for Entity Reports */}
          {isFlow ? (
            <View style={s.periodControlsSection}>
              {/* Preset Selector Chips */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                overScrollMode="never"
                contentContainerStyle={s.presetsScrollContent}
                style={s.presetsScrollView}
              >
                {presets.map((preset) => {
                  const isSelected = activePresetId === preset.id;
                  return (
                    <PressableMotion
                      key={preset.id}
                      scaleOnPress={0.96}
                      style={[s.presetChip, isSelected && s.presetChipSelected]}
                      onPress={() => handleSelectPreset(preset)}
                    >
                      <Text style={[s.presetChipText, isSelected && s.presetChipTextSelected]}>
                        {preset.label}
                      </Text>
                    </PressableMotion>
                  );
                })}

                {/* Custom Date Modal Trigger */}
                <PressableMotion
                  scaleOnPress={0.96}
                  style={[s.presetChip, activePresetId === 'CUSTOM' && s.presetChipSelected]}
                  onPress={() => setShowDatePicker(true)}
                >
                  <IconCalendar size={13} color={activePresetId === 'CUSTOM' ? '#FFFFFF' : '#0D8A58'} />
                  <Text
                    style={[
                      s.presetChipText,
                      activePresetId === 'CUSTOM' && s.presetChipTextSelected,
                    ]}
                  >
                    {activePresetId === 'CUSTOM' ? dateLabel : 'Custom Date…'}
                  </Text>
                </PressableMotion>
              </ScrollView>
            </View>
          ) : (
            <View style={s.snapshotBanner}>
              <View style={s.snapshotIconCircle}>
                <IconClipboardCheck size={16} color="#0D8A58" />
              </View>
              <View style={s.snapshotTextCol}>
                <Text style={s.snapshotTitle}>Live Ledger Balances</Text>
                <Text style={s.snapshotSubtitle}>Real-time current snapshot across your active plant</Text>
              </View>
            </View>
          )}

          {/* 3. High Impact KPI Summary Cards */}
          {reportType === 'production' && (
            <MotionView delay={40} duration={260} translateY={4}>
              <View style={s.kpiGrid}>
                {/* Total Bricks Produced */}
                <View style={s.kpiCard}>
                  <View style={[s.kpiIconWrapper, { backgroundColor: '#E8F8F0' }]}>
                    <IconIsometricBricksStack size={20} color="#0D8A58" />
                  </View>
                  <Text style={s.kpiLabel}>
                    {t('production.totalProduced', { defaultValue: 'Total Output' })}
                  </Text>
                  <Text style={s.kpiValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                    {formatNumber(productionStats.totalOutput, locale)}
                  </Text>
                  <Text style={s.kpiSub}>Bricks produced</Text>
                </View>

                {/* Total Production Batches */}
                <View style={s.kpiCard}>
                  <View style={[s.kpiIconWrapper, { backgroundColor: '#EFF6FF' }]}>
                    <IconClipboardCheck size={20} color="#2563EB" />
                  </View>
                  <Text style={s.kpiLabel}>
                    {t('production.entries', { defaultValue: 'Batches' })}
                  </Text>
                  <Text style={s.kpiValue} numberOfLines={1}>
                    {productionStats.batchCount}
                  </Text>
                  <Text style={s.kpiSub}>Total logged runs</Text>
                </View>

                {/* Total Material Cost */}
                {productionStats.totalMaterialCost > 0 && (
                  <View style={s.kpiCard}>
                    <View style={[s.kpiIconWrapper, { backgroundColor: '#F0FDF4' }]}>
                      <IconIndianRupee size={20} color="#078A45" />
                    </View>
                    <Text style={s.kpiLabel}>
                      {t('production.materialCost', { defaultValue: 'Material Cost' })}
                    </Text>
                    <Text style={s.kpiValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
                      {formatCurrencyINR(productionStats.totalMaterialCost, locale)}
                    </Text>
                    <Text style={s.kpiSub}>Consumptions</Text>
                  </View>
                )}

                {/* Average Cost per Brick */}
                {productionStats.avgCostPerBrick > 0 && (
                  <View style={s.kpiCard}>
                    <View style={[s.kpiIconWrapper, { backgroundColor: '#FFF7ED' }]}>
                      <IconWallet size={20} color="#EA580C" />
                    </View>
                    <Text style={s.kpiLabel}>
                      {t('production.costPerBrick', { defaultValue: 'Avg Cost / Brick' })}
                    </Text>
                    <Text style={s.kpiValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
                      {formatCurrencyINR(productionStats.avgCostPerBrick, locale)}
                    </Text>
                    <Text style={s.kpiSub}>Unit economics</Text>
                  </View>
                )}
              </View>
            </MotionView>
          )}

          {/* 4. Search & Filter Bar */}
          <MotionView delay={60} duration={260} translateY={4}>
            <View style={s.searchFilterSection}>
              <View style={s.searchContainer}>
                <TextInput
                  style={s.searchInput}
                  placeholder={
                    reportType === 'production'
                      ? 'Search brick, recipe, shift, plant…'
                      : reportType === 'inventory'
                      ? 'Search raw material or finished brick…'
                      : 'Search customer, vendor, invoice, category…'
                  }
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

              {/* Shift Tabs for Production */}
              {reportType === 'production' && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  overScrollMode="never"
                  contentContainerStyle={s.shiftScrollContent}
                  style={s.shiftScrollView}
                >
                  {shiftTabs.map((tab) => {
                    const isSelected = shiftFilter === tab.id;
                    return (
                      <PressableMotion
                        key={tab.id}
                        scaleOnPress={0.96}
                        style={[s.shiftTab, isSelected && s.shiftTabSelected]}
                        onPress={() => setShiftFilter(tab.id)}
                      >
                        <Text style={[s.shiftTabText, isSelected && s.shiftTabTextSelected]}>
                          {tab.label}
                        </Text>
                      </PressableMotion>
                    );
                  })}
                </ScrollView>
              )}

              {/* Segmented Tabs for Inventory */}
              {reportType === 'inventory' && (
                <View style={s.inventoryTabsRow}>
                  {inventoryTabs.map((tab) => {
                    const isSelected = inventoryFilter === tab.id;
                    return (
                      <PressableMotion
                        key={tab.id}
                        scaleOnPress={0.96}
                        style={[s.invTab, isSelected && s.invTabSelected]}
                        onPress={() => setInventoryFilter(tab.id)}
                      >
                        <Text style={[s.invTabText, isSelected && s.invTabTextSelected]}>
                          {tab.label}
                        </Text>
                      </PressableMotion>
                    );
                  })}
                </View>
              )}
            </View>
          </MotionView>

          {/* 5. Production Feed Header */}
          <View style={s.sectionHeaderRow}>
            <Text style={s.sectionHeaderTitle}>
              {reportType === 'production'
                ? t('production.productionRecords', { defaultValue: 'Production Batches' })
                : reportMeta.title}
            </Text>
            {query.isFetching ? (
              <ActivityIndicator size="small" color="#0D8A58" />
            ) : (
              <View style={s.recordsCountPill}>
                <Text style={s.recordsCountText}>
                  {reportType === 'production'
                    ? `${filteredProductionRows.length} ${
                        filteredProductionRows.length === 1 ? 'batch' : 'batches'
                      }`
                    : reportType === 'inventory'
                    ? `${filteredInventory.total} ${
                        filteredInventory.total === 1 ? 'item' : 'items'
                      }`
                    : reportType === 'financial'
                    ? '1 statement'
                    : `${filteredGenericRows.length} ${
                        filteredGenericRows.length === 1 ? 'record' : 'records'
                      }`}
                </Text>
              </View>
            )}
          </View>

          {/* 6. Main Content Area */}
          {query.isLoading ? (
            /* Synchronized Shimmer Skeleton Loading */
            <ShimmerProvider>
              <View style={s.skeletonList}>
                <View style={s.skeletonCard}>
                  <View style={s.skeletonRowTop}>
                    <SkeletonBox width="35%" height={16} borderRadius={6} />
                    <SkeletonBox width="25%" height={22} borderRadius={12} />
                  </View>
                  <SkeletonBox width="60%" height={20} borderRadius={6} style={{ marginTop: 12 }} />
                  <SkeletonBox width="45%" height={28} borderRadius={6} style={{ marginTop: 8 }} />
                  <View style={s.skeletonGrid}>
                    <SkeletonBox width="30%" height={40} borderRadius={8} />
                    <SkeletonBox width="30%" height={40} borderRadius={8} />
                    <SkeletonBox width="30%" height={40} borderRadius={8} />
                  </View>
                </View>

                <View style={s.skeletonCard}>
                  <View style={s.skeletonRowTop}>
                    <SkeletonBox width="40%" height={16} borderRadius={6} />
                    <SkeletonBox width="22%" height={22} borderRadius={12} />
                  </View>
                  <SkeletonBox width="70%" height={20} borderRadius={6} style={{ marginTop: 12 }} />
                  <SkeletonBox width="40%" height={28} borderRadius={6} style={{ marginTop: 8 }} />
                </View>
              </View>
            </ShimmerProvider>
          ) : query.isError ? (
            isPlanUpgradeRequired ? (
              /* Plan Upgrade / Feature Locked Card */
              <View style={s.upgradeCard}>
                <View style={s.upgradeIconCircle}>
                  <Sparkles size={28} color="#D97706" />
                </View>
                <View style={s.upgradeBadgePill}>
                  <Text style={s.upgradeBadgeText}>PRO FEATURE</Text>
                </View>
                <Text style={s.upgradeTitle}>
                  {t('reports.proFeatureTitle', { defaultValue: 'Advanced Analytics & Reports' })}
                </Text>
                <Text style={s.upgradeDesc}>
                  {t('reports.proFeatureDesc', {
                    defaultValue:
                      'Detailed batch economics, shift breakdowns, and exportable financial reports are included with upgraded BrickOps plans.',
                  })}
                </Text>
                <PressableMotion
                  scaleOnPress={0.96}
                  style={s.upgradeButton}
                  onPress={() => router.push('/subscription')}
                >
                  <Text style={s.upgradeButtonText}>
                    {t('subscription.viewPlans', { defaultValue: 'View Plans & Upgrade' })}
                  </Text>
                </PressableMotion>
              </View>
            ) : (
              /* Error State Card */
              <View style={s.errorCard}>
                <View style={s.errorIconCircle}>
                  <IconShieldAlert size={28} color="#DC2626" />
                </View>
                <Text style={s.errorTitle}>
                  {t('reports.loadFailed', { defaultValue: 'Could not load report' })}
                </Text>
                <Text style={s.errorDesc}>
                  {t('reports.errorCheckConnection', {
                    defaultValue: 'Please check your connection and plant access permissions.',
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
            )
          ) : reportType === 'production' ? (
            /* Production Specific Rich Batch Cards */
            filteredProductionRows.length === 0 ? (
              <View style={s.emptyStateCard}>
                <View style={s.emptyIconCircle}>
                  <IconIsometricBricksStack size={36} color="#94A3B8" />
                </View>
                <Text style={s.emptyStateTitle}>
                  {t('reports.noProductionRecords', {
                    defaultValue: 'No production records found',
                  })}
                </Text>
                <Text style={s.emptyStateDesc}>
                  {activePresetId !== 'ALL_TIME'
                    ? 'Try selecting "All Time" or widening your date range.'
                    : 'No production runs match the active search or filters.'}
                </Text>
                <View style={s.emptyActionsRow}>
                  {activePresetId !== 'ALL_TIME' && (
                    <PressableMotion
                      scaleOnPress={0.96}
                      style={s.allTimeQuickBtn}
                      onPress={() => {
                        const allPreset = presets.find((p) => p.id === 'ALL_TIME');
                        if (allPreset) handleSelectPreset(allPreset);
                      }}
                    >
                      <Text style={s.allTimeQuickBtnText}>View All Time Records</Text>
                    </PressableMotion>
                  )}
                  {(search || shiftFilter !== 'ALL') && (
                    <PressableMotion
                      scaleOnPress={0.96}
                      style={s.resetFilterBtn}
                      onPress={() => {
                        setSearch('');
                        setShiftFilter('ALL');
                      }}
                    >
                      <Text style={s.resetFilterBtnText}>
                        {t('common.clearFilters', { defaultValue: 'Clear Filters' })}
                      </Text>
                    </PressableMotion>
                  )}
                </View>
              </View>
            ) : (
              <View style={s.cardsFeed}>
                {filteredProductionRows.map((row, idx) => {
                  const cardId = row.id || `row-${idx}`;
                  const isExpanded = !!expandedCards[cardId];
                  const hasConsumptions = Array.isArray(row.materialConsumptions) && row.materialConsumptions.length > 0;
                  const hasLabour = Array.isArray(row.labourEntries) && row.labourEntries.length > 0;
                  const hasDetails = hasConsumptions || hasLabour;

                  const shiftName = row.shift || 'Full Day';
                  const shiftTone = getShiftTone(shiftName);

                  const brickName = row.brickSize?.name || 'Standard Brick';
                  const recipeLabel = row.recipeName
                    ? `${row.recipeName}${row.recipeVersion ? ` v${row.recipeVersion}` : ''}`
                    : 'Standard Formula';

                  const materialCost = row.costSnapshot?.totalMaterialCost;
                  const labourCost = (row.labourEntries ?? []).reduce(
                    (sum, l) => sum + (Number(l.wageAmount) || 0),
                    0
                  );
                  const costPerBrick = row.costSnapshot?.costPerBrick;

                  return (
                    <MotionView
                      key={cardId}
                      delay={Math.min(idx * 25, 200)}
                      duration={240}
                      translateY={6}
                    >
                      <View style={s.productionCard}>
                        {/* 1. Header: Date + Shift Badge + Plant Name */}
                        <View style={s.cardTopBar}>
                          <View style={s.cardDateGroup}>
                            <IconCalendarGreen size={15} color="#0D8A58" />
                            <Text style={s.cardDateText}>
                              {row.productionDate ? formatDate(row.productionDate, locale) : '—'}
                            </Text>
                          </View>

                          <View style={s.cardBadgesGroup}>
                            {row.plant?.name ? (
                              <View style={s.plantBadge}>
                                <Text style={s.plantBadgeText} numberOfLines={1}>
                                  {row.plant.name}
                                </Text>
                              </View>
                            ) : null}

                            <View style={[s.shiftBadge, { backgroundColor: shiftTone.bg }]}>
                              <Text style={[s.shiftBadgeText, { color: shiftTone.color }]}>
                                {shiftName}
                              </Text>
                            </View>
                          </View>
                        </View>

                        {/* 2. Main Production Volume & Brick Info */}
                        <View style={s.cardMainRow}>
                          <View style={s.cardBrickInfo}>
                            <Text style={s.brickNameText} numberOfLines={1}>
                              {brickName}
                            </Text>
                            <View style={s.recipePill}>
                              <IconIsometricCube size={12} color="#0D8A58" />
                              <Text style={s.recipePillText} numberOfLines={1}>
                                {recipeLabel}
                              </Text>
                            </View>
                          </View>

                          <View style={s.cardQuantityBox}>
                            <Text
                              style={s.quantityNumber}
                              numberOfLines={1}
                              adjustsFontSizeToFit
                              minimumFontScale={0.8}
                            >
                              {formatNumber(Number(row.quantityProduced) || 0, locale)}
                            </Text>
                            <Text style={s.quantityUnit}>Bricks</Text>
                          </View>
                        </View>

                        {/* 3. Cost & Economics Micro-Grid */}
                        {(materialCost != null || labourCost > 0 || costPerBrick != null) && (
                          <View style={s.economicsGrid}>
                            <View style={s.economicCol}>
                              <Text style={s.economicLabel}>Material Cost</Text>
                              <Text style={s.economicVal} numberOfLines={1}>
                                {materialCost != null
                                  ? formatCurrencyINR(materialCost, locale)
                                  : '—'}
                              </Text>
                            </View>

                            <View style={s.economicDivider} />

                            <View style={s.economicCol}>
                              <Text style={s.economicLabel}>Labour Cost</Text>
                              <Text style={s.economicVal} numberOfLines={1}>
                                {labourCost > 0
                                  ? formatCurrencyINR(labourCost, locale)
                                  : '—'}
                              </Text>
                            </View>

                            <View style={s.economicDivider} />

                            <View style={s.economicCol}>
                              <Text style={s.economicLabel}>Cost / Brick</Text>
                              <Text style={[s.economicVal, s.costPerBrickHighlight]} numberOfLines={1}>
                                {costPerBrick != null
                                  ? formatCurrencyINR(costPerBrick, locale)
                                  : '—'}
                              </Text>
                            </View>
                          </View>
                        )}

                        {/* 4. Expandable Drawer Button */}
                        {hasDetails && (
                          <PressableMotion
                            scaleOnPress={0.98}
                            style={s.expandToggleBtn}
                            onPress={() => toggleCardExpand(cardId)}
                            accessibilityRole="button"
                            accessibilityLabel={
                              isExpanded ? 'Hide consumptions and labour' : 'View consumptions and labour'
                            }
                          >
                            <Text style={s.expandToggleText}>
                              {isExpanded
                                ? t('reports.hideBreakdown', { defaultValue: 'Hide consumption breakdown' })
                                : t('reports.viewBreakdown', { defaultValue: 'View material & labour breakdown' })}
                            </Text>
                            <View style={[s.expandChevron, isExpanded && s.expandChevronOpen]}>
                              <IconChevronDown size={14} color="#0D8A58" />
                            </View>
                          </PressableMotion>
                        )}

                        {/* 5. Expanded Material & Labour Breakdown */}
                        {isExpanded && (
                          <View style={s.breakdownDrawer}>
                            {/* Material Consumptions */}
                            {hasConsumptions && (
                              <View style={s.breakdownSection}>
                                <Text style={s.breakdownSectionTitle}>
                                  {t('production.materialConsumption', {
                                    defaultValue: 'Raw Materials Consumed',
                                  })}
                                </Text>
                                <View style={s.breakdownList}>
                                  {row.materialConsumptions!.map((mc, mIdx) => {
                                    const mName = mc.material?.name || 'Material';
                                    const uCode = mc.unit?.code || '';
                                    const consumed = Number(mc.quantityConsumed) || 0;
                                    const calculated = mc.calculatedQuantity != null ? Number(mc.calculatedQuantity) : null;
                                    const isOverridden = !!mc.isOverridden;

                                    return (
                                      <View key={`${mName}-${mIdx}`} style={s.materialRow}>
                                        <View style={s.materialInfoCol}>
                                          <Text style={s.materialNameText} numberOfLines={1}>
                                            {mName}
                                          </Text>
                                          {isOverridden && (
                                            <View style={s.overrideBadge}>
                                              <Text style={s.overrideBadgeText}>
                                                {mc.overrideReason ? `Override: ${mc.overrideReason}` : 'Custom Override'}
                                              </Text>
                                            </View>
                                          )}
                                        </View>
                                        <View style={s.materialQtyCol}>
                                          <Text style={s.materialQtyText}>
                                            {formatNumber(consumed, locale)} {uCode}
                                          </Text>
                                          {calculated != null && calculated !== consumed && (
                                            <Text style={s.materialCalcText}>
                                              Formula: {formatNumber(calculated, locale)} {uCode}
                                            </Text>
                                          )}
                                        </View>
                                      </View>
                                    );
                                  })}
                                </View>
                              </View>
                            )}

                            {/* Labour Entries */}
                            {hasLabour && (
                              <View style={s.breakdownSection}>
                                <Text style={s.breakdownSectionTitle}>
                                  {t('production.labourEntries', { defaultValue: 'Labour Allocation' })}
                                </Text>
                                <View style={s.breakdownList}>
                                  {row.labourEntries!.map((lb, lIdx) => (
                                    <View key={`${lb.labourGroupName}-${lIdx}`} style={s.labourRow}>
                                      <View style={s.labourGroupCol}>
                                        <Text style={s.labourGroupName} numberOfLines={1}>
                                          👷 {lb.labourGroupName || 'Labour Crew'}
                                        </Text>
                                        <Text style={s.labourWorkersCount}>
                                          {lb.workerCount} {lb.workerCount === 1 ? 'worker' : 'workers'}
                                        </Text>
                                      </View>
                                      <Text style={s.labourWageText}>
                                        {formatCurrencyINR(Number(lb.wageAmount) || 0, locale)}
                                      </Text>
                                    </View>
                                  ))}
                                </View>
                              </View>
                            )}

                            {/* Batch Reference Footer */}
                            <View style={s.drawerFooter}>
                              <Text style={s.drawerIdText}>
                                Batch Ref: #{row.id.slice(0, 8)}
                              </Text>
                            </View>
                          </View>
                        )}
                      </View>
                    </MotionView>
                  );
                })}
              </View>
            )
          ) : reportType === 'inventory' ? (
            /* Inventory Dedicated Stock Viewer */
            <InventoryReportSection
              rawMaterials={filteredInventory.raw}
              finishedGoods={filteredInventory.finished}
              locale={locale}
            />
          ) : reportType === 'financial' ? (
            /* Financial Summary Statement Viewer */
            <FinancialSummarySection data={reportData} locale={locale} />
          ) : (
            /* Dedicated Cards for Sales, Customers, Vendors, Labour, Cashiers, Purchases, Collections, Payments */
            <EntityReportFeed
              rows={filteredGenericRows}
              reportType={reportType}
              locale={locale}
              presets={presets}
              activePresetId={activePresetId}
              onSelectPreset={handleSelectPreset}
            />
          )}
        </ScrollView>
      </Screen>

      {/* Bottom Navigation */}
      <BrickBottomNav activeTab="more" />

      {/* Date Picker Modal */}
      <BrickDatePickerModal
        visible={showDatePicker}
        onClose={() => setShowDatePicker(false)}
        title="Select Period"
        selectedDate={dateRange.dateFrom.slice(0, 10)}
        onSelectDate={(dateStr) => {
          const selected = new Date(dateStr);
          const start = new Date(selected.getFullYear(), selected.getMonth(), 1, 0, 0, 0, 0);
          const end = new Date(selected.getFullYear(), selected.getMonth() + 1, 0, 23, 59, 59, 999);
          setActivePresetId('CUSTOM');
          setDateRange({ dateFrom: start.toISOString(), dateTo: end.toISOString() });
          setDateLabel(
            start.toLocaleDateString(locale, { month: 'short', year: 'numeric' })
          );
          setShowDatePicker(false);
        }}
      />
    </View>
  );
}

// -------------------------------------------------------------
// Component: Inventory Report Section
// -------------------------------------------------------------
function InventoryReportSection({
  rawMaterials,
  finishedGoods,
  locale,
}: {
  rawMaterials: any[];
  finishedGoods: any[];
  locale: SupportedLocale;
}) {
  const totalItems = rawMaterials.length + finishedGoods.length;

  if (totalItems === 0) {
    return (
      <View style={s.emptyStateCard}>
        <View style={s.emptyIconCircle}>
          <IconIsometricCube size={36} color="#94A3B8" />
        </View>
        <Text style={s.emptyStateTitle}>No inventory stock records</Text>
        <Text style={s.emptyStateDesc}>No material or finished brick stocks are recorded in this plant.</Text>
      </View>
    );
  }

  return (
    <View style={s.cardsFeed}>
      {/* Finished Goods Section */}
      {finishedGoods.map((item: any) => {
        const available = Number(item.availableQuantity) || 0;
        const damaged = Number(item.damagedQuantity) || 0;
        const brickName = item.brickSize?.name || 'Finished Brick';
        const plantName = item.plant?.name || 'Main Plant';

        return (
          <View key={`fg-${item.id}`} style={s.inventoryCard}>
            <View style={s.invCardHeader}>
              <View style={s.invHeaderLeft}>
                <Text style={s.invItemTitle}>{brickName}</Text>
                <Text style={s.invItemPlant}>{plantName}</Text>
              </View>
              <View style={s.inStockBadge}>
                <Text style={s.inStockBadgeText}>FINISHED GOODS</Text>
              </View>
            </View>

            <View style={s.invMetricsGrid}>
              <View style={s.invMetricCol}>
                <Text style={s.invMetricLabel}>Available Stock</Text>
                <Text style={[s.invMetricVal, { color: '#0D8A58' }]}>
                  {formatNumber(available, locale)} pcs
                </Text>
              </View>
              <View style={s.invDivider} />
              <View style={s.invMetricCol}>
                <Text style={s.invMetricLabel}>Damaged / Breakage</Text>
                <Text style={[s.invMetricVal, { color: damaged > 0 ? '#DC2626' : '#64748B' }]}>
                  {formatNumber(damaged, locale)} pcs
                </Text>
              </View>
            </View>
          </View>
        );
      })}

      {/* Raw Materials Section */}
      {rawMaterials.map((item: any) => {
        const current = Number(item.currentQuantity) || 0;
        const threshold = Number(item.lowStockThreshold) || 0;
        const unit = item.unit?.code || '';
        const mName = item.material?.name || 'Raw Material';
        const plantName = item.plant?.name || 'Main Plant';
        const isLow = threshold > 0 && current <= threshold;

        return (
          <View key={`rm-${item.id}`} style={s.inventoryCard}>
            <View style={s.invCardHeader}>
              <View style={s.invHeaderLeft}>
                <Text style={s.invItemTitle}>{mName}</Text>
                <Text style={s.invItemPlant}>{plantName}</Text>
              </View>
              <View
                style={[
                  s.inStockBadge,
                  isLow ? { backgroundColor: '#FEE2E2' } : { backgroundColor: '#EFF6FF' },
                ]}
              >
                <Text style={[s.inStockBadgeText, isLow ? { color: '#DC2626' } : { color: '#2563EB' }]}>
                  {isLow ? '⚠️ LOW STOCK' : 'RAW MATERIAL'}
                </Text>
              </View>
            </View>

            <View style={s.invMetricsGrid}>
              <View style={s.invMetricCol}>
                <Text style={s.invMetricLabel}>Current Stock</Text>
                <Text style={[s.invMetricVal, isLow && { color: '#DC2626' }]}>
                  {formatNumber(current, locale)} {unit}
                </Text>
              </View>
              <View style={s.invDivider} />
              <View style={s.invMetricCol}>
                <Text style={s.invMetricLabel}>Reorder Threshold</Text>
                <Text style={s.invMetricVal}>
                  {formatNumber(threshold, locale)} {unit}
                </Text>
              </View>
            </View>
          </View>
        );
      })}
    </View>
  );
}

// -------------------------------------------------------------
// Component: Financial Summary Section
// -------------------------------------------------------------
function FinancialSummarySection({
  data,
  locale,
}: {
  data: any;
  locale: SupportedLocale;
}) {
  if (!data || typeof data !== 'object') {
    return (
      <View style={s.emptyStateCard}>
        <View style={s.emptyIconCircle}>
          <IconIndianRupee size={36} color="#94A3B8" />
        </View>
        <Text style={s.emptyStateTitle}>Financial summary unavailable</Text>
        <Text style={s.emptyStateDesc}>No financial aggregate accounts found.</Text>
      </View>
    );
  }

  const customerDue = Number(data.customerOutstanding) || 0;
  const vendorDue = Number(data.vendorPayable) || 0;
  const collected = Number(data.paymentCollected) || 0;
  const paid = Number(data.paymentPaid) || 0;
  const expenses = Number(data.expenseAmount) || 0;
  const labour = Number(data.labourWorkCost) || 0;
  const netReceivable = customerDue - vendorDue;

  return (
    <View style={s.cardsFeed}>
      {/* Overview Balance Card */}
      <View style={s.finCard}>
        <Text style={s.finCardTitle}>Net Position (Receivables - Payables)</Text>
        <Text
          style={[
            s.finCardHeroVal,
            netReceivable >= 0 ? { color: '#0D8A58' } : { color: '#DC2626' },
          ]}
        >
          {formatCurrencyINR(netReceivable, locale)}
        </Text>
        <Text style={s.finCardSub}>
          {data.scopeBasis === 'TENANT_ACCOUNTS' ? 'All Active Accounts' : 'Authorized Plant Accounts'}
        </Text>
      </View>

      {/* Grid of 6 financial metrics */}
      <View style={s.finMetricsGrid}>
        <View style={s.finMetricTile}>
          <Text style={s.finTileLabel}>Customer Dues (Receivable)</Text>
          <Text style={[s.finTileValue, { color: '#0284C7' }]}>
            {formatCurrencyINR(customerDue, locale)}
          </Text>
        </View>

        <View style={s.finMetricTile}>
          <Text style={s.finTileLabel}>Vendor Payables</Text>
          <Text style={[s.finTileValue, { color: '#DC2626' }]}>
            {formatCurrencyINR(vendorDue, locale)}
          </Text>
        </View>

        <View style={s.finMetricTile}>
          <Text style={s.finTileLabel}>Collections Inflow</Text>
          <Text style={[s.finTileValue, { color: '#0D8A58' }]}>
            {formatCurrencyINR(collected, locale)}
          </Text>
        </View>

        <View style={s.finMetricTile}>
          <Text style={s.finTileLabel}>Supplier Disbursements</Text>
          <Text style={[s.finTileValue, { color: '#EA580C' }]}>
            {formatCurrencyINR(paid, locale)}
          </Text>
        </View>

        <View style={s.finMetricTile}>
          <Text style={s.finTileLabel}>Operational Expenses</Text>
          <Text style={[s.finTileValue, { color: '#7C3AED' }]}>
            {formatCurrencyINR(expenses, locale)}
          </Text>
        </View>

        <View style={s.finMetricTile}>
          <Text style={s.finTileLabel}>Labour Work Cost</Text>
          <Text style={[s.finTileValue, { color: '#078A45' }]}>
            {formatCurrencyINR(labour, locale)}
          </Text>
        </View>
      </View>
    </View>
  );
}

// -------------------------------------------------------------
// Component: Entity / Other Reports Feed
// -------------------------------------------------------------
function EntityReportFeed({
  rows,
  reportType,
  locale,
  presets,
  activePresetId,
  onSelectPreset,
}: {
  rows: any[];
  reportType: ReportType;
  locale: SupportedLocale;
  presets: any[];
  activePresetId: string;
  onSelectPreset: (preset: any) => void;
}) {
  if (rows.length === 0) {
    return (
      <View style={s.emptyStateCard}>
        <View style={s.emptyIconCircle}>
          <IconClipboardCheck size={36} color="#94A3B8" />
        </View>
        <Text style={s.emptyStateTitle}>No records available</Text>
        <Text style={s.emptyStateDesc}>
          {isFlowReport(reportType) && activePresetId !== 'ALL_TIME'
            ? 'Try selecting "All Time" to view records from other timeframes.'
            : 'No transactions found matching your plant or active search filter.'}
        </Text>
        {isFlowReport(reportType) && activePresetId !== 'ALL_TIME' && (
          <PressableMotion
            scaleOnPress={0.96}
            style={s.allTimeQuickBtn}
            onPress={() => {
              const allPreset = presets.find((p) => p.id === 'ALL_TIME');
              if (allPreset) onSelectPreset(allPreset);
            }}
          >
            <Text style={s.allTimeQuickBtnText}>View All Time Records</Text>
          </PressableMotion>
        )}
      </View>
    );
  }

  return (
    <View style={s.cardsFeed}>
      {rows.map((item: any, idx: number) => {
        const title =
          item.name ||
          item.invoiceNumber ||
          item.customer?.name ||
          item.vendor?.name ||
          item.labour?.name ||
          item.user?.fullName ||
          item.category?.name ||
          `Record #${idx + 1}`;

        const dateVal = item.salesDate || item.expenseDate || item.purchaseDate || item.paymentDate;
        const formattedDate = dateVal ? formatDate(dateVal, locale) : null;
        const plantName = item.plant?.name || null;
        const mobile = item.mobile || item.labour?.mobile || null;
        const status = item.paymentStatus || item.status || null;

        // Extract primary amount
        const primaryAmount =
          item.totalAmount != null
            ? Number(item.totalAmount)
            : item.amount != null
            ? Number(item.amount)
            : item.totalSales != null
            ? Number(item.totalSales)
            : item.totalPurchases != null
            ? Number(item.totalPurchases)
            : item.workAmountInPeriod != null
            ? Number(item.workAmountInPeriod)
            : item.moneyInPeriod != null
            ? Number(item.moneyInPeriod)
            : null;

        // Extract secondary dues or paid amounts
        const dueAmount =
          item.dueAmount != null
            ? Number(item.dueAmount)
            : item.currentDue != null
            ? Number(item.currentDue)
            : item.currentPayable != null
            ? Number(item.currentPayable)
            : item.currentOutstanding != null
            ? Number(item.currentOutstanding)
            : null;

        const paidAmount =
          item.paidAmount != null
            ? Number(item.paidAmount)
            : item.totalReceived != null
            ? Number(item.totalReceived)
            : item.totalPaid != null
            ? Number(item.totalPaid)
            : item.paymentsInPeriod != null
            ? Number(item.paymentsInPeriod)
            : null;

        return (
          <View key={item.id ?? idx} style={s.entityCard}>
            {/* Top row */}
            <View style={s.entityTopRow}>
              <View style={s.entityTitleCol}>
                <Text style={s.entityTitle} numberOfLines={1}>
                  {title}
                </Text>
                <View style={s.entitySubRow}>
                  {formattedDate ? (
                    <Text style={s.entitySubText}>📅 {formattedDate}</Text>
                  ) : null}
                  {mobile ? (
                    <Text style={s.entitySubText}>📞 {mobile}</Text>
                  ) : null}
                  {plantName ? (
                    <Text style={s.entitySubText}>🏭 {plantName}</Text>
                  ) : null}
                </View>
              </View>

              {status ? (
                <View
                  style={[
                    s.statusPill,
                    status === 'PAID' || status === 'ACTIVE'
                      ? { backgroundColor: '#E8F8F0' }
                      : status === 'PARTIAL'
                      ? { backgroundColor: '#FEF3C7' }
                      : { backgroundColor: '#FEE2E2' },
                  ]}
                >
                  <Text
                    style={[
                      s.statusPillText,
                      status === 'PAID' || status === 'ACTIVE'
                        ? { color: '#0D8A58' }
                        : status === 'PARTIAL'
                        ? { color: '#B45309' }
                        : { color: '#DC2626' },
                    ]}
                  >
                    {status}
                  </Text>
                </View>
              ) : null}
            </View>

            {/* Financial columns */}
            {(primaryAmount != null || paidAmount != null || dueAmount != null) && (
              <View style={s.entityFinanceGrid}>
                {primaryAmount != null && (
                  <View style={s.entityFinanceCol}>
                    <Text style={s.entityFinanceLabel}>
                      {reportType === 'purchases'
                        ? 'Order Total'
                        : reportType === 'labour'
                        ? 'Work Amount'
                        : reportType === 'cashiers'
                        ? 'Money In'
                        : 'Total'}
                    </Text>
                    <Text style={s.entityFinanceVal}>
                      {formatCurrencyINR(primaryAmount, locale)}
                    </Text>
                  </View>
                )}

                {paidAmount != null && (
                  <View style={s.entityFinanceCol}>
                    <Text style={s.entityFinanceLabel}>
                      {reportType === 'sales'
                        ? 'Paid'
                        : reportType === 'purchases'
                        ? 'Paid'
                        : 'Received'}
                    </Text>
                    <Text style={[s.entityFinanceVal, { color: '#0D8A58' }]}>
                      {formatCurrencyINR(paidAmount, locale)}
                    </Text>
                  </View>
                )}

                {dueAmount != null && (
                  <View style={s.entityFinanceCol}>
                    <Text style={s.entityFinanceLabel}>
                      {dueAmount > 0 ? 'Current Due' : 'Balance'}
                    </Text>
                    <Text
                      style={[
                        s.entityFinanceVal,
                        dueAmount > 0 ? { color: '#DC2626' } : { color: '#64748B' },
                      ]}
                    >
                      {formatCurrencyINR(dueAmount, locale)}
                    </Text>
                  </View>
                )}
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

// Helper: Semantic shift pill styling
function getShiftTone(shift: string) {
  const s = shift.toUpperCase();
  if (s.includes('NIGHT')) {
    return { bg: '#EDE9FE', color: '#7C3AED' };
  }
  if (s.includes('DAY') && !s.includes('FULL')) {
    return { bg: '#FEF3C7', color: '#D97706' };
  }
  return { bg: '#E8F8F0', color: '#0D8A58' };
}

const screenWidth = Dimensions.get('window').width;

const s = StyleSheet.create({
  outerContainer: {
    flex: 1,
    backgroundColor: '#C8EAD9',
  },
  screenSafeArea: {
    backgroundColor: '#C8EAD9',
  },
  screenContent: {
    padding: 0,
    backgroundColor: '#F8FAFC',
    flexGrow: 1,
    gap: 0,
    paddingBottom: 88,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 40,
    maxWidth: 620,
    width: '100%',
    alignSelf: 'center',
  },

  /* Period Presets Section */
  periodControlsSection: {
    marginBottom: 14,
  },
  presetsScrollView: {
    flexGrow: 0,
  },
  presetsScrollContent: {
    gap: 8,
    paddingVertical: 2,
  },
  presetChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.08)',
    paddingVertical: 7,
    paddingHorizontal: 13,
    gap: 5,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.025,
    shadowRadius: 6,
    elevation: 1,
  },
  presetChipSelected: {
    backgroundColor: '#0D8A58',
    borderColor: '#0D8A58',
  },
  presetChipText: {
    color: '#07152F',
    fontSize: 12.5,
    fontWeight: '700',
  },
  presetChipTextSelected: {
    color: '#FFFFFF',
  },

  /* Snapshot Banner for Entity Reports */
  snapshotBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.08)',
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 14,
    gap: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.035,
    shadowRadius: 10,
    elevation: 2,
  },
  snapshotIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#E8F8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  snapshotTextCol: {
    flex: 1,
  },
  snapshotTitle: {
    color: '#07152F',
    fontSize: 13.5,
    fontWeight: '700',
  },
  snapshotSubtitle: {
    color: '#64748B',
    fontSize: 11,
    marginTop: 1,
  },

  /* KPI Grid */
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 16,
  },
  kpiCard: {
    flex: 1,
    minWidth: (screenWidth - 28 - 10) / 2 - 2,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.06)',
    padding: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.035,
    shadowRadius: 12,
    elevation: 2,
  },
  kpiIconWrapper: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  kpiLabel: {
    color: '#64748B',
    fontSize: 11.5,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.2,
    marginBottom: 4,
  },
  kpiValue: {
    color: '#07152F',
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: -0.4,
    marginBottom: 2,
  },
  kpiSub: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '500',
  },

  /* Search & Filter Section */
  searchFilterSection: {
    marginBottom: 16,
    gap: 10,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 14,
    height: 48,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.025,
    shadowRadius: 8,
    elevation: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#07152F',
    paddingVertical: 0,
  },
  clearSearchBtn: {
    padding: 4,
  },
  clearSearchText: {
    color: '#94A3B8',
    fontSize: 14,
    fontWeight: '700',
  },
  shiftScrollView: {
    flexGrow: 0,
  },
  shiftScrollContent: {
    gap: 8,
    paddingVertical: 2,
  },
  shiftTab: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  shiftTabSelected: {
    backgroundColor: '#0D8A58',
    borderColor: '#0D8A58',
  },
  shiftTabText: {
    color: '#64748B',
    fontSize: 12.5,
    fontWeight: '600',
  },
  shiftTabTextSelected: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  inventoryTabsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  invTab: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  invTabSelected: {
    backgroundColor: '#2563EB',
    borderColor: '#2563EB',
  },
  invTabText: {
    color: '#64748B',
    fontSize: 12.5,
    fontWeight: '700',
  },
  invTabTextSelected: {
    color: '#FFFFFF',
  },

  /* Section Header */
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingHorizontal: 2,
  },
  sectionHeaderTitle: {
    color: '#07152F',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  recordsCountPill: {
    backgroundColor: '#E8F8F0',
    paddingVertical: 4,
    paddingHorizontal: 9,
    borderRadius: 8,
  },
  recordsCountText: {
    color: '#0D8A58',
    fontSize: 11.5,
    fontWeight: '700',
  },

  /* Production Card */
  cardsFeed: {
    gap: 12,
  },
  productionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.07)',
    padding: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 14,
    elevation: 2,
  },
  cardTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  cardDateGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardDateText: {
    color: '#475569',
    fontSize: 12.5,
    fontWeight: '700',
  },
  cardBadgesGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  plantBadge: {
    backgroundColor: '#F1F5F9',
    paddingVertical: 3,
    paddingHorizontal: 7,
    borderRadius: 6,
    maxWidth: 130,
  },
  plantBadgeText: {
    color: '#475569',
    fontSize: 10.5,
    fontWeight: '600',
  },
  shiftBadge: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  shiftBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.2,
  },

  /* Card Main Info */
  cardMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  cardBrickInfo: {
    flex: 1,
    paddingRight: 12,
  },
  brickNameText: {
    color: '#07152F',
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.2,
    marginBottom: 4,
  },
  recipePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E8F8F0',
    paddingVertical: 3,
    paddingHorizontal: 7,
    borderRadius: 6,
    alignSelf: 'flex-start',
    gap: 4,
  },
  recipePillText: {
    color: '#0D8A58',
    fontSize: 11,
    fontWeight: '700',
  },
  cardQuantityBox: {
    alignItems: 'flex-end',
  },
  quantityNumber: {
    color: '#07152F',
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  quantityUnit: {
    color: '#64748B',
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: -1,
  },

  /* Economics Grid */
  economicsGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  economicCol: {
    flex: 1,
    alignItems: 'center',
  },
  economicLabel: {
    color: '#64748B',
    fontSize: 10.5,
    fontWeight: '600',
    marginBottom: 2,
    textAlign: 'center',
  },
  economicVal: {
    color: '#0F172A',
    fontSize: 13,
    fontWeight: '800',
    textAlign: 'center',
  },
  costPerBrickHighlight: {
    color: '#0D8A58',
  },
  economicDivider: {
    width: 1,
    height: 24,
    backgroundColor: '#E2E8F0',
  },

  /* Expand Toggle Button */
  expandToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    gap: 6,
  },
  expandToggleText: {
    color: '#0D8A58',
    fontSize: 12,
    fontWeight: '700',
  },
  expandChevron: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  expandChevronOpen: {
    transform: [{ rotate: '180deg' }],
  },

  /* Breakdown Drawer */
  breakdownDrawer: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    marginTop: 4,
    gap: 12,
  },
  breakdownSection: {
    gap: 8,
  },
  breakdownSectionTitle: {
    color: '#334155',
    fontSize: 11.5,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  breakdownList: {
    gap: 6,
  },
  materialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  materialInfoCol: {
    flex: 1,
    paddingRight: 8,
  },
  materialNameText: {
    color: '#0F172A',
    fontSize: 12.5,
    fontWeight: '700',
  },
  overrideBadge: {
    backgroundColor: '#FEF3C7',
    paddingVertical: 2,
    paddingHorizontal: 5,
    borderRadius: 4,
    marginTop: 2,
    alignSelf: 'flex-start',
  },
  overrideBadgeText: {
    color: '#B45309',
    fontSize: 9.5,
    fontWeight: '700',
  },
  materialQtyCol: {
    alignItems: 'flex-end',
  },
  materialQtyText: {
    color: '#0F172A',
    fontSize: 13,
    fontWeight: '800',
  },
  materialCalcText: {
    color: '#64748B',
    fontSize: 10,
    fontWeight: '500',
  },
  labourRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  labourGroupCol: {
    flex: 1,
  },
  labourGroupName: {
    color: '#0F172A',
    fontSize: 12.5,
    fontWeight: '700',
  },
  labourWorkersCount: {
    color: '#64748B',
    fontSize: 10.5,
    fontWeight: '500',
  },
  labourWageText: {
    color: '#078A45',
    fontSize: 13,
    fontWeight: '800',
  },
  drawerFooter: {
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingTop: 8,
    alignItems: 'flex-end',
  },
  drawerIdText: {
    color: '#94A3B8',
    fontSize: 10,
    fontWeight: '600',
    fontFamily: 'monospace',
  },

  /* Inventory Cards */
  inventoryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.07)',
    padding: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.03,
    shadowRadius: 10,
    elevation: 2,
  },
  invCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  invHeaderLeft: {
    flex: 1,
    paddingRight: 8,
  },
  invItemTitle: {
    color: '#07152F',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  invItemPlant: {
    color: '#64748B',
    fontSize: 11.5,
    marginTop: 1,
  },
  inStockBadge: {
    backgroundColor: '#E8F8F0',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  inStockBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#0D8A58',
    letterSpacing: 0.3,
  },
  invMetricsGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    paddingVertical: 8,
  },
  invMetricCol: {
    flex: 1,
    alignItems: 'center',
  },
  invMetricLabel: {
    color: '#64748B',
    fontSize: 10.5,
    fontWeight: '600',
    marginBottom: 2,
  },
  invMetricVal: {
    color: '#0F172A',
    fontSize: 14,
    fontWeight: '800',
  },
  invDivider: {
    width: 1,
    height: 22,
    backgroundColor: '#E2E8F0',
  },

  /* Financial Summary Card */
  finCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.07)',
    padding: 18,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 2,
  },
  finCardTitle: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    marginBottom: 6,
  },
  finCardHeroVal: {
    fontSize: 26,
    fontWeight: '900',
    letterSpacing: -0.5,
    marginBottom: 4,
  },
  finCardSub: {
    color: '#94A3B8',
    fontSize: 11.5,
    fontWeight: '500',
  },
  finMetricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  finMetricTile: {
    flex: 1,
    minWidth: (screenWidth - 28 - 10) / 2 - 2,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.06)',
    padding: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.025,
    shadowRadius: 6,
    elevation: 1,
  },
  finTileLabel: {
    color: '#64748B',
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 4,
  },
  finTileValue: {
    color: '#07152F',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: -0.3,
  },

  /* Entity Card (Sales, Expenses, Customers, Vendors, etc.) */
  entityCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.07)',
    padding: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.035,
    shadowRadius: 10,
    elevation: 2,
  },
  entityTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  entityTitleCol: {
    flex: 1,
    paddingRight: 8,
  },
  entityTitle: {
    color: '#07152F',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  entitySubRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 3,
  },
  entitySubText: {
    color: '#64748B',
    fontSize: 11,
    fontWeight: '500',
  },
  statusPill: {
    paddingVertical: 3,
    paddingHorizontal: 7,
    borderRadius: 6,
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  entityFinanceGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  entityFinanceCol: {
    flex: 1,
    alignItems: 'center',
  },
  entityFinanceLabel: {
    color: '#64748B',
    fontSize: 10,
    fontWeight: '600',
    marginBottom: 1,
  },
  entityFinanceVal: {
    color: '#07152F',
    fontSize: 13,
    fontWeight: '800',
  },

  /* Skeletons */
  skeletonList: {
    gap: 12,
  },
  skeletonCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.06)',
    padding: 16,
  },
  skeletonRowTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  skeletonGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 14,
  },

  /* Empty State */
  emptyStateCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.06)',
    padding: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.03,
    shadowRadius: 12,
    elevation: 1,
  },
  emptyIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyStateTitle: {
    color: '#07152F',
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 6,
    textAlign: 'center',
  },
  emptyStateDesc: {
    color: '#64748B',
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    maxWidth: 260,
    marginBottom: 16,
  },
  emptyActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
  },
  allTimeQuickBtn: {
    backgroundColor: '#0D8A58',
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: 10,
  },
  allTimeQuickBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  resetFilterBtn: {
    backgroundColor: '#E8F8F0',
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: 10,
  },
  resetFilterBtnText: {
    color: '#0D8A58',
    fontSize: 13,
    fontWeight: '700',
  },

  /* Upgrade / Pro Feature State */
  upgradeCard: {
    backgroundColor: '#FFFBEB',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#FDE68A',
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 16,
    shadowColor: '#D97706',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 2,
  },
  upgradeIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  upgradeBadgePill: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FCD34D',
    marginBottom: 8,
  },
  upgradeBadgeText: {
    color: '#B45309',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  upgradeTitle: {
    color: '#78350F',
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 6,
    textAlign: 'center',
    letterSpacing: -0.2,
  },
  upgradeDesc: {
    color: '#92400E',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18.5,
    marginBottom: 18,
    maxWidth: 290,
    fontWeight: '500',
  },
  upgradeButton: {
    backgroundColor: '#D97706',
    paddingVertical: 12,
    paddingHorizontal: 22,
    borderRadius: 12,
    shadowColor: '#D97706',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
  },
  upgradeButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },

  /* Error State */
  errorCard: {
    backgroundColor: '#FEF2F2',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#FECACA',
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 16,
  },
  errorIconCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  errorTitle: {
    color: '#991B1B',
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 6,
    textAlign: 'center',
  },
  errorDesc: {
    color: '#B91C1C',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 16,
    maxWidth: 260,
  },
  retryButton: {
    backgroundColor: '#DC2626',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 10,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
});


