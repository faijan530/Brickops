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
import {
  AlertCircle,
  AlertTriangle,
  Banknote,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  FileText,
  Info,
  Layers,
  Package,
  Percent,
  Plus,
  Receipt,
  Search,
  ShieldAlert,
  ShieldCheck,
  Truck,
  UserCheck,
  Users,
  X,
} from 'lucide-react-native';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { MotionView, PressableMotion } from '@/design-system/motion/BrickMotion';
import { useAppStore } from '@/core/state/app-store';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { enqueueOutbox } from '@/core/sync/outbox';
import { useDurableOptions } from '@/core/storage/use-durable-options';
import { managementApi, type MasterRow } from '@/modules/management/api';
import { customersApi } from '@/modules/customers/api';
import { isGstinStateConsistent, isValidGstin } from '@/modules/customers/model';
import {
  salesApi,
  type CashierOption,
  type CustomerOption,
  type GstTaxPreview,
  type InvoiceType,
  type PaymentMethod,
  type PricingTaxMode,
  type SaleMaterialOption,
  type SalePayload,
} from './api';

type SaleKind = 'FINISHED_GOOD' | 'MATERIAL';
type PaymentMode = 'DUE' | 'PARTIAL' | 'PAID';

type Props = {
  kind: SaleKind;
};

const INDIA_STATES = [
  'Jammu and Kashmir', 'Himachal Pradesh', 'Punjab', 'Chandigarh', 'Uttarakhand', 'Haryana', 'Delhi', 'Rajasthan',
  'Uttar Pradesh', 'Bihar', 'Sikkim', 'Arunachal Pradesh', 'Nagaland', 'Manipur', 'Mizoram', 'Tripura', 'Meghalaya',
  'Assam', 'West Bengal', 'Jharkhand', 'Odisha', 'Chhattisgarh', 'Madhya Pradesh', 'Gujarat',
  'Dadra and Nagar Haveli and Daman and Diu', 'Maharashtra', 'Karnataka', 'Goa', 'Lakshadweep', 'Kerala',
  'Tamil Nadu', 'Puducherry', 'Andaman and Nicobar Islands', 'Telangana', 'Andhra Pradesh', 'Ladakh',
];

function numberOrZero(value: string | number | null | undefined) {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function money(value: string | number | null | undefined) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(numberOrZero(value));
}

function getInitials(name?: string): string {
  if (!name) return 'C';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'C';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || 'C';
}

function useDebounced<T>(value: T, delay = 350) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export function GstSaleComposerScreen({ kind }: Props) {
  const qc = useQueryClient();
  const plantId = useAppStore((s) => s.activePlantId);
  const access = useAuthAccessStore((s) => s.mode);
  const user = useAuthAccessStore((s) => s.user);
  const isMaterial = kind === 'MATERIAL';
  const online = access !== 'OFFLINE_LAST_VERIFIED' && access !== 'ANONYMOUS';

  const [customerId, setCustomerId] = useState('');
  const [itemId, setItemId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [rate, setRate] = useState('');
  const [transport, setTransport] = useState('0');
  const [invoiceType, setInvoiceType] = useState<InvoiceType>('NON_GST');
  const [pricingTaxMode, setPricingTaxMode] = useState<PricingTaxMode>('EXCLUSIVE_OF_TAX');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('DUE');
  const [partialReceived, setPartialReceived] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [cashierId, setCashierId] = useState('');
  const [useAdvance, setUseAdvance] = useState(true);
  const [notes, setNotes] = useState('');
  const [transportNotes, setTransportNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: 'error' | 'info' | 'success'; text: string } | null>(null);

  const [customerModal, setCustomerModal] = useState(false);
  const [itemModal, setItemModal] = useState(false);
  const [cashierModal, setCashierModal] = useState(false);
  const [addCustomerModal, setAddCustomerModal] = useState(false);
  const [stateModal, setStateModal] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');
  const [itemSearch, setItemSearch] = useState('');
  const [stateSearch, setStateSearch] = useState('');

  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerMobile, setNewCustomerMobile] = useState('');
  const [newCustomerGstin, setNewCustomerGstin] = useState('');
  const [newCustomerState, setNewCustomerState] = useState('');
  const [newCustomerAddress, setNewCustomerAddress] = useState('');
  const [newCustomerError, setNewCustomerError] = useState<string | null>(null);
  const [creatingCustomer, setCreatingCustomer] = useState(false);

  const customers = useDurableOptions<CustomerOption[]>({
    namespace: 'sales:customers:gst-v2',
    queryKey: ['sales', 'customers', 'gst-v2'],
    queryFn: salesApi.customers,
    empty: [],
  });
  const bricks = useDurableOptions<MasterRow[]>({
    namespace: 'sales:bricks:gst-v2',
    queryKey: ['masters', 'bricks', 'gst-v2'],
    queryFn: managementApi.bricks,
    empty: [],
    enabled: !isMaterial,
  });
  const materials = useQuery({
    queryKey: ['sales', 'material-options', plantId, 'gst-v2'],
    queryFn: () => salesApi.materialOptions(plantId!),
    enabled: Boolean(isMaterial && plantId && online),
    staleTime: 5_000,
  });
  const cashiers = useQuery({
    queryKey: ['sales', 'cashiers', plantId, 'gst-v2'],
    queryFn: () => salesApi.cashiers(plantId ?? undefined),
    enabled: Boolean(plantId && online),
    staleTime: 20_000,
  });
  const summary = useQuery({
    queryKey: ['customer-summary', customerId],
    queryFn: () => salesApi.customerSummary(customerId),
    enabled: Boolean(customerId && online),
    staleTime: 5_000,
  });
  const setup = useQuery({
    queryKey: ['sales', 'gst-setup', plantId],
    queryFn: () => salesApi.gstSetup(plantId!),
    enabled: Boolean(plantId && online),
    staleTime: 5_000,
  });

  const brickIds = useMemo(() => bricks.data.map((row) => row.id), [bricks.data]);
  const stock = useQuery({
    queryKey: ['finished-stock', plantId, brickIds.join(','), 'gst-v2'],
    queryFn: () => salesApi.finishedStockAvailability(plantId!, brickIds),
    enabled: Boolean(!isMaterial && plantId && brickIds.length > 0 && online),
    staleTime: 5_000,
  });

  const selectedCustomer = useMemo(
    () => customers.data.find((row) => row.id === customerId),
    [customers.data, customerId],
  );
  const selectedBrick = useMemo(
    () => bricks.data.find((row) => row.id === itemId),
    [bricks.data, itemId],
  );
  const selectedMaterial = useMemo(
    () => (materials.data ?? []).find((row) => row.materialId === itemId),
    [materials.data, itemId],
  );
  const selectedItemName = isMaterial ? selectedMaterial?.name : selectedBrick?.name;

  const qty = numberOrZero(quantity);
  const saleRate = numberOrZero(rate);
  const transportAmount = Math.max(0, numberOrZero(transport));
  const localNonGstTotal = Math.max(0, qty * saleRate + transportAmount);

  const debouncedPreviewInput = useDebounced(
    {
      customerId,
      itemId,
      quantity: qty,
      rate: saleRate,
      transport: transportAmount,
      invoiceType,
      pricingTaxMode,
    },
    350,
  );

  const setupItem = useMemo(() => {
    if (!itemId || !setup.data) return null;
    return isMaterial
      ? setup.data.materials.find((row) => row.id === itemId) ?? null
      : setup.data.bricks.find((row) => row.id === itemId) ?? null;
  }, [itemId, isMaterial, setup.data]);

  const gstSelectedItemReady =
    invoiceType !== 'GST' || Boolean(setup.data?.readiness.registrationReady && setupItem?.ready);

  const validForPreview = Boolean(
    online &&
      plantId &&
      debouncedPreviewInput.customerId &&
      debouncedPreviewInput.itemId &&
      debouncedPreviewInput.quantity > 0 &&
      debouncedPreviewInput.rate >= 0 &&
      (debouncedPreviewInput.invoiceType !== 'GST' || gstSelectedItemReady),
  );

  const preview = useQuery<GstTaxPreview>({
    queryKey: [
      'sales',
      'tax-preview',
      plantId,
      kind,
      debouncedPreviewInput.customerId,
      debouncedPreviewInput.itemId,
      debouncedPreviewInput.quantity,
      debouncedPreviewInput.rate,
      debouncedPreviewInput.transport,
      debouncedPreviewInput.invoiceType,
      debouncedPreviewInput.pricingTaxMode,
    ],
    queryFn: () =>
      salesApi.taxPreview({
        plantId: plantId!,
        customerId: debouncedPreviewInput.customerId,
        salesDate: new Date().toISOString(),
        invoiceType: debouncedPreviewInput.invoiceType,
        pricingTaxMode: debouncedPreviewInput.pricingTaxMode,
        transportCharge: debouncedPreviewInput.transport,
        items: isMaterial
          ? [
              {
                itemType: 'MATERIAL',
                materialId: debouncedPreviewInput.itemId,
                quantity: debouncedPreviewInput.quantity,
                rate: debouncedPreviewInput.rate,
              },
            ]
          : [
              {
                itemType: 'FINISHED_GOOD',
                brickSizeId: debouncedPreviewInput.itemId,
                quantity: debouncedPreviewInput.quantity,
                rate: debouncedPreviewInput.rate,
              },
            ],
      }),
    enabled: validForPreview,
    retry: false,
    staleTime: 0,
  });

  const localCalculations = useMemo(() => {
    const itemSubtotal = Math.max(0, qty * saleRate);
    const hsn = setupItem?.hsnCode || setup.data?.registration?.defaultBrickHsnCode || '6815';
    const isGst = invoiceType === 'GST';
    const gstRate = isGst
      ? Number(setupItem?.gstRate ?? setup.data?.registration?.defaultBrickGstRate ?? 12)
      : 0;

    let taxableVal = itemSubtotal;
    let totalTax = 0;

    if (isGst && gstRate > 0) {
      if (pricingTaxMode === 'INCLUSIVE_OF_TAX') {
        taxableVal = itemSubtotal / (1 + gstRate / 100);
        totalTax = itemSubtotal - taxableVal;
      } else {
        taxableVal = itemSubtotal;
        totalTax = itemSubtotal * (gstRate / 100);
      }
    }

    const sellerState = setup.data?.registration?.stateCode ?? '';
    const buyerState = selectedCustomer?.state ?? '';
    const isIntraState = !sellerState || !buyerState || sellerState === buyerState;

    const cgst = isGst && isIntraState ? totalTax / 2 : 0;
    const sgst = isGst && isIntraState ? totalTax / 2 : 0;
    const igst = isGst && !isIntraState ? totalTax : 0;
    const finalTotal =
      (pricingTaxMode === 'INCLUSIVE_OF_TAX' ? itemSubtotal : taxableVal + totalTax) + transportAmount;

    return {
      subtotalAmount: itemSubtotal,
      transportCharge: transportAmount,
      taxableAmount: taxableVal,
      cgstAmount: cgst,
      sgstAmount: sgst,
      igstAmount: igst,
      gstAmount: totalTax,
      totalAmount: finalTotal,
      hsnCode: hsn,
      gstRate,
      documentType: isGst ? (gstRate > 0 ? 'TAX_INVOICE' : 'BILL_OF_SUPPLY') : 'NON_GST_INVOICE',
      placeOfSupplyStateCode: buyerState || sellerState || '-',
      invoiceType,
    };
  }, [
    qty,
    saleRate,
    setupItem,
    setup.data,
    invoiceType,
    pricingTaxMode,
    transportAmount,
    selectedCustomer,
  ]);

  const activeBreakdown = (online && preview.data) ? preview.data : localCalculations;
  const authoritativeTotal = numberOrZero(activeBreakdown.totalAmount);

  const availableAdvance = numberOrZero(summary.data?.availableAdvance);
  const estimatedAdvance = useAdvance ? Math.min(availableAdvance, authoritativeTotal) : 0;
  const afterAdvance = Math.max(0, authoritativeTotal - estimatedAdvance);
  const receivedNow =
    paymentMode === 'PAID'
      ? afterAdvance
      : paymentMode === 'PARTIAL'
      ? Math.max(0, numberOrZero(partialReceived))
      : 0;
  const estimatedDue = Math.max(0, afterAdvance - receivedNow);

  const availableStock = isMaterial
    ? numberOrZero(selectedMaterial?.currentQuantity)
    : numberOrZero(stock.data?.find((row) => row.brickSizeId === itemId)?.availableQuantity);

  const filteredCustomers = useMemo(() => {
    const search = customerSearch.trim().toLowerCase();
    if (!search) return customers.data;
    return customers.data.filter(
      (row) =>
        row.name.toLowerCase().includes(search) ||
        row.mobile?.includes(search) ||
        row.gstin?.toLowerCase().includes(search),
    );
  }, [customerSearch, customers.data]);

  const itemRows = useMemo<Array<MasterRow | SaleMaterialOption>>(
    () => (isMaterial ? materials.data ?? [] : bricks.data),
    [bricks.data, isMaterial, materials.data],
  );
  const filteredItems = useMemo(() => {
    const search = itemSearch.trim().toLowerCase();
    if (!search) return itemRows;
    return itemRows.filter((row) => row.name.toLowerCase().includes(search));
  }, [itemRows, itemSearch]);

  const filteredStates = useMemo(() => {
    if (!stateSearch.trim()) return INDIA_STATES;
    const q = stateSearch.trim().toLowerCase();
    return INDIA_STATES.filter((s) => s.toLowerCase().includes(q));
  }, [stateSearch]);

  const createCustomer = async () => {
    setNewCustomerError(null);
    if (newCustomerName.trim().length < 2) return setNewCustomerError('Please enter the customer name.');
    if (newCustomerMobile.trim() && !/^[6-9]\d{9}$/.test(newCustomerMobile.trim())) {
      return setNewCustomerError('Please enter a valid 10-digit mobile number starting with 6, 7, 8, or 9.');
    }
    if (newCustomerGstin.trim() && !isValidGstin(newCustomerGstin.trim())) {
      return setNewCustomerError('GSTIN looks incorrect. Enter the 15-character GSTIN exactly as shown on the GST certificate.');
    }
    if ((invoiceType === 'GST' || newCustomerGstin.trim()) && !newCustomerState.trim()) {
      return setNewCustomerError('Please select the customer state for GST billing.');
    }
    if (newCustomerGstin.trim() && newCustomerState.trim() && !isGstinStateConsistent(newCustomerGstin.trim(), newCustomerState.trim())) {
      return setNewCustomerError('This GSTIN does not match the selected state. Check the GSTIN or choose the correct state.');
    }
    if (!online) return setNewCustomerError('Internet connection is required to add a customer.');

    setCreatingCustomer(true);
    try {
      const created = await customersApi.create({
        name: newCustomerName.trim(),
        idempotencyKey: Crypto.randomUUID(),
        ...(newCustomerMobile.trim() ? { mobile: newCustomerMobile.trim() } : {}),
        ...(newCustomerGstin.trim() ? { gstin: newCustomerGstin.trim().toUpperCase() } : {}),
        ...(newCustomerState.trim() ? { state: newCustomerState.trim() } : {}),
        ...(newCustomerAddress.trim() ? { address: newCustomerAddress.trim() } : {}),
      });
      await qc.invalidateQueries({ queryKey: ['sales', 'customers'] });
      setCustomerId(created.id);
      setNewCustomerName('');
      setNewCustomerMobile('');
      setNewCustomerGstin('');
      setNewCustomerState('');
      setNewCustomerAddress('');
      setAddCustomerModal(false);
      setMessage({ type: 'success', text: `Customer "${created.name}" created and selected.` });
    } catch (error: any) {
      setNewCustomerError(error?.userMessage ?? error?.message ?? "We couldn't add this customer. Please check the details and try again.");
    } finally {
      setCreatingCustomer(false);
    }
  };

  const submit = async () => {
    setMessage(null);
    if (!user || !plantId) return setMessage({ type: 'error', text: 'Please select an active plant and try again.' });
    if (!customerId) return setMessage({ type: 'error', text: 'Please select a customer.' });
    if (!itemId) return setMessage({ type: 'error', text: `Please select ${isMaterial ? 'a material' : 'a brick size'}.` });
    if (!(qty > 0)) return setMessage({ type: 'error', text: 'Enter a quantity greater than zero.' });
    if (!(saleRate >= 0) || !Number.isFinite(saleRate)) return setMessage({ type: 'error', text: 'Enter a valid selling rate.' });
    if (transportAmount < 0) return setMessage({ type: 'error', text: 'Transportation charge cannot be negative.' });

    if (isMaterial && !online) {
      return setMessage({ type: 'error', text: 'Material resale requires internet to verify live inventory and valuation.' });
    }
    if (invoiceType === 'GST' && !online) {
      return setMessage({ type: 'error', text: 'GST billing requires internet to calculate tax and generate statutory invoice numbers.' });
    }
    if (invoiceType === 'GST' && !setup.data?.readiness.registrationReady) {
      return setMessage({ type: 'error', text: 'Plant GST registration is incomplete. Please configure GST & Tax Settings first.' });
    }
    if (invoiceType === 'GST' && !setupItem?.ready) {
      return setMessage({ type: 'error', text: `HSN and GST rate are missing for ${selectedItemName ?? 'this item'}. Add them in GST & Tax Settings.` });
    }
    if (online && qty > availableStock) {
      return setMessage({ type: 'error', text: `Insufficient stock. Current available quantity is ${availableStock}.` });
    }
    if (isMaterial && (!selectedMaterial?.isTrusted || selectedMaterial.costStatus !== 'TRUSTED')) {
      return setMessage({ type: 'error', text: 'Please confirm this material’s cost baseline in Material Settings before selling.' });
    }
    if (paymentMode === 'PARTIAL' && (receivedNow <= 0 || receivedNow >= afterAdvance)) {
      return setMessage({ type: 'error', text: 'For partial payment, enter an amount greater than zero and less than the total amount.' });
    }
    if (receivedNow > afterAdvance) return setMessage({ type: 'error', text: 'Received amount cannot exceed the net invoice amount.' });
    if (receivedNow > 0 && !cashierId) return setMessage({ type: 'error', text: 'Please select the cashier / collector for the payment.' });

    const idempotencyKey = Crypto.randomUUID();
    const payload: SalePayload = {
      plantId,
      customerId,
      salesDate: new Date().toISOString(),
      idempotencyKey,
      invoiceType,
      pricingTaxMode,
      receivedAmount: receivedNow,
      transportCharge: transportAmount,
      useAdvance,
      items: isMaterial
        ? [{ itemType: 'MATERIAL', materialId: itemId, quantity: qty, rate: saleRate }]
        : [{ itemType: 'FINISHED_GOOD', brickSizeId: itemId, quantity: qty, rate: saleRate }],
      ...(receivedNow > 0 ? { paymentMethod, cashierId } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
      ...(transportNotes.trim() ? { transportNotes: transportNotes.trim() } : {}),
    };

    setBusy(true);
    try {
      if (!online && invoiceType === 'NON_GST' && !isMaterial) {
        await enqueueOutbox({
          clientMutationId: idempotencyKey,
          operation: 'SALE_CREATE',
          tenantId: user.tenantId,
          userId: user.id,
          plantId,
          payload,
          aggregateKey: `sale:${plantId}`,
        });
        setMessage({ type: 'success', text: 'Non-GST sale saved offline. It will sync automatically when internet is available.' });
        setTimeout(() => router.replace('/sales'), 400);
        return;
      }

      const row = await salesApi.create(payload);
      await Promise.allSettled([
        qc.invalidateQueries({ queryKey: ['sales'] }),
        qc.invalidateQueries({ queryKey: ['inventory'] }),
        qc.invalidateQueries({ queryKey: ['dashboard'] }),
        qc.invalidateQueries({ queryKey: ['customer-summary', customerId] }),
      ]);
      const saleId = row?.id ?? row?.sale?.id;
      setMessage({ type: 'success', text: 'Sale invoice created successfully!' });
      if (saleId) setTimeout(() => router.replace(`/sales/${saleId}`), 300);
      else setTimeout(() => router.replace('/sales'), 300);
    } catch (error: any) {
      setMessage({
        type: 'error',
        text: error?.userMessage ?? error?.message ?? "We couldn't create this sale. Please check details and try again.",
      });
    } finally {
      setBusy(false);
    }
  };

  const previewLine = preview.data?.lines?.[0];
  const showGstReadinessWarning =
    invoiceType === 'GST' &&
    online &&
    (!setup.data?.readiness.registrationReady || (itemId && !setupItem?.ready));

  return (
    <Screen scroll={false} style={s.screenSafeArea} contentStyle={s.screenContent}>
      <BrickScreenHeader
        title={isMaterial ? 'Sell Purchased Material' : 'New Brick Sale'}
        subtitle="Create compliant GST or Non-GST sales invoices with real-time tax calculation."
        showBack
        onBack={() => router.back()}
        rightAction={
          <PressableMotion
            scaleOnPress={0.96}
            style={s.headerGstBadge}
            onPress={() => router.push('/sales/gst-settings')}
          >
            <ShieldCheck size={14} color="#047857" />
            <Text style={s.headerGstText}>GST Settings</Text>
          </PressableMotion>
        }
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={s.keyboardContainer}
      >
        <ScrollView
          style={s.scrollView}
          contentContainerStyle={s.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
        {!online && (
          <Banner
            tone="warning"
            text={
              invoiceType === 'GST' || isMaterial
                ? 'Internet connection required to calculate live GST and verify valuation.'
                : 'You are offline. Non-GST brick sales will be queued and synced automatically.'
            }
          />
        )}

        {showGstReadinessWarning && (
          <View style={s.warningCard}>
            <View style={s.warningHeader}>
              <AlertTriangle size={18} color="#D97706" />
              <Text style={s.warningTitle}>GST Configuration Required</Text>
            </View>
            <Text style={s.warningText}>
              {!setup.data?.readiness.registrationReady
                ? 'Plant GST registration is not complete. Please configure plant GSTIN and state.'
                : `HSN and GST rate are missing for ${selectedItemName ?? 'the selected item'}.`}
            </Text>
            <PressableMotion
              scaleOnPress={0.97}
              style={s.warningLinkBtn}
              onPress={() => router.push('/sales/gst-settings')}
            >
              <Text style={s.warningLinkText}>Open GST & Tax Settings →</Text>
            </PressableMotion>
          </View>
        )}

        {/* ========================================================================= */}
        {/* CARD 1: Customer & Product Context */}
        {/* ========================================================================= */}
        <View style={s.sectionCard}>
          <View style={s.sectionHeader}>
            <View style={s.sectionIconTile}>
              <Users size={18} color="#047857" strokeWidth={2.2} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.sectionTitle}>1. Customer & Product Details</Text>
              <Text style={s.sectionSub}>Select buyer, dispatched item & unit selling price</Text>
            </View>
            {online && (
              <PressableMotion
                scaleOnPress={0.95}
                style={s.addCustomerBtn}
                onPress={() => setAddCustomerModal(true)}
              >
                <Text style={s.addCustomerBtnPlus}>+</Text>
                <Text style={s.addCustomerBtnText}>Add customer</Text>
              </PressableMotion>
            )}
          </View>

          {/* Customer Dropdown Trigger Card */}
          <View style={s.field}>
            <Text style={s.fieldLabel}>Customer / Buyer *</Text>
            <PressableMotion
              scaleOnPress={0.98}
              style={[
                s.dropdownTriggerCard,
                selectedCustomer ? s.dropdownTriggerCardActive : s.dropdownTriggerCardEmpty,
              ]}
              onPress={() => {
                setCustomerSearch('');
                setCustomerModal(true);
              }}
            >
              <View style={s.dropdownTriggerLeft}>
                <View
                  style={[
                    s.dropdownIconTile,
                    selectedCustomer && s.dropdownIconTileActive,
                  ]}
                >
                  {selectedCustomer ? (
                    <Text style={s.dropdownAvatarInitials}>
                      {getInitials(selectedCustomer.name)}
                    </Text>
                  ) : (
                    <Users size={18} color="#64748B" strokeWidth={2.2} />
                  )}
                </View>
                <View style={s.dropdownTextCol}>
                  {selectedCustomer ? (
                    <>
                      <View style={s.dropdownTitleRow}>
                        <Text style={s.dropdownSelectedTitle} numberOfLines={1}>
                          {selectedCustomer.name}
                        </Text>
                        {availableAdvance > 0 ? (
                          <View style={s.advanceBadgePill}>
                            <Text style={s.advanceBadgePillText}>
                              Adv: {money(availableAdvance)}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                      <Text style={s.dropdownSelectedSub} numberOfLines={1}>
                        {selectedCustomer.mobile ? `📱 ${selectedCustomer.mobile}` : 'Registered Buyer'}
                        {selectedCustomer.state ? ` • ${selectedCustomer.state}` : ''}
                        {selectedCustomer.gstin ? ` • GSTIN: ${selectedCustomer.gstin}` : ''}
                      </Text>
                    </>
                  ) : (
                    <>
                      <Text style={s.dropdownPlaceholderTitle}>Select customer / buyer</Text>
                      <Text style={s.dropdownPlaceholderSub}>Tap to choose from registered customers</Text>
                    </>
                  )}
                </View>
              </View>
              <View style={s.dropdownChevronPill}>
                <ChevronDown size={15} color="#64748B" strokeWidth={2.2} />
              </View>
            </PressableMotion>
          </View>

          {selectedCustomer && (
            <View style={s.customerMetaRow}>
              {selectedCustomer.gstin ? (
                <View style={s.chipSuccess}>
                  <ShieldCheck size={12} color="#15803D" />
                  <Text style={s.chipSuccessText}>GSTIN: {selectedCustomer.gstin}</Text>
                </View>
              ) : (
                <View style={s.chipNeutral}>
                  <Text style={s.chipNeutralText}>Unregistered (Consumer)</Text>
                </View>
              )}
              {selectedCustomer.state && (
                <View style={s.chipState}>
                  <Text style={s.chipStateText}>State: {selectedCustomer.state}</Text>
                </View>
              )}
            </View>
          )}

          <View style={s.cardDivider} />

          {/* Product / Item Dropdown Trigger Card */}
          <View style={s.field}>
            <Text style={s.fieldLabel}>
              {isMaterial ? 'Raw Material *' : 'Brick Size / Finished Good *'}
            </Text>
            <PressableMotion
              scaleOnPress={0.98}
              style={[
                s.dropdownTriggerCard,
                selectedItemName ? s.dropdownTriggerCardActive : s.dropdownTriggerCardEmpty,
              ]}
              onPress={() => {
                setItemSearch('');
                setItemModal(true);
              }}
            >
              <View style={s.dropdownTriggerLeft}>
                <View
                  style={[
                    s.dropdownIconTile,
                    selectedItemName && s.dropdownIconTileActive,
                  ]}
                >
                  {isMaterial ? (
                    <Truck size={18} color={selectedItemName ? '#047857' : '#64748B'} strokeWidth={2.2} />
                  ) : (
                    <Layers size={18} color={selectedItemName ? '#047857' : '#64748B'} strokeWidth={2.2} />
                  )}
                </View>
                <View style={s.dropdownTextCol}>
                  {selectedItemName ? (
                    <>
                      <View style={s.dropdownTitleRow}>
                        <Text style={s.dropdownSelectedTitle} numberOfLines={1}>
                          {selectedItemName}
                        </Text>
                        <View style={s.unitBadgePill}>
                          <Text style={s.unitBadgePillText}>
                            Stock: {availableStock} {isMaterial && selectedMaterial ? selectedMaterial.unitCode : 'units'}
                          </Text>
                        </View>
                      </View>
                      <Text style={s.dropdownSelectedSub} numberOfLines={1}>
                        {isMaterial ? 'Sellable Raw Material' : 'Manufactured Finished Good'}
                        {setupItem?.hsnCode ? ` • HSN: ${setupItem.hsnCode}` : ''}
                      </Text>
                    </>
                  ) : (
                    <>
                      <Text style={s.dropdownPlaceholderTitle}>
                        {isMaterial ? 'Select raw material...' : 'Select brick size...'}
                      </Text>
                      <Text style={s.dropdownPlaceholderSub}>Tap to choose product for billing</Text>
                    </>
                  )}
                </View>
              </View>
              <View style={s.dropdownChevronPill}>
                <ChevronDown size={15} color="#64748B" strokeWidth={2.2} />
              </View>
            </PressableMotion>
          </View>

          {/* 2-Column Quantity & Rate Inputs */}
          <View style={s.row}>
            <View style={s.field}>
              <Text style={s.fieldLabel}>Quantity Dispatched *</Text>
              <TextInput
                style={s.input}
                value={quantity}
                onChangeText={setQuantity}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor="#94A3B8"
              />
            </View>
            <View style={s.field}>
              <Text style={s.fieldLabel}>
                {isMaterial && selectedMaterial ? `Selling Rate / ${selectedMaterial.unitCode} *` : 'Selling Rate / Unit *'}
              </Text>
              <TextInput
                style={s.input}
                value={rate}
                onChangeText={setRate}
                keyboardType="decimal-pad"
                placeholder="0.00"
                placeholderTextColor="#94A3B8"
              />
            </View>
          </View>

          {/* Live Calculated Item Total Chip */}
          {qty > 0 && saleRate > 0 && (
            <View style={s.itemTotalChip}>
              <Text style={s.itemTotalChipLabel}>
                Item Value ({qty.toLocaleString('en-IN')} × {money(saleRate)}):
              </Text>
              <Text style={s.itemTotalChipValue}>{money(qty * saleRate)}</Text>
            </View>
          )}

          {itemId && online && (
            <View style={[s.stockBar, availableStock < qty ? s.stockBarDanger : s.stockBarNormal]}>
              <Text style={availableStock < qty ? s.stockBarTextDanger : s.stockBarTextNormal}>
                Available Stock: <Text style={s.bold}>{availableStock}</Text>
                {isMaterial && selectedMaterial ? ` ${selectedMaterial.unitCode}` : ' units'}
              </Text>
              <Text style={availableStock < qty ? s.stockBarTextDanger : s.stockBarTextNormal}>
                Remaining: <Text style={s.bold}>{Math.max(0, availableStock - qty)}</Text>
              </Text>
            </View>
          )}

          {isMaterial && selectedMaterial && (
            <View style={s.valuationBox}>
              <Info size={13} color="#0284C7" />
              <Text style={s.valuationText}>
                WAC Cost: {selectedMaterial.averageUnitCost ? money(selectedMaterial.averageUnitCost) : 'Pending'}{' '}
                · Baseline: {selectedMaterial.costStatus}
              </Text>
            </View>
          )}
        </View>

        {/* ========================================================================= */}
        {/* CARD 2: Billing Scheme & Tax Calculation */}
        {/* ========================================================================= */}
        <View style={s.sectionCard}>
          <View style={s.sectionHeader}>
            <View style={s.sectionIconTile}>
              <Receipt size={18} color="#047857" strokeWidth={2.2} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.sectionTitle}>2. Billing Scheme & Tax Breakdown</Text>
              <Text style={s.sectionSub}>Statutory GST mode, transportation & verified totals</Text>
            </View>
          </View>

          {/* Invoice Type Tab Switcher */}
          <Text style={s.fieldLabel}>Invoice Type</Text>
          <View style={s.tabContainer}>
            <PressableMotion
              scaleOnPress={0.97}
              style={[s.tabButton, invoiceType === 'NON_GST' && s.tabButtonActive]}
              onPress={() => setInvoiceType('NON_GST')}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <FileText size={15} color={invoiceType === 'NON_GST' ? '#047857' : '#64748B'} />
                <Text style={[s.tabButtonText, invoiceType === 'NON_GST' && s.tabButtonTextActive]}>
                  Non-GST Bill
                </Text>
              </View>
            </PressableMotion>

            <PressableMotion
              scaleOnPress={0.97}
              style={[s.tabButton, invoiceType === 'GST' && s.tabButtonActive]}
              onPress={() => setInvoiceType('GST')}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <ShieldCheck size={15} color={invoiceType === 'GST' ? '#047857' : '#64748B'} />
                <Text style={[s.tabButtonText, invoiceType === 'GST' && s.tabButtonTextActive]}>
                  GST Tax Invoice
                </Text>
              </View>
            </PressableMotion>
          </View>

          {invoiceType === 'GST' && (
            <View style={{ gap: 8, marginTop: 2 }}>
              <Text style={s.fieldLabel}>Price Entry Mode</Text>
              <PressableMotion
                scaleOnPress={0.98}
                style={[s.choiceCard, pricingTaxMode === 'EXCLUSIVE_OF_TAX' && s.choiceCardActive]}
                onPress={() => setPricingTaxMode('EXCLUSIVE_OF_TAX')}
              >
                <View style={[s.radioCircle, pricingTaxMode === 'EXCLUSIVE_OF_TAX' && s.radioCircleActive]}>
                  {pricingTaxMode === 'EXCLUSIVE_OF_TAX' && <View style={s.radioDot} />}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[s.choiceTitle, pricingTaxMode === 'EXCLUSIVE_OF_TAX' && s.choiceTitleActive]}>
                    Price Before GST (Exclusive)
                  </Text>
                  <Text style={s.choiceSub}>GST % will be calculated and added to the entered rate</Text>
                </View>
              </PressableMotion>

              <PressableMotion
                scaleOnPress={0.98}
                style={[s.choiceCard, pricingTaxMode === 'INCLUSIVE_OF_TAX' && s.choiceCardActive]}
                onPress={() => setPricingTaxMode('INCLUSIVE_OF_TAX')}
              >
                <View style={[s.radioCircle, pricingTaxMode === 'INCLUSIVE_OF_TAX' && s.radioCircleActive]}>
                  {pricingTaxMode === 'INCLUSIVE_OF_TAX' && <View style={s.radioDot} />}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[s.choiceTitle, pricingTaxMode === 'INCLUSIVE_OF_TAX' && s.choiceTitleActive]}>
                    Price Includes GST (Inclusive)
                  </Text>
                  <Text style={s.choiceSub}>Entered rate is the final customer price; tax is back-calculated</Text>
                </View>
              </PressableMotion>
            </View>
          )}

          <View style={s.field}>
            <Text style={s.fieldLabel}>Transportation Charge (Optional)</Text>
            <TextInput
              style={s.input}
              value={transport}
              onChangeText={setTransport}
              keyboardType="decimal-pad"
              placeholder="0.00"
              placeholderTextColor="#94A3B8"
            />
          </View>

          <View style={s.cardDivider} />

          {/* Real-time Server Tax Breakdown */}
          {preview.isFetching ? (
            <View style={s.previewLoading}>
              <ActivityIndicator color="#047857" size="small" />
              <Text style={s.previewLoadingText}>Calculating tax and document structure on server…</Text>
            </View>
          ) : (qty > 0 && saleRate >= 0) ? (
            <View style={s.previewContent}>
              <View style={s.docBadge}>
                <Text style={s.docBadgeText}>
                  {activeBreakdown.documentType === 'TAX_INVOICE'
                    ? 'TAX INVOICE'
                    : activeBreakdown.documentType === 'BILL_OF_SUPPLY'
                    ? 'BILL OF SUPPLY'
                    : 'NON-GST INVOICE'}
                </Text>
              </View>

              <SummaryRow label="Items Subtotal" value={money(activeBreakdown.subtotalAmount)} />
              {transportAmount > 0 && <SummaryRow label="Transportation" value={money(activeBreakdown.transportCharge)} />}
              <SummaryRow label="Taxable Value" value={money(activeBreakdown.taxableAmount)} />

              {invoiceType === 'GST' && (
                <>
                  {numberOrZero(activeBreakdown.cgstAmount) > 0 && <SummaryRow label="CGST" value={money(activeBreakdown.cgstAmount)} />}
                  {numberOrZero(activeBreakdown.sgstAmount) > 0 && <SummaryRow label="SGST" value={money(activeBreakdown.sgstAmount)} />}
                  {numberOrZero(activeBreakdown.igstAmount) > 0 && <SummaryRow label="IGST" value={money(activeBreakdown.igstAmount)} />}
                  <SummaryRow label="Total GST Amount" value={money(activeBreakdown.gstAmount)} />
                  <View style={s.taxDetailsBadge}>
                    <Text style={s.taxDetailsBadgeText}>
                      HSN: {previewLine?.hsnCode || setupItem?.hsnCode || localCalculations.hsnCode || '-'} · Rate:{' '}
                      {numberOrZero(previewLine?.gstRate ?? setupItem?.gstRate ?? localCalculations.gstRate)}% · PoS:{' '}
                      {activeBreakdown.placeOfSupplyStateCode || '-'}
                    </Text>
                  </View>
                </>
              )}

              <View style={s.grandTotalBox}>
                <Text style={s.grandTotalLabel}>Invoice Grand Total</Text>
                <Text style={s.grandTotalValue}>{money(activeBreakdown.totalAmount)}</Text>
              </View>
            </View>
          ) : (
            <View style={s.previewEmpty}>
              <Info size={18} color="#94A3B8" />
              <Text style={s.previewEmptyText}>
                Select customer, item, quantity and selling rate above to view calculated invoice amounts.
              </Text>
            </View>
          )}
        </View>

        {/* ========================================================================= */}
        {/* CARD 3: Payment Settlement & Dispatch Notes */}
        {/* ========================================================================= */}
        <View style={s.sectionCard}>
          <View style={s.sectionHeader}>
            <View style={s.sectionIconTile}>
              <Banknote size={18} color="#047857" strokeWidth={2.2} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.sectionTitle}>3. Payment Settlement & Notes</Text>
              <Text style={s.sectionSub}>Manage advance deduction, cash collection & dispatch memo</Text>
            </View>
          </View>

          {availableAdvance > 0 && (
            <View style={s.advanceToggleCard}>
              <View style={{ flex: 1 }}>
                <Text style={s.advanceToggleTitle}>Apply Customer Advance</Text>
                <Text style={s.advanceToggleSub}>Available credit balance: {money(availableAdvance)}</Text>
              </View>
              <Switch
                value={useAdvance}
                onValueChange={setUseAdvance}
                trackColor={{ false: '#CBD5E1', true: '#A7F3D0' }}
                thumbColor={useAdvance ? '#047857' : '#FFFFFF'}
              />
            </View>
          )}

          <Text style={s.fieldLabel}>Payment Collection</Text>
          <View style={s.tabContainer}>
            {(['DUE', 'PARTIAL', 'PAID'] as PaymentMode[]).map((mode) => (
              <PressableMotion
                key={mode}
                scaleOnPress={0.97}
                style={[s.tabButton, paymentMode === mode && s.tabButtonActive]}
                onPress={() => setPaymentMode(mode)}
              >
                <Text style={[s.tabButtonText, paymentMode === mode && s.tabButtonTextActive]}>
                  {mode === 'DUE' ? 'Full Due' : mode === 'PARTIAL' ? 'Partial' : 'Full Paid'}
                </Text>
              </PressableMotion>
            ))}
          </View>

          {paymentMode === 'PARTIAL' && (
            <View style={s.field}>
              <Text style={s.fieldLabel}>Amount Received Now *</Text>
              <TextInput
                style={s.input}
                value={partialReceived}
                onChangeText={setPartialReceived}
                keyboardType="decimal-pad"
                placeholder="0.00"
                placeholderTextColor="#94A3B8"
              />
            </View>
          )}

          {receivedNow > 0 && (
            <View style={{ gap: 10, marginTop: 4 }}>
              <Text style={s.fieldLabel}>Payment Mode *</Text>
              <View style={s.paymentMethodGrid}>
                {(['CASH', 'UPI', 'BANK_TRANSFER', 'CHEQUE'] as PaymentMethod[]).map((m) => (
                  <PressableMotion
                    key={m}
                    scaleOnPress={0.97}
                    style={[s.methodChip, paymentMethod === m && s.methodChipActive]}
                    onPress={() => setPaymentMethod(m)}
                  >
                    <Text style={[s.methodChipText, paymentMethod === m && s.methodChipTextActive]}>
                      {m === 'BANK_TRANSFER' ? 'Bank Transfer' : m}
                    </Text>
                  </PressableMotion>
                ))}
              </View>

              <View style={s.field}>
                <Text style={s.fieldLabel}>Cashier / Collector *</Text>
                <PressableMotion
                  scaleOnPress={0.98}
                  style={s.dropdownTriggerCard}
                  onPress={() => setCashierModal(true)}
                >
                  <View style={s.dropdownTriggerLeft}>
                    <View style={s.dropdownIconTile}>
                      <Users size={16} color="#047857" strokeWidth={2.2} />
                    </View>
                    <View style={s.dropdownTextCol}>
                      <Text style={cashierId ? s.dropdownSelectedTitle : s.dropdownPlaceholderTitle}>
                        {cashiers.data?.find((row) => row.id === cashierId)?.user.fullName || 'Select cashier / collector...'}
                      </Text>
                      <Text style={s.dropdownSelectedSub}>
                        {cashierId ? 'Authorized plant collector' : 'Tap to assign cash collector'}
                      </Text>
                    </View>
                  </View>
                  <View style={s.dropdownChevronPill}>
                    <ChevronDown size={15} color="#64748B" strokeWidth={2.2} />
                  </View>
                </PressableMotion>
              </View>
            </View>
          )}

          {/* Financial Totals Quad Grid */}
          <View style={s.totalsGrid}>
            <View style={s.totalTile}>
              <Text style={s.totalTileLabel}>TOTAL BILLING</Text>
              <Text style={s.totalTileValue}>{money(authoritativeTotal)}</Text>
            </View>
            <View style={s.totalTile}>
              <Text style={s.totalTileLabel}>ADVANCE USED</Text>
              <Text style={[s.totalTileValue, { color: '#7C3AED' }]}>{money(estimatedAdvance)}</Text>
            </View>
            <View style={s.totalTile}>
              <Text style={s.totalTileLabel}>RECEIVED NOW</Text>
              <Text style={[s.totalTileValue, { color: '#047857' }]}>{money(receivedNow)}</Text>
            </View>
            <View style={s.totalTile}>
              <Text style={s.totalTileLabel}>REMAINING DUE</Text>
              <Text style={[s.totalTileValue, { color: estimatedDue > 0 ? '#C2410C' : '#047857' }]}>
                {money(estimatedDue)}
              </Text>
            </View>
          </View>

          <View style={s.cardDivider} />

          <Field
            label="Vehicle & Delivery Notes"
            value={transportNotes}
            onChangeText={setTransportNotes}
            placeholder="e.g. Truck #UP16-AB-1234, Driver: Ramesh"
            multiline
          />
          <Field
            label="General Sale Notes"
            value={notes}
            onChangeText={setNotes}
            placeholder="Any other comments or reference notes..."
            multiline
          />
        </View>

        {message && (
          <Banner
            tone={message.type === 'error' ? 'error' : message.type === 'success' ? 'success' : 'info'}
            text={message.text}
          />
        )}

        {/* Submit CTA Button with safe area padding */}
        <PressableMotion
          scaleOnPress={0.98}
          style={[s.submitBtn, busy && s.disabled]}
          onPress={submit}
          disabled={busy}
        >
          {busy ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <View style={s.submitBtnContent}>
              <CheckCircle2 size={20} color="#FFFFFF" />
              <Text style={s.submitBtnText}>
                {isMaterial ? 'Create Material Sale' : 'Create Brick Sale'}
              </Text>
            </View>
          )}
        </PressableMotion>
      </ScrollView>
    </KeyboardAvoidingView>

      {/* 1. Customer Selection Bottom Sheet */}
      <Modal visible={customerModal} animationType="slide" transparent onRequestClose={() => setCustomerModal(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setCustomerModal(false)} />
          <View style={s.sheet}>
            <View style={s.sheetHandle} />
            <View style={s.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={s.modalIconTile}><Users size={16} color="#0D8A58" /></View>
                <View>
                  <Text style={s.modalTitle}>Select Customer</Text>
                  <Text style={s.modalSub}>{customers.data.length} registered customers</Text>
                </View>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <PressableMotion
                  scaleOnPress={0.95}
                  style={s.modalHeaderAddBtn}
                  onPress={() => {
                    setCustomerModal(false);
                    setAddCustomerModal(true);
                  }}
                >
                  <Plus size={14} color="#C2410C" strokeWidth={2.5} />
                  <Text style={s.modalHeaderAddBtnText}>Add</Text>
                </PressableMotion>
                <Pressable onPress={() => setCustomerModal(false)} hitSlop={8}>
                  <X size={20} color="#64748B" />
                </Pressable>
              </View>
            </View>

            <View style={s.searchBox}>
              <Search size={15} color="#94A3B8" />
              <TextInput
                style={s.searchInput}
                placeholder="Search customer by name, mobile, GSTIN..."
                placeholderTextColor="#94A3B8"
                value={customerSearch}
                onChangeText={setCustomerSearch}
                autoCorrect={false}
              />
              {customerSearch ? (
                <Pressable onPress={() => setCustomerSearch('')} hitSlop={6}>
                  <X size={14} color="#94A3B8" />
                </Pressable>
              ) : null}
            </View>

            <ScrollView style={s.modalScroll} keyboardShouldPersistTaps="handled">
              {filteredCustomers.length > 0 ? (
                filteredCustomers.map((row) => {
                  const isSelected = customerId === row.id;
                  return (
                    <PressableMotion
                      key={row.id}
                      scaleOnPress={0.98}
                      style={[s.optionCard, isSelected && s.optionCardSelected]}
                      onPress={() => {
                        setCustomerId(row.id);
                        setCustomerModal(false);
                      }}
                    >
                      <View style={[s.optionAvatar, isSelected && s.optionAvatarSelected]}>
                        <Text style={[s.optionAvatarText, isSelected && s.optionAvatarTextSelected]}>
                          {getInitials(row.name)}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[s.optionName, isSelected && s.optionNameSelected]} numberOfLines={1}>
                          {row.name}
                        </Text>
                        <Text style={s.optionSub} numberOfLines={1}>
                          {row.mobile ? `📱 ${row.mobile}` : 'No phone'}
                          {row.state ? ` · ${row.state}` : ''}
                          {row.gstin ? ` · GSTIN: ${row.gstin}` : ''}
                        </Text>
                      </View>
                      {isSelected && (
                        <View style={s.checkCircle}>
                          <Check size={12} color="#FFFFFF" strokeWidth={3} />
                        </View>
                      )}
                    </PressableMotion>
                  );
                })
              ) : (
                <View style={s.emptyBox}>
                  <Text style={s.emptyBoxText}>{`No customers found matching "${customerSearch}"`}</Text>
                  <PressableMotion
                    scaleOnPress={0.96}
                    style={s.emptyAddBtn}
                    onPress={() => {
                      setCustomerModal(false);
                      setAddCustomerModal(true);
                    }}
                  >
                    <Plus size={14} color="#C2410C" strokeWidth={2.5} />
                    <Text style={s.emptyAddBtnText}>Add New Customer</Text>
                  </PressableMotion>
                </View>
              )}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* 2. Item Selection Bottom Sheet */}
      <Modal visible={itemModal} animationType="slide" transparent onRequestClose={() => setItemModal(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setItemModal(false)} />
          <View style={s.sheet}>
            <View style={s.sheetHandle} />
            <View style={s.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={s.modalIconTile}>
                  {isMaterial ? <Truck size={16} color="#0D8A58" /> : <Package size={16} color="#0D8A58" />}
                </View>
                <View>
                  <Text style={s.modalTitle}>{isMaterial ? 'Select Sellable Material' : 'Select Brick Size'}</Text>
                  <Text style={s.modalSub}>{itemRows.length} available options</Text>
                </View>
              </View>
              <Pressable onPress={() => setItemModal(false)} hitSlop={8}>
                <X size={20} color="#64748B" />
              </Pressable>
            </View>

            <View style={s.searchBox}>
              <Search size={15} color="#94A3B8" />
              <TextInput
                style={s.searchInput}
                placeholder="Search item by name or code..."
                placeholderTextColor="#94A3B8"
                value={itemSearch}
                onChangeText={setItemSearch}
                autoCorrect={false}
              />
              {itemSearch ? (
                <Pressable onPress={() => setItemSearch('')} hitSlop={6}>
                  <X size={14} color="#94A3B8" />
                </Pressable>
              ) : null}
            </View>

            <ScrollView style={s.modalScroll} keyboardShouldPersistTaps="handled">
              {filteredItems.map((row) => {
                const id = 'materialId' in row ? row.materialId : row.id;
                const isSelected = itemId === id;
                const subtitle =
                  'materialId' in row
                    ? `${row.currentQuantity} ${row.unitCode} available · Rate: ${row.defaultSaleRate ? money(row.defaultSaleRate) : 'Custom'}`
                    : `${row.sizeLabel || row.code || 'Standard'}`;

                return (
                  <PressableMotion
                    key={id}
                    scaleOnPress={0.98}
                    style={[s.optionCard, isSelected && s.optionCardSelected]}
                    onPress={() => {
                      setItemId(id);
                      if ('materialId' in row && row.defaultSaleRate) setRate(row.defaultSaleRate);
                      setItemModal(false);
                    }}
                  >
                    <View style={[s.optionAvatar, isSelected && s.optionAvatarSelected]}>
                      {isMaterial ? <Truck size={16} color="#0D8A58" /> : <Layers size={16} color="#0D8A58" />}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[s.optionName, isSelected && s.optionNameSelected]} numberOfLines={1}>
                        {row.name}
                      </Text>
                      <Text style={s.optionSub} numberOfLines={1}>{subtitle}</Text>
                    </View>
                    {isSelected && (
                      <View style={s.checkCircle}>
                        <Check size={12} color="#FFFFFF" strokeWidth={3} />
                      </View>
                    )}
                  </PressableMotion>
                );
              })}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* 3. Cashier Selection Bottom Sheet */}
      <Modal visible={cashierModal} animationType="slide" transparent onRequestClose={() => setCashierModal(false)}>
        <View style={s.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setCashierModal(false)} />
          <View style={s.sheet}>
            <View style={s.sheetHandle} />
            <View style={s.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={s.modalIconTile}><UserCheck size={16} color="#0D8A58" /></View>
                <Text style={s.modalTitle}>Select Cashier / Collector</Text>
              </View>
              <Pressable onPress={() => setCashierModal(false)} hitSlop={8}>
                <X size={20} color="#64748B" />
              </Pressable>
            </View>

            <ScrollView style={s.modalScroll} keyboardShouldPersistTaps="handled">
              {(cashiers.data ?? []).filter((r) => r.isActive).map((r) => {
                const isSelected = cashierId === r.id;
                return (
                  <PressableMotion
                    key={r.id}
                    scaleOnPress={0.98}
                    style={[s.optionCard, isSelected && s.optionCardSelected]}
                    onPress={() => {
                      setCashierId(r.id);
                      setCashierModal(false);
                    }}
                  >
                    <View style={[s.optionAvatar, isSelected && s.optionAvatarSelected]}>
                      <Text style={[s.optionAvatarText, isSelected && s.optionAvatarTextSelected]}>
                        {getInitials(r.user.fullName)}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[s.optionName, isSelected && s.optionNameSelected]}>{r.user.fullName}</Text>
                      <Text style={s.optionSub}>Authorized Cash Collector</Text>
                    </View>
                    {isSelected && (
                      <View style={s.checkCircle}>
                        <Check size={12} color="#FFFFFF" strokeWidth={3} />
                      </View>
                    )}
                  </PressableMotion>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* 4. Quick Add Customer Modal */}
      <Modal visible={addCustomerModal} animationType="slide" transparent onRequestClose={() => setAddCustomerModal(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setAddCustomerModal(false)} />
          <View style={s.sheet}>
            <View style={s.sheetHandle} />
            <View style={s.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                <View style={s.modalIconTile}>
                  <Users size={16} color="#047857" strokeWidth={2.2} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.modalTitle}>Add New Customer</Text>
                  <Text style={s.modalSub}>Create buyer ledger for billing & sales</Text>
                </View>
              </View>
              <Pressable onPress={() => setAddCustomerModal(false)} hitSlop={8}>
                <X size={20} color="#64748B" />
              </Pressable>
            </View>

            <ScrollView
              style={s.modalScroll}
              contentContainerStyle={s.modalScrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {newCustomerError && <Banner tone="error" text={newCustomerError} />}
              <Field
                label="Customer / Business Name *"
                value={newCustomerName}
                onChangeText={setNewCustomerName}
                editable={true}
                placeholder="Full name or company name"
              />
              <Field
                label="Mobile Number (Optional)"
                value={newCustomerMobile}
                onChangeText={(v) => setNewCustomerMobile(v.replace(/\D/g, '').slice(0, 10))}
                editable={true}
                keyboardType="phone-pad"
                placeholder="10-digit mobile number"
              />
              <Field
                label="GSTIN (Optional)"
                value={newCustomerGstin}
                onChangeText={(v) => setNewCustomerGstin(v.toUpperCase().slice(0, 15))}
                editable={true}
                placeholder="15-character GSTIN"
                autoCapitalize="characters"
              />
              <View style={s.field}>
                <Text style={s.fieldLabel}>
                  State {invoiceType === 'GST' || newCustomerGstin ? '(Required for GST)' : '(Optional)'}
                </Text>
                <PressableMotion
                  scaleOnPress={0.98}
                  style={s.dropdownTriggerCard}
                  onPress={() => setStateModal(true)}
                >
                  <View style={s.dropdownTriggerLeft}>
                    <View style={s.dropdownIconTile}>
                      <Building2 size={16} color="#047857" strokeWidth={2.2} />
                    </View>
                    <View style={s.dropdownTextCol}>
                      <Text style={newCustomerState ? s.dropdownSelectedTitle : s.dropdownPlaceholderTitle}>
                        {newCustomerState || 'Select State'}
                      </Text>
                      <Text style={s.dropdownSelectedSub}>
                        {newCustomerState ? 'Place of supply state' : 'Tap to choose customer state'}
                      </Text>
                    </View>
                  </View>
                  <View style={s.dropdownChevronPill}>
                    <ChevronDown size={15} color="#64748B" strokeWidth={2.2} />
                  </View>
                </PressableMotion>
              </View>
              <Field
                label="Billing / Delivery Address (Optional)"
                value={newCustomerAddress}
                onChangeText={setNewCustomerAddress}
                editable={true}
                placeholder="Address details"
                multiline
              />

              <PressableMotion
                scaleOnPress={0.98}
                style={[s.primaryBtn, creatingCustomer && s.disabled]}
                onPress={createCustomer}
                disabled={creatingCustomer}
              >
                {creatingCustomer ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <CheckCircle2 size={18} color="#FFFFFF" />
                    <Text style={s.primaryBtnText}>Save & Select Customer</Text>
                  </View>
                )}
              </PressableMotion>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* 5. State Selector Bottom Sheet */}
      <Modal visible={stateModal} animationType="slide" transparent onRequestClose={() => setStateModal(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setStateModal(false)} />
          <View style={s.sheet}>
            <View style={s.sheetHandle} />
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>Select Customer State</Text>
              <Pressable onPress={() => setStateModal(false)} hitSlop={8}>
                <X size={20} color="#64748B" />
              </Pressable>
            </View>

            <View style={s.searchBox}>
              <Search size={15} color="#94A3B8" />
              <TextInput
                style={s.searchInput}
                placeholder="Search state..."
                placeholderTextColor="#94A3B8"
                value={stateSearch}
                onChangeText={setStateSearch}
                autoCorrect={false}
              />
              {stateSearch ? (
                <Pressable onPress={() => setStateSearch('')} hitSlop={6}>
                  <X size={14} color="#94A3B8" />
                </Pressable>
              ) : null}
            </View>

            <ScrollView style={s.modalScroll} keyboardShouldPersistTaps="handled">
              {filteredStates.map((st) => (
                <PressableMotion
                  key={st}
                  scaleOnPress={0.98}
                  style={[s.stateRow, newCustomerState === st && s.stateRowActive]}
                  onPress={() => {
                    setNewCustomerState(st);
                    setStateModal(false);
                    setStateSearch('');
                  }}
                >
                  <Text style={[s.stateText, newCustomerState === st && s.stateTextActive]}>{st}</Text>
                  {newCustomerState === st && <Check size={18} color="#0D8A58" strokeWidth={3} />}
                </PressableMotion>
              ))}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </Screen>
  );
}

function Field(props: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  editable?: boolean;
  placeholder?: string;
  keyboardType?: 'default' | 'decimal-pad' | 'phone-pad' | 'number-pad';
  multiline?: boolean;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
}) {
  return (
    <View style={s.field}>
      <Text style={s.fieldLabel}>{props.label}</Text>
      <TextInput
        style={[s.input, props.multiline && s.textarea, props.editable === false && s.readonly]}
        value={props.value}
        onChangeText={props.onChangeText}
        editable={props.editable !== false}
        placeholder={props.placeholder}
        placeholderTextColor="#94A3B8"
        keyboardType={props.keyboardType ?? 'default'}
        multiline={props.multiline}
        autoCapitalize={props.autoCapitalize}
      />
    </View>
  );
}

function SummaryRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={[s.summaryRow, strong && s.summaryRowStrong]}>
      <Text style={[s.summaryLabel, strong && s.bold]}>{label}</Text>
      <Text style={[s.summaryVal, strong && s.summaryValStrong]}>{value}</Text>
    </View>
  );
}

function Banner({ tone, text }: { tone: 'error' | 'warning' | 'success' | 'info'; text: string }) {
  return (
    <View
      style={[
        s.banner,
        tone === 'error' && s.bannerError,
        tone === 'warning' && s.bannerWarning,
        tone === 'success' && s.bannerSuccess,
      ]}
    >
      {tone === 'error' && <AlertCircle size={16} color="#DC2626" />}
      {tone === 'warning' && <AlertTriangle size={16} color="#D97706" />}
      {tone === 'success' && <CheckCircle2 size={16} color="#0D8A58" />}
      {tone === 'info' && <Info size={16} color="#0284C7" />}
      <Text
        style={[
          s.bannerText,
          tone === 'error' && s.bannerErrorText,
          tone === 'warning' && s.bannerWarningText,
          tone === 'success' && s.bannerSuccessText,
        ]}
      >
        {text}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  screenSafeArea: { backgroundColor: '#C8EAD9' },
  screenContent: { padding: 0, backgroundColor: '#F8F9FA', flexGrow: 1 },
  keyboardContainer: { flex: 1 },
  scrollView: { flex: 1, backgroundColor: '#F8F9FA' },
  scrollContent: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 64, gap: 14 },

  /* Header GST Action Button */
  headerGstBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 10,
    paddingVertical: 5.5,
    borderRadius: 8,
  },
  headerGstText: { color: '#047857', fontWeight: '800', fontSize: 12 },

  /* Warning Card */
  warningCard: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 14,
    padding: 14,
    gap: 6,
  },
  warningHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  warningTitle: { fontSize: 13.5, fontWeight: '800', color: '#92400E' },
  warningText: { fontSize: 12, color: '#92400E', lineHeight: 17 },
  warningLinkBtn: { alignSelf: 'flex-start', marginTop: 4 },
  warningLinkText: { color: '#C2410C', fontWeight: '800', fontSize: 12 },

  /* Section Card */
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E6E9EE',
    padding: 16,
    gap: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 2 },
  sectionIconTile: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#E8F8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: { fontSize: 15.5, fontWeight: '700', color: '#0F172A', letterSpacing: -0.2 },
  sectionSub: { fontSize: 12, color: '#64748B', marginTop: 1 },

  addCustomerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    backgroundColor: '#F0FDF4',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  addCustomerBtnPlus: {
    fontSize: 13,
    fontWeight: '800',
    color: '#047857',
    lineHeight: 14,
  },
  addCustomerBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#047857',
  },

  /* Dropdown Trigger Cards */
  dropdownTriggerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 11,
    gap: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 2.5,
    elevation: 1,
  },
  dropdownTriggerCardActive: {
    borderColor: '#86EFAC',
    backgroundColor: '#F0FDF4',
  },
  dropdownTriggerCardEmpty: {
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  dropdownTriggerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  dropdownIconTile: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropdownIconTileActive: {
    backgroundColor: '#DCFCE7',
  },
  dropdownAvatarInitials: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#047857',
  },
  dropdownTextCol: {
    flex: 1,
  },
  dropdownTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  dropdownSelectedTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  dropdownSelectedSub: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 1,
    fontWeight: '500',
  },
  dropdownPlaceholderTitle: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#64748B',
  },
  dropdownPlaceholderSub: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 1,
  },
  dropdownChevronPill: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },

  advanceBadgePill: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
  },
  advanceBadgePillText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#1D4ED8',
  },
  unitBadgePill: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
  },
  unitBadgePillText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#166534',
  },

  customerMetaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chipSuccess: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  chipSuccessText: { fontSize: 11, fontWeight: '800', color: '#15803D' },
  chipNeutral: { backgroundColor: '#F1F5F9', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  chipNeutralText: { fontSize: 11, fontWeight: '700', color: '#475569' },
  chipState: { backgroundColor: '#F1F5F9', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  chipStateText: { fontSize: 11, fontWeight: '700', color: '#475569' },

  itemTotalChip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 2,
  },
  itemTotalChipLabel: {
    fontSize: 12,
    color: '#166534',
    fontWeight: '600',
  },
  itemTotalChipValue: {
    fontSize: 13.5,
    color: '#047857',
    fontWeight: '800',
  },

  /* Inputs */
  field: { gap: 6, flex: 1 },
  fieldLabel: { fontSize: 12.5, fontWeight: '700', color: '#334155', letterSpacing: -0.1 },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    color: '#0F172A',
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14.5,
    fontWeight: '600',
  },
  textarea: { minHeight: 74, textAlignVertical: 'top' },
  readonly: { backgroundColor: '#F8FAFC', color: '#64748B' },
  row: { flexDirection: 'row', gap: 10 },
  cardDivider: { height: 1, backgroundColor: '#F1F5F9', marginVertical: 4 },

  stockBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderRadius: 10,
    padding: 10,
  },
  stockBarNormal: { backgroundColor: '#ECFDF5' },
  stockBarDanger: { backgroundColor: '#FEF2F2' },
  stockBarTextNormal: { fontSize: 12, color: '#047857' },
  stockBarTextDanger: { fontSize: 12, color: '#DC2626' },
  bold: { fontWeight: '800' },

  valuationBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F0F9FF',
    padding: 9,
    borderRadius: 10,
  },
  valuationText: { fontSize: 11.5, color: '#0369A1', fontWeight: '600' },

  /* Segmented Controls & Tabs */
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: 14,
    padding: 4,
  },
  tabButton: {
    flex: 1,
    minHeight: 44,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 11,
  },
  tabButtonActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  tabButtonText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#64748B',
  },
  tabButtonTextActive: {
    color: '#047857',
    fontWeight: '700',
  },

  choiceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 12,
    backgroundColor: '#FFFFFF',
  },
  choiceCardActive: { borderColor: '#047857', backgroundColor: '#F0FDF4' },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#94A3B8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioCircleActive: { borderColor: '#047857' },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#047857' },
  choiceTitle: { fontSize: 13.5, fontWeight: '700', color: '#0F172A' },
  choiceTitleActive: { color: '#047857', fontWeight: '800' },
  choiceSub: { fontSize: 11, color: '#64748B', marginTop: 1, lineHeight: 15 },

  /* Section 4 Preview */
  previewContent: { gap: 6 },
  previewLoading: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 },
  previewLoadingText: { fontSize: 12.5, color: '#64748B', fontWeight: '600' },
  previewEmpty: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 8 },
  previewEmptyText: { fontSize: 12, color: '#64748B', flex: 1, lineHeight: 17 },

  docBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#DCFCE7',
    borderWidth: 1,
    borderColor: '#86EFAC',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginBottom: 4,
  },
  docBadgeText: { fontSize: 10.5, fontWeight: '900', color: '#047857', letterSpacing: 0.5 },
  taxDetailsBadge: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    padding: 8,
    marginTop: 4,
    marginBottom: 4,
  },
  taxDetailsBadgeText: { fontSize: 11, color: '#475569', fontWeight: '600', textAlign: 'center' },

  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  summaryRowStrong: {
    paddingTop: 6,
  },
  summaryLabel: { fontSize: 13, color: '#64748B' },
  summaryVal: { fontSize: 13.5, color: '#0F172A', fontWeight: '700' },
  summaryValStrong: { fontSize: 14.5, color: '#047857', fontWeight: '900' },

  grandTotalBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#0F172A',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginTop: 8,
  },
  grandTotalLabel: { color: '#94A3B8', fontSize: 13.5, fontWeight: '700' },
  grandTotalValue: { color: '#34D399', fontSize: 18, fontWeight: '900' },

  /* Section 5 Settlements */
  advanceToggleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F5F3FF',
    borderWidth: 1,
    borderColor: '#DDD6FE',
    borderRadius: 14,
    padding: 12,
  },
  advanceToggleTitle: { fontSize: 13.5, fontWeight: '800', color: '#5B21B6' },
  advanceToggleSub: { fontSize: 11, color: '#7C3AED', marginTop: 1 },

  paymentMethodGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  methodChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
  },
  methodChipActive: { borderColor: '#047857', backgroundColor: '#ECFDF5' },
  methodChipText: { fontSize: 12.5, fontWeight: '700', color: '#64748B' },
  methodChipTextActive: { color: '#047857' },

  totalsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 6,
  },
  totalTile: {
    flex: 1,
    minWidth: '46%',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 10,
  },
  totalTileLabel: { fontSize: 10, fontWeight: '800', color: '#64748B', letterSpacing: 0.4 },
  totalTileValue: { fontSize: 14.5, fontWeight: '900', color: '#0F172A', marginTop: 2 },

  /* Submit CTA */
  submitBtn: {
    minHeight: 52,
    backgroundColor: '#047857',
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#047857',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
    marginTop: 6,
    marginBottom: 36,
  },
  submitBtnContent: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  submitBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '900', letterSpacing: -0.2 },
  disabled: { opacity: 0.55 },

  /* Banner */
  banner: {
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bannerText: { fontSize: 12.5, lineHeight: 17, fontWeight: '600', flex: 1 },
  bannerError: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  bannerErrorText: { color: '#B91C1C' },
  bannerWarning: { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' },
  bannerWarningText: { color: '#92400E' },
  bannerSuccess: { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' },
  bannerSuccessText: { color: '#047857' },

  /* Bottom Sheets */
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.5)', justifyContent: 'flex-end' },
  sheet: {
    maxHeight: '88%',
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 18,
    gap: 12,
  },
  sheetHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CBD5E1',
    alignSelf: 'center',
    marginBottom: 4,
  },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modalIconTile: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: { color: '#0F172A', fontSize: 17, fontWeight: '900' },
  modalSub: { color: '#64748B', fontSize: 11 },
  modalHeaderAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: '#F0FDF4',
  },
  modalHeaderAddBtnText: { color: '#047857', fontSize: 11.5, fontWeight: '800' },
  modalScroll: { flexShrink: 1, maxHeight: 460 },
  modalScrollContent: { gap: 14, paddingBottom: 28 },

  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    minHeight: 44,
    backgroundColor: '#F8FAFC',
  },
  searchInput: { flex: 1, color: '#0F172A', fontSize: 14 },

  optionCard: {
    minHeight: 56,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E2E8F0',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    gap: 10,
  },
  optionCardSelected: { backgroundColor: '#F0FDF4' },
  optionAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionAvatarSelected: { backgroundColor: '#DCFCE7' },
  optionAvatarText: { fontSize: 13, fontWeight: '800', color: '#475569' },
  optionAvatarTextSelected: { color: '#166534' },
  optionName: { fontSize: 14.5, fontWeight: '800', color: '#0F172A' },
  optionNameSelected: { color: '#047857' },
  optionSub: { fontSize: 11.5, color: '#64748B', marginTop: 1 },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#047857',
    alignItems: 'center',
    justifyContent: 'center',
  },

  emptyBox: { padding: 24, alignItems: 'center', gap: 10 },
  emptyBoxText: { fontSize: 13, color: '#64748B', textAlign: 'center' },
  emptyAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: '#F0FDF4',
  },
  emptyAddBtnText: { color: '#047857', fontSize: 13, fontWeight: '800' },

  stateRow: {
    minHeight: 48,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E2E8F0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  stateRowActive: { backgroundColor: '#F0FDF4' },
  stateText: { fontSize: 14, color: '#0F172A', fontWeight: '600' },
  stateTextActive: { color: '#047857', fontWeight: '800' },

  primaryBtn: {
    minHeight: 50,
    backgroundColor: '#047857',
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#047857',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
    marginTop: 10,
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '900', fontSize: 15 },
});
