import React, { useEffect, useMemo, useState } from 'react';
import * as Crypto from 'expo-crypto';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  Banknote,
  Building2,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  CreditCard,
  FileText,
  Info,
  Layers,
  Package,
  Plus,
  QrCode,
  Search,
  TrendingUp,
  UserCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react-native';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { SkeletonBox } from '@/design-system/components/BrickSkeleton';
import { MotionView, PressableMotion } from '@/design-system/motion/BrickMotion';
import { IconReceipt, SalesHeaderIllustration } from '@/design-system/components/BrickIcons';
import { useAppStore } from '@/core/state/app-store';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { readLatestDraft, saveDraft, deleteDraft } from '@/core/storage/drafts';
import { useDurableOptions } from '@/core/storage/use-durable-options';
import { formatCurrencyINR, formatNumber } from '@/core/i18n';
import { customersApi } from '@/modules/customers/api';
import {
  salesApi,
  type CashierOption,
  type CustomerOption,
  type PaymentMethod,
  type SalePayload,
} from './api';

type PaymentMode = 'DUE' | 'PARTIAL' | 'PAID';
type Draft = {
  customerId: string;
  materialId: string;
  quantity: string;
  rate: string;
  transport: string;
  paymentMode: PaymentMode;
  received: string;
  paymentMethod: PaymentMethod;
  cashierId: string;
  useAdvance: boolean;
  notes: string;
  transportNotes: string;
};

const initialDraft: Draft = {
  customerId: '',
  materialId: '',
  quantity: '',
  rate: '',
  transport: '0',
  paymentMode: 'DUE',
  received: '0',
  paymentMethod: 'CASH',
  cashierId: '',
  useAdvance: true,
  notes: '',
  transportNotes: '',
};

export function MaterialSaleFormScreen() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const plantId = useAppStore((s) => s.activePlantId);
  const locale = useAppStore((s) => s.locale) ?? 'en-IN';
  const user = useAuthAccessStore((s) => s.user);
  const access = useAuthAccessStore((s) => s.mode);

  const [draftId, setDraftId] = useState<string | null>(null);
  const [d, setD] = useState<Draft>(initialDraft);
  const [message, setMessage] = useState<{ type: 'error' | 'info' | 'success'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // Modal visibility states
  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');
  const [showMaterialModal, setShowMaterialModal] = useState(false);
  const [materialSearch, setMaterialSearch] = useState('');
  const [showPaymentStatusModal, setShowPaymentStatusModal] = useState(false);
  const [showPaymentMethodModal, setShowPaymentMethodModal] = useState(false);
  const [showCashierModal, setShowCashierModal] = useState(false);

  // Inline Add Customer modal states
  const [showAddCustomerModal, setShowAddCustomerModal] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerMobile, setNewCustomerMobile] = useState('');
  const [newCustomerGstin, setNewCustomerGstin] = useState('');
  const [newCustomerAddress, setNewCustomerAddress] = useState('');
  const [isCreatingCustomer, setIsCreatingCustomer] = useState(false);
  const [customerCreateError, setCustomerCreateError] = useState<string | null>(null);

  const patch = (x: Partial<Draft>) => setD((v) => ({ ...v, ...x }));

  const customers = useDurableOptions<CustomerOption[]>({
    namespace: 'sales:customers',
    queryKey: ['sales', 'customers'],
    queryFn: salesApi.customers,
    empty: [],
  });

  const cashiers = useDurableOptions<CashierOption[]>({
    namespace: 'sales:cashiers',
    queryKey: ['sales', 'cashiers', plantId],
    queryFn: () => salesApi.cashiers(plantId ?? undefined),
    empty: [],
    plantScoped: true,
  });

  const materials = useQuery({
    queryKey: ['sales', 'material-options', plantId],
    queryFn: () => salesApi.materialOptions(plantId!),
    enabled: Boolean(plantId && access !== 'OFFLINE_LAST_VERIFIED'),
    staleTime: 5_000,
    retry: 1,
  });

  const summary = useQuery({
    queryKey: ['customer-summary', d.customerId],
    queryFn: () => salesApi.customerSummary(d.customerId),
    enabled: Boolean(d.customerId && access !== 'OFFLINE_LAST_VERIFIED'),
    staleTime: 5_000,
  });

  // Load existing draft
  useEffect(() => {
    if (!user) return;
    void readLatestDraft<Draft>(user.tenantId, user.id, 'MATERIAL_SALE_DRAFT').then((row) => {
      if (row) {
        setDraftId(row.id);
        setD(row.payload);
      }
    });
  }, [user]);

  // Auto-save draft
  useEffect(() => {
    if (!user || !plantId || (!d.customerId && !d.materialId && !d.quantity)) return;
    const timer = setTimeout(() => {
      void saveDraft({
        id: draftId ?? undefined,
        tenantId: user.tenantId,
        userId: user.id,
        plantId,
        type: 'MATERIAL_SALE_DRAFT',
        payload: d,
      }).then(setDraftId);
    }, 600);
    return () => clearTimeout(timer);
  }, [d, draftId, plantId, user]);

  const selectedMaterial = materials.data?.find((row) => row.materialId === d.materialId);
  useEffect(() => {
    if (selectedMaterial?.defaultSaleRate && !d.rate) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      patch({ rate: selectedMaterial.defaultSaleRate });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMaterial?.materialId]);

  const getInitials = (name?: string) => {
    if (!name) return 'CU';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1 && parts[0]) return parts[0].slice(0, 2).toUpperCase();
    if (parts[0] && parts[1]) return ((parts[0][0] ?? '') + (parts[1][0] ?? '')).toUpperCase();
    return parts[0]?.slice(0, 2).toUpperCase() || 'CU';
  };

  const selectedCustomer = useMemo(
    () => customers.data.find((c) => c.id === d.customerId),
    [customers.data, d.customerId]
  );

  const selectedCashier = useMemo(
    () => cashiers.data.find((c) => c.id === d.cashierId),
    [cashiers.data, d.cashierId]
  );

  const filteredCustomers = useMemo(() => {
    if (!customerSearch.trim()) return customers.data;
    const q = customerSearch.trim().toLowerCase();
    return customers.data.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.mobile && c.mobile.includes(q)) ||
        (c.gstin && c.gstin.toLowerCase().includes(q))
    );
  }, [customers.data, customerSearch]);

  const filteredMaterials = useMemo(() => {
    if (!materialSearch.trim()) return materials.data ?? [];
    const q = materialSearch.trim().toLowerCase();
    return (materials.data ?? []).filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        (m.unitCode && m.unitCode.toLowerCase().includes(q))
    );
  }, [materials.data, materialSearch]);

  const handleCreateCustomer = async () => {
    if (!newCustomerName.trim()) {
      setCustomerCreateError('Customer name is required');
      return;
    }
    if (newCustomerMobile.trim() && !/^\d{10}$/.test(newCustomerMobile.trim())) {
      setCustomerCreateError('Mobile number must be exactly 10 digits');
      return;
    }
    setIsCreatingCustomer(true);
    setCustomerCreateError(null);

    const createPayload: {
      name: string;
      idempotencyKey: string;
      mobile?: string;
      gstin?: string;
      address?: string;
    } = {
      name: newCustomerName.trim(),
      idempotencyKey: Crypto.randomUUID(),
    };
    if (newCustomerMobile.trim()) createPayload.mobile = newCustomerMobile.trim();
    if (newCustomerGstin.trim()) createPayload.gstin = newCustomerGstin.trim().toUpperCase();
    if (newCustomerAddress.trim()) createPayload.address = newCustomerAddress.trim();

    try {
      const created = await customersApi.create(createPayload);
      await qc.invalidateQueries({ queryKey: ['sales', 'customers'] });
      await qc.invalidateQueries({ queryKey: ['customers'] });
      patch({ customerId: created.id });
      setNewCustomerName('');
      setNewCustomerMobile('');
      setNewCustomerGstin('');
      setNewCustomerAddress('');
      setShowAddCustomerModal(false);
      setMessage({ type: 'success', text: `Customer "${created.name}" created and selected!` });
    } catch (err: any) {
      setCustomerCreateError(err?.userMessage ?? err?.message ?? 'Failed to create customer');
    } finally {
      setIsCreatingCustomer(false);
    }
  };

  const quantity = Number(d.quantity || 0);
  const rate = Number(d.rate || 0);
  const transport = Math.max(0, Number(d.transport || 0));
  const subtotal = Number.isFinite(quantity * rate) ? quantity * rate : 0;
  const total = subtotal + transport;
  const availableAdvance = Number(summary.data?.availableAdvance ?? 0);
  const advanceApplied = d.useAdvance ? Math.min(availableAdvance, total) : 0;
  const afterAdvance = Math.max(0, total - advanceApplied);
  const receivedNow =
    d.paymentMode === 'PAID'
      ? afterAdvance
      : d.paymentMode === 'PARTIAL'
      ? Math.max(0, Number(d.received || 0))
      : 0;
  const due = Math.max(0, afterAdvance - receivedNow);
  const availableStock = Number(selectedMaterial?.currentQuantity ?? 0);
  const averageCost = Number(selectedMaterial?.averageUnitCost ?? 0);
  const estimatedCost = selectedMaterial?.isTrusted ? quantity * averageCost : null;
  const margin = estimatedCost === null ? null : subtotal - estimatedCost;
  const marginPct = subtotal > 0 && margin !== null ? (margin / subtotal) * 100 : null;
  const onlineRequired = access === 'OFFLINE_LAST_VERIFIED';

  const applyPaymentPreset = (mode: PaymentMode, customAmount?: number) => {
    if (mode === 'PAID') {
      patch({ paymentMode: 'PAID', received: String(afterAdvance) });
    } else if (mode === 'DUE') {
      patch({ paymentMode: 'DUE', received: '0' });
    } else if (mode === 'PARTIAL') {
      const half = customAmount !== undefined ? customAmount : Math.round(afterAdvance / 2);
      patch({ paymentMode: 'PARTIAL', received: String(half) });
    }
    setShowPaymentStatusModal(false);
  };

  const submit = async () => {
    setMessage(null);
    if (!user || !plantId) {
      return setMessage({ type: 'error', text: 'User or active plant is not ready.' });
    }
    if (onlineRequired) {
      return setMessage({
        type: 'error',
        text: 'Purchased-material sales require internet so current stock and weighted-average cost can be verified.',
      });
    }
    if (!d.customerId) {
      return setMessage({ type: 'error', text: 'Please select a customer.' });
    }
    if (!selectedMaterial) {
      return setMessage({ type: 'error', text: 'Please select a purchased material.' });
    }
    if (!selectedMaterial.isTrusted || selectedMaterial.costStatus !== 'TRUSTED') {
      return setMessage({
        type: 'error',
        text: 'Confirm this material cost baseline in Material Sale Settings before selling it.',
      });
    }
    if (!Number.isFinite(quantity) || quantity <= 0) {
      return setMessage({ type: 'error', text: 'Quantity must be greater than zero.' });
    }
    if (!Number.isFinite(rate) || rate < 0) {
      return setMessage({ type: 'error', text: 'Selling rate must be zero or greater.' });
    }
    if (quantity > availableStock) {
      return setMessage({
        type: 'error',
        text: `Insufficient stock. Available: ${formatNumber(availableStock, locale)} ${selectedMaterial.unitCode}.`,
      });
    }
    if (d.paymentMode === 'PARTIAL' && (receivedNow <= 0 || receivedNow >= afterAdvance)) {
      return setMessage({
        type: 'error',
        text: 'Partial payment must be greater than zero and lower than the remaining amount.',
      });
    }
    if (receivedNow > afterAdvance) {
      return setMessage({
        type: 'error',
        text: 'Received amount cannot exceed the remaining amount.',
      });
    }
    if (receivedNow > 0 && !d.cashierId) {
      return setMessage({ type: 'error', text: 'Please select a cashier / collector.' });
    }

    const payload: SalePayload = {
      plantId,
      customerId: d.customerId,
      salesDate: new Date().toISOString(),
      idempotencyKey: Crypto.randomUUID(),
      invoiceType: 'NON_GST',
      receivedAmount: receivedNow,
      transportCharge: transport,
      useAdvance: d.useAdvance,
      items: [{ itemType: 'MATERIAL', materialId: d.materialId, quantity, rate }],
      ...(receivedNow > 0 ? { paymentMethod: d.paymentMethod, cashierId: d.cashierId } : {}),
      ...(d.notes.trim() ? { notes: d.notes.trim() } : {}),
      ...(d.transportNotes.trim() ? { transportNotes: d.transportNotes.trim() } : {}),
    };

    setBusy(true);
    try {
      const row = await salesApi.create(payload);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['sales'] }),
        qc.invalidateQueries({ queryKey: ['inventory'] }),
        qc.invalidateQueries({ queryKey: ['dashboard'] }),
        qc.invalidateQueries({ queryKey: ['customer-summary', d.customerId] }),
      ]);
      if (draftId) await deleteDraft(draftId);
      setD(initialDraft);
      setDraftId(null);
      setMessage({ type: 'success', text: 'Material sale saved to BrickOps and invoice generated!' });
      const saleId = row?.id ?? row?.sale?.id;
      setTimeout(() => (saleId ? router.replace(`/sales/${saleId}`) : router.replace('/sales')), 500);
    } catch (err: any) {
      setMessage({
        type: 'error',
        text: err?.userMessage ?? err?.message ?? 'Could not save material sale. Please try again.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen style={styles.safe} contentStyle={styles.content} scroll={true}>
      <BrickScreenHeader
        title={t('sales.materialSale', { defaultValue: 'Sell purchased material' })}
        subtitle="Direct sale from raw-material stock"
        illustration={<SalesHeaderIllustration width={110} height={94} />}
        showBack={true}
        onBack={() => router.back()}
        delay={0}
      />

      <View style={styles.body}>
        {/* Guidance Callout */}
        <View style={styles.warningCard}>
          <View style={styles.warningIconTile}>
            <Info size={16} color="#92400E" strokeWidth={2.2} />
          </View>
          <Text style={styles.warningText}>
            Direct purchased-material sale is Non-GST only in this release. Automated COGS and inventory deduction applied.
          </Text>
        </View>

        {onlineRequired ? (
          <View style={styles.offlineCard}>
            <View style={styles.offlineIconTile}>
              <AlertTriangle size={16} color="#DC2626" strokeWidth={2.2} />
            </View>
            <Text style={styles.offlineText}>
              Internet required: current material stock and cost must be verified before posting this sale.
            </Text>
          </View>
        ) : null}

        {message ? (
          <View
            style={[
              styles.messageBox,
              message.type === 'error'
                ? styles.messageError
                : message.type === 'success'
                ? styles.messageSuccess
                : styles.messageInfo,
            ]}
          >
            <Text
              style={
                message.type === 'error'
                  ? styles.messageErrorText
                  : message.type === 'success'
                  ? styles.messageSuccessText
                  : styles.messageInfoText
              }
            >
              {message.text}
            </Text>
          </View>
        ) : null}

        {/* 1. Customer Dropdown Card */}
        <MotionView delay={20} duration={240} translateY={6}>
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>1. Customer</Text>
              <View style={styles.headerActionsRow}>
                <PressableMotion
                  scaleOnPress={0.96}
                  style={styles.addCustomerInlineBtn}
                  onPress={() => {
                    setCustomerCreateError(null);
                    setShowAddCustomerModal(true);
                  }}
                >
                  <Text style={styles.addCustomerInlineBtnText}>+ Add Customer</Text>
                </PressableMotion>
                {selectedCustomer ? (
                  <Pressable
                    onPress={() => {
                      setCustomerSearch('');
                      setShowCustomerModal(true);
                    }}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text style={styles.changeActionText}>Change</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>

            {/* Customer Dropdown Trigger Card */}
            <PressableMotion
              scaleOnPress={0.98}
              style={[
                styles.dropdownTriggerCard,
                selectedCustomer ? styles.dropdownTriggerCardActive : styles.dropdownTriggerCardEmpty,
              ]}
              onPress={() => {
                setCustomerSearch('');
                setShowCustomerModal(true);
              }}
              accessibilityRole="button"
              accessibilityLabel="Select customer dropdown"
            >
              <View style={styles.dropdownTriggerLeft}>
                {selectedCustomer ? (
                  <View style={styles.customerAvatar}>
                    <Text style={styles.customerAvatarText}>
                      {getInitials(selectedCustomer.name)}
                    </Text>
                  </View>
                ) : (
                  <View style={styles.dropdownIconTile}>
                    <Users size={18} color="#0D8A58" strokeWidth={2.2} />
                  </View>
                )}

                <View style={styles.dropdownTextCol}>
                  {selectedCustomer ? (
                    <>
                      <View style={styles.dropdownTitleRow}>
                        <Text style={styles.dropdownSelectedTitle} numberOfLines={1}>
                          {selectedCustomer.name}
                        </Text>
                        {selectedCustomer.gstin ? (
                          <View style={styles.gstTag}>
                            <Text style={styles.gstTagText}>GST</Text>
                          </View>
                        ) : null}
                      </View>
                      <Text style={styles.dropdownSelectedSub} numberOfLines={1}>
                        {selectedCustomer.mobile
                          ? `📱 +91 ${selectedCustomer.mobile}`
                          : 'Registered Customer'}
                      </Text>
                    </>
                  ) : (
                    <>
                      <Text style={styles.dropdownPlaceholderTitle}>
                        Select customer / buyer *
                      </Text>
                      <Text style={styles.dropdownPlaceholderSub}>
                        Tap to choose from registered buyers
                      </Text>
                    </>
                  )}
                </View>
              </View>

              <View style={styles.dropdownChevronPill}>
                <ChevronDown size={16} color="#64748B" strokeWidth={2.2} />
              </View>
            </PressableMotion>
          </View>
        </MotionView>

        {/* 2. Purchased Material Dropdown Card */}
        <MotionView delay={40} duration={260} translateY={8}>
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeaderRow}>
              <View style={styles.titleWithBadgeRow}>
                <Text style={styles.sectionTitle}>2. Purchased Material</Text>
                {materials.data ? (
                  <Text style={styles.badgePill}>{materials.data.length} available</Text>
                ) : null}
              </View>
              <Pressable
                onPress={() => router.push('/sales/material-settings')}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text style={styles.settingsLinkText}>Settings →</Text>
              </Pressable>
            </View>

            {materials.isLoading ? (
              <View style={styles.loadingBox}>
                <SkeletonBox height={54} borderRadius={14} />
              </View>
            ) : null}

            {/* Material Dropdown Trigger Card */}
            <PressableMotion
              scaleOnPress={0.98}
              style={[
                styles.dropdownTriggerCard,
                selectedMaterial ? styles.dropdownTriggerCardActive : styles.dropdownTriggerCardEmpty,
              ]}
              onPress={() => {
                setMaterialSearch('');
                setShowMaterialModal(true);
              }}
              accessibilityRole="button"
              accessibilityLabel="Select purchased material dropdown"
            >
              <View style={styles.dropdownTriggerLeft}>
                <View
                  style={[
                    styles.dropdownIconTile,
                    selectedMaterial && styles.dropdownIconTileActive,
                  ]}
                >
                  <Package size={18} color="#0D8A58" strokeWidth={2.2} />
                </View>

                <View style={styles.dropdownTextCol}>
                  {selectedMaterial ? (
                    <>
                      <View style={styles.dropdownTitleRow}>
                        <Text style={styles.dropdownSelectedTitle} numberOfLines={1}>
                          {selectedMaterial.name}
                        </Text>
                        <View
                          style={[
                            styles.stockBadgePill,
                            availableStock > 0 ? styles.stockBadgeGreen : styles.stockBadgeZero,
                          ]}
                        >
                          <Text
                            style={[
                              styles.stockBadgeText,
                              availableStock > 0 ? styles.stockBadgeTextGreen : styles.stockBadgeTextZero,
                            ]}
                          >
                            {formatNumber(availableStock, locale)} {selectedMaterial.unitCode} in stock
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.dropdownSelectedSub} numberOfLines={1}>
                        Unit: {selectedMaterial.unitCode} •{' '}
                        {selectedMaterial.isTrusted
                          ? `Avg Cost: ${formatCurrencyINR(averageCost, locale)}/${selectedMaterial.unitCode}`
                          : '⚠️ Untrusted Cost'}
                      </Text>
                    </>
                  ) : (
                    <>
                      <Text style={styles.dropdownPlaceholderTitle}>
                        Select raw material to sell *
                      </Text>
                      <Text style={styles.dropdownPlaceholderSub}>
                        Tap to choose from stock inventory
                      </Text>
                    </>
                  )}
                </View>
              </View>

              <View style={styles.dropdownChevronPill}>
                <ChevronDown size={16} color="#64748B" strokeWidth={2.2} />
              </View>
            </PressableMotion>
          </View>
        </MotionView>

        {/* 3. Quantity & Pricing */}
        <MotionView delay={60} duration={280} translateY={10}>
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>3. Quantity & Pricing</Text>

            <View style={styles.inputsGridRow}>
              {/* Quantity Input */}
              <View style={styles.inputCol}>
                <Text style={styles.fieldLabel}>
                  Quantity {selectedMaterial ? `(${selectedMaterial.unitCode})` : ''} *
                </Text>
                <View style={styles.numericInputWrap}>
                  <TextInput
                    style={styles.numericInput}
                    value={d.quantity}
                    onChangeText={(v) => patch({ quantity: v })}
                    keyboardType="decimal-pad"
                    placeholder="e.g. 50"
                    placeholderTextColor="#94A3B8"
                  />
                  {selectedMaterial ? (
                    <View style={styles.unitSuffixBadge}>
                      <Text style={styles.unitSuffixText}>{selectedMaterial.unitCode}</Text>
                    </View>
                  ) : null}
                </View>
              </View>

              {/* Selling Rate Input */}
              <View style={styles.inputCol}>
                <Text style={styles.fieldLabel}>
                  Selling Rate (₹/{selectedMaterial?.unitCode ?? 'unit'}) *
                </Text>
                <View style={styles.numericInputWrap}>
                  <Text style={styles.currencyPrefixText}>₹</Text>
                  <TextInput
                    style={styles.numericInputWithPrefix}
                    value={d.rate}
                    onChangeText={(v) => patch({ rate: v })}
                    keyboardType="decimal-pad"
                    placeholder="e.g. 420"
                    placeholderTextColor="#94A3B8"
                  />
                </View>
              </View>
            </View>

            {/* Transport Charge */}
            <View style={styles.fieldWrap}>
              <Text style={styles.fieldLabel}>Transport / Logistics Charge (₹)</Text>
              <View style={styles.numericInputWrap}>
                <Text style={styles.currencyPrefixText}>₹</Text>
                <TextInput
                  style={styles.numericInputWithPrefix}
                  value={d.transport}
                  onChangeText={(v) => patch({ transport: v })}
                  keyboardType="decimal-pad"
                  placeholder="0"
                  placeholderTextColor="#94A3B8"
                />
              </View>
            </View>

            {/* Live Calculation Pill */}
            {quantity > 0 && rate > 0 ? (
              <View style={styles.calculationPill}>
                <Text style={styles.calculationPillText}>
                  {formatNumber(quantity, locale)} {selectedMaterial?.unitCode ?? 'units'} ×{' '}
                  {formatCurrencyINR(rate, locale)} ={' '}
                  <Text style={styles.calculationPillBold}>{formatCurrencyINR(subtotal, locale)}</Text>
                </Text>
              </View>
            ) : null}

            {/* Financial Margin & Stock Metric Cards */}
            {selectedMaterial ? (
              <View style={styles.metricsGrid}>
                <View style={styles.metricCard}>
                  <Text style={styles.metricCardLabel}>AVAILABLE STOCK</Text>
                  <Text style={styles.metricCardValue}>
                    {formatNumber(availableStock, locale)} {selectedMaterial.unitCode}
                  </Text>
                  <Text style={styles.metricCardSub}>In Active Plant</Text>
                </View>

                <View style={styles.metricCard}>
                  <Text style={styles.metricCardLabel}>MATERIAL SALE VALUE</Text>
                  <Text style={styles.metricCardValue}>{formatCurrencyINR(subtotal, locale)}</Text>
                  <Text style={styles.metricCardSub}>Before transport</Text>
                </View>

                <View style={styles.metricCard}>
                  <Text style={styles.metricCardLabel}>ESTIMATED COGS</Text>
                  <Text style={styles.metricCardValue}>
                    {estimatedCost === null ? 'Confirm cost' : formatCurrencyINR(estimatedCost, locale)}
                  </Text>
                  <Text style={styles.metricCardSub}>
                    {selectedMaterial.isTrusted ? `WAC @ ₹${averageCost}` : 'Baseline Needed'}
                  </Text>
                </View>

                <View
                  style={[
                    styles.metricCard,
                    margin !== null && margin >= 0 ? styles.metricCardProfit : styles.metricCardDanger,
                  ]}
                >
                  <View style={styles.metricProfitHeader}>
                    <Text
                      style={[
                        styles.metricCardLabel,
                        margin !== null && margin >= 0 ? styles.metricProfitLabel : styles.metricDangerLabel,
                      ]}
                    >
                      ESTIMATED MARGIN
                    </Text>
                    {margin !== null && margin >= 0 ? (
                      <TrendingUp size={12} color="#047857" strokeWidth={2.5} />
                    ) : null}
                  </View>
                  <Text
                    style={[
                      styles.metricCardValue,
                      margin !== null && margin >= 0 ? styles.metricProfitValue : styles.metricDangerValue,
                    ]}
                  >
                    {margin === null ? '—' : formatCurrencyINR(margin, locale)}
                  </Text>
                  <Text
                    style={[
                      styles.metricCardSub,
                      margin !== null && margin >= 0 ? styles.metricProfitSub : styles.metricDangerSub,
                    ]}
                  >
                    {marginPct !== null ? `${marginPct >= 0 ? '+' : ''}${marginPct.toFixed(1)}% margin` : '—'}
                  </Text>
                </View>
              </View>
            ) : null}
          </View>
        </MotionView>

        {/* 4. Billing & Advance Settlement */}
        <MotionView delay={80} duration={300} translateY={12}>
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>4. Billing & Advance Settlement</Text>
              <View style={styles.nonGstPill}>
                <Text style={styles.nonGstPillText}>NON-GST ONLY</Text>
              </View>
            </View>

            {/* Advance Balance Auto-Settle Card */}
            {availableAdvance > 0 ? (
              <View style={styles.advanceCard}>
                <View style={styles.advanceInfoLeft}>
                  <View style={styles.advanceIconTile}>
                    <Wallet size={16} color="#0D8A58" strokeWidth={2.2} />
                  </View>
                  <View style={styles.advanceTextCol}>
                    <Text style={styles.advanceTitle}>Auto-settle from customer advance</Text>
                    <Text style={styles.advanceSub}>
                      Available wallet: {formatCurrencyINR(availableAdvance, locale)}
                    </Text>
                  </View>
                </View>
                <Switch
                  value={d.useAdvance}
                  onValueChange={(val) => patch({ useAdvance: val })}
                  trackColor={{ false: '#CBD5E1', true: '#86EFAC' }}
                  thumbColor={d.useAdvance ? '#0D8A58' : '#F1F5F9'}
                />
              </View>
            ) : null}

            {/* Total Billing Breakdown Dark Card */}
            <View style={styles.billingSummarySurface}>
              <View style={styles.billingRow}>
                <Text style={styles.billingLabel}>Material Subtotal</Text>
                <Text style={styles.billingValue}>{formatCurrencyINR(subtotal, locale)}</Text>
              </View>
              <View style={styles.billingRow}>
                <Text style={styles.billingLabel}>Transport Charge</Text>
                <Text style={styles.billingValue}>+{formatCurrencyINR(transport, locale)}</Text>
              </View>
              <View style={styles.billingDivider} />
              <View style={styles.billingRowGrand}>
                <View>
                  <Text style={styles.billingGrandLabel}>Grand Total</Text>
                  <Text style={styles.billingGrandSub}>Total payable billing value</Text>
                </View>
                <Text style={styles.billingGrandValue}>{formatCurrencyINR(total, locale)}</Text>
              </View>
              {advanceApplied > 0 ? (
                <View style={styles.billingRowAdvance}>
                  <Text style={styles.billingAdvanceLabel}>- Advance Deducted</Text>
                  <Text style={styles.billingAdvanceValue}>-{formatCurrencyINR(advanceApplied, locale)}</Text>
                </View>
              ) : null}
            </View>
          </View>
        </MotionView>

        {/* 5. Payment Collection (Dropdowns) */}
        <MotionView delay={100} duration={320} translateY={14}>
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>5. Payment Collection</Text>

            {/* Payment Preset Dropdown Trigger */}
            <View style={styles.fieldWrap}>
              <Text style={styles.fieldLabel}>Payment Collection Option *</Text>
              <PressableMotion
                scaleOnPress={0.98}
                style={[
                  styles.dropdownTriggerCard,
                  d.paymentMode === 'PAID'
                    ? styles.dropdownTriggerCardActive
                    : d.paymentMode === 'PARTIAL'
                    ? styles.dropdownTriggerCardBlue
                    : styles.dropdownTriggerCardAmber,
                ]}
                onPress={() => setShowPaymentStatusModal(true)}
                accessibilityRole="button"
                accessibilityLabel="Select payment collection preset"
              >
                <View style={styles.dropdownTriggerLeft}>
                  <View
                    style={[
                      styles.dropdownIconTile,
                      d.paymentMode === 'PAID'
                        ? styles.dropdownIconTileGreen
                        : d.paymentMode === 'PARTIAL'
                        ? styles.dropdownIconTileBlue
                        : styles.dropdownIconTileAmber,
                    ]}
                  >
                    {d.paymentMode === 'PAID' ? (
                      <Check size={18} color="#0D8A58" strokeWidth={2.5} />
                    ) : d.paymentMode === 'PARTIAL' ? (
                      <Clock size={18} color="#1D4ED8" strokeWidth={2.2} />
                    ) : (
                      <Clock size={18} color="#D97706" strokeWidth={2.2} />
                    )}
                  </View>

                  <View style={styles.dropdownTextCol}>
                    <View style={styles.dropdownTitleRow}>
                      <Text style={styles.dropdownSelectedTitle}>
                        {d.paymentMode === 'PAID'
                          ? 'Full Paid (100% Settle)'
                          : d.paymentMode === 'PARTIAL'
                          ? `Custom Paid (${formatCurrencyINR(receivedNow, locale)})`
                          : 'Full Due (₹0 Paid)'}
                      </Text>
                      <View
                        style={[
                          styles.statusBadgePill,
                          d.paymentMode === 'PAID'
                            ? styles.statusBadgePaid
                            : d.paymentMode === 'PARTIAL'
                            ? styles.statusBadgePartial
                            : styles.statusBadgeDue,
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusBadgeText,
                            d.paymentMode === 'PAID'
                              ? styles.statusBadgeTextPaid
                              : d.paymentMode === 'PARTIAL'
                              ? styles.statusBadgeTextPartial
                              : styles.statusBadgeTextDue,
                          ]}
                        >
                          {d.paymentMode}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.dropdownSelectedSub}>
                      Collected: {formatCurrencyINR(receivedNow, locale)} • Due: {formatCurrencyINR(due, locale)}
                    </Text>
                  </View>
                </View>

                <View style={styles.dropdownChevronPill}>
                  <ChevronDown size={16} color="#64748B" strokeWidth={2.2} />
                </View>
              </PressableMotion>
            </View>



            {/* Received Amount Input for Partial */}
            {d.paymentMode === 'PARTIAL' ? (
              <View style={styles.fieldWrap}>
                <Text style={styles.fieldLabel}>Received now (₹)</Text>
                <View style={styles.numericInputWrap}>
                  <Text style={styles.currencyPrefixText}>₹</Text>
                  <TextInput
                    style={styles.numericInputWithPrefix}
                    value={d.received}
                    onChangeText={(v) => patch({ received: v })}
                    keyboardType="decimal-pad"
                    placeholder="0"
                    placeholderTextColor="#94A3B8"
                  />
                </View>
                <View style={styles.remainingDuePill}>
                  <Text style={styles.remainingDueLabel}>Remaining Balance Due:</Text>
                  <Text style={styles.remainingDueVal}>{formatCurrencyINR(due, locale)}</Text>
                </View>
              </View>
            ) : null}

            {/* Payment Method Dropdown Trigger */}
            <View style={styles.fieldWrap}>
              <Text style={styles.fieldLabel}>Payment method *</Text>
              <PressableMotion
                scaleOnPress={0.98}
                style={styles.dropdownTriggerCard}
                onPress={() => setShowPaymentMethodModal(true)}
                accessibilityRole="button"
                accessibilityLabel="Select payment method"
              >
                <View style={styles.dropdownTriggerLeft}>
                  <View style={styles.dropdownIconTile}>
                    {d.paymentMethod === 'CASH' && <Banknote size={18} color="#0D8A58" strokeWidth={2.2} />}
                    {d.paymentMethod === 'UPI' && <QrCode size={18} color="#0D8A58" strokeWidth={2.2} />}
                    {d.paymentMethod === 'BANK_TRANSFER' && <Building2 size={18} color="#0D8A58" strokeWidth={2.2} />}
                    {d.paymentMethod === 'CHEQUE' && <CreditCard size={18} color="#0D8A58" strokeWidth={2.2} />}
                  </View>
                  <View style={styles.dropdownTextCol}>
                    <Text style={styles.dropdownSelectedTitle}>
                      {d.paymentMethod === 'CASH'
                        ? 'Cash'
                        : d.paymentMethod === 'UPI'
                        ? 'UPI / QR Payment'
                        : d.paymentMethod === 'BANK_TRANSFER'
                        ? 'Bank Transfer (NEFT / RTGS / IMPS)'
                        : 'Cheque / DD'}
                    </Text>
                    <Text style={styles.dropdownSelectedSub}>
                      {d.paymentMethod === 'CASH'
                        ? 'Physical cash received at counter / site'
                        : d.paymentMethod === 'UPI'
                        ? 'GPay, PhonePe, Paytm, BHIM instant transfer'
                        : d.paymentMethod === 'BANK_TRANSFER'
                        ? 'Direct plant bank account transfer'
                        : 'Bank clearing cheque or demand draft'}
                    </Text>
                  </View>
                </View>

                <View style={styles.dropdownChevronPill}>
                  <ChevronDown size={16} color="#64748B" strokeWidth={2.2} />
                </View>
              </PressableMotion>
            </View>

            {/* Receiving Cashier Dropdown Trigger */}
            <View style={styles.fieldWrap}>
              <Text style={styles.fieldLabel}>Cashier / Collector</Text>
              <PressableMotion
                scaleOnPress={0.98}
                style={[
                  styles.dropdownTriggerCard,
                  selectedCashier ? styles.dropdownTriggerCardActive : styles.dropdownTriggerCardEmpty,
                ]}
                onPress={() => setShowCashierModal(true)}
                accessibilityRole="button"
                accessibilityLabel="Select cashier"
              >
                <View style={styles.dropdownTriggerLeft}>
                  <View
                    style={[
                      styles.dropdownIconTile,
                      selectedCashier && styles.dropdownIconTileActive,
                    ]}
                  >
                    <UserCheck size={18} color="#0D8A58" strokeWidth={2.2} />
                  </View>
                  <View style={styles.dropdownTextCol}>
                    {selectedCashier ? (
                      <>
                        <Text style={styles.dropdownSelectedTitle}>{selectedCashier.user.fullName}</Text>
                        <Text style={styles.dropdownSelectedSub}>Authorized Plant Staff / Cashier</Text>
                      </>
                    ) : (
                      <>
                        <Text style={styles.dropdownPlaceholderTitle}>Select Receiving Cashier</Text>
                        <Text style={styles.dropdownPlaceholderSub}>
                          Tap to attribute collected payment to staff
                        </Text>
                      </>
                    )}
                  </View>
                </View>

                <View style={styles.dropdownChevronPill}>
                  <ChevronDown size={16} color="#64748B" strokeWidth={2.2} />
                </View>
              </PressableMotion>
            </View>
          </View>
        </MotionView>

        {/* 6. Notes & Transport Info */}
        <MotionView delay={120} duration={340} translateY={16}>
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>6. Additional Notes</Text>
            <TextInput
              style={[styles.input, styles.multiline]}
              multiline
              value={d.notes}
              onChangeText={(v) => patch({ notes: v })}
              placeholder="Add order terms, dispatch remarks or reference info..."
              placeholderTextColor="#94A3B8"
            />
            <TextInput
              style={[styles.input, styles.multiline]}
              multiline
              value={d.transportNotes}
              onChangeText={(v) => patch({ transportNotes: v })}
              placeholder="e.g. Truck MH 12 AB 1234, Driver Rajesh..."
              placeholderTextColor="#94A3B8"
            />
          </View>
        </MotionView>

        {/* 7. Live Sale Preview & Margin Summary Card */}
        <MotionView delay={140} duration={360} translateY={18}>
          <View style={styles.previewContainer}>
            <View style={styles.previewHeaderRow}>
              <View style={styles.previewTitleRow}>
                <FileText size={16} color="#0D8A58" strokeWidth={2.2} />
                <Text style={styles.previewTitle}>7. Sale Preview & Summary</Text>
              </View>
              <View style={styles.nonGstPillSmall}>
                <Text style={styles.nonGstPillSmallText}>NON-GST INVOICE</Text>
              </View>
            </View>

            {/* Customer Box */}
            <View style={styles.previewSubCard}>
              <Text style={styles.previewSubCardLabel}>BILL TO / CUSTOMER</Text>
              <Text style={styles.previewCustomerName}>{selectedCustomer?.name || 'Customer Not Selected'}</Text>
              {selectedCustomer?.mobile ? (
                <Text style={styles.previewCustomerPhone}>📱 +91 {selectedCustomer.mobile}</Text>
              ) : null}
            </View>

            {/* Dispatched Material Box */}
            <View style={styles.previewSubCard}>
              <Text style={styles.previewSubCardLabel}>MATERIAL DISPATCHED</Text>
              <View style={styles.previewItemRow}>
                <Text style={styles.previewItemName}>
                  {selectedMaterial?.name || 'Raw Material'}{' '}
                  <Text style={styles.previewItemQty}>
                    ({formatNumber(quantity, locale)} {selectedMaterial?.unitCode ?? 'units'} ×{' '}
                    {formatCurrencyINR(rate, locale)})
                  </Text>
                </Text>
                <Text style={styles.previewItemTotal}>{formatCurrencyINR(subtotal, locale)}</Text>
              </View>
            </View>

            {/* Financial Breakdown */}
            <View style={styles.previewCalculationsBox}>
              <View style={styles.calcRow}>
                <Text style={styles.calcLabel}>Material Subtotal</Text>
                <Text style={styles.calcValue}>{formatCurrencyINR(subtotal, locale)}</Text>
              </View>
              <View style={styles.calcRow}>
                <Text style={styles.calcLabel}>Transport Charge</Text>
                <Text style={styles.calcValue}>+{formatCurrencyINR(transport, locale)}</Text>
              </View>
              <View style={styles.calcDivider} />
              <View style={styles.calcRow}>
                <Text style={styles.calcLabelGrand}>Grand Total</Text>
                <Text style={styles.calcValueGrand}>{formatCurrencyINR(total, locale)}</Text>
              </View>
              <View style={styles.calcRowReceived}>
                <View>
                  <Text style={styles.calcLabelReceived}>- Amount Received Now</Text>
                  <Text style={styles.calcSubReceived}>
                    via {d.paymentMethod} • Cashier: {selectedCashier?.user.fullName || 'Counter Staff'}
                  </Text>
                </View>
                <Text style={styles.calcValueReceived}>-{formatCurrencyINR(receivedNow, locale)}</Text>
              </View>
              <View style={styles.calcDividerBold} />
              <View style={styles.calcRowDue}>
                <View>
                  <Text style={styles.calcLabelDue}>Net Balance Due</Text>
                  <Text style={styles.calcSubDue}>
                    {due === 0 ? 'Fully paid & settled' : 'Pending customer credit receivable'}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.calcValueDue,
                    { color: due > 0 ? '#EA580C' : '#059669' },
                  ]}
                >
                  {formatCurrencyINR(due, locale)}
                </Text>
              </View>
            </View>

            {/* Profit Margin Box */}
            {selectedMaterial?.isTrusted && margin !== null ? (
              <View
                style={[
                  styles.previewMarginBox,
                  margin >= 0 ? styles.previewMarginProfit : styles.previewMarginLoss,
                ]}
              >
                <View style={styles.previewMarginHeader}>
                  <TrendingUp size={14} color={margin >= 0 ? '#047857' : '#DC2626'} strokeWidth={2.5} />
                  <Text
                    style={[
                      styles.previewMarginTitle,
                      margin >= 0 ? styles.previewMarginTitleProfit : styles.previewMarginTitleLoss,
                    ]}
                  >
                    Estimated Gross Margin: {formatCurrencyINR(margin, locale)} ({marginPct?.toFixed(1)}%)
                  </Text>
                </View>
                <Text style={styles.previewMarginSub}>
                  Estimated COGS: {formatCurrencyINR(estimatedCost ?? 0, locale)} (WAC baseline applied)
                </Text>
              </View>
            ) : null}
          </View>
        </MotionView>

        {/* Submit Button */}
        <PressableMotion
          scaleOnPress={0.97}
          style={[styles.submitButton, busy && styles.submitButtonBusy]}
          onPress={() => void submit()}
          disabled={busy || onlineRequired || !selectedMaterial?.isTrusted}
          accessibilityRole="button"
          accessibilityLabel="Confirm Material Sale & Issue Invoice"
        >
          {busy ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <IconReceipt size={20} color="#FFFFFF" />
          )}
          <Text style={styles.submitButtonText}>
            {busy ? 'Saving Sale…' : 'Confirm material sale & issue invoice'}
          </Text>
        </PressableMotion>
      </View>

      {/* ========================================================================= */}
      {/* 1. Customer Selection Bottom Sheet Modal                                  */}
      {/* ========================================================================= */}
      <Modal
        visible={showCustomerModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowCustomerModal(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
          style={styles.sheetBackdrop}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setShowCustomerModal(false)} />
          <Pressable style={styles.sheetContainer} onPress={(e) => e.stopPropagation()}>
            <View style={styles.sheetHandleWrap}>
              <View style={styles.sheetHandleBar} />
            </View>

            <View style={styles.sheetHeader}>
              <View style={styles.sheetHeaderTitleRow}>
                <View style={styles.sheetHeaderIconTile}>
                  <Users size={18} color="#0D8A58" strokeWidth={2.2} />
                </View>
                <View>
                  <Text style={styles.sheetHeaderTitle}>Select Customer / Buyer</Text>
                  <Text style={styles.sheetHeaderSub}>
                    {customers.data.length} registered customers
                  </Text>
                </View>
              </View>
              <View style={styles.sheetHeaderActions}>
                <PressableMotion
                  scaleOnPress={0.95}
                  style={styles.sheetAddBtn}
                  onPress={() => {
                    setShowCustomerModal(false);
                    setCustomerCreateError(null);
                    setShowAddCustomerModal(true);
                  }}
                >
                  <Plus size={14} color="#FFFFFF" strokeWidth={3} />
                  <Text style={styles.sheetAddBtnText}>Add</Text>
                </PressableMotion>
                <Pressable
                  style={styles.sheetCloseBtn}
                  onPress={() => setShowCustomerModal(false)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <X size={18} color="#64748B" strokeWidth={2.2} />
                </Pressable>
              </View>
            </View>

            {/* Search Input */}
            <View style={styles.sheetSearchBox}>
              <Search size={16} color="#64748B" strokeWidth={2.2} />
              <TextInput
                style={styles.sheetSearchInput}
                placeholder="Search customer by name, mobile, or GSTIN..."
                placeholderTextColor="#94A3B8"
                value={customerSearch}
                onChangeText={setCustomerSearch}
                autoFocus
              />
              {customerSearch.length > 0 ? (
                <Pressable onPress={() => setCustomerSearch('')} style={styles.sheetClearBtn}>
                  <X size={14} color="#94A3B8" strokeWidth={2.5} />
                </Pressable>
              ) : null}
            </View>

            {/* Customer List */}
            <ScrollView
              style={styles.sheetListScroll}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {filteredCustomers.map((c) => {
                const isSelected = c.id === d.customerId;
                return (
                  <PressableMotion
                    key={c.id}
                    scaleOnPress={0.98}
                    style={[styles.sheetItemCard, isSelected && styles.sheetItemCardActive]}
                    onPress={() => {
                      patch({ customerId: c.id });
                      setShowCustomerModal(false);
                    }}
                  >
                    <View style={styles.sheetItemLeft}>
                      <View style={styles.sheetItemAvatar}>
                        <Text style={styles.sheetItemAvatarText}>{getInitials(c.name)}</Text>
                      </View>
                      <View style={styles.sheetItemInfo}>
                        <View style={styles.sheetItemTitleRow}>
                          <Text
                            style={[
                              styles.sheetItemTitle,
                              isSelected && styles.sheetItemTitleActive,
                            ]}
                            numberOfLines={1}
                          >
                            {c.name}
                          </Text>
                          {c.gstin ? (
                            <View style={styles.gstTag}>
                              <Text style={styles.gstTagText}>GST</Text>
                            </View>
                          ) : null}
                        </View>
                        <Text style={styles.sheetItemSub} numberOfLines={1}>
                          {c.mobile ? `📱 +91 ${c.mobile}` : 'Registered Buyer'}
                        </Text>
                      </View>
                    </View>

                    {isSelected ? (
                      <View style={styles.sheetCheckPill}>
                        <Check size={16} color="#0D8A58" strokeWidth={2.5} />
                      </View>
                    ) : (
                      <ChevronRight size={16} color="#CBD5E1" strokeWidth={2.2} />
                    )}
                  </PressableMotion>
                );
              })}

              {filteredCustomers.length === 0 ? (
                <View style={styles.sheetEmptyState}>
                  <Text style={styles.sheetEmptyStateTitle}>
                    No customers found matching &ldquo;{customerSearch}&rdquo;
                  </Text>
                  <Text style={styles.sheetEmptyStateSub}>
                    Create this buyer profile now to record their sale
                  </Text>
                  <PressableMotion
                    scaleOnPress={0.96}
                    style={styles.sheetEmptyAddBtn}
                    onPress={() => {
                      setShowCustomerModal(false);
                      setNewCustomerName(customerSearch.trim());
                      setCustomerCreateError(null);
                      setShowAddCustomerModal(true);
                    }}
                  >
                    <Text style={styles.sheetEmptyAddBtnText}>
                      + Add &ldquo;{customerSearch.trim()}&rdquo; as new customer
                    </Text>
                  </PressableMotion>
                </View>
              ) : null}
            </ScrollView>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      {/* ========================================================================= */}
      {/* 2. Purchased Material Selection Bottom Sheet Modal                        */}
      {/* ========================================================================= */}
      <Modal
        visible={showMaterialModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowMaterialModal(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
          style={styles.sheetBackdrop}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setShowMaterialModal(false)} />
          <Pressable style={styles.sheetContainer} onPress={(e) => e.stopPropagation()}>
            <View style={styles.sheetHandleWrap}>
              <View style={styles.sheetHandleBar} />
            </View>

            <View style={styles.sheetHeader}>
              <View style={styles.sheetHeaderTitleRow}>
                <View style={styles.sheetHeaderIconTile}>
                  <Package size={18} color="#0D8A58" strokeWidth={2.2} />
                </View>
                <View>
                  <Text style={styles.sheetHeaderTitle}>Select Purchased Material</Text>
                  <Text style={styles.sheetHeaderSub}>
                    {materials.data?.length ?? 0} enabled raw materials
                  </Text>
                </View>
              </View>
              <Pressable
                style={styles.sheetCloseBtn}
                onPress={() => setShowMaterialModal(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <X size={18} color="#64748B" strokeWidth={2.2} />
              </Pressable>
            </View>

            {/* Material List */}
            <ScrollView
              style={styles.sheetListScroll}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {filteredMaterials.map((m) => {
                const isSelected = m.materialId === d.materialId;
                const qty = Number(m.currentQuantity ?? 0);
                const avg = Number(m.averageUnitCost ?? 0);
                return (
                  <PressableMotion
                    key={m.materialId}
                    scaleOnPress={0.98}
                    style={[styles.sheetItemCard, isSelected && styles.sheetItemCardActive]}
                    onPress={() => {
                      patch({
                        materialId: m.materialId,
                        rate: m.defaultSaleRate || d.rate,
                      });
                      setShowMaterialModal(false);
                    }}
                  >
                    <View style={styles.sheetItemLeft}>
                      <View
                        style={[
                          styles.sheetIconTileSmall,
                          isSelected && styles.sheetIconTileSmallActive,
                        ]}
                      >
                        <Layers size={18} color="#0D8A58" strokeWidth={2.2} />
                      </View>
                      <View style={styles.sheetItemInfo}>
                        <View style={styles.sheetItemTitleRow}>
                          <Text
                            style={[
                              styles.sheetItemTitle,
                              isSelected && styles.sheetItemTitleActive,
                            ]}
                            numberOfLines={1}
                          >
                            {m.name}
                          </Text>
                          <View
                            style={[
                              styles.stockBadgePill,
                              qty > 0 ? styles.stockBadgeGreen : styles.stockBadgeZero,
                            ]}
                          >
                            <Text
                              style={[
                                styles.stockBadgeText,
                                qty > 0 ? styles.stockBadgeTextGreen : styles.stockBadgeTextZero,
                              ]}
                            >
                              {formatNumber(qty, locale)} {m.unitCode} in stock
                            </Text>
                          </View>
                        </View>
                        <Text style={styles.sheetItemSub}>
                          Unit: {m.unitCode} •{' '}
                          {m.isTrusted
                            ? `Avg Cost (WAC): ${formatCurrencyINR(avg, locale)}/${m.unitCode}`
                            : '⚠️ Untrusted Cost Baseline'}
                        </Text>
                      </View>
                    </View>

                    {isSelected ? (
                      <View style={styles.sheetCheckPill}>
                        <Check size={16} color="#0D8A58" strokeWidth={2.5} />
                      </View>
                    ) : (
                      <ChevronRight size={16} color="#CBD5E1" strokeWidth={2.2} />
                    )}
                  </PressableMotion>
                );
              })}

              {filteredMaterials.length === 0 ? (
                <View style={styles.sheetEmptyState}>
                  <Text style={styles.sheetEmptyStateTitle}>No materials enabled for sale</Text>
                  <Text style={styles.sheetEmptyStateSub}>
                    Configure material baseline in settings first
                  </Text>
                  <PressableMotion
                    scaleOnPress={0.96}
                    style={styles.sheetEmptyAddBtn}
                    onPress={() => {
                      setShowMaterialModal(false);
                      router.push('/sales/material-settings');
                    }}
                  >
                    <Text style={styles.sheetEmptyAddBtnText}>Open Settings →</Text>
                  </PressableMotion>
                </View>
              ) : null}
            </ScrollView>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      {/* ========================================================================= */}
      {/* 3. Payment Collection Presets Bottom Sheet Modal                         */}
      {/* ========================================================================= */}
      <Modal
        visible={showPaymentStatusModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowPaymentStatusModal(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
          style={styles.sheetBackdrop}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setShowPaymentStatusModal(false)} />
          <Pressable style={styles.sheetContainer} onPress={(e) => e.stopPropagation()}>
            <View style={styles.sheetHandleWrap}>
              <View style={styles.sheetHandleBar} />
            </View>

            <View style={styles.sheetHeader}>
              <View style={styles.sheetHeaderTitleRow}>
                <View style={styles.sheetHeaderIconTile}>
                  <Clock size={18} color="#0D8A58" strokeWidth={2.2} />
                </View>
                <View>
                  <Text style={styles.sheetHeaderTitle}>Payment Collection Preset</Text>
                  <Text style={styles.sheetHeaderSub}>
                    Grand Total: {formatCurrencyINR(afterAdvance, locale)}
                  </Text>
                </View>
              </View>
              <Pressable
                style={styles.sheetCloseBtn}
                onPress={() => setShowPaymentStatusModal(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <X size={18} color="#64748B" strokeWidth={2.2} />
              </Pressable>
            </View>

            <ScrollView style={styles.sheetListScroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {/* Option 1: Full Paid */}
              <PressableMotion
                scaleOnPress={0.98}
                style={[styles.sheetItemCard, d.paymentMode === 'PAID' && styles.sheetItemCardActive]}
                onPress={() => applyPaymentPreset('PAID')}
              >
                <View style={styles.sheetItemLeft}>
                  <View style={[styles.sheetIconTileSmall, styles.sheetIconTileGreen]}>
                    <Check size={18} color="#0D8A58" strokeWidth={2.5} />
                  </View>
                  <View style={styles.sheetItemInfo}>
                    <View style={styles.sheetItemTitleRow}>
                      <Text style={styles.sheetItemTitle}>Full Paid (100% Settle)</Text>
                      <View style={styles.stockBadgeGreen}>
                        <Text style={styles.stockBadgeTextGreen}>{formatCurrencyINR(afterAdvance, locale)}</Text>
                      </View>
                    </View>
                    <Text style={styles.sheetItemSub}>Collect 100% full billing amount now • Due: ₹0.00</Text>
                  </View>
                </View>
                {d.paymentMode === 'PAID' ? (
                  <View style={styles.sheetCheckPill}>
                    <Check size={16} color="#0D8A58" strokeWidth={2.5} />
                  </View>
                ) : null}
              </PressableMotion>

              {/* Option 2: 50% Advance */}
              <PressableMotion
                scaleOnPress={0.98}
                style={[
                  styles.sheetItemCard,
                  d.paymentMode === 'PARTIAL' &&
                    Number(d.received) === Math.round(afterAdvance / 2) &&
                    styles.sheetItemCardActive,
                ]}
                onPress={() => applyPaymentPreset('PARTIAL')}
              >
                <View style={styles.sheetItemLeft}>
                  <View style={[styles.sheetIconTileSmall, styles.sheetIconTileBlue]}>
                    <Clock size={18} color="#1D4ED8" strokeWidth={2.2} />
                  </View>
                  <View style={styles.sheetItemInfo}>
                    <View style={styles.sheetItemTitleRow}>
                      <Text style={styles.sheetItemTitle}>50% Advance Payment</Text>
                      <View style={styles.statusBadgePartial}>
                        <Text style={styles.statusBadgeTextPartial}>
                          {formatCurrencyINR(Math.round(afterAdvance / 2), locale)}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.sheetItemSub}>
                      Collect half now • Balance {formatCurrencyINR(afterAdvance - Math.round(afterAdvance / 2), locale)} pending due
                    </Text>
                  </View>
                </View>
              </PressableMotion>

              {/* Option 3: Full Due */}
              <PressableMotion
                scaleOnPress={0.98}
                style={[styles.sheetItemCard, d.paymentMode === 'DUE' && styles.sheetItemCardActive]}
                onPress={() => applyPaymentPreset('DUE')}
              >
                <View style={styles.sheetItemLeft}>
                  <View style={[styles.sheetIconTileSmall, styles.sheetIconTileAmber]}>
                    <Clock size={18} color="#D97706" strokeWidth={2.2} />
                  </View>
                  <View style={styles.sheetItemInfo}>
                    <View style={styles.sheetItemTitleRow}>
                      <Text style={styles.sheetItemTitle}>Full Due (₹0 Paid)</Text>
                      <View style={styles.statusBadgeDue}>
                        <Text style={styles.statusBadgeTextDue}>₹0 PAID</Text>
                      </View>
                    </View>
                    <Text style={styles.sheetItemSub}>Record entire sale as pending credit receivable</Text>
                  </View>
                </View>
                {d.paymentMode === 'DUE' ? (
                  <View style={styles.sheetCheckPill}>
                    <Check size={16} color="#0D8A58" strokeWidth={2.5} />
                  </View>
                ) : null}
              </PressableMotion>

              {/* Option 4: Custom Partial */}
              <PressableMotion
                scaleOnPress={0.98}
                style={styles.sheetItemCard}
                onPress={() => {
                  patch({ paymentMode: 'PARTIAL' });
                  setShowPaymentStatusModal(false);
                }}
              >
                <View style={styles.sheetItemLeft}>
                  <View style={styles.sheetIconTileSmall}>
                    <FileText size={18} color="#64748B" strokeWidth={2.2} />
                  </View>
                  <View style={styles.sheetItemInfo}>
                    <View style={styles.sheetItemTitleRow}>
                      <Text style={styles.sheetItemTitle}>Custom Payment Amount</Text>
                      <Text style={styles.unitSuffixText}>MANUAL</Text>
                    </View>
                    <Text style={styles.sheetItemSub}>Type custom cash or online collected amount into the field</Text>
                  </View>
                </View>
                <ChevronRight size={16} color="#CBD5E1" strokeWidth={2.2} />
              </PressableMotion>
            </ScrollView>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      {/* ========================================================================= */}
      {/* 4. Payment Method Selection Bottom Sheet Modal                            */}
      {/* ========================================================================= */}
      <Modal
        visible={showPaymentMethodModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowPaymentMethodModal(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
          style={styles.sheetBackdrop}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setShowPaymentMethodModal(false)} />
          <Pressable style={styles.sheetContainer} onPress={(e) => e.stopPropagation()}>
            <View style={styles.sheetHandleWrap}>
              <View style={styles.sheetHandleBar} />
            </View>

            <View style={styles.sheetHeader}>
              <View style={styles.sheetHeaderTitleRow}>
                <View style={styles.sheetHeaderIconTile}>
                  <Banknote size={18} color="#0D8A58" strokeWidth={2.2} />
                </View>
                <View>
                  <Text style={styles.sheetHeaderTitle}>Payment method</Text>
                  <Text style={styles.sheetHeaderSub}>Mode of cash or electronic receipt</Text>
                </View>
              </View>
              <Pressable
                style={styles.sheetCloseBtn}
                onPress={() => setShowPaymentMethodModal(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <X size={18} color="#64748B" strokeWidth={2.2} />
              </Pressable>
            </View>

            <ScrollView style={styles.sheetListScroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {/* CASH */}
              <PressableMotion
                scaleOnPress={0.98}
                style={[styles.sheetItemCard, d.paymentMethod === 'CASH' && styles.sheetItemCardActive]}
                onPress={() => {
                  patch({ paymentMethod: 'CASH' });
                  setShowPaymentMethodModal(false);
                }}
              >
                <View style={styles.sheetItemLeft}>
                  <View style={styles.sheetIconTileSmall}>
                    <Banknote size={18} color="#0D8A58" strokeWidth={2.2} />
                  </View>
                  <View style={styles.sheetItemInfo}>
                    <Text style={styles.sheetItemTitle}>Cash</Text>
                    <Text style={styles.sheetItemSub}>Physical cash received at counter / plant site</Text>
                  </View>
                </View>
                {d.paymentMethod === 'CASH' ? (
                  <View style={styles.sheetCheckPill}>
                    <Check size={16} color="#0D8A58" strokeWidth={2.5} />
                  </View>
                ) : null}
              </PressableMotion>

              {/* UPI */}
              <PressableMotion
                scaleOnPress={0.98}
                style={[styles.sheetItemCard, d.paymentMethod === 'UPI' && styles.sheetItemCardActive]}
                onPress={() => {
                  patch({ paymentMethod: 'UPI' });
                  setShowPaymentMethodModal(false);
                }}
              >
                <View style={styles.sheetItemLeft}>
                  <View style={styles.sheetIconTileSmall}>
                    <QrCode size={18} color="#0D8A58" strokeWidth={2.2} />
                  </View>
                  <View style={styles.sheetItemInfo}>
                    <Text style={styles.sheetItemTitle}>UPI / QR Payment</Text>
                    <Text style={styles.sheetItemSub}>GPay, PhonePe, Paytm, BHIM instant transfer</Text>
                  </View>
                </View>
                {d.paymentMethod === 'UPI' ? (
                  <View style={styles.sheetCheckPill}>
                    <Check size={16} color="#0D8A58" strokeWidth={2.5} />
                  </View>
                ) : null}
              </PressableMotion>

              {/* BANK_TRANSFER */}
              <PressableMotion
                scaleOnPress={0.98}
                style={[
                  styles.sheetItemCard,
                  d.paymentMethod === 'BANK_TRANSFER' && styles.sheetItemCardActive,
                ]}
                onPress={() => {
                  patch({ paymentMethod: 'BANK_TRANSFER' });
                  setShowPaymentMethodModal(false);
                }}
              >
                <View style={styles.sheetItemLeft}>
                  <View style={styles.sheetIconTileSmall}>
                    <Building2 size={18} color="#0D8A58" strokeWidth={2.2} />
                  </View>
                  <View style={styles.sheetItemInfo}>
                    <Text style={styles.sheetItemTitle}>Bank Transfer (NEFT / RTGS / IMPS)</Text>
                    <Text style={styles.sheetItemSub}>Direct plant bank account transfer</Text>
                  </View>
                </View>
                {d.paymentMethod === 'BANK_TRANSFER' ? (
                  <View style={styles.sheetCheckPill}>
                    <Check size={16} color="#0D8A58" strokeWidth={2.5} />
                  </View>
                ) : null}
              </PressableMotion>

              {/* CHEQUE */}
              <PressableMotion
                scaleOnPress={0.98}
                style={[styles.sheetItemCard, d.paymentMethod === 'CHEQUE' && styles.sheetItemCardActive]}
                onPress={() => {
                  patch({ paymentMethod: 'CHEQUE' });
                  setShowPaymentMethodModal(false);
                }}
              >
                <View style={styles.sheetItemLeft}>
                  <View style={styles.sheetIconTileSmall}>
                    <CreditCard size={18} color="#0D8A58" strokeWidth={2.2} />
                  </View>
                  <View style={styles.sheetItemInfo}>
                    <Text style={styles.sheetItemTitle}>Cheque / DD</Text>
                    <Text style={styles.sheetItemSub}>Bank clearing cheque or demand draft</Text>
                  </View>
                </View>
                {d.paymentMethod === 'CHEQUE' ? (
                  <View style={styles.sheetCheckPill}>
                    <Check size={16} color="#0D8A58" strokeWidth={2.5} />
                  </View>
                ) : null}
              </PressableMotion>
            </ScrollView>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      {/* ========================================================================= */}
      {/* 5. Receiving Cashier Bottom Sheet Modal                                   */}
      {/* ========================================================================= */}
      <Modal
        visible={showCashierModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowCashierModal(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
          style={styles.sheetBackdrop}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setShowCashierModal(false)} />
          <Pressable style={styles.sheetContainer} onPress={(e) => e.stopPropagation()}>
            <View style={styles.sheetHandleWrap}>
              <View style={styles.sheetHandleBar} />
            </View>

            <View style={styles.sheetHeader}>
              <View style={styles.sheetHeaderTitleRow}>
                <View style={styles.sheetHeaderIconTile}>
                  <UserCheck size={18} color="#0D8A58" strokeWidth={2.2} />
                </View>
                <View>
                  <Text style={styles.sheetHeaderTitle}>Select Receiving Staff</Text>
                  <Text style={styles.sheetHeaderSub}>
                    {cashiers.data.filter((c) => c.isActive).length} active counter staff
                  </Text>
                </View>
              </View>
              <Pressable
                style={styles.sheetCloseBtn}
                onPress={() => setShowCashierModal(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <X size={18} color="#64748B" strokeWidth={2.2} />
              </Pressable>
            </View>

            <ScrollView
              style={styles.sheetListScroll}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {cashiers.data
                .filter((c) => c.isActive)
                .map((c) => {
                  const isSelected = c.id === d.cashierId;
                  return (
                    <PressableMotion
                      key={c.id}
                      scaleOnPress={0.98}
                      style={[styles.sheetItemCard, isSelected && styles.sheetItemCardActive]}
                      onPress={() => {
                        patch({ cashierId: c.id });
                        setShowCashierModal(false);
                      }}
                    >
                      <View style={styles.sheetItemLeft}>
                        <View style={styles.sheetItemAvatar}>
                          <Text style={styles.sheetItemAvatarText}>{getInitials(c.user.fullName)}</Text>
                        </View>
                        <View style={styles.sheetItemInfo}>
                          <Text style={styles.sheetItemTitle}>{c.user.fullName}</Text>
                          <Text style={styles.sheetItemSub}>Authorized Plant Staff / Cashier</Text>
                        </View>
                      </View>
                      {isSelected ? (
                        <View style={styles.sheetCheckPill}>
                          <Check size={16} color="#0D8A58" strokeWidth={2.5} />
                        </View>
                      ) : (
                        <ChevronRight size={16} color="#CBD5E1" strokeWidth={2.2} />
                      )}
                    </PressableMotion>
                  );
                })}
            </ScrollView>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      {/* ========================================================================= */}
      {/* 6. Quick Inline Create Customer Modal                                     */}
      {/* ========================================================================= */}
      <Modal
        visible={showAddCustomerModal}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!isCreatingCustomer) setShowAddCustomerModal(false);
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalHeaderRow}>
              <View>
                <Text style={styles.modalTitle}>Add New Customer</Text>
                <Text style={styles.modalSubtitle}>Create buyer profile and select immediately</Text>
              </View>
              <Pressable
                onPress={() => {
                  if (!isCreatingCustomer) setShowAddCustomerModal(false);
                }}
                disabled={isCreatingCustomer}
              >
                <Text style={styles.modalCloseText}>✕</Text>
              </Pressable>
            </View>

            {customerCreateError ? (
              <View style={styles.modalErrorBanner}>
                <Text style={styles.modalErrorText}>{customerCreateError}</Text>
              </View>
            ) : null}

            <View style={styles.modalInputGroup}>
              <Text style={styles.modalFieldLabel}>Customer Name *</Text>
              <TextInput
                style={styles.modalTextInput}
                placeholder="e.g. Ramesh Enterprises"
                placeholderTextColor="#94A3B8"
                value={newCustomerName}
                onChangeText={setNewCustomerName}
                autoFocus
              />
            </View>

            <View style={styles.modalInputGroup}>
              <Text style={styles.modalFieldLabel}>Mobile Number (10 Digits)</Text>
              <TextInput
                style={styles.modalTextInput}
                placeholder="e.g. 9876543210"
                placeholderTextColor="#94A3B8"
                keyboardType="phone-pad"
                maxLength={10}
                value={newCustomerMobile}
                onChangeText={setNewCustomerMobile}
              />
            </View>

            <View style={styles.modalInputGroup}>
              <Text style={styles.modalFieldLabel}>GSTIN (Optional)</Text>
              <TextInput
                style={styles.modalTextInput}
                placeholder="e.g. 27AAAAA0000A1Z5"
                placeholderTextColor="#94A3B8"
                value={newCustomerGstin}
                onChangeText={(v) => setNewCustomerGstin(v.toUpperCase())}
                autoCapitalize="characters"
              />
            </View>

            <View style={styles.modalInputGroup}>
              <Text style={styles.modalFieldLabel}>Address / Area (Optional)</Text>
              <TextInput
                style={styles.modalTextInput}
                placeholder="e.g. Sector 4, Indiranagar"
                placeholderTextColor="#94A3B8"
                value={newCustomerAddress}
                onChangeText={setNewCustomerAddress}
              />
            </View>

            <View style={styles.modalActionsRow}>
              <Pressable
                style={styles.modalCancelBtn}
                onPress={() => setShowAddCustomerModal(false)}
                disabled={isCreatingCustomer}
              >
                <Text style={styles.modalCancelBtnText}>Cancel</Text>
              </Pressable>
              <PressableMotion
                scaleOnPress={0.96}
                style={[
                  styles.modalSaveBtn,
                  isCreatingCustomer && styles.modalSaveBtnBusy,
                ]}
                onPress={() => void handleCreateCustomer()}
                disabled={isCreatingCustomer}
              >
                {isCreatingCustomer ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.modalSaveBtnText}>Save & Select</Text>
                )}
              </PressableMotion>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  safe: {
    backgroundColor: '#C8EAD9',
  },
  content: {
    padding: 0,
    backgroundColor: '#F8FAFC',
    flexGrow: 1,
    gap: 0,
  },
  body: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 48,
    gap: 16,
  },

  // Banner Callouts
  warningCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 10,
  },
  warningIconTile: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  warningText: {
    flex: 1,
    color: '#92400E',
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '600',
  },
  offlineCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 10,
  },
  offlineIconTile: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  offlineText: {
    flex: 1,
    color: '#B91C1C',
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '700',
  },
  messageBox: {
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
  },
  messageError: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  messageSuccess: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  messageInfo: {
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
  },
  messageText: {
    color: '#065F46',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '700',
  },
  messageErrorText: {
    color: '#B91C1C',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '700',
  },
  messageSuccessText: {
    color: '#065F46',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '700',
  },
  messageInfoText: {
    color: '#1D4ED8',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '700',
  },

  // Section Cards
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    gap: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  titleWithBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  badgePill: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  headerActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  addCustomerInlineBtn: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  addCustomerInlineBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0D8A58',
  },
  changeActionText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0D8A58',
  },
  settingsLinkText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0D8A58',
  },
  loadingBox: {
    gap: 8,
  },

  // Dropdown Trigger Cards
  dropdownTriggerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 12,
    gap: 10,
  },
  dropdownTriggerCardActive: {
    borderColor: '#86EFAC',
    backgroundColor: '#F0FDF4',
  },
  dropdownTriggerCardBlue: {
    borderColor: '#93C5FD',
    backgroundColor: '#EFF6FF',
  },
  dropdownTriggerCardAmber: {
    borderColor: '#FDE68A',
    backgroundColor: '#FFFBEB',
  },
  dropdownTriggerCardEmpty: {
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
  },
  dropdownTriggerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
  },
  dropdownIconTile: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropdownIconTileActive: {
    backgroundColor: '#DCFCE7',
  },
  dropdownIconTileGreen: {
    backgroundColor: '#DCFCE7',
  },
  dropdownIconTileBlue: {
    backgroundColor: '#DBEAFE',
  },
  dropdownIconTileAmber: {
    backgroundColor: '#FEF3C7',
  },
  dropdownTextCol: {
    flex: 1,
    gap: 2,
  },
  dropdownTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  dropdownSelectedTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    flexShrink: 1,
  },
  dropdownSelectedSub: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  dropdownPlaceholderTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#64748B',
  },
  dropdownPlaceholderSub: {
    fontSize: 11,
    color: '#94A3B8',
  },
  dropdownChevronPill: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Customer Avatar & GST
  customerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  customerAvatarText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0D8A58',
  },
  gstTag: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  gstTagText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#1D4ED8',
  },

  // Stock & Status Badges
  stockBadgePill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  stockBadgeGreen: {
    backgroundColor: '#DCFCE7',
  },
  stockBadgeZero: {
    backgroundColor: '#FEE2E2',
  },
  stockBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  stockBadgeTextGreen: {
    color: '#047857',
  },
  stockBadgeTextZero: {
    color: '#DC2626',
  },
  statusBadgePill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  statusBadgePaid: {
    backgroundColor: '#DCFCE7',
  },
  statusBadgePartial: {
    backgroundColor: '#DBEAFE',
  },
  statusBadgeDue: {
    backgroundColor: '#FFEDD5',
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#475569',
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

  // Inputs
  inputsGridRow: {
    flexDirection: 'row',
    gap: 10,
  },
  inputCol: {
    flex: 1,
    gap: 4,
  },
  fieldWrap: {
    gap: 4,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  numericInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    height: 46,
    paddingHorizontal: 12,
  },
  currencyPrefixText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#64748B',
    marginRight: 4,
  },
  numericInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    height: '100%',
  },
  numericInputWithPrefix: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    height: '100%',
  },
  unitSuffixBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
  },
  unitSuffixText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 14,
    color: '#0F172A',
  },
  multiline: {
    minHeight: 64,
    textAlignVertical: 'top',
    paddingTop: 10,
  },

  // Calculation Pill
  calculationPill: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  calculationPillText: {
    fontSize: 13,
    color: '#15803D',
    fontWeight: '600',
  },
  calculationPillBold: {
    fontWeight: '900',
    color: '#0D8A58',
  },

  // Financial Metrics Grid
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  metricCard: {
    minWidth: '48%',
    flexGrow: 1,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 10,
    gap: 2,
  },
  metricCardProfit: {
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
  },
  metricCardDanger: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  metricCardLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
    textTransform: 'uppercase',
  },
  metricProfitLabel: {
    color: '#047857',
  },
  metricDangerLabel: {
    color: '#B91C1C',
  },
  metricCardValue: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  metricProfitValue: {
    color: '#047857',
  },
  metricDangerValue: {
    color: '#B91C1C',
  },
  metricCardSub: {
    fontSize: 10,
    color: '#64748B',
  },
  metricProfitSub: {
    color: '#059669',
    fontWeight: '700',
  },
  metricDangerSub: {
    color: '#DC2626',
  },
  metricProfitHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  // Non-GST and Advance Cards
  nonGstPill: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  nonGstPillText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#92400E',
  },
  nonGstPillSmall: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  nonGstPillSmallText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#92400E',
  },
  advanceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 12,
    padding: 12,
    gap: 10,
  },
  advanceInfoLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  advanceIconTile: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  advanceTextCol: {
    flex: 1,
  },
  advanceTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  advanceSub: {
    fontSize: 11,
    color: '#059669',
    fontWeight: '600',
    marginTop: 1,
  },

  // Billing Surface (Dark)
  billingSummarySurface: {
    backgroundColor: '#0F172A',
    borderRadius: 14,
    padding: 14,
    gap: 8,
  },
  billingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  billingLabel: {
    fontSize: 12,
    color: '#94A3B8',
  },
  billingValue: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  billingDivider: {
    height: 1,
    backgroundColor: '#334155',
    marginVertical: 2,
  },
  billingRowGrand: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 2,
  },
  billingGrandLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  billingGrandSub: {
    fontSize: 10,
    color: '#64748B',
  },
  billingGrandValue: {
    fontSize: 17,
    fontWeight: '900',
    color: '#34D399',
  },
  billingRowAdvance: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: '#334155',
  },
  billingAdvanceLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#38BDF8',
  },
  billingAdvanceValue: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#38BDF8',
  },

  // Quick Preset Chips
  quickPresetRow: {
    flexDirection: 'row',
    gap: 8,
  },
  quickPresetBtn: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  quickPresetBtnActive: {
    backgroundColor: '#DCFCE7',
    borderColor: '#86EFAC',
  },
  quickPresetBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  quickPresetBtnTextActive: {
    color: '#0D8A58',
    fontWeight: '800',
  },
  remainingDuePill: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FED7AA',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 4,
  },
  remainingDueLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#C2410C',
  },
  remainingDueVal: {
    fontSize: 14,
    fontWeight: '900',
    color: '#EA580C',
  },

  // Preview & Summary Container
  previewContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    gap: 12,
  },
  previewHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  previewTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  previewTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  previewSubCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 2,
  },
  previewSubCardLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.5,
  },
  previewCustomerName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  previewCustomerPhone: {
    fontSize: 12,
    color: '#475569',
  },
  previewItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  previewItemName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  previewItemQty: {
    fontSize: 11,
    fontWeight: '500',
    color: '#64748B',
  },
  previewItemTotal: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  previewCalculationsBox: {
    backgroundColor: '#F0FDF4',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    gap: 6,
  },
  calcRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  calcLabel: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '500',
  },
  calcValue: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  calcDivider: {
    height: 1,
    backgroundColor: '#DCFCE7',
    marginVertical: 2,
  },
  calcLabelGrand: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  calcValueGrand: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0D8A58',
  },
  calcRowReceived: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: '#DCFCE7',
  },
  calcLabelReceived: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  calcSubReceived: {
    fontSize: 10,
    color: '#64748B',
  },
  calcValueReceived: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#059669',
  },
  calcDividerBold: {
    height: 1.5,
    backgroundColor: '#86EFAC',
    marginVertical: 2,
  },
  calcRowDue: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  calcLabelDue: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  calcSubDue: {
    fontSize: 10,
    color: '#64748B',
  },
  calcValueDue: {
    fontSize: 16,
    fontWeight: '900',
  },
  previewMarginBox: {
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    gap: 2,
  },
  previewMarginProfit: {
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
  },
  previewMarginLoss: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  previewMarginHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  previewMarginTitle: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  previewMarginTitleProfit: {
    color: '#047857',
  },
  previewMarginTitleLoss: {
    color: '#DC2626',
  },
  previewMarginSub: {
    fontSize: 10.5,
    color: '#64748B',
  },

  // Submit Button
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0D8A58',
    borderRadius: 14,
    paddingVertical: 14,
    gap: 8,
    shadowColor: '#0D8A58',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  submitButtonBusy: {
    opacity: 0.75,
  },
  submitButtonText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
  },

  // Bottom Sheet Modal Styles
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '82%',
    paddingBottom: 28,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 20,
  },
  sheetHandleWrap: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  sheetHandleBar: {
    width: 38,
    height: 4.5,
    borderRadius: 2.5,
    backgroundColor: '#CBD5E1',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  sheetHeaderTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  sheetHeaderIconTile: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetHeaderTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  sheetHeaderSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 1,
  },
  sheetHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sheetAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0D8A58',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 4,
  },
  sheetAddBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  sheetCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 8,
    height: 42,
    gap: 8,
  },
  sheetSearchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0F172A',
    height: '100%',
  },
  sheetClearBtn: {
    padding: 4,
  },
  sheetListScroll: {
    paddingHorizontal: 16,
    paddingTop: 6,
    maxHeight: 380,
  },
  sheetItemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
    gap: 10,
  },
  sheetItemCardActive: {
    backgroundColor: '#F0FDF4',
    borderColor: '#86EFAC',
    borderWidth: 1.5,
  },
  sheetItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 10,
  },
  sheetItemAvatar: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#E0E7FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetItemAvatarText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#4338CA',
  },
  sheetItemInfo: {
    flex: 1,
    gap: 2,
  },
  sheetItemTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  sheetItemTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    flexShrink: 1,
  },
  sheetItemTitleActive: {
    color: '#047857',
    fontWeight: '800',
  },
  sheetItemSub: {
    fontSize: 12,
    color: '#64748B',
  },
  sheetCheckPill: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetIconTileSmall: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetIconTileSmallActive: {
    backgroundColor: '#DCFCE7',
  },
  sheetIconTileGreen: {
    backgroundColor: '#DCFCE7',
  },
  sheetIconTileBlue: {
    backgroundColor: '#DBEAFE',
  },
  sheetIconTileAmber: {
    backgroundColor: '#FEF3C7',
  },
  sheetEmptyState: {
    alignItems: 'center',
    paddingVertical: 28,
    paddingHorizontal: 16,
    gap: 8,
  },
  sheetEmptyStateTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#475569',
    textAlign: 'center',
  },
  sheetEmptyStateSub: {
    fontSize: 12,
    color: '#94A3B8',
    textAlign: 'center',
  },
  sheetEmptyAddBtn: {
    marginTop: 8,
    backgroundColor: '#0D8A58',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  sheetEmptyAddBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  // Add Customer Modal
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    gap: 14,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 8,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    paddingBottom: 10,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  modalCloseText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#94A3B8',
    padding: 4,
  },
  modalErrorBanner: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 8,
    padding: 8,
  },
  modalErrorText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#B91C1C',
    textAlign: 'center',
  },
  modalInputGroup: {
    gap: 4,
  },
  modalFieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  modalTextInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    color: '#0F172A',
  },
  modalActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  modalCancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
  },
  modalCancelBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#475569',
  },
  modalSaveBtn: {
    flex: 2,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#0D8A58',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSaveBtnBusy: {
    backgroundColor: '#059669',
    opacity: 0.8,
  },
  modalSaveBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
