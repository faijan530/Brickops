import React, { useEffect, useMemo, useState } from 'react';
import * as Crypto from 'expo-crypto';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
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
import { DEFAULT_LOCALE, formatCurrencyINR, formatDate, formatNumber, isSupportedLocale, type SupportedLocale } from '@/core/i18n';
import { readLatestDraft, saveDraft, deleteDraft } from '@/core/storage/drafts';
import { useDurableOptions } from '@/core/storage/use-durable-options';
import { enqueueOutbox } from '@/core/sync/outbox';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { OptionChips } from '@/design-system/components/OptionChips';
import { MotionView, PressableMotion } from '@/design-system/motion';
import {
  IconCalendarGreen,
  IconCheck,
  IconChevronRight,
  IconIsometricCube,
  IconRotateCcw,
  IconShieldAlert,
  IconTruckPurchase,
  InventoryHeaderIllustration,
} from '@/design-system/components/BrickIcons';
import { managementApi, type MasterRow } from '@/modules/management/api';
import {
  inventoryApi,
  type CashierOption,
  type PaymentMethod,
  type PaymentStatus,
  type Purchase,
  type PurchasePayload,
  type VendorOption,
} from './api';

interface PurchaseDraft {
  vendorId: string;
  materialId: string;
  quantity: string;
  rate: string;
  transport: string;
  paymentStatus: PaymentStatus;
  paid: string;
  paymentMethod: PaymentMethod;
  cashierId: string;
  invoice: string;
  notes: string;
}

type TabType = 'form' | 'entries';

const PAYMENT_METHODS: { id: PaymentMethod; label: string }[] = [
  { id: 'CASH', label: 'Cash' },
  { id: 'UPI', label: 'UPI' },
  { id: 'BANK_TRANSFER', label: 'Bank Transfer' },
  { id: 'CHEQUE', label: 'Cheque' },
];

export function PurchaseScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ tab?: string }>();
  const qc = useQueryClient();
  const plantId = useAppStore((s) => s.activePlantId);
  const user = useAuthAccessStore((s) => s.user);
  const access = useAuthAccessStore((s) => s.mode);
  const rawLocale = useAppStore((s) => s.locale);
  const locale: SupportedLocale = isSupportedLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE;

  const [activeTab, setActiveTab] = useState<TabType>(
    params.tab === 'entries' ? 'entries' : 'form'
  );

  // Durable options for master data
  const materials = useDurableOptions<MasterRow[]>({
    namespace: 'purchase:materials',
    queryKey: ['masters', 'materials'],
    queryFn: managementApi.materials,
    empty: [],
  });

  const vendors = useDurableOptions<VendorOption[]>({
    namespace: 'purchase:vendors',
    queryKey: ['inventory', 'vendors'],
    queryFn: inventoryApi.vendors,
    empty: [],
  });

  const cashiers = useDurableOptions<CashierOption[]>({
    namespace: 'purchase:cashiers',
    queryKey: ['inventory', 'cashiers', plantId],
    queryFn: () => inventoryApi.cashiers(plantId ?? undefined),
    empty: [],
    plantScoped: true,
  });

  // Query for purchase entries list
  const purchasesQuery = useQuery({
    queryKey: ['inventory', 'purchases', plantId],
    queryFn: () => inventoryApi.purchases(plantId ?? undefined),
  });

  // Form State
  const [draftId, setDraftId] = useState<string | null>(null);
  const [form, setForm] = useState<PurchaseDraft>({
    vendorId: '',
    materialId: '',
    quantity: '',
    rate: '',
    transport: '0',
    paymentStatus: 'DUE',
    paid: '0',
    paymentMethod: 'CASH',
    cashierId: '',
    invoice: '',
    notes: '',
  });

  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [searchEntries, setSearchEntries] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | PaymentStatus>('ALL');

  const patch = (fields: Partial<PurchaseDraft>) => {
    setStatusMessage(null);
    setForm((prev) => ({ ...prev, ...fields }));
  };

  // Load existing draft
  useEffect(() => {
    if (user) {
      void readLatestDraft<PurchaseDraft>(user.tenantId, user.id, 'PURCHASE_DRAFT').then((r) => {
        if (r && r.payload) {
          setDraftId(r.id);
          setForm(r.payload);
        }
      });
    }
  }, [user]);

  // Auto-save draft
  useEffect(() => {
    if (!user || !plantId || (!form.vendorId && !form.materialId && !form.quantity)) return;
    const timer = setTimeout(() => {
      void saveDraft({
        id: draftId ?? undefined,
        tenantId: user.tenantId,
        userId: user.id,
        plantId,
        type: 'PURCHASE_DRAFT',
        payload: form,
      }).then(setDraftId);
    }, 600);
    return () => clearTimeout(timer);
  }, [form, user, plantId, draftId]);

  // Calculate live totals
  const total = useMemo(() => {
    const q = Number(form.quantity || 0);
    const r = Number(form.rate || 0);
    const tr = Number(form.transport || 0);
    return Math.max(0, q * r + tr);
  }, [form.quantity, form.rate, form.transport]);

  // Selected Material Unit
  const selectedMaterial = useMemo(() => {
    return materials.data.find((m) => m.id === form.materialId);
  }, [materials.data, form.materialId]);

  const unitCode = selectedMaterial?.unit?.code ?? 'TON';

  // Repeat Last Purchase Values
  const handleRepeatLast = async () => {
    if (!user) return;
    try {
      const last = await readLatestDraft<PurchaseDraft>(user.tenantId, user.id, 'PURCHASE_LAST');
      if (last && last.payload) {
        setForm((prev) => ({
          ...prev,
          vendorId: last.payload.vendorId || prev.vendorId,
          materialId: last.payload.materialId || prev.materialId,
          rate: last.payload.rate || prev.rate,
          transport: last.payload.transport || prev.transport,
          paymentStatus: last.payload.paymentStatus || prev.paymentStatus,
          paymentMethod: last.payload.paymentMethod || prev.paymentMethod,
          cashierId: last.payload.cashierId || prev.cashierId,
        }));
        setStatusMessage({
          type: 'info',
          text: t('inventory.lastLoaded', { defaultValue: 'Loaded previous purchase preferences.' }),
        });
      }
    } catch {
      // Ignore
    }
  };

  // Submit Purchase
  const handleSubmit = async () => {
    if (!user || !plantId) return;

    if (!form.vendorId || !form.materialId || Number(form.quantity) <= 0 || Number(form.rate) < 0) {
      setStatusMessage({
        type: 'error',
        text: t('inventory.validation', {
          defaultValue: 'Please select a vendor & material, and enter valid quantity and rate.',
        }),
      });
      return;
    }

    const enteredPaid = Number(form.paid || 0);
    const paid =
      form.paymentStatus === 'DUE' ? 0 : form.paymentStatus === 'PAID' ? total : enteredPaid;

    if (form.paymentStatus === 'PARTIAL' && (!(paid > 0) || paid >= total)) {
      setStatusMessage({
        type: 'error',
        text: t('inventory.validation', {
          defaultValue: 'Partial paid amount must be greater than 0 and less than total amount.',
        }),
      });
      return;
    }

    if (paid > 0 && !form.cashierId) {
      setStatusMessage({
        type: 'error',
        text: t('inventory.cashierRequired', {
          defaultValue: 'Please select an active cashier when payment is made.',
        }),
      });
      return;
    }

    const key = Crypto.randomUUID();
    const payload: PurchasePayload = {
      plantId,
      vendorId: form.vendorId,
      materialId: form.materialId,
      quantity: Number(form.quantity),
      rate: Number(form.rate),
      transportCost: Number(form.transport || 0),
      paymentStatus: form.paymentStatus,
      paidAmount: paid,
      purchaseDate: new Date().toISOString(),
      idempotencyKey: key,
      ...(paid > 0
        ? {
            paymentMethod: form.paymentMethod,
            paymentDate: new Date().toISOString(),
            cashierId: form.cashierId,
          }
        : {}),
      ...(form.invoice.trim() ? { invoiceNumber: form.invoice.trim() } : {}),
      ...(form.notes.trim() ? { notes: form.notes.trim() } : {}),
    };

    setBusy(true);
    setStatusMessage(null);

    try {
      if (access === 'OFFLINE_LAST_VERIFIED') {
        await enqueueOutbox({
          clientMutationId: key,
          operation: 'MATERIAL_PURCHASE_CREATE',
          tenantId: user.tenantId,
          userId: user.id,
          plantId,
          payload,
          aggregateKey: `purchase:${plantId}`,
        });
        setStatusMessage({
          type: 'success',
          text: t('sync.savedOnPhone', { defaultValue: 'Purchase recorded offline. Will sync automatically.' }),
        });
      } else {
        await inventoryApi.createPurchase(payload);
        await qc.invalidateQueries({ queryKey: ['inventory'] });
        setStatusMessage({
          type: 'success',
          text: t('sync.savedToBrickOps', { defaultValue: 'Purchase recorded successfully!' }),
        });
      }

      if (draftId) await deleteDraft(draftId);
      await saveDraft({
        tenantId: user.tenantId,
        userId: user.id,
        plantId,
        type: 'PURCHASE_LAST',
        payload: { ...form, quantity: '', paid: '0', invoice: '', notes: '' },
      });

      setForm({
        vendorId: form.vendorId,
        materialId: '',
        quantity: '',
        rate: '',
        transport: '0',
        paymentStatus: 'DUE',
        paid: '0',
        paymentMethod: 'CASH',
        cashierId: '',
        invoice: '',
        notes: '',
      });
      setDraftId(null);
    } catch {
      setStatusMessage({
        type: 'error',
        text: t('inventory.saveFailed', { defaultValue: 'Purchase could not be saved. Please try again.' }),
      });
    } finally {
      setBusy(false);
    }
  };

  // Purchase entries calculation
  const rawPurchases = purchasesQuery.data ?? [];
  const entriesSummary = useMemo(() => {
    let totalAmt = 0;
    let totalPaid = 0;
    let totalDue = 0;
    rawPurchases.forEach((p) => {
      totalAmt += Number(p.totalAmount || 0);
      totalPaid += Number(p.paidAmount || 0);
      totalDue += Number(p.dueAmount || 0);
    });
    return { totalAmt, totalPaid, totalDue, count: rawPurchases.length };
  }, [rawPurchases]);

  const filteredPurchases = useMemo(() => {
    const q = searchEntries.trim().toLowerCase();
    return rawPurchases.filter((item) => {
      if (statusFilter !== 'ALL' && item.paymentStatus !== statusFilter) {
        return false;
      }
      if (q) {
        const mat = item.material?.name?.toLowerCase() ?? '';
        const ven = item.vendor?.name?.toLowerCase() ?? '';
        const inv = item.invoiceNumber?.toLowerCase() ?? '';
        if (!mat.includes(q) && !ven.includes(q) && !inv.includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [rawPurchases, searchEntries, statusFilter]);

  return (
    <Screen style={styles.screenSafeArea} contentStyle={styles.screenContent}>
      {/* 1. Mint Header */}
      <BrickScreenHeader
        title={activeTab === 'form' ? t('inventory.newPurchase', { defaultValue: 'Record purchase' }) : t('inventory.purchaseEntries', { defaultValue: 'Purchase entries' })}
        subtitle={
          activeTab === 'form'
            ? t('inventory.purchaseSubtitle', { defaultValue: 'Log supplier material intake, rates & payments' })
            : t('inventory.entriesSubtitle', { defaultValue: 'Track supplier delivery receipts and payables' })
        }
        illustration={<InventoryHeaderIllustration width={108} height={96} />}
        showBack={true}
        onBack={() => router.back()}
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardContainer}
      >
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Segmented Tab Switcher */}
          <View style={styles.tabContainer}>
            <PressableMotion
              scaleOnPress={0.97}
              style={[styles.tabButton, activeTab === 'form' && styles.tabButtonActive]}
              onPress={() => setActiveTab('form')}
            >
              <Text
                style={[styles.tabButtonText, activeTab === 'form' && styles.tabButtonTextActive]}
              >
                {t('inventory.tabRecord', { defaultValue: 'New purchase' })}
              </Text>
            </PressableMotion>

            <PressableMotion
              scaleOnPress={0.97}
              style={[styles.tabButton, activeTab === 'entries' && styles.tabButtonActive]}
              onPress={() => setActiveTab('entries')}
            >
              <Text
                style={[
                  styles.tabButtonText,
                  activeTab === 'entries' && styles.tabButtonTextActive,
                ]}
              >
                {t('inventory.tabEntries', { defaultValue: 'Purchase history' })} ({rawPurchases.length})
              </Text>
            </PressableMotion>
          </View>

          {/* Feedback Status Alert */}
          {statusMessage ? (
            <MotionView delay={10} duration={200} translateY={-4}>
              <View
                style={[
                  styles.alertBox,
                  statusMessage.type === 'success' && styles.alertSuccess,
                  statusMessage.type === 'error' && styles.alertError,
                  statusMessage.type === 'info' && styles.alertInfo,
                ]}
              >
                {statusMessage.type === 'success' && <IconCheck size={18} color="#0D8A58" />}
                {statusMessage.type === 'error' && <IconShieldAlert size={18} color="#DC2626" />}
                {statusMessage.type === 'info' && <IconRotateCcw size={18} color="#0284C7" />}
                <Text
                  style={[
                    styles.alertText,
                    statusMessage.type === 'success' && styles.alertTextSuccess,
                    statusMessage.type === 'error' && styles.alertTextError,
                    statusMessage.type === 'info' && styles.alertTextInfo,
                  ]}
                >
                  {statusMessage.text}
                </Text>
              </View>
            </MotionView>
          ) : null}

          {activeTab === 'form' ? (
            /* ==================== FORM VIEW ==================== */
            <View style={styles.formContainer}>
              {/* Quick Repeat Action */}
              <View style={styles.repeatRow}>
                <Text style={styles.sectionTitle}>
                  {t('inventory.purchaseDetails', { defaultValue: 'Material & vendor' })}
                </Text>
                <PressableMotion
                  scaleOnPress={0.96}
                  style={styles.repeatButton}
                  onPress={() => void handleRepeatLast()}
                >
                  <IconRotateCcw size={13} color="#0D8A58" />
                  <Text style={styles.repeatButtonText}>
                    {t('inventory.useLast', { defaultValue: 'Repeat last' })}
                  </Text>
                </PressableMotion>
              </View>

              {/* Vendor Selection */}
              <View style={styles.inputGroup}>
                <OptionChips
                  label={t('inventory.vendor', { defaultValue: 'Supplier / Vendor' })}
                  options={vendors.data.map((v) => ({ id: v.id, label: v.name }))}
                  value={form.vendorId}
                  onChange={(id) => patch({ vendorId: id })}
                />
              </View>

              {/* Material Selection */}
              <View style={styles.inputGroup}>
                <OptionChips
                  label={t('inventory.material', { defaultValue: 'Raw material' })}
                  options={materials.data.map((m) => ({
                    id: m.id,
                    label: m.name,
                    meta: m.unit?.code,
                  }))}
                  value={form.materialId}
                  onChange={(id) => patch({ materialId: id })}
                />
              </View>

              {/* Quantity, Rate & Transport Row */}
              <View style={styles.pricingCard}>
                <Text style={styles.pricingCardHeader}>
                  {t('inventory.pricingHeading', { defaultValue: 'Quantity & pricing' })}
                </Text>

                <View style={styles.rowInputs}>
                  <View style={styles.colInput}>
                    <Text style={styles.fieldLabel}>
                      {t('inventory.quantity', { defaultValue: 'Quantity' })}{' '}
                      <Text style={styles.unitBadge}>({unitCode})</Text>
                    </Text>
                    <TextInput
                      style={styles.textInput}
                      placeholder="0.00"
                      placeholderTextColor="#94A3B8"
                      value={form.quantity}
                      onChangeText={(v) => patch({ quantity: v })}
                      keyboardType="decimal-pad"
                    />
                  </View>

                  <View style={styles.colInput}>
                    <Text style={styles.fieldLabel}>
                      {t('inventory.rate', { defaultValue: 'Rate' })}{' '}
                      <Text style={styles.unitBadge}>(₹/{unitCode})</Text>
                    </Text>
                    <TextInput
                      style={styles.textInput}
                      placeholder="₹ 0.00"
                      placeholderTextColor="#94A3B8"
                      value={form.rate}
                      onChangeText={(v) => patch({ rate: v })}
                      keyboardType="decimal-pad"
                    />
                  </View>
                </View>

                <View style={styles.fullInput}>
                  <Text style={styles.fieldLabel}>
                    {t('inventory.transport', { defaultValue: 'Transport / Freight cost (₹)' })}
                  </Text>
                  <TextInput
                    style={styles.textInput}
                    placeholder="₹ 0"
                    placeholderTextColor="#94A3B8"
                    value={form.transport}
                    onChangeText={(v) => patch({ transport: v })}
                    keyboardType="decimal-pad"
                  />
                </View>

                {/* Live Total Amount Breakdown */}
                <View style={styles.totalCalculationBox}>
                  <View style={styles.totalRow}>
                    <Text style={styles.totalLabel}>
                      {t('inventory.expectedTotal', { defaultValue: 'Expected total' })}
                    </Text>
                    <Text style={styles.totalAmount}>{formatCurrencyINR(total, locale)}</Text>
                  </View>
                  <Text style={styles.totalFormula}>
                    ({Number(form.quantity || 0)} {unitCode} × ₹{Number(form.rate || 0)}) + ₹
                    {Number(form.transport || 0)} transport
                  </Text>
                </View>
              </View>

              {/* Payment Section */}
              <View style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>
                  {t('inventory.paymentSection', { defaultValue: 'Payment settlement' })}
                </Text>

                <View style={styles.inputGroup}>
                  <Text style={styles.fieldLabel}>
                    {t('inventory.paymentStatus', { defaultValue: 'Payment status' })}
                  </Text>
                  <View style={styles.paymentStatusRow}>
                    {(['PAID', 'PARTIAL', 'DUE'] as PaymentStatus[]).map((st) => {
                      const isSelected = form.paymentStatus === st;
                      return (
                        <PressableMotion
                          key={st}
                          scaleOnPress={0.96}
                          style={[
                            styles.statusPill,
                            isSelected && st === 'PAID' && styles.statusPillPaid,
                            isSelected && st === 'PARTIAL' && styles.statusPillPartial,
                            isSelected && st === 'DUE' && styles.statusPillDue,
                          ]}
                          onPress={() =>
                            patch({
                              paymentStatus: st,
                              paid: st === 'DUE' ? '0' : st === 'PAID' ? String(total) : form.paid,
                            })
                          }
                        >
                          <Text
                            style={[
                              styles.statusPillText,
                              isSelected && styles.statusPillTextActive,
                            ]}
                          >
                            {st}
                          </Text>
                        </PressableMotion>
                      );
                    })}
                  </View>
                </View>

                {form.paymentStatus === 'PARTIAL' ? (
                  <View style={styles.fullInput}>
                    <Text style={styles.fieldLabel}>
                      {t('inventory.paid', { defaultValue: 'Paid amount (₹)' })}
                    </Text>
                    <TextInput
                      style={styles.textInput}
                      placeholder="₹ 0"
                      placeholderTextColor="#94A3B8"
                      value={form.paid}
                      onChangeText={(v) => patch({ paid: v })}
                      keyboardType="decimal-pad"
                    />
                    <Text style={styles.dueHelperText}>
                      Remaining Due: {formatCurrencyINR(Math.max(0, total - Number(form.paid || 0)), locale)}
                    </Text>
                  </View>
                ) : form.paymentStatus === 'PAID' ? (
                  <View style={styles.fullPaidNotice}>
                    <IconCheck size={16} color="#0D8A58" />
                    <Text style={styles.fullPaidText}>
                      Full payment of {formatCurrencyINR(total, locale)} will be logged.
                    </Text>
                  </View>
                ) : null}

                {form.paymentStatus !== 'DUE' ? (
                  <>
                    {/* Payment Method */}
                    <View style={styles.inputGroup}>
                      <OptionChips
                        label={t('inventory.paymentMethod', { defaultValue: 'Payment method' })}
                        options={PAYMENT_METHODS}
                        value={form.paymentMethod}
                        onChange={(id) => patch({ paymentMethod: id as PaymentMethod })}
                      />
                    </View>

                    {/* Active Cashier */}
                    <View style={styles.inputGroup}>
                      <OptionChips
                        label={t('inventory.cashier', { defaultValue: 'Assigned cashier' })}
                        options={cashiers.data
                          .filter((c) => c.isActive)
                          .map((c) => ({
                            id: c.id,
                            label: c.user.fullName,
                            meta: `₹${Number(c.currentBalance || 0).toLocaleString()}`,
                          }))}
                        value={form.cashierId}
                        onChange={(id) => patch({ cashierId: id })}
                      />
                    </View>
                  </>
                ) : null}
              </View>

              {/* Additional Meta / Notes */}
              <View style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>
                  {t('inventory.referenceDetails', { defaultValue: 'Invoice & notes' })}
                </Text>

                <View style={styles.fullInput}>
                  <Text style={styles.fieldLabel}>
                    {t('inventory.invoiceOptional', {
                      defaultValue: 'Supplier Invoice / Challan no. (optional)',
                    })}
                  </Text>
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. INV-2026-8941"
                    placeholderTextColor="#94A3B8"
                    value={form.invoice}
                    onChangeText={(v) => patch({ invoice: v })}
                    autoCapitalize="characters"
                  />
                </View>

                <View style={styles.fullInput}>
                  <Text style={styles.fieldLabel}>
                    {t('production.notes', { defaultValue: 'Notes & remarks' })}
                  </Text>
                  <TextInput
                    style={[styles.textInput, styles.notesInput]}
                    placeholder="e.g. Received via truck #HR55-9012, verified by plant guard"
                    placeholderTextColor="#94A3B8"
                    value={form.notes}
                    onChangeText={(v) => patch({ notes: v })}
                    multiline
                    numberOfLines={3}
                  />
                </View>
              </View>

              {/* Primary Submit Button */}
              <PressableMotion
                scaleOnPress={0.98}
                style={[styles.submitButton, busy && styles.submitButtonDisabled]}
                onPress={() => void handleSubmit()}
                disabled={busy}
              >
                {busy ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <>
                    <View style={styles.submitPlusCircle}>
                      <View style={styles.submitPlusH} />
                      <View style={styles.submitPlusV} />
                    </View>
                    <Text style={styles.submitButtonText}>
                      {t('inventory.savePurchase', { defaultValue: 'Save purchase receipt' })}
                    </Text>
                  </>
                )}
              </PressableMotion>
            </View>
          ) : (
            /* ==================== PURCHASE ENTRIES LIST VIEW ==================== */
            <View style={styles.entriesContainer}>
              {/* Financial KPI Cards */}
              <View style={styles.kpiRow}>
                <View style={styles.kpiCard}>
                  <Text style={styles.kpiLabel}>
                    {t('inventory.totalPurchases', { defaultValue: 'Total value' })}
                  </Text>
                  <Text style={styles.kpiValue}>
                    {formatCurrencyINR(entriesSummary.totalAmt, locale)}
                  </Text>
                </View>

                <View style={styles.kpiCard}>
                  <Text style={styles.kpiLabel}>
                    {t('inventory.totalDue', { defaultValue: 'Outstanding due' })}
                  </Text>
                  <Text style={[styles.kpiValue, { color: '#EA580C' }]}>
                    {formatCurrencyINR(entriesSummary.totalDue, locale)}
                  </Text>
                </View>
              </View>

              {/* Search Box */}
              <View style={styles.searchContainer}>
                <TextInput
                  style={styles.searchInput}
                  placeholder={t('inventory.searchPurchases', {
                    defaultValue: 'Search by vendor, material, or invoice...',
                  })}
                  placeholderTextColor="#94A3B8"
                  value={searchEntries}
                  onChangeText={setSearchEntries}
                />
              </View>

              {/* Filter Pills */}
              <View style={styles.filterPillsRow}>
                {(['ALL', 'PAID', 'PARTIAL', 'DUE'] as const).map((filter) => (
                  <PressableMotion
                    key={filter}
                    scaleOnPress={0.96}
                    style={[
                      styles.filterPill,
                      statusFilter === filter && styles.filterPillActive,
                    ]}
                    onPress={() => setStatusFilter(filter)}
                  >
                    <Text
                      style={[
                        styles.filterPillText,
                        statusFilter === filter && styles.filterPillTextActive,
                      ]}
                    >
                      {filter === 'ALL' ? 'All entries' : filter}
                    </Text>
                  </PressableMotion>
                ))}
              </View>

              {/* Purchases List */}
              {filteredPurchases.length > 0 ? (
                <View style={styles.purchaseList}>
                  {filteredPurchases.map((item) => (
                    <PurchaseItemCard key={item.id} item={item} locale={locale} />
                  ))}
                </View>
              ) : (
                <View style={styles.emptyStateContainer}>
                  <IconTruckPurchase size={44} color="#94A3B8" />
                  <Text style={styles.emptyStateTitle}>
                    {t('inventory.noPurchasesFound', { defaultValue: 'No purchase entries found' })}
                  </Text>
                  <Text style={styles.emptyStateSubtitle}>
                    {searchEntries
                      ? 'Try modifying your search or filter criteria'
                      : 'Record a new purchase entry to start tracking vendor shipments.'}
                  </Text>
                </View>
              )}
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

function PurchaseItemCard({ item, locale }: { item: Purchase; locale: SupportedLocale }) {
  const matName = item.material?.name ?? 'Raw Material';
  const venName = item.vendor?.name ?? 'Direct Vendor';
  const unit = item.material?.unit?.code ?? 'TON';
  const dateFormatted = item.purchaseDate ? formatDate(item.purchaseDate, locale) : 'Today';

  const statusBg =
    item.paymentStatus === 'PAID'
      ? '#E8F8F0'
      : item.paymentStatus === 'PARTIAL'
      ? '#EFF6FF'
      : '#FFF4EC';

  const statusColor =
    item.paymentStatus === 'PAID'
      ? '#0D8A58'
      : item.paymentStatus === 'PARTIAL'
      ? '#2563EB'
      : '#EA580C';

  return (
    <View style={styles.entryCard}>
      {/* Top Card Row */}
      <View style={styles.entryCardTop}>
        <View style={styles.entryTitleGroup}>
          <Text style={styles.entryMaterialName}>{matName}</Text>
          <Text style={styles.entryVendorName}>{venName}</Text>
        </View>

        <View style={[styles.entryStatusBadge, { backgroundColor: statusBg }]}>
          <Text style={[styles.entryStatusText, { color: statusColor }]}>
            {item.paymentStatus}
          </Text>
        </View>
      </View>

      {/* Metric Breakdown */}
      <View style={styles.entryMetricRow}>
        <View style={styles.entryMetricCol}>
          <Text style={styles.entryMetricLabel}>Received</Text>
          <Text style={styles.entryMetricValue}>
            {formatNumber(Number(item.quantity || 0), locale, 0)} {unit}
          </Text>
        </View>

        <View style={styles.entryMetricDivider} />

        <View style={styles.entryMetricCol}>
          <Text style={styles.entryMetricLabel}>Total Value</Text>
          <Text style={[styles.entryMetricValue, { color: '#0F172A' }]}>
            {formatCurrencyINR(Number(item.totalAmount || 0), locale)}
          </Text>
        </View>

        <View style={styles.entryMetricDivider} />

        <View style={styles.entryMetricCol}>
          <Text style={styles.entryMetricLabel}>Due Amount</Text>
          <Text
            style={[
              styles.entryMetricValue,
              { color: Number(item.dueAmount || 0) > 0 ? '#EA580C' : '#0D8A58' },
            ]}
          >
            {formatCurrencyINR(Number(item.dueAmount || 0), locale)}
          </Text>
        </View>
      </View>

      {/* Footer Info */}
      <View style={styles.entryFooter}>
        <View style={styles.entryDateRow}>
          <IconCalendarGreen size={14} color="#0D8A58" />
          <Text style={styles.entryDateText}>{dateFormatted}</Text>
        </View>

        {item.invoiceNumber ? (
          <Text style={styles.entryInvoiceText}>Inv: {item.invoiceNumber}</Text>
        ) : null}
      </View>
    </View>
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
  },
  keyboardContainer: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 40,
  },

  /* Tabs Switcher */
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: 12,
    padding: 3,
    marginBottom: 16,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
  tabButtonActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
  },
  tabButtonText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#64748B',
  },
  tabButtonTextActive: {
    color: '#07152F',
    fontWeight: '700',
  },

  /* Alert Banners */
  alertBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    gap: 10,
    marginBottom: 16,
  },
  alertSuccess: {
    backgroundColor: '#E8F8F0',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  alertError: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  alertInfo: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  alertText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '500',
    lineHeight: 18,
  },
  alertTextSuccess: {
    color: '#065F46',
  },
  alertTextError: {
    color: '#991B1B',
  },
  alertTextInfo: {
    color: '#1E40AF',
  },

  /* Form Container & Cards */
  formContainer: {
    gap: 16,
  },
  repeatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: -4,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#07152F',
    letterSpacing: -0.2,
  },
  repeatButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#E8F8F0',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  repeatButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0D8A58',
  },
  inputGroup: {
    marginBottom: 4,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 6,
  },
  unitBadge: {
    color: '#0D8A58',
    fontWeight: '700',
  },
  textInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    color: '#0F172A',
    fontWeight: '500',
  },
  notesInput: {
    height: 72,
    textAlignVertical: 'top',
  },

  /* Pricing Card */
  pricingCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    padding: 16,
    gap: 14,
  },
  pricingCardHeader: {
    fontSize: 15,
    fontWeight: '700',
    color: '#07152F',
  },
  rowInputs: {
    flexDirection: 'row',
    gap: 12,
  },
  colInput: {
    flex: 1,
  },
  fullInput: {
    width: '100%',
  },
  totalCalculationBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    marginTop: 4,
  },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  totalLabel: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#64748B',
  },
  totalAmount: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0D8A58',
  },
  totalFormula: {
    fontSize: 11.5,
    color: '#94A3B8',
    marginTop: 4,
  },

  /* Section Card */
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    padding: 16,
    gap: 14,
  },
  paymentStatusRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statusPill: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusPillPaid: {
    backgroundColor: '#0D8A58',
    borderColor: '#0D8A58',
  },
  statusPillPartial: {
    backgroundColor: '#0284C7',
    borderColor: '#0284C7',
  },
  statusPillDue: {
    backgroundColor: '#EA580C',
    borderColor: '#EA580C',
  },
  statusPillText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748B',
  },
  statusPillTextActive: {
    color: '#FFFFFF',
  },
  dueHelperText: {
    fontSize: 12,
    color: '#EA580C',
    fontWeight: '600',
    marginTop: 4,
  },
  fullPaidNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#E8F8F0',
    padding: 10,
    borderRadius: 10,
  },
  fullPaidText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0D8A58',
  },

  /* Submit Button */
  submitButton: {
    backgroundColor: '#079447',
    height: 52,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    shadowColor: '#079447',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
    marginTop: 6,
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitPlusCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  submitPlusH: {
    position: 'absolute',
    width: 11,
    height: 2.2,
    borderRadius: 1.1,
    backgroundColor: '#079447',
  },
  submitPlusV: {
    position: 'absolute',
    width: 2.2,
    height: 11,
    borderRadius: 1.1,
    backgroundColor: '#079447',
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.2,
  },

  /* Entries View Styles */
  entriesContainer: {
    gap: 14,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 12,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    padding: 14,
  },
  kpiLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
    marginBottom: 4,
  },
  kpiValue: {
    fontSize: 18,
    fontWeight: '800',
    color: '#07152F',
  },
  searchContainer: {
    width: '100%',
  },
  searchInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
  },
  filterPillsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterPillActive: {
    backgroundColor: '#0D8A58',
    borderColor: '#0D8A58',
  },
  filterPillText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#64748B',
  },
  filterPillTextActive: {
    color: '#FFFFFF',
  },
  purchaseList: {
    gap: 12,
  },
  entryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    padding: 16,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 5,
    elevation: 1,
  },
  entryCardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  entryTitleGroup: {
    flex: 1,
    paddingRight: 8,
  },
  entryMaterialName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#07152F',
  },
  entryVendorName: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 2,
  },
  entryStatusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 8,
  },
  entryStatusText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  entryMetricRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  entryMetricCol: {
    flex: 1,
    alignItems: 'center',
  },
  entryMetricLabel: {
    fontSize: 11,
    color: '#64748B',
    marginBottom: 2,
  },
  entryMetricValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0D8A58',
  },
  entryMetricDivider: {
    width: 1,
    height: 24,
    backgroundColor: '#E2E8F0',
  },
  entryFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 2,
  },
  entryDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  entryDateText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  entryInvoiceText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  emptyStateContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emptyStateTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#07152F',
    marginTop: 6,
  },
  emptyStateSubtitle: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
  },
});
