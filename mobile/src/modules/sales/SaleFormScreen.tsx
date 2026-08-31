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
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Banknote,
  Building2,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  CreditCard,
  FileText,
  Layers,
  Package,
  Plus,
  QrCode,
  Search,
  UserCheck,
  Users,
  X,
} from 'lucide-react-native';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { MotionView, PressableMotion } from '@/design-system/motion/BrickMotion';
import {
  IconClock,
  IconReceipt,
  IconShieldCheck,
  SalesHeaderIllustration,
} from '@/design-system/components/BrickIcons';
import { useAppStore } from '@/core/state/app-store';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { readLatestDraft, saveDraft, deleteDraft } from '@/core/storage/drafts';
import { useDurableOptions } from '@/core/storage/use-durable-options';
import { enqueueOutbox } from '@/core/sync/outbox';
import { formatCurrencyINR, formatNumber } from '@/core/i18n';
import { managementApi, type MasterRow } from '@/modules/management/api';
import { customersApi } from '@/modules/customers/api';
import {
  salesApi,
  type CashierOption,
  type CustomerOption,
  type InvoiceType,
  type PaymentMethod,
  type SalePayload,
} from './api';
import {
  itemRate,
  itemTotal,
  saleSubtotal,
  validSaleItems,
  type SaleDraftItem,
} from './model';

type Draft = {
  customerId: string;
  items: SaleDraftItem[];
  transport: string;
  invoiceType: InvoiceType;
  received: string;
  paymentMethod: PaymentMethod;
  cashierId: string;
  useAdvance: boolean;
  notes: string;
  transportNotes: string;
};

const newItem = (): SaleDraftItem => ({
  id: Crypto.randomUUID(),
  brickSizeId: '',
  quantity: '',
  pricingMode: 'RATE_BASED',
  rate: '',
  agreedTotal: '',
});

export function SaleFormScreen() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const plant = useAppStore((s) => s.activePlantId);
  const user = useAuthAccessStore((s) => s.user);
  const access = useAuthAccessStore((s) => s.mode);
  const locale = useAppStore((s) => s.locale) ?? 'en-IN';

  const customers = useDurableOptions<CustomerOption[]>({
    namespace: 'sales:customers',
    queryKey: ['sales', 'customers'],
    queryFn: salesApi.customers,
    empty: [],
  });

  const bricks = useDurableOptions<MasterRow[]>({
    namespace: 'sales:bricks',
    queryKey: ['masters', 'bricks'],
    queryFn: managementApi.bricks,
    empty: [],
  });

  const cashiers = useDurableOptions<CashierOption[]>({
    namespace: 'sales:cashiers',
    queryKey: ['sales', 'cashiers', plant],
    queryFn: () => salesApi.cashiers(plant ?? undefined),
    empty: [],
    plantScoped: true,
  });

  const stockQuery = useQuery({
    queryKey: ['finished-stock', plant, bricks.data.map((b) => b.id).join(',')],
    queryFn: () => salesApi.finishedStockAvailability(plant!, bricks.data.map((b) => b.id)),
    enabled: Boolean(plant && bricks.data.length > 0 && access !== 'OFFLINE_LAST_VERIFIED'),
    staleTime: 5_000,
  });

  const stockMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of stockQuery.data ?? []) {
      map.set(row.brickSizeId, Number(row.availableQuantity ?? 0));
    }
    return map;
  }, [stockQuery.data]);

  const [draftId, setDraftId] = useState<string | null>(null);
  const [d, setD] = useState<Draft>({
    customerId: '',
    items: [newItem()],
    transport: '0',
    invoiceType: 'NON_GST',
    received: '0',
    paymentMethod: 'CASH',
    cashierId: '',
    useAdvance: true,
    notes: '',
    transportNotes: '',
  });

  // Dropdown Bottom Sheet Modals
  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');
  const [activeBrickModalItemId, setActiveBrickModalItemId] = useState<string | null>(null);
  const [brickSearch, setBrickSearch] = useState('');
  const [showPaymentStatusModal, setShowPaymentStatusModal] = useState(false);
  const [showPaymentMethodModal, setShowPaymentMethodModal] = useState(false);
  const [showCashierModal, setShowCashierModal] = useState(false);

  const [msg, setMsg] = useState<{ text: string; type: 'info' | 'error' | 'success' } | null>(null);
  const [busy, setBusy] = useState(false);

  // Quick Customer Creation Modal State
  const [showAddCustomerModal, setShowAddCustomerModal] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerMobile, setNewCustomerMobile] = useState('');
  const [newCustomerGstin, setNewCustomerGstin] = useState('');
  const [newCustomerAddress, setNewCustomerAddress] = useState('');
  const [isCreatingCustomer, setIsCreatingCustomer] = useState(false);
  const [customerCreateError, setCustomerCreateError] = useState<string | null>(null);

  const summary = useQuery({
    queryKey: ['customer-summary', d.customerId],
    queryFn: () => salesApi.customerSummary(d.customerId),
    enabled: Boolean(d.customerId),
  });

  const patch = (x: Partial<Draft>) => setD((v) => ({ ...v, ...x }));

  const setItem = (id: string, x: Partial<SaleDraftItem>) => {
    patch({
      items: d.items.map((i) => (i.id === id ? { ...i, ...x } : i)),
    });
  };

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

  const filteredBricks = useMemo(() => {
    if (!brickSearch.trim()) return bricks.data;
    const q = brickSearch.trim().toLowerCase();
    return bricks.data.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        (b.code && b.code.toLowerCase().includes(q)) ||
        (b.sizeLabel && b.sizeLabel.toLowerCase().includes(q))
    );
  }, [bricks.data, brickSearch]);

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
      setMsg({ text: `Customer "${created.name}" created and selected!`, type: 'success' });
    } catch (err: any) {
      setCustomerCreateError(err?.userMessage ?? err?.message ?? 'Failed to create customer');
    } finally {
      setIsCreatingCustomer(false);
    }
  };

  // Load existing draft
  useEffect(() => {
    if (user) {
      void readLatestDraft<Draft>(user.tenantId, user.id, 'SALE_DRAFT').then((r) => {
        if (r) {
          setDraftId(r.id);
          setD(r.payload);
        }
      });
    }
  }, [user]);

  // Auto-save draft
  useEffect(() => {
    if (
      !user ||
      !plant ||
      (!d.customerId && !d.items.some((i) => i.brickSizeId || i.quantity))
    ) {
      return;
    }
    const tm = setTimeout(() => {
      void saveDraft({
        id: draftId ?? undefined,
        tenantId: user.tenantId,
        userId: user.id,
        plantId: plant,
        type: 'SALE_DRAFT',
        payload: d,
      }).then(setDraftId);
    }, 600);
    return () => clearTimeout(tm);
  }, [d, user, plant, draftId]);

  const subtotal = useMemo(() => saleSubtotal(d.items), [d.items]);
  const transportCharge = Number(d.transport || 0);
  const grandTotal = subtotal + transportCharge;
  const availableAdvance = Number(summary.data?.availableAdvance ?? 0);
  const advanceToApply = d.useAdvance ? Math.min(availableAdvance, grandTotal) : 0;
  const afterAdvance = Math.max(0, grandTotal - advanceToApply);
  const receivedAmount = Number(d.received || 0);
  const dueAmount = Math.max(0, afterAdvance - receivedAmount);

  const validItems = useMemo(
    () => d.items.filter((i) => Boolean(i.brickSizeId && Number(i.quantity) > 0)),
    [d.items]
  );

  const repeat = async () => {
    if (!user) return;
    try {
      const r = await readLatestDraft<Draft>(user.tenantId, user.id, 'SALE_LAST');
      if (r) {
        setD(r.payload);
        setMsg({ text: t('sales.lastLoaded', { defaultValue: 'Loaded values from last sale.' }), type: 'info' });
      } else {
        setMsg({ text: 'No previous sale values found.', type: 'info' });
      }
    } catch {
      // Ignored
    }
  };

  const submit = async () => {
    if (!user || !plant) {
      setMsg({ text: 'User or active plant not initialized.', type: 'error' });
      return;
    }
    if (!d.customerId) {
      setMsg({ text: 'Please select a customer to proceed.', type: 'error' });
      return;
    }
    if (!validSaleItems(d.items)) {
      setMsg({
        text: 'Please select brick size, quantity (> 0), and valid rate for all items.',
        type: 'error',
      });
      return;
    }
    if (receivedAmount < 0 || receivedAmount > grandTotal) {
      setMsg({
        text: 'Received amount cannot exceed grand total or be negative.',
        type: 'error',
      });
      return;
    }
    if (receivedAmount > 0 && !d.cashierId) {
      setMsg({
        text: 'Please assign a cashier/collector for collected payment.',
        type: 'error',
      });
      return;
    }

    if (access !== 'OFFLINE_LAST_VERIFIED') {
      for (const item of d.items) {
        if (item.brickSizeId && stockMap.has(item.brickSizeId)) {
          const avail = stockMap.get(item.brickSizeId) ?? 0;
          const requested = Number(item.quantity || 0);
          if (requested > avail) {
            const brickName = bricks.data.find((b) => b.id === item.brickSizeId)?.name || 'selected brick';
            setMsg({
              text: `Insufficient finished stock for ${brickName}. Available in plant: ${formatNumber(avail, locale)} units.`,
              type: 'error',
            });
            return;
          }
        }
      }
    }

    const key = Crypto.randomUUID();
    const payload: SalePayload = {
      plantId: plant,
      customerId: d.customerId,
      salesDate: new Date().toISOString(),
      idempotencyKey: key,
      invoiceType: d.invoiceType,
      receivedAmount: receivedAmount,
      transportCharge: transportCharge,
      useAdvance: d.useAdvance,
      items: d.items.map((i) => ({
        brickSizeId: i.brickSizeId,
        quantity: Number(i.quantity),
        rate: itemRate(i),
      })),
      ...(receivedAmount > 0
        ? {
            paymentMethod: d.paymentMethod,
            cashierId: d.cashierId,
          }
        : {}),
      ...(d.notes.trim() ? { notes: d.notes.trim() } : {}),
      ...(d.transportNotes.trim() ? { transportNotes: d.transportNotes.trim() } : {}),
    };

    setBusy(true);
    setMsg(null);

    try {
      if (access === 'OFFLINE_LAST_VERIFIED') {
        await enqueueOutbox({
          clientMutationId: key,
          operation: 'SALE_CREATE',
          tenantId: user.tenantId,
          userId: user.id,
          plantId: plant,
          payload,
          aggregateKey: `sale:${plant}`,
        });
        setMsg({
          text: t('sales.pendingInvoice', { defaultValue: 'Sale queued offline. Will sync automatically.' }),
          type: 'success',
        });
      } else {
        await salesApi.create(payload);
        await qc.invalidateQueries({ queryKey: ['sales'] });
        await qc.invalidateQueries({ queryKey: ['dashboard'] });
        setMsg({
          text: t('sync.savedToBrickOps', { defaultValue: 'Sale created & invoice generated successfully!' }),
          type: 'success',
        });
      }

      if (draftId) await deleteDraft(draftId);
      await saveDraft({
        tenantId: user.tenantId,
        userId: user.id,
        plantId: plant,
        type: 'SALE_LAST',
        payload: {
          ...d,
          items: d.items.map((i) => ({
            ...i,
            quantity: '',
            agreedTotal: '',
            rate: i.rate,
          })),
          received: '0',
          notes: '',
          transportNotes: '',
        },
      });

      // Reset form after short delay and navigate back to sales hub
      setTimeout(() => {
        setD({
          customerId: '',
          items: [newItem()],
          transport: '0',
          invoiceType: 'NON_GST',
          received: '0',
          paymentMethod: 'CASH',
          cashierId: '',
          useAdvance: true,
          notes: '',
          transportNotes: '',
        });
        setDraftId(null);
        router.back();
      }, 900);
    } catch (err: any) {
      setMsg({
        text: err?.userMessage ?? err?.message ?? t('sales.saveFailed', { defaultValue: 'Failed to create sale. Please try again.' }),
        type: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen style={styles.screenSafeArea} contentStyle={styles.screenContent} scroll={true}>
      {/* Curved Mint Header with Back Navigation & Illustration */}
      <BrickScreenHeader
        title={t('sales.newSale', { defaultValue: 'New sale' })}
        subtitle="Create invoice, deduct inventory & collect payment"
        illustration={<SalesHeaderIllustration width={108} height={96} />}
        showBack={true}
        onBack={() => router.back()}
        delay={0}
      />

      {/* Main Form Body */}
      <View style={styles.bodyContainer}>
        {/* Quick Repeat Last Sale Card */}
        <MotionView delay={20} duration={240} translateY={6}>
          <PressableMotion
            scaleOnPress={0.98}
            style={styles.repeatCard}
            onPress={() => void repeat()}
          >
            <View style={styles.repeatIconWrapper}>
              <IconClock size={18} color="#0D8A58" />
            </View>
            <View style={styles.repeatContent}>
              <Text style={styles.repeatTitle}>
                {t('sales.useLast', { defaultValue: 'Use previous sale values' })}
              </Text>
              <Text style={styles.repeatSubtitle}>
                Auto-fill regular brick sizes, pricing & customer settings
              </Text>
            </View>
          </PressableMotion>
        </MotionView>

        {/* 1. Customer Selection Section */}
        <MotionView delay={40} duration={260} translateY={8}>
          <View style={styles.cardSection}>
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
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <Text style={styles.changeActionText}>Change</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>

            {/* Customer Dropdown Trigger */}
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
                <ChevronDown size={15} color="#64748B" strokeWidth={2.2} />
              </View>
            </PressableMotion>
          </View>
        </MotionView>

        {/* 2. Brick Items Section */}
        <MotionView delay={60} duration={280} translateY={10}>
          <View style={styles.cardSection}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>2. Brick Items & Quantities</Text>
              <Text style={styles.itemsCountBadge}>
                {d.items.length} {d.items.length === 1 ? 'item' : 'items'}
              </Text>
            </View>

            {d.items.map((item, index) => {
              const rowRate = itemRate(item);
              const rowTotal = itemTotal(item);
              const isRateMode = item.pricingMode === 'RATE_BASED';
              const selectedBrickObj = bricks.data.find((b) => b.id === item.brickSizeId);
              const brickStock = selectedBrickObj ? stockMap.get(selectedBrickObj.id) : undefined;

              return (
                <View key={item.id} style={styles.itemCard}>
                  {/* Item Top Row */}
                  <View style={styles.itemCardHeader}>
                    <View style={styles.itemBadgeRow}>
                      <View style={styles.itemIndexPill}>
                        <Text style={styles.itemIndexPillText}>#{index + 1}</Text>
                      </View>
                      <Text style={styles.itemCardTitle}>
                        {selectedBrickObj?.name || 'Select Brick'}
                      </Text>
                    </View>
                    {d.items.length > 1 ? (
                      <Pressable
                        style={styles.deleteItemBtn}
                        onPress={() =>
                          patch({ items: d.items.filter((i) => i.id !== item.id) })
                        }
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      >
                        <Text style={styles.deleteItemBtnText}>Remove</Text>
                      </Pressable>
                    ) : null}
                  </View>

                  {/* Brick Size Dropdown Trigger Card */}
                  <Text style={styles.fieldLabel}>Brick Size / Product *</Text>
                  <PressableMotion
                    scaleOnPress={0.98}
                    style={[
                      styles.dropdownTriggerCard,
                      item.brickSizeId ? styles.dropdownTriggerCardActive : styles.dropdownTriggerCardEmpty,
                    ]}
                    onPress={() => {
                      setBrickSearch('');
                      setActiveBrickModalItemId(item.id);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Select brick size dropdown"
                  >
                    <View style={styles.dropdownTriggerLeft}>
                      <View
                        style={[
                          styles.dropdownIconTile,
                          item.brickSizeId && styles.dropdownIconTileActive,
                        ]}
                      >
                        <Package
                          size={18}
                          color={item.brickSizeId ? '#047857' : '#64748B'}
                          strokeWidth={2.2}
                        />
                      </View>
                      <View style={styles.dropdownTextCol}>
                        {selectedBrickObj ? (
                          <>
                            <View style={styles.dropdownTitleRow}>
                              <Text style={styles.dropdownSelectedTitle} numberOfLines={1}>
                                {selectedBrickObj.name}
                              </Text>
                              {brickStock !== undefined ? (
                                <View
                                  style={[
                                    styles.stockBadgePill,
                                    brickStock > 0 ? styles.stockBadgeGreen : styles.stockBadgeZero,
                                  ]}
                                >
                                  <Text
                                    style={[
                                      styles.stockBadgeText,
                                      brickStock > 0 ? styles.stockBadgeTextGreen : styles.stockBadgeTextZero,
                                    ]}
                                  >
                                    {brickStock > 0
                                      ? `${formatNumber(brickStock, locale)} in stock`
                                      : 'Out of stock'}
                                  </Text>
                                </View>
                              ) : null}
                            </View>
                            <Text style={styles.dropdownSelectedSub} numberOfLines={1}>
                              {selectedBrickObj.sizeLabel ? `Size: ${selectedBrickObj.sizeLabel} • ` : ''}Manufactured Brick Product
                            </Text>
                          </>
                        ) : (
                          <>
                            <Text style={styles.dropdownPlaceholderTitle}>
                              Select brick size / product *
                            </Text>
                            <Text style={styles.dropdownPlaceholderSub}>
                              Tap to choose manufactured size
                            </Text>
                          </>
                        )}
                      </View>
                    </View>

                    <View style={styles.dropdownChevronPill}>
                      <ChevronDown size={15} color="#64748B" strokeWidth={2.2} />
                    </View>
                  </PressableMotion>

                  {/* Quantity Input */}
                  <View style={styles.inputGroup}>
                    <Text style={styles.fieldLabel}>
                      {t('inventory.quantity', { defaultValue: 'Quantity' })}
                    </Text>
                    <View style={styles.inputWithSuffix}>
                      <TextInput
                        style={styles.numericTextInput}
                        value={item.quantity}
                        onChangeText={(v) => setItem(item.id, { quantity: v })}
                        keyboardType="decimal-pad"
                        placeholder="e.g. 5000"
                        placeholderTextColor="#94A3B8"
                      />
                      <View style={styles.inputSuffixBadge}>
                        <Text style={styles.inputSuffixText}>Units</Text>
                      </View>
                    </View>
                  </View>

                  {/* Pricing Mode Toggle */}
                  <View style={styles.pricingModeContainer}>
                    <Text style={styles.fieldLabel}>Pricing Mode</Text>
                    <View style={styles.toggleButtonGroup}>
                      <Pressable
                        style={[
                          styles.toggleBtn,
                          isRateMode && styles.toggleBtnActive,
                        ]}
                        onPress={() =>
                          setItem(item.id, { pricingMode: 'RATE_BASED' })
                        }
                      >
                        <Text
                          style={[
                            styles.toggleBtnText,
                            isRateMode && styles.toggleBtnTextActive,
                          ]}
                        >
                          Rate / Unit (₹)
                        </Text>
                      </Pressable>
                      <Pressable
                        style={[
                          styles.toggleBtn,
                          !isRateMode && styles.toggleBtnActive,
                        ]}
                        onPress={() =>
                          setItem(item.id, { pricingMode: 'TOTAL_BASED' })
                        }
                      >
                        <Text
                          style={[
                            styles.toggleBtnText,
                            !isRateMode && styles.toggleBtnTextActive,
                          ]}
                        >
                          Agreed Total (₹)
                        </Text>
                      </Pressable>
                    </View>
                  </View>

                  {/* Rate or Agreed Total Input */}
                  {isRateMode ? (
                    <View style={styles.inputGroup}>
                      <Text style={styles.fieldLabel}>Rate (₹ per brick)</Text>
                      <View style={styles.inputWithPrefix}>
                        <Text style={styles.currencyPrefix}>₹</Text>
                        <TextInput
                          style={styles.prefixedTextInput}
                          value={item.rate}
                          onChangeText={(v) => setItem(item.id, { rate: v })}
                          keyboardType="decimal-pad"
                          placeholder="e.g. 7.50"
                          placeholderTextColor="#94A3B8"
                        />
                      </View>
                    </View>
                  ) : (
                    <View style={styles.inputGroup}>
                      <Text style={styles.fieldLabel}>Agreed Total (₹ for all units)</Text>
                      <View style={styles.inputWithPrefix}>
                        <Text style={styles.currencyPrefix}>₹</Text>
                        <TextInput
                          style={styles.prefixedTextInput}
                          value={item.agreedTotal}
                          onChangeText={(v) => setItem(item.id, { agreedTotal: v })}
                          keyboardType="decimal-pad"
                          placeholder="e.g. 35000"
                          placeholderTextColor="#94A3B8"
                        />
                      </View>
                    </View>
                  )}

                  {/* Calculated Row Summary */}
                  {Number(item.quantity) > 0 && Number.isFinite(rowRate) && rowRate > 0 ? (
                    <View style={styles.rowCalculationBadge}>
                      <Text style={styles.rowCalculationText}>
                        {formatNumber(Number(item.quantity), locale)} units ×{' '}
                        {formatCurrencyINR(rowRate, locale)} ={' '}
                        <Text style={styles.rowCalculationBold}>
                          {formatCurrencyINR(rowTotal, locale)}
                        </Text>
                      </Text>
                    </View>
                  ) : null}
                </View>
              );
            })}

            {/* Add Another Item Button */}
            <PressableMotion
              scaleOnPress={0.98}
              style={styles.addItemBtn}
              onPress={() => patch({ items: [...d.items, newItem()] })}
            >
              <Text style={styles.addItemBtnText}>+ Add another brick item</Text>
            </PressableMotion>
          </View>
        </MotionView>

        {/* 3. Logistics & Transport Section */}
        <MotionView delay={80} duration={300} translateY={12}>
          <View style={styles.cardSection}>
            <Text style={styles.sectionTitle}>3. Logistics & Transport</Text>
            <View style={styles.inputGroup}>
              <Text style={styles.fieldLabel}>
                {t('sales.transportCharge', { defaultValue: 'Transport / delivery charge (₹)' })}
              </Text>
              <View style={styles.inputWithPrefix}>
                <Text style={styles.currencyPrefix}>₹</Text>
                <TextInput
                  style={styles.prefixedTextInput}
                  value={d.transport}
                  onChangeText={(v) => patch({ transport: v })}
                  keyboardType="decimal-pad"
                  placeholder="0"
                  placeholderTextColor="#94A3B8"
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.fieldLabel}>Transport / Vehicle Notes</Text>
              <TextInput
                style={styles.plainTextInput}
                value={d.transportNotes}
                onChangeText={(v) => patch({ transportNotes: v })}
                placeholder="e.g. Truck MH 12 AB 1234, Driver Rajesh"
                placeholderTextColor="#94A3B8"
              />
            </View>
          </View>
        </MotionView>

        {/* 4. Invoice & Billing Type Section */}
        <MotionView delay={100} duration={320} translateY={14}>
          <View style={styles.cardSection}>
            <Text style={styles.sectionTitle}>4. Billing & Advance Settlement</Text>
            
            {/* Invoice Type Pills */}
            <Text style={styles.fieldLabel}>Invoice Type</Text>
            <View style={styles.toggleButtonGroup}>
              <Pressable
                style={[
                  styles.toggleBtn,
                  d.invoiceType === 'NON_GST' && styles.toggleBtnActive,
                ]}
                onPress={() => patch({ invoiceType: 'NON_GST' })}
              >
                <Text
                  style={[
                    styles.toggleBtnText,
                    d.invoiceType === 'NON_GST' && styles.toggleBtnTextActive,
                  ]}
                >
                  NON-GST (Standard)
                </Text>
              </Pressable>
              <Pressable
                style={[
                  styles.toggleBtn,
                  d.invoiceType === 'GST' && styles.toggleBtnActive,
                ]}
                onPress={() => patch({ invoiceType: 'GST' })}
              >
                <Text
                  style={[
                    styles.toggleBtnText,
                    d.invoiceType === 'GST' && styles.toggleBtnTextActive,
                  ]}
                >
                  GST (Tax Invoice)
                </Text>
              </Pressable>
            </View>

            {/* Advance Settlement Toggle Card */}
            <Pressable
              style={[
                styles.advanceToggleCard,
                d.useAdvance && styles.advanceToggleCardActive,
              ]}
              onPress={() => patch({ useAdvance: !d.useAdvance })}
            >
              <View style={styles.advanceToggleIcon}>
                <IconShieldCheck size={20} color={d.useAdvance ? '#0D8A58' : '#64748B'} />
              </View>
              <View style={styles.advanceToggleContent}>
                <Text style={styles.advanceToggleTitle}>
                  Auto-settle from customer advance
                </Text>
                <Text style={styles.advanceToggleDesc}>
                  Deduct from customer&apos;s prepaid wallet balance if available
                </Text>
              </View>
              <View
                style={[
                  styles.toggleSwitch,
                  d.useAdvance && styles.toggleSwitchOn,
                ]}
              >
                <View
                  style={[
                    styles.toggleKnob,
                    d.useAdvance && styles.toggleKnobOn,
                  ]}
                />
              </View>
            </Pressable>
          </View>
        </MotionView>

        {/* Live Order Summary Banner */}
        <MotionView delay={120} duration={340} translateY={16}>
          <View style={styles.orderSummaryCard}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Material Subtotal</Text>
              <Text style={styles.summaryValue}>
                {formatCurrencyINR(subtotal, locale)}
              </Text>
            </View>
            {transportCharge > 0 ? (
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Transport Charge</Text>
                <Text style={styles.summaryValue}>
                  +{formatCurrencyINR(transportCharge, locale)}
                </Text>
              </View>
            ) : null}
            <View style={styles.summaryDivider} />
            <View style={styles.grandTotalRow}>
              <View>
                <Text style={styles.grandTotalLabel}>Grand Total</Text>
                <Text style={styles.grandTotalNote}>Total payable billing value</Text>
              </View>
              <Text style={styles.grandTotalValue}>
                {formatCurrencyINR(grandTotal, locale)}
              </Text>
            </View>
          </View>
        </MotionView>

        {/* 5. Payment Collection Section */}
        <MotionView delay={140} duration={360} translateY={18}>
          <View style={styles.cardSection}>
            <Text style={styles.sectionTitle}>5. Payment Collection</Text>

            {/* Payment Collection Option Dropdown */}
            <Text style={styles.fieldLabel}>Payment Collection Option *</Text>
            <PressableMotion
              scaleOnPress={0.98}
              style={[styles.dropdownTriggerCard, styles.dropdownTriggerCardActive]}
              onPress={() => setShowPaymentStatusModal(true)}
              accessibilityRole="button"
            >
              <View style={styles.dropdownTriggerLeft}>
                <View
                  style={[
                    styles.dropdownIconTile,
                    receivedAmount === grandTotal && grandTotal > 0
                      ? styles.dropdownIconTileGreen
                      : receivedAmount > 0
                      ? styles.dropdownIconTileBlue
                      : styles.dropdownIconTileAmber,
                  ]}
                >
                  {receivedAmount === grandTotal && grandTotal > 0 ? (
                    <Check size={18} color="#047857" strokeWidth={3} />
                  ) : receivedAmount > 0 ? (
                    <Clock size={18} color="#1D4ED8" strokeWidth={2.5} />
                  ) : (
                    <Clock size={18} color="#C2410C" strokeWidth={2.5} />
                  )}
                </View>
                <View style={styles.dropdownTextCol}>
                  <View style={styles.dropdownTitleRow}>
                    <Text style={styles.dropdownSelectedTitle}>
                      {receivedAmount === grandTotal && grandTotal > 0
                        ? 'Full Paid (100% Settle)'
                        : receivedAmount === Math.round(grandTotal / 2) && grandTotal > 0
                        ? '50% Advance Payment'
                        : receivedAmount === 0
                        ? 'Full Due (₹0 Paid)'
                        : `Custom Paid (${formatCurrencyINR(receivedAmount, locale)})`}
                    </Text>
                    <View
                      style={[
                        styles.statusBadgePill,
                        receivedAmount === grandTotal && grandTotal > 0
                          ? styles.statusBadgePaid
                          : receivedAmount > 0
                          ? styles.statusBadgePartial
                          : styles.statusBadgeDue,
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusBadgeText,
                          receivedAmount === grandTotal && grandTotal > 0
                            ? styles.statusBadgeTextPaid
                            : receivedAmount > 0
                            ? styles.statusBadgeTextPartial
                            : styles.statusBadgeTextDue,
                        ]}
                      >
                        {receivedAmount === grandTotal && grandTotal > 0
                          ? 'PAID'
                          : receivedAmount > 0
                          ? 'PARTIAL'
                          : 'DUE'}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.dropdownSelectedSub}>
                    {receivedAmount === grandTotal && grandTotal > 0
                      ? `Collected: ${formatCurrencyINR(grandTotal, locale)} • Due: ₹0.00`
                      : receivedAmount > 0
                      ? `Collected: ${formatCurrencyINR(receivedAmount, locale)} • Due: ${formatCurrencyINR(dueAmount, locale)}`
                      : `Collected: ₹0.00 • Full ${formatCurrencyINR(dueAmount, locale)} pending due`}
                  </Text>
                </View>
              </View>

              <View style={styles.dropdownChevronPill}>
                <ChevronDown size={15} color="#64748B" strokeWidth={2.2} />
              </View>
            </PressableMotion>



            {/* Received Amount Input */}
            <View style={styles.inputGroup}>
              <Text style={styles.fieldLabel}>
                {t('sales.received', { defaultValue: 'Received amount (₹)' })}
              </Text>
              <View style={styles.inputWithPrefix}>
                <Text style={styles.currencyPrefix}>₹</Text>
                <TextInput
                  style={styles.prefixedTextInput}
                  value={d.received}
                  onChangeText={(v) => patch({ received: v })}
                  keyboardType="decimal-pad"
                  placeholder="0"
                  placeholderTextColor="#94A3B8"
                />
              </View>
            </View>

            {/* Due Balance Card */}
            <View style={styles.dueCard}>
              <Text style={styles.dueLabel}>Remaining Balance Due:</Text>
              <Text
                style={[
                  styles.dueAmount,
                  dueAmount > 0 ? styles.dueColorAmber : styles.dueColorGreen,
                ]}
              >
                {dueAmount > 0
                  ? formatCurrencyINR(dueAmount, locale)
                  : 'Fully Settle (₹0.00)'}
              </Text>
            </View>

            {/* Conditional Payment Method & Cashier Dropdowns when Received > 0 */}
            {receivedAmount > 0 ? (
              <View style={styles.paymentMethodBlock}>
                {/* Payment Method Dropdown Trigger */}
                <View style={styles.inputGroup}>
                  <Text style={styles.fieldLabel}>
                    {t('inventory.paymentMethod', { defaultValue: 'Payment Method' })} *
                  </Text>
                  <PressableMotion
                    scaleOnPress={0.98}
                    style={[styles.dropdownTriggerCard, styles.dropdownTriggerCardActive]}
                    onPress={() => setShowPaymentMethodModal(true)}
                    accessibilityRole="button"
                  >
                    <View style={styles.dropdownTriggerLeft}>
                      <View style={[styles.dropdownIconTile, styles.dropdownIconTileGreen]}>
                        {d.paymentMethod === 'UPI' ? (
                          <QrCode size={18} color="#047857" strokeWidth={2.2} />
                        ) : d.paymentMethod === 'BANK_TRANSFER' ? (
                          <Building2 size={18} color="#047857" strokeWidth={2.2} />
                        ) : d.paymentMethod === 'CHEQUE' ? (
                          <CreditCard size={18} color="#047857" strokeWidth={2.2} />
                        ) : (
                          <Banknote size={18} color="#047857" strokeWidth={2.2} />
                        )}
                      </View>
                      <View style={styles.dropdownTextCol}>
                        <Text style={styles.dropdownSelectedTitle}>
                          {d.paymentMethod === 'UPI'
                            ? 'UPI / QR Payment'
                            : d.paymentMethod === 'BANK_TRANSFER'
                            ? 'Bank Transfer (NEFT/RTGS/IMPS)'
                            : d.paymentMethod === 'CHEQUE'
                            ? 'Cheque'
                            : 'Cash'}
                        </Text>
                        <Text style={styles.dropdownSelectedSub}>
                          {d.paymentMethod === 'UPI'
                            ? 'GPay, PhonePe, Paytm, BHIM instant transfer'
                            : d.paymentMethod === 'BANK_TRANSFER'
                            ? 'Direct plant bank account transfer'
                            : d.paymentMethod === 'CHEQUE'
                            ? 'Bank clearing cheque / DD'
                            : 'Physical cash received at counter / site'}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.dropdownChevronPill}>
                      <ChevronDown size={15} color="#64748B" strokeWidth={2.2} />
                    </View>
                  </PressableMotion>
                </View>

                {/* Cashier / Collector Dropdown Trigger */}
                <View style={styles.inputGroup}>
                  <Text style={styles.fieldLabel}>
                    {t('inventory.cashier', { defaultValue: 'Receiving Cashier / Staff' })}
                  </Text>
                  <PressableMotion
                    scaleOnPress={0.98}
                    style={[
                      styles.dropdownTriggerCard,
                      selectedCashier ? styles.dropdownTriggerCardActive : styles.dropdownTriggerCardEmpty,
                    ]}
                    onPress={() => setShowCashierModal(true)}
                    accessibilityRole="button"
                  >
                    <View style={styles.dropdownTriggerLeft}>
                      <View
                        style={[
                          styles.dropdownIconTile,
                          selectedCashier && styles.dropdownIconTileActive,
                        ]}
                      >
                        <UserCheck
                          size={18}
                          color={selectedCashier ? '#047857' : '#64748B'}
                          strokeWidth={2.2}
                        />
                      </View>
                      <View style={styles.dropdownTextCol}>
                        {selectedCashier ? (
                          <>
                            <Text style={styles.dropdownSelectedTitle}>
                              {selectedCashier.user.fullName}
                            </Text>
                            <Text style={styles.dropdownSelectedSub}>
                              Authorized Plant Staff / Cashier
                            </Text>
                          </>
                        ) : (
                          <>
                            <Text style={styles.dropdownPlaceholderTitle}>
                              Select Receiving Cashier
                            </Text>
                            <Text style={styles.dropdownPlaceholderSub}>
                              Tap to attribute collected payment to staff
                            </Text>
                          </>
                        )}
                      </View>
                    </View>

                    <View style={styles.dropdownChevronPill}>
                      <ChevronDown size={15} color="#64748B" strokeWidth={2.2} />
                    </View>
                  </PressableMotion>
                </View>
              </View>
            ) : null}
          </View>
        </MotionView>

        {/* 7. General Sale Notes */}
        <MotionView delay={160} duration={380} translateY={20}>
          <View style={styles.cardSection}>
            <Text style={styles.sectionTitle}>6. Additional Notes</Text>
            <TextInput
              style={styles.multilineInput}
              value={d.notes}
              onChangeText={(v) => patch({ notes: v })}
              placeholder="Add order terms, dispatch remarks or reference info..."
              placeholderTextColor="#94A3B8"
              multiline
              numberOfLines={3}
            />
          </View>
        </MotionView>

        {/* 7. Sale & Invoice Preview Section */}
        <MotionView delay={170} duration={390} translateY={21}>
          <View style={styles.previewCard}>
            <View style={styles.previewHeaderRow}>
              <View style={styles.previewHeaderTitleWrapper}>
                <IconReceipt size={18} color="#0D8A58" />
                <Text style={styles.previewTitle}>7. Sale Preview & Summary</Text>
              </View>
              <View
                style={[
                  styles.invoiceTypeBadge,
                  d.invoiceType === 'GST'
                    ? styles.invoiceTypeBadgeGst
                    : styles.invoiceTypeBadgeNonGst,
                ]}
              >
                <Text
                  style={[
                    styles.invoiceTypeBadgeText,
                    d.invoiceType === 'GST'
                      ? styles.invoiceTypeBadgeTextGst
                      : styles.invoiceTypeBadgeTextNonGst,
                  ]}
                >
                  {d.invoiceType === 'GST' ? 'TAX INVOICE' : 'NON-GST INVOICE'}
                </Text>
              </View>
            </View>

            {/* Customer Details in Preview */}
            <View style={styles.previewCustomerBox}>
              <Text style={styles.previewSectionLabel}>BILL TO / CUSTOMER</Text>
              {selectedCustomer ? (
                <View style={styles.previewCustomerRow}>
                  <View style={styles.previewCustomerInfo}>
                    <Text style={styles.previewCustomerName}>
                      {selectedCustomer.name}
                    </Text>
                    {selectedCustomer.mobile ? (
                      <Text style={styles.previewCustomerSub}>
                        📱 +91 {selectedCustomer.mobile}
                      </Text>
                    ) : null}
                    {selectedCustomer.gstin ? (
                      <Text style={styles.previewCustomerSub}>
                        GSTIN: {selectedCustomer.gstin}
                      </Text>
                    ) : null}
                  </View>
                  {summary.data ? (
                    <View style={styles.previewCustomerBalanceBox}>
                      <Text style={styles.previewBalanceLabel}>Current Dues</Text>
                      <Text
                        style={[
                          styles.previewBalanceValue,
                          Number(summary.data.currentOutstanding) > 0
                            ? styles.dueColorAmber
                            : styles.dueColorGreen,
                        ]}
                      >
                        {formatCurrencyINR(Number(summary.data.currentOutstanding), locale)}
                      </Text>
                      {Number(summary.data.availableAdvance ?? 0) > 0 ? (
                        <Text style={styles.previewAdvanceTag}>
                          Adv: {formatCurrencyINR(Number(summary.data.availableAdvance), locale)}
                        </Text>
                      ) : null}
                    </View>
                  ) : null}
                </View>
              ) : (
                <Text style={styles.previewWarningText}>⚠️ No customer selected</Text>
              )}
            </View>

            {/* Items Table in Preview */}
            <View style={styles.previewItemsBox}>
              <Text style={styles.previewSectionLabel}>ITEMS DISPATCHED</Text>
              {validItems.length > 0 ? (
                validItems.map((item, idx) => {
                  const brick = bricks.data.find((b) => b.id === item.brickSizeId);
                  const rate = itemRate(item);
                  const total = itemTotal(item);
                  return (
                    <View key={item.id} style={styles.previewItemRow}>
                      <View style={styles.previewItemLeft}>
                        <Text style={styles.previewItemName}>
                          {idx + 1}. {brick?.name || 'Brick'}
                        </Text>
                        <Text style={styles.previewItemRateSub}>
                          {formatNumber(Number(item.quantity || 0), locale)} pcs ×{' '}
                          {formatCurrencyINR(rate, locale)}
                          {item.pricingMode === 'TOTAL_BASED'
                            ? ' (Agreed Total)'
                            : ''}
                        </Text>
                      </View>
                      <Text style={styles.previewItemAmount}>
                        {formatCurrencyINR(total, locale)}
                      </Text>
                    </View>
                  );
                })
              ) : (
                <Text style={styles.previewWarningText}>⚠️ No valid items entered</Text>
              )}
            </View>

            {/* Financial Calculations Breakdown */}
            <View style={styles.previewCalcBox}>
              <View style={styles.calcRow}>
                <Text style={styles.calcLabel}>Material Subtotal</Text>
                <Text style={styles.calcValue}>
                  {formatCurrencyINR(subtotal, locale)}
                </Text>
              </View>

              {transportCharge > 0 ? (
                <View style={styles.calcRow}>
                  <Text style={styles.calcLabel}>Transport Charge</Text>
                  <Text style={styles.calcValue}>
                    +{formatCurrencyINR(transportCharge, locale)}
                  </Text>
                </View>
              ) : null}

              <View style={styles.previewDivider} />

              <View style={styles.calcRowTotal}>
                <Text style={styles.calcLabelTotal}>Grand Total</Text>
                <Text style={styles.calcValueTotal}>
                  {formatCurrencyINR(grandTotal, locale)}
                </Text>
              </View>

              {d.useAdvance && advanceToApply > 0 ? (
                <View style={styles.calcRowAdvance}>
                  <Text style={styles.calcLabelAdvance}>
                    - Deduct Customer Advance
                  </Text>
                  <Text style={styles.calcValueAdvance}>
                    -{formatCurrencyINR(advanceToApply, locale)}
                  </Text>
                </View>
              ) : null}

              {receivedAmount > 0 ? (
                <View style={styles.calcRowReceived}>
                  <View>
                    <Text style={styles.calcLabelReceived}>
                      - Amount Received Now
                    </Text>
                    <Text style={styles.calcSubReceived}>
                      via {d.paymentMethod}
                      {selectedCashier
                        ? ` • Cashier: ${selectedCashier.user.fullName}`
                        : ''}
                    </Text>
                  </View>
                  <Text style={styles.calcValueReceived}>
                    -{formatCurrencyINR(receivedAmount, locale)}
                  </Text>
                </View>
              ) : null}

              <View style={styles.previewDividerBold} />

              <View style={styles.calcRowDue}>
                <View>
                  <Text style={styles.calcLabelDue}>Net Balance Due</Text>
                  <Text style={styles.calcSubDue}>
                    {dueAmount > 0
                      ? 'Will be added to customer account'
                      : 'Fully paid & settled'}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.calcValueDue,
                    dueAmount > 0 ? styles.dueColorAmber : styles.dueColorGreen,
                  ]}
                >
                  {formatCurrencyINR(dueAmount, locale)}
                </Text>
              </View>
            </View>

            {/* Logistics & Notes Preview */}
            {d.transportNotes || d.notes ? (
              <View style={styles.previewNotesBox}>
                {d.transportNotes ? (
                  <View style={styles.previewNoteItem}>
                    <Text style={styles.previewNoteLabel}>
                      🚚 Transport Info:
                    </Text>
                    <Text style={styles.previewNoteText}>
                      {d.transportNotes}
                    </Text>
                  </View>
                ) : null}
                {d.notes ? (
                  <View style={styles.previewNoteItem}>
                    <Text style={styles.previewNoteLabel}>📝 Notes:</Text>
                    <Text style={styles.previewNoteText}>{d.notes}</Text>
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
        </MotionView>

        {/* Feedback Message Banner */}
        {msg ? (
          <MotionView delay={0} duration={200}>
            <View
              style={[
                styles.feedbackBanner,
                msg.type === 'error' && styles.feedbackBannerError,
                msg.type === 'success' && styles.feedbackBannerSuccess,
              ]}
            >
              <Text
                style={[
                  styles.feedbackBannerText,
                  msg.type === 'error' && styles.feedbackBannerTextError,
                  msg.type === 'success' && styles.feedbackBannerTextSuccess,
                ]}
              >
                {msg.text}
              </Text>
            </View>
          </MotionView>
        ) : null}

        {/* 8. Main Action CTA */}
        <MotionView delay={180} duration={400} translateY={22}>
          <PressableMotion
            scaleOnPress={0.98}
            style={[styles.submitButton, busy && styles.submitButtonBusy]}
            onPress={() => void submit()}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel="Create Sale and Generate Invoice"
          >
            {busy ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <IconReceipt size={20} color="#FFFFFF" />
            )}
            <Text style={styles.submitButtonText}>
              {busy
                ? t('production.saving', { defaultValue: 'Saving sale...' })
                : t('sales.confirm', { defaultValue: 'Create sale & generate invoice' })}
            </Text>
          </PressableMotion>
        </MotionView>
      </View>

      {/* 1. Customer Selection Bottom Sheet Modal */}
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
                  <Text style={styles.sheetHeaderTitle}>
                    {t('inventory.selectCustomer', { defaultValue: 'Select Customer / Buyer' })}
                  </Text>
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

            {/* Search Customer Input */}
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
                <Pressable
                  style={styles.sheetClearBtn}
                  onPress={() => setCustomerSearch('')}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <X size={14} color="#94A3B8" strokeWidth={2.5} />
                </Pressable>
              ) : null}
            </View>

            {/* Customers Scrollable List */}
            <ScrollView
              style={styles.sheetListScroll}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={true}
            >
              {filteredCustomers.length > 0 ? (
                filteredCustomers.map((c) => {
                  const isSelected = d.customerId === c.id;
                  return (
                    <PressableMotion
                      key={c.id}
                      scaleOnPress={0.98}
                      style={[styles.sheetItemCard, isSelected && styles.sheetItemCardActive]}
                      onPress={() => {
                        patch({ customerId: c.id });
                        setShowCustomerModal(false);
                        setCustomerSearch('');
                      }}
                    >
                      <View style={styles.sheetItemLeft}>
                        <View style={styles.sheetItemAvatar}>
                          <Text style={styles.sheetItemAvatarText}>
                            {getInitials(c.name)}
                          </Text>
                        </View>
                        <View style={styles.sheetItemInfo}>
                          <View style={styles.sheetItemTitleRow}>
                            <Text
                              style={[styles.sheetItemTitle, isSelected && styles.sheetItemTitleActive]}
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
                            {c.mobile ? `📱 +91 ${c.mobile}` : 'Registered Customer'}
                          </Text>
                        </View>
                      </View>
                      {isSelected ? (
                        <View style={styles.sheetCheckPill}>
                          <Check size={16} color="#0D8A58" strokeWidth={3} />
                        </View>
                      ) : (
                        <ChevronRight size={16} color="#CBD5E1" strokeWidth={2} />
                      )}
                    </PressableMotion>
                  );
                })
              ) : (
                <View style={styles.sheetEmptyState}>
                  <Text style={styles.sheetEmptyStateTitle}>
                    No customers found matching &ldquo;{customerSearch}&rdquo;
                  </Text>
                  <Text style={styles.sheetEmptyStateSub}>
                    Would you like to register this customer now?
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
              )}
            </ScrollView>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      {/* 2. Brick Size Selection Bottom Sheet Modal */}
      <Modal
        visible={Boolean(activeBrickModalItemId)}
        transparent
        animationType="slide"
        onRequestClose={() => setActiveBrickModalItemId(null)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
          style={styles.sheetBackdrop}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setActiveBrickModalItemId(null)} />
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
                  <Text style={styles.sheetHeaderTitle}>Select Brick Size</Text>
                  <Text style={styles.sheetHeaderSub}>
                    {bricks.data.length} manufactured brick products
                  </Text>
                </View>
              </View>
              <Pressable
                style={styles.sheetCloseBtn}
                onPress={() => setActiveBrickModalItemId(null)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <X size={18} color="#64748B" strokeWidth={2.2} />
              </Pressable>
            </View>

            {/* Optional Search for Bricks */}
            {bricks.data.length > 4 ? (
              <View style={styles.sheetSearchBox}>
                <Search size={16} color="#64748B" strokeWidth={2.2} />
                <TextInput
                  style={styles.sheetSearchInput}
                  placeholder="Search brick size or code..."
                  placeholderTextColor="#94A3B8"
                  value={brickSearch}
                  onChangeText={setBrickSearch}
                />
                {brickSearch.length > 0 ? (
                  <Pressable
                    style={styles.sheetClearBtn}
                    onPress={() => setBrickSearch('')}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <X size={14} color="#94A3B8" strokeWidth={2.5} />
                  </Pressable>
                ) : null}
              </View>
            ) : null}

            {/* Bricks Scrollable List */}
            <ScrollView
              style={styles.sheetListScroll}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={true}
            >
              {filteredBricks.map((b) => {
                const currentItem = d.items.find((i) => i.id === activeBrickModalItemId);
                const isSelected = currentItem?.brickSizeId === b.id;
                const avail = stockMap.get(b.id);
                return (
                  <PressableMotion
                    key={b.id}
                    scaleOnPress={0.98}
                    style={[styles.sheetItemCard, isSelected && styles.sheetItemCardActive]}
                    onPress={() => {
                      if (activeBrickModalItemId) {
                        setItem(activeBrickModalItemId, { brickSizeId: b.id });
                      }
                      setActiveBrickModalItemId(null);
                      setBrickSearch('');
                    }}
                  >
                    <View style={styles.sheetItemLeft}>
                      <View style={[styles.sheetIconTileSmall, isSelected && styles.sheetIconTileSmallActive]}>
                        <Layers size={18} color={isSelected ? '#0D8A58' : '#64748B'} strokeWidth={2.2} />
                      </View>
                      <View style={styles.sheetItemInfo}>
                        <View style={styles.sheetItemTitleRow}>
                          <Text
                            style={[styles.sheetItemTitle, isSelected && styles.sheetItemTitleActive]}
                            numberOfLines={1}
                          >
                            {b.name}
                          </Text>
                          {avail !== undefined ? (
                            <View
                              style={[
                                styles.stockBadgePill,
                                avail > 0 ? styles.stockBadgeGreen : styles.stockBadgeZero,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.stockBadgeText,
                                  avail > 0 ? styles.stockBadgeTextGreen : styles.stockBadgeTextZero,
                                ]}
                              >
                                {avail > 0 ? `${formatNumber(avail, locale)} in stock` : 'Out of stock'}
                              </Text>
                            </View>
                          ) : null}
                        </View>
                        <Text style={styles.sheetItemSub} numberOfLines={1}>
                          {b.sizeLabel ? `Size: ${b.sizeLabel} • ` : ''}Standard Manufactured Unit
                        </Text>
                      </View>
                    </View>
                    {isSelected ? (
                      <View style={styles.sheetCheckPill}>
                        <Check size={16} color="#0D8A58" strokeWidth={3} />
                      </View>
                    ) : (
                      <ChevronRight size={16} color="#CBD5E1" strokeWidth={2} />
                    )}
                  </PressableMotion>
                );
              })}
            </ScrollView>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      {/* 3. Payment Collection Option Bottom Sheet Modal */}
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
                    Grand Total: {formatCurrencyINR(grandTotal, locale)}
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

            <ScrollView style={styles.sheetListScroll} showsVerticalScrollIndicator={false}>
              {/* Option 1: Full Paid */}
              <PressableMotion
                scaleOnPress={0.98}
                style={[
                  styles.sheetItemCard,
                  receivedAmount === grandTotal && grandTotal > 0 && styles.sheetItemCardActive,
                ]}
                onPress={() => {
                  patch({ received: String(grandTotal) });
                  setShowPaymentStatusModal(false);
                }}
              >
                <View style={styles.sheetItemLeft}>
                  <View style={[styles.sheetIconTileSmall, styles.sheetIconTileGreen]}>
                    <Check size={18} color="#047857" strokeWidth={3} />
                  </View>
                  <View style={styles.sheetItemInfo}>
                    <View style={styles.sheetItemTitleRow}>
                      <Text style={styles.sheetItemTitle}>Full Paid (100% Settle)</Text>
                      <View style={[styles.statusBadgePill, styles.statusBadgePaid]}>
                        <Text style={[styles.statusBadgeText, styles.statusBadgeTextPaid]}>
                          {formatCurrencyINR(grandTotal, locale)}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.sheetItemSub}>
                      Collect 100% full billing amount now • Due: ₹0.00
                    </Text>
                  </View>
                </View>
                {receivedAmount === grandTotal && grandTotal > 0 ? (
                  <View style={styles.sheetCheckPill}>
                    <Check size={16} color="#0D8A58" strokeWidth={3} />
                  </View>
                ) : null}
              </PressableMotion>

              {/* Option 2: 50% Advance */}
              <PressableMotion
                scaleOnPress={0.98}
                style={[
                  styles.sheetItemCard,
                  receivedAmount === Math.round(grandTotal / 2) && grandTotal > 0 && styles.sheetItemCardActive,
                ]}
                onPress={() => {
                  patch({ received: String(Math.round(grandTotal / 2)) });
                  setShowPaymentStatusModal(false);
                }}
              >
                <View style={styles.sheetItemLeft}>
                  <View style={[styles.sheetIconTileSmall, styles.sheetIconTileBlue]}>
                    <Clock size={18} color="#1D4ED8" strokeWidth={2.5} />
                  </View>
                  <View style={styles.sheetItemInfo}>
                    <View style={styles.sheetItemTitleRow}>
                      <Text style={styles.sheetItemTitle}>50% Advance Payment</Text>
                      <View style={[styles.statusBadgePill, styles.statusBadgePartial]}>
                        <Text style={[styles.statusBadgeText, styles.statusBadgeTextPartial]}>
                          {formatCurrencyINR(Math.round(grandTotal / 2), locale)}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.sheetItemSub}>
                      Collect half now • Balance {formatCurrencyINR(Math.round(grandTotal / 2), locale)} pending due
                    </Text>
                  </View>
                </View>
                {receivedAmount === Math.round(grandTotal / 2) && grandTotal > 0 ? (
                  <View style={styles.sheetCheckPill}>
                    <Check size={16} color="#0D8A58" strokeWidth={3} />
                  </View>
                ) : null}
              </PressableMotion>

              {/* Option 3: Full Due (₹0 Paid) */}
              <PressableMotion
                scaleOnPress={0.98}
                style={[
                  styles.sheetItemCard,
                  receivedAmount === 0 && styles.sheetItemCardActive,
                ]}
                onPress={() => {
                  patch({ received: '0' });
                  setShowPaymentStatusModal(false);
                }}
              >
                <View style={styles.sheetItemLeft}>
                  <View style={[styles.sheetIconTileSmall, styles.sheetIconTileAmber]}>
                    <Clock size={18} color="#C2410C" strokeWidth={2.5} />
                  </View>
                  <View style={styles.sheetItemInfo}>
                    <View style={styles.sheetItemTitleRow}>
                      <Text style={styles.sheetItemTitle}>Full Due (₹0 Paid)</Text>
                      <View style={[styles.statusBadgePill, styles.statusBadgeDue]}>
                        <Text style={[styles.statusBadgeText, styles.statusBadgeTextDue]}>
                          ₹0 PAID
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.sheetItemSub}>
                      Record entire sale as pending credit receivable
                    </Text>
                  </View>
                </View>
                {receivedAmount === 0 ? (
                  <View style={styles.sheetCheckPill}>
                    <Check size={16} color="#0D8A58" strokeWidth={3} />
                  </View>
                ) : null}
              </PressableMotion>

              {/* Option 4: Custom Manual Amount */}
              <PressableMotion
                scaleOnPress={0.98}
                style={styles.sheetItemCard}
                onPress={() => setShowPaymentStatusModal(false)}
              >
                <View style={styles.sheetItemLeft}>
                  <View style={styles.sheetIconTileSmall}>
                    <FileText size={18} color="#64748B" strokeWidth={2.2} />
                  </View>
                  <View style={styles.sheetItemInfo}>
                    <View style={styles.sheetItemTitleRow}>
                      <Text style={styles.sheetItemTitle}>Custom Payment Amount</Text>
                      <View style={styles.statusBadgePill}>
                        <Text style={styles.statusBadgeText}>MANUAL</Text>
                      </View>
                    </View>
                    <Text style={styles.sheetItemSub}>
                      Type custom cash or online collected amount into the field
                    </Text>
                  </View>
                </View>
                <ChevronRight size={16} color="#CBD5E1" strokeWidth={2} />
              </PressableMotion>
            </ScrollView>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      {/* 4. Payment Method Selection Bottom Sheet Modal */}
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
                  <Text style={styles.sheetHeaderTitle}>
                    {t('inventory.paymentMethod', { defaultValue: 'Select Payment Method' })}
                  </Text>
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

            <ScrollView style={styles.sheetListScroll} showsVerticalScrollIndicator={false}>
              {[
                {
                  id: 'CASH' as PaymentMethod,
                  label: 'Cash',
                  sub: 'Physical cash received at counter / plant site',
                  icon: Banknote,
                },
                {
                  id: 'UPI' as PaymentMethod,
                  label: 'UPI / QR Payment',
                  sub: 'GPay, PhonePe, Paytm, BHIM instant transfer',
                  icon: QrCode,
                },
                {
                  id: 'BANK_TRANSFER' as PaymentMethod,
                  label: 'Bank Transfer (NEFT / RTGS / IMPS)',
                  sub: 'Direct plant bank account transfer',
                  icon: Building2,
                },
                {
                  id: 'CHEQUE' as PaymentMethod,
                  label: 'Cheque / DD',
                  sub: 'Bank clearing cheque or demand draft',
                  icon: CreditCard,
                },
              ].map((m) => {
                const isSelected = d.paymentMethod === m.id;
                const IconCmp = m.icon;
                return (
                  <PressableMotion
                    key={m.id}
                    scaleOnPress={0.98}
                    style={[styles.sheetItemCard, isSelected && styles.sheetItemCardActive]}
                    onPress={() => {
                      patch({ paymentMethod: m.id });
                      setShowPaymentMethodModal(false);
                    }}
                  >
                    <View style={styles.sheetItemLeft}>
                      <View
                        style={[
                          styles.sheetIconTileSmall,
                          isSelected && styles.sheetIconTileSmallActive,
                        ]}
                      >
                        <IconCmp
                          size={18}
                          color={isSelected ? '#0D8A58' : '#64748B'}
                          strokeWidth={2.2}
                        />
                      </View>
                      <View style={styles.sheetItemInfo}>
                        <Text
                          style={[
                            styles.sheetItemTitle,
                            isSelected && styles.sheetItemTitleActive,
                          ]}
                        >
                          {m.label}
                        </Text>
                        <Text style={styles.sheetItemSub}>{m.sub}</Text>
                      </View>
                    </View>
                    {isSelected ? (
                      <View style={styles.sheetCheckPill}>
                        <Check size={16} color="#0D8A58" strokeWidth={3} />
                      </View>
                    ) : (
                      <ChevronRight size={16} color="#CBD5E1" strokeWidth={2} />
                    )}
                  </PressableMotion>
                );
              })}
            </ScrollView>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      {/* 5. Receiving Cashier Bottom Sheet Modal */}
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
                    {cashiers.data.length} active counter staff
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

            <ScrollView style={styles.sheetListScroll} showsVerticalScrollIndicator={false}>
              {cashiers.data
                .filter((x) => x.isActive)
                .map((c) => {
                  const isSelected = d.cashierId === c.id;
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
                          <Text style={styles.sheetItemAvatarText}>
                            {getInitials(c.user.fullName)}
                          </Text>
                        </View>
                        <View style={styles.sheetItemInfo}>
                          <Text
                            style={[
                              styles.sheetItemTitle,
                              isSelected && styles.sheetItemTitleActive,
                            ]}
                          >
                            {c.user.fullName}
                          </Text>
                          <Text style={styles.sheetItemSub}>
                            Authorized Plant Staff / Cashier
                          </Text>
                        </View>
                      </View>
                      {isSelected ? (
                        <View style={styles.sheetCheckPill}>
                          <Check size={16} color="#0D8A58" strokeWidth={3} />
                        </View>
                      ) : (
                        <ChevronRight size={16} color="#CBD5E1" strokeWidth={2} />
                      )}
                    </PressableMotion>
                  );
                })}
            </ScrollView>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      {/* Quick Add Customer Modal */}
      <Modal
        visible={showAddCustomerModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowAddCustomerModal(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalHeaderRow}>
              <View>
                <Text style={styles.modalTitle}>Add New Customer</Text>
                <Text style={styles.modalSubtitle}>
                  Create customer & select for this sale
                </Text>
              </View>
              <Pressable
                onPress={() => setShowAddCustomerModal(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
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
              <Text style={styles.modalFieldLabel}>Customer Full Name *</Text>
              <TextInput
                style={styles.modalTextInput}
                placeholder="e.g. Ramesh Patil / Sharma Builders"
                placeholderTextColor="#94A3B8"
                value={newCustomerName}
                onChangeText={setNewCustomerName}
                autoFocus
              />
            </View>

            <View style={styles.modalInputGroup}>
              <Text style={styles.modalFieldLabel}>Mobile Number (10 digits)</Text>
              <TextInput
                style={styles.modalTextInput}
                placeholder="e.g. 9876543210"
                placeholderTextColor="#94A3B8"
                value={newCustomerMobile}
                onChangeText={setNewCustomerMobile}
                keyboardType="phone-pad"
                maxLength={10}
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
  screenSafeArea: {
    flex: 1,
    backgroundColor: '#C8EAD9',
  },
  screenScrollView: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  screenContent: {
    padding: 0,
    backgroundColor: '#F8FAFC',
    flexGrow: 1,
    gap: 0,
  },
  bodyContainer: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 48,
    gap: 16,
  },

  // Repeat Previous Sale Card
  repeatCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 14,
    padding: 12,
    gap: 12,
  },
  repeatIconWrapper: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  repeatContent: {
    flex: 1,
  },
  repeatTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0D8A58',
  },
  repeatSubtitle: {
    fontSize: 11,
    color: '#15803D',
    marginTop: 1,
  },

  // Card Section Container
  cardSection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
    gap: 12,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  changeActionText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0D8A58',
  },
  itemsCountBadge: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },

  // Customer Card
  selectedCustomerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#86EFAC',
    borderRadius: 12,
    padding: 12,
    gap: 12,
  },
  customerAvatar: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  customerAvatarText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0D8A58',
  },
  customerDetails: {
    flex: 1,
  },
  customerName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  customerPhone: {
    fontSize: 13,
    color: '#475569',
    marginTop: 2,
  },
  customerGstin: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  customerPickerContainer: {
    gap: 10,
  },
  customerSearchBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 42,
    justifyContent: 'center',
  },
  customerSearchInput: {
    fontSize: 13,
    color: '#0F172A',
  },
  customerScrollContent: {
    gap: 8,
    paddingVertical: 4,
  },
  customerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 8,
  },
  chipAvatar: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#E0E7FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipAvatarText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#4338CA',
  },
  chipName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    maxWidth: 130,
  },
  chipMobile: {
    fontSize: 11,
    color: '#64748B',
  },
  emptySearchText: {
    fontSize: 12,
    color: '#94A3B8',
    paddingHorizontal: 8,
    paddingVertical: 12,
  },

  // Item Card
  itemCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  itemCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  itemBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  itemIndexPill: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  itemIndexPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#475569',
  },
  itemCardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  deleteItemBtn: {
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  deleteItemBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#EF4444',
  },

  // Form Fields
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 4,
    marginTop: 2,
  },
  pillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 4,
  },
  pillBtnActive: {
    backgroundColor: '#F0FDF4',
    borderColor: '#0D8A58',
    borderWidth: 1.5,
  },
  pillBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  pillBtnTextActive: {
    color: '#0D8A58',
    fontWeight: '700',
  },
  pillSubLabel: {
    fontSize: 11,
    color: '#64748B',
  },
  pillSubLabelActive: {
    color: '#0D8A58',
    fontWeight: '600',
  },

  inputGroup: {
    gap: 4,
  },
  inputWithSuffix: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    height: 44,
  },
  numericTextInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: '#0F172A',
    paddingHorizontal: 12,
  },
  inputSuffixBadge: {
    backgroundColor: '#F1F5F9',
    height: '100%',
    paddingHorizontal: 12,
    justifyContent: 'center',
    borderTopRightRadius: 9,
    borderBottomRightRadius: 9,
    borderLeftWidth: 1,
    borderLeftColor: '#E2E8F0',
  },
  inputSuffixText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },

  pricingModeContainer: {
    gap: 4,
  },
  toggleButtonGroup: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: 10,
    padding: 3,
    gap: 4,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 7,
    alignItems: 'center',
    borderRadius: 8,
  },
  toggleBtnActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 1,
  },
  toggleBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  toggleBtnTextActive: {
    color: '#0F172A',
    fontWeight: '800',
  },

  inputWithPrefix: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    height: 44,
    paddingHorizontal: 12,
    gap: 6,
  },
  currencyPrefix: {
    fontSize: 15,
    fontWeight: '800',
    color: '#64748B',
  },
  prefixedTextInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: '#0F172A',
  },
  plainTextInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    height: 44,
    paddingHorizontal: 12,
    fontSize: 14,
    color: '#0F172A',
  },
  multilineInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: '#0F172A',
    minHeight: 70,
    textAlignVertical: 'top',
  },

  rowCalculationBadge: {
    backgroundColor: '#F0FDF4',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#DCFCE7',
  },
  rowCalculationText: {
    fontSize: 12,
    color: '#166534',
  },
  rowCalculationBold: {
    fontWeight: '800',
    color: '#0D8A58',
  },

  addItemBtn: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#0D8A58',
    borderRadius: 12,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F0FDF4',
  },
  addItemBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0D8A58',
  },

  // Advance Settlement Card
  advanceToggleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
    gap: 10,
    marginTop: 4,
  },
  advanceToggleCardActive: {
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
  },
  advanceToggleIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  advanceToggleContent: {
    flex: 1,
  },
  advanceToggleTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  advanceToggleDesc: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  toggleSwitch: {
    width: 44,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#CBD5E1',
    padding: 2,
    justifyContent: 'center',
  },
  toggleSwitchOn: {
    backgroundColor: '#0D8A58',
  },
  toggleKnob: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
  },
  toggleKnobOn: {
    alignSelf: 'flex-end',
  },

  // Order Summary Card
  orderSummaryCard: {
    backgroundColor: '#0F172A',
    borderRadius: 16,
    padding: 16,
    gap: 10,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 13,
    color: '#94A3B8',
  },
  summaryValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  summaryDivider: {
    height: 1,
    backgroundColor: '#334155',
    marginVertical: 4,
  },
  grandTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  grandTotalLabel: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  grandTotalNote: {
    fontSize: 11,
    color: '#64748B',
  },
  grandTotalValue: {
    fontSize: 22,
    fontWeight: '900',
    color: '#34D399',
  },

  // Payment Presets
  presetButtonsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  presetBtn: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    paddingVertical: 7,
    alignItems: 'center',
  },
  presetBtnActive: {
    backgroundColor: '#DCFCE7',
    borderWidth: 1,
    borderColor: '#0D8A58',
  },
  presetBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  presetBtnTextActive: {
    color: '#0D8A58',
    fontWeight: '800',
  },

  dueCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  dueLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  dueAmount: {
    fontSize: 15,
    fontWeight: '800',
  },
  dueColorAmber: {
    color: '#EA580C',
  },
  dueColorGreen: {
    color: '#059669',
  },
  paymentMethodBlock: {
    gap: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },

  // Feedback Banner
  feedbackBanner: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 12,
    padding: 12,
  },
  feedbackBannerError: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  feedbackBannerSuccess: {
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
  },
  feedbackBannerText: {
    fontSize: 13,
    color: '#1D4ED8',
    fontWeight: '600',
    textAlign: 'center',
  },
  feedbackBannerTextError: {
    color: '#B91C1C',
  },
  feedbackBannerTextSuccess: {
    color: '#15803D',
  },

  // Submit Button
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0D8A58',
    borderRadius: 14,
    height: 52,
    gap: 8,
    shadowColor: '#0D8A58',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  submitButtonBusy: {
    backgroundColor: '#059669',
    opacity: 0.8,
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  pillStockText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#059669',
    marginTop: 2,
  },
  pillStockTextActive: {
    color: '#FFFFFF',
  },
  pillStockTextZero: {
    color: '#DC2626',
  },

  // Customer Section Header & Add Actions
  headerActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  addCustomerInlineBtn: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#86EFAC',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  addCustomerInlineBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0D8A58',
  },
  newCustomerActionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDF4',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#0D8A58',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 6,
    marginRight: 6,
  },
  newCustomerChipIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#0D8A58',
    alignItems: 'center',
    justifyContent: 'center',
  },
  newCustomerChipPlus: {
    fontSize: 14,
    fontWeight: '900',
    color: '#FFFFFF',
    lineHeight: 16,
  },
  newCustomerChipText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0D8A58',
  },
  noCustomerFoundCard: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FCD34D',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  noCustomerFoundText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#92400E',
  },

  // Section 7: Sale Preview & Summary Card
  previewCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#0D8A58',
    borderRadius: 16,
    padding: 16,
    gap: 14,
    shadowColor: '#0D8A58',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 2,
  },
  previewHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    paddingBottom: 10,
  },
  previewHeaderTitleWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  previewTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  invoiceTypeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  invoiceTypeBadgeGst: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  invoiceTypeBadgeNonGst: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  invoiceTypeBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  invoiceTypeBadgeTextGst: {
    color: '#1D4ED8',
  },
  invoiceTypeBadgeTextNonGst: {
    color: '#475569',
  },
  previewSectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.6,
    marginBottom: 6,
  },
  previewCustomerBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  previewCustomerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  previewCustomerInfo: {
    flex: 1,
    gap: 2,
  },
  previewCustomerName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  previewCustomerSub: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '500',
  },
  previewCustomerBalanceBox: {
    alignItems: 'flex-end',
    gap: 2,
  },
  previewBalanceLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#64748B',
  },
  previewBalanceValue: {
    fontSize: 13,
    fontWeight: '800',
  },
  previewAdvanceTag: {
    fontSize: 10,
    fontWeight: '700',
    color: '#059669',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginTop: 2,
  },
  previewWarningText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#D97706',
  },
  previewItemsBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 8,
  },
  previewItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 3,
  },
  previewItemLeft: {
    flex: 1,
  },
  previewItemName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E293B',
  },
  previewItemRateSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  previewItemAmount: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  previewCalcBox: {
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
    fontSize: 13,
    color: '#1E293B',
    fontWeight: '600',
  },
  previewDivider: {
    height: 1,
    backgroundColor: '#CBD5E1',
    marginVertical: 4,
  },
  calcRowTotal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  calcLabelTotal: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  calcValueTotal: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0D8A58',
  },
  calcRowAdvance: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  calcLabelAdvance: {
    fontSize: 12,
    fontWeight: '600',
    color: '#059669',
  },
  calcValueAdvance: {
    fontSize: 13,
    fontWeight: '700',
    color: '#059669',
  },
  calcRowReceived: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    padding: 8,
    marginTop: 2,
    borderWidth: 1,
    borderColor: '#DCFCE7',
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
    fontSize: 14,
    fontWeight: '800',
    color: '#059669',
  },
  previewDividerBold: {
    height: 1.5,
    backgroundColor: '#86EFAC',
    marginVertical: 4,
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
  previewNotesBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 4,
  },
  previewNoteItem: {
    flexDirection: 'row',
    gap: 6,
  },
  previewNoteLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  previewNoteText: {
    fontSize: 11,
    color: '#1E293B',
    flex: 1,
  },

  // Modal Styles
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

  // Dropdown Triggers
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
    fontSize: 10,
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
});

