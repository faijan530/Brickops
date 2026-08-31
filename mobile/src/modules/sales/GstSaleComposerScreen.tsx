import React, { useEffect, useMemo, useState } from 'react';
import * as Crypto from 'expo-crypto';
import {
  ActivityIndicator,
  Modal,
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
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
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
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(numberOrZero(value));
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
  const online = access !== 'OFFLINE_LAST_VERIFIED';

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

  const gstSelectedItemReady = invoiceType !== 'GST' || Boolean(setup.data?.readiness.registrationReady && setupItem?.ready);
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
          ? [{ itemType: 'MATERIAL', materialId: debouncedPreviewInput.itemId, quantity: debouncedPreviewInput.quantity, rate: debouncedPreviewInput.rate }]
          : [{ itemType: 'FINISHED_GOOD', brickSizeId: debouncedPreviewInput.itemId, quantity: debouncedPreviewInput.quantity, rate: debouncedPreviewInput.rate }],
      }),
    enabled: validForPreview,
    retry: false,
    staleTime: 0,
  });

  const authoritativeTotal = online
    ? numberOrZero(preview.data?.totalAmount)
    : invoiceType === 'NON_GST'
      ? localNonGstTotal
      : 0;
  const availableAdvance = numberOrZero(summary.data?.availableAdvance);
  const estimatedAdvance = useAdvance ? Math.min(availableAdvance, authoritativeTotal) : 0;
  const afterAdvance = Math.max(0, authoritativeTotal - estimatedAdvance);
  const receivedNow = paymentMode === 'PAID'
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
    return customers.data.filter((row) =>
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

  const createCustomer = async () => {
    setNewCustomerError(null);
    if (newCustomerName.trim().length < 2) return setNewCustomerError('Please enter the customer name.');
    if (newCustomerMobile.trim() && !/^[6-9]\d{9}$/.test(newCustomerMobile.trim())) {
      return setNewCustomerError('Please enter a valid 10-digit mobile number.');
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
      setMessage({ type: 'success', text: `${created.name} added and selected.` });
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
      return setMessage({ type: 'error', text: 'Material resale needs internet so BrickOps can verify live stock and weighted-average cost.' });
    }
    if (invoiceType === 'GST' && !online) {
      return setMessage({ type: 'error', text: 'GST billing needs internet so BrickOps can verify the current GST settings and tax amount.' });
    }
    if (invoiceType === 'GST' && !setup.data?.readiness.registrationReady) {
      return setMessage({ type: 'error', text: 'GST billing is not ready for this plant. Complete GST & Tax Settings first.' });
    }
    if (invoiceType === 'GST' && !setupItem?.ready) {
      return setMessage({ type: 'error', text: `GST details are missing for ${selectedItemName ?? 'this item'}. Add its HSN and GST rate in GST & Tax Settings.` });
    }
    if (online && preview.isError) {
      return setMessage({ type: 'error', text: (preview.error as any)?.userMessage ?? (preview.error as any)?.message ?? 'Please fix the tax preview error before creating this sale.' });
    }
    if (online && !preview.data) {
      return setMessage({ type: 'error', text: 'Please wait for the server tax preview before creating the sale.' });
    }
    if (online && qty > availableStock) {
      return setMessage({ type: 'error', text: `Not enough stock. Available quantity is ${availableStock}.` });
    }
    if (isMaterial && (!selectedMaterial?.isTrusted || selectedMaterial.costStatus !== 'TRUSTED')) {
      return setMessage({ type: 'error', text: 'Confirm this material cost baseline in Material Sale Settings before selling it.' });
    }
    if (paymentMode === 'PARTIAL' && (receivedNow <= 0 || receivedNow >= afterAdvance)) {
      return setMessage({ type: 'error', text: 'For partial payment, enter an amount greater than zero and lower than the remaining amount.' });
    }
    if (receivedNow > afterAdvance) return setMessage({ type: 'error', text: 'Received amount cannot be higher than the remaining amount.' });
    if (receivedNow > 0 && !cashierId) return setMessage({ type: 'error', text: 'Please select the cashier/collector for the received amount.' });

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
      setMessage({ type: 'success', text: 'Sale created successfully.' });
      if (saleId) setTimeout(() => router.replace(`/sales/${saleId}`), 250);
      else setTimeout(() => router.replace('/sales'), 250);
    } catch (error: any) {
      setMessage({ type: 'error', text: error?.userMessage ?? error?.message ?? "We couldn't create this sale. Please check the details and try again." });
    } finally {
      setBusy(false);
    }
  };

  const previewLine = preview.data?.lines?.[0];
  const showGstReadinessWarning = invoiceType === 'GST' && online && (!setup.data?.readiness.registrationReady || (itemId && !setupItem?.ready));

  return (
    <Screen>
      <BrickScreenHeader
        title={isMaterial ? 'Sell Purchased Material' : 'New Brick Sale'}
        subtitle="Choose GST or Non-GST. BrickOps calculates tax on the server before posting."
        showBack
        rightAction={
          <Pressable style={s.headerAction} onPress={() => router.push('/sales/gst-settings')}>
            <Text style={s.headerActionText}>GST Settings</Text>
          </Pressable>
        }
      />

      {!online && (
        <Banner tone="warning" text={invoiceType === 'GST' || isMaterial
          ? 'Internet is required for this sale because live GST/stock details must be verified.'
          : 'You are offline. Non-GST brick sales can be queued and synced later.'} />
      )}

      {showGstReadinessWarning && (
        <View style={s.warningCard}>
          <Text style={s.warningTitle}>GST setup needs attention</Text>
          <Text style={s.warningText}>
            {!setup.data?.readiness.registrationReady
              ? 'Plant GST registration is not ready.'
              : `HSN / GST rate is missing for ${selectedItemName ?? 'the selected item'}.`}
          </Text>
          <Pressable style={s.linkButton} onPress={() => router.push('/sales/gst-settings')}>
            <Text style={s.linkButtonText}>Open GST & Tax Settings</Text>
          </Pressable>
        </View>
      )}

      <Card title="1. Customer">
        <Pressable style={s.selector} onPress={() => setCustomerModal(true)}>
          <Text style={selectedCustomer ? s.selectorValue : s.selectorPlaceholder}>
            {selectedCustomer ? `${selectedCustomer.name}${selectedCustomer.mobile ? ` · ${selectedCustomer.mobile}` : ''}` : 'Select customer'}
          </Text>
          <Text style={s.chevron}>⌄</Text>
        </Pressable>
        {selectedCustomer && invoiceType === 'GST' && (
          <Text style={s.helperText}>
            GST: {selectedCustomer.gstin || 'Unregistered customer'} · State: {selectedCustomer.state || 'Not set'}
          </Text>
        )}
        <Pressable style={s.secondaryButton} onPress={() => setAddCustomerModal(true)} disabled={!online}>
          <Text style={s.secondaryButtonText}>+ Add Customer</Text>
        </Pressable>
      </Card>

      <Card title={`2. ${isMaterial ? 'Material' : 'Brick'} & Quantity`}>
        <Pressable style={s.selector} onPress={() => setItemModal(true)}>
          <Text style={selectedItemName ? s.selectorValue : s.selectorPlaceholder}>{selectedItemName || `Select ${isMaterial ? 'material' : 'brick size'}`}</Text>
          <Text style={s.chevron}>⌄</Text>
        </Pressable>
        <View style={s.row}>
          <Field label="Quantity" value={quantity} onChangeText={setQuantity} keyboardType="decimal-pad" placeholder="0" />
          <Field label={isMaterial && selectedMaterial ? `Rate / ${selectedMaterial.unitCode}` : 'Rate / unit'} value={rate} onChangeText={setRate} keyboardType="decimal-pad" placeholder="0.00" />
        </View>
        {itemId && online && (
          <View style={s.stockStrip}>
            <Text style={s.stockText}>Available: <Text style={s.bold}>{availableStock}</Text>{isMaterial && selectedMaterial ? ` ${selectedMaterial.unitCode}` : ''}</Text>
            <Text style={s.stockText}>After sale: <Text style={s.bold}>{Math.max(0, availableStock - qty)}</Text></Text>
          </View>
        )}
        {isMaterial && selectedMaterial && (
          <Text style={s.helperText}>WAC status: {selectedMaterial.costStatus} · Average cost: {selectedMaterial.averageUnitCost ? money(selectedMaterial.averageUnitCost) : 'Not set'}</Text>
        )}
      </Card>

      <Card title="3. Billing">
        <Text style={s.label}>Invoice Type</Text>
        <View style={s.segmentRow}>
          <Segment selected={invoiceType === 'NON_GST'} label="Non-GST Bill" onPress={() => setInvoiceType('NON_GST')} />
          <Segment selected={invoiceType === 'GST'} label="GST Bill" onPress={() => setInvoiceType('GST')} />
        </View>

        {invoiceType === 'GST' && (
          <>
            <Text style={[s.label, { marginTop: 14 }]}>Price Entry</Text>
            <View style={s.optionStack}>
              <Choice
                selected={pricingTaxMode === 'EXCLUSIVE_OF_TAX'}
                title="Price before GST"
                subtitle="GST will be added to the entered rate"
                onPress={() => setPricingTaxMode('EXCLUSIVE_OF_TAX')}
              />
              <Choice
                selected={pricingTaxMode === 'INCLUSIVE_OF_TAX'}
                title="Price already includes GST"
                subtitle="No extra GST will be added; tax is separated from the entered price"
                onPress={() => setPricingTaxMode('INCLUSIVE_OF_TAX')}
              />
            </View>
          </>
        )}

        <Field label="Transportation Charge (Optional)" value={transport} onChangeText={setTransport} keyboardType="decimal-pad" placeholder="0.00" />
      </Card>

      <Card title="4. Server Tax Preview">
        {!online && invoiceType === 'NON_GST' && !isMaterial ? (
          <View>
            <Text style={s.helperText}>Offline estimate. The server will verify the sale when it syncs.</Text>
            <SummaryRow label="Sale Value" value={money(qty * saleRate)} />
            <SummaryRow label="Transport" value={money(transportAmount)} />
            <SummaryRow label="Total" value={money(localNonGstTotal)} strong />
          </View>
        ) : preview.isFetching ? (
          <View style={s.loadingRow}><ActivityIndicator color="#0D8A58" /><Text style={s.helperText}>Calculating on server…</Text></View>
        ) : preview.isError ? (
          <Banner tone="error" text={(preview.error as any)?.userMessage ?? (preview.error as any)?.message ?? 'Tax preview could not be calculated.'} />
        ) : preview.data ? (
          <View>
            <View style={s.documentBadge}><Text style={s.documentBadgeText}>{preview.data.documentType === 'TAX_INVOICE' ? 'TAX INVOICE' : preview.data.documentType === 'BILL_OF_SUPPLY' ? 'BILL OF SUPPLY' : 'NON-GST INVOICE'}</Text></View>
            <SummaryRow label="Item Value" value={money(preview.data.subtotalAmount)} />
            <SummaryRow label="Taxable Amount" value={money(preview.data.taxableAmount)} />
            {preview.data.invoiceType === 'GST' && <>
              <SummaryRow label="CGST" value={money(preview.data.cgstAmount)} />
              <SummaryRow label="SGST" value={money(preview.data.sgstAmount)} />
              <SummaryRow label="IGST" value={money(preview.data.igstAmount)} />
              <SummaryRow label="GST Total" value={money(preview.data.gstAmount)} />
              <Text style={s.helperText}>HSN / GST Rate: {previewLine?.hsnCode || '-'} / {numberOrZero(previewLine?.gstRate)}% · Place of Supply: {preview.data.placeOfSupplyStateCode || '-'}</Text>
            </>}
            <SummaryRow label="Grand Total" value={money(preview.data.totalAmount)} strong />
          </View>
        ) : (
          <Text style={s.helperText}>Select customer, item, quantity and rate to see the server-calculated amount.</Text>
        )}
      </Card>

      <Card title="5. Settlement">
        <View style={s.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={s.label}>Use available customer advance</Text>
            <Text style={s.helperText}>Available: {money(availableAdvance)}</Text>
          </View>
          <Switch value={useAdvance} onValueChange={setUseAdvance} />
        </View>
        <View style={s.segmentRow}>
          <Segment selected={paymentMode === 'DUE'} label="Due" onPress={() => setPaymentMode('DUE')} />
          <Segment selected={paymentMode === 'PARTIAL'} label="Partial" onPress={() => setPaymentMode('PARTIAL')} />
          <Segment selected={paymentMode === 'PAID'} label="Paid" onPress={() => setPaymentMode('PAID')} />
        </View>
        {paymentMode === 'PARTIAL' && <Field label="Received Now" value={partialReceived} onChangeText={setPartialReceived} keyboardType="decimal-pad" placeholder="0.00" />}
        {receivedNow > 0 && (
          <>
            <Text style={[s.label, { marginTop: 12 }]}>Payment Method</Text>
            <View style={s.segmentWrap}>
              {(['CASH', 'UPI', 'BANK_TRANSFER', 'CHEQUE'] as PaymentMethod[]).map((method) => (
                <Segment key={method} selected={paymentMethod === method} label={method === 'BANK_TRANSFER' ? 'Bank' : method} onPress={() => setPaymentMethod(method)} />
              ))}
            </View>
            <Pressable style={s.selector} onPress={() => setCashierModal(true)}>
              <Text style={cashierId ? s.selectorValue : s.selectorPlaceholder}>
                {cashiers.data?.find((row) => row.id === cashierId)?.user.fullName || 'Select cashier / collector'}
              </Text>
              <Text style={s.chevron}>⌄</Text>
            </Pressable>
          </>
        )}
        <View style={s.settlementGrid}>
          <MiniTotal label="Total" value={money(authoritativeTotal)} />
          <MiniTotal label="Advance Used" value={money(estimatedAdvance)} />
          <MiniTotal label="Received" value={money(receivedNow)} positive />
          <MiniTotal label="Customer Due" value={money(estimatedDue)} danger />
        </View>
      </Card>

      <Card title="6. Notes (Optional)">
        <Field label="Transportation Notes" value={transportNotes} onChangeText={setTransportNotes} placeholder="Vehicle, delivery, unloading details…" multiline />
        <Field label="Notes" value={notes} onChangeText={setNotes} placeholder="Any other sale note…" multiline />
      </Card>

      {message && <Banner tone={message.type === 'error' ? 'error' : message.type === 'success' ? 'success' : 'info'} text={message.text} />}

      <Pressable style={[s.primaryButton, busy && s.disabled]} onPress={submit} disabled={busy}>
        {busy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={s.primaryButtonText}>{isMaterial ? 'Create Material Sale' : 'Create Sale'}</Text>}
      </Pressable>

      <PickerModal visible={customerModal} title="Select Customer" search={customerSearch} setSearch={setCustomerSearch} onClose={() => setCustomerModal(false)}>
        {filteredCustomers.map((row) => (
          <Pressable key={row.id} style={s.pickerRow} onPress={() => { setCustomerId(row.id); setCustomerModal(false); }}>
            <View style={{ flex: 1 }}><Text style={s.pickerTitle}>{row.name}</Text><Text style={s.pickerSubtitle}>{row.mobile || 'No mobile'}{row.state ? ` · ${row.state}` : ''}</Text></View>
            {customerId === row.id && <Text style={s.check}>✓</Text>}
          </Pressable>
        ))}
      </PickerModal>

      <PickerModal visible={itemModal} title={isMaterial ? 'Select Material' : 'Select Brick Size'} search={itemSearch} setSearch={setItemSearch} onClose={() => setItemModal(false)}>
        {filteredItems.map((row) => {
          const id = 'materialId' in row ? row.materialId : row.id;
          const subtitle = 'materialId' in row
            ? `${row.currentQuantity} ${row.unitCode} available${row.defaultGstRate ? ` · GST ${row.defaultGstRate}%` : ''}`
            : row.sizeLabel || row.code || '';
          return (
            <Pressable
              key={id}
              style={s.pickerRow}
              onPress={() => {
                setItemId(id);
                if ('materialId' in row && row.defaultSaleRate) setRate(row.defaultSaleRate);
                setItemModal(false);
              }}
            >
              <View style={{ flex: 1 }}><Text style={s.pickerTitle}>{row.name}</Text><Text style={s.pickerSubtitle}>{subtitle}</Text></View>
              {itemId === id && <Text style={s.check}>✓</Text>}
            </Pressable>
          );
        })}
      </PickerModal>

      <PickerModal visible={cashierModal} title="Select Cashier / Collector" search="" setSearch={() => undefined} onClose={() => setCashierModal(false)} hideSearch>
        {(cashiers.data ?? []).filter((row) => row.isActive).map((row) => (
          <Pressable key={row.id} style={s.pickerRow} onPress={() => { setCashierId(row.id); setCashierModal(false); }}>
            <Text style={s.pickerTitle}>{row.user.fullName}</Text>{cashierId === row.id && <Text style={s.check}>✓</Text>}
          </Pressable>
        ))}
      </PickerModal>

      <Modal visible={addCustomerModal} animationType="slide" transparent onRequestClose={() => setAddCustomerModal(false)}>
        <View style={s.modalBackdrop}><View style={s.modalSheet}>
          <View style={s.modalHeader}><Text style={s.modalTitle}>Add Customer</Text><Pressable onPress={() => setAddCustomerModal(false)}><Text style={s.close}>✕</Text></Pressable></View>
          <ScrollView keyboardShouldPersistTaps="handled">
            {newCustomerError && <Banner tone="error" text={newCustomerError} />}
            <Field label="Customer / Business Name" value={newCustomerName} onChangeText={setNewCustomerName} placeholder="Customer name" />
            <Field label="Mobile (Optional)" value={newCustomerMobile} onChangeText={(v) => setNewCustomerMobile(v.replace(/\D/g, '').slice(0, 10))} keyboardType="phone-pad" placeholder="9876543210" />
            <Field label="GSTIN (Optional)" value={newCustomerGstin} onChangeText={(v) => setNewCustomerGstin(v.toUpperCase().slice(0, 15))} placeholder="15-character GSTIN" autoCapitalize="characters" />
            <Text style={s.label}>State {invoiceType === 'GST' || newCustomerGstin ? '(Required for GST)' : '(Optional)'}</Text>
            <Pressable style={s.selector} onPress={() => setStateModal(true)}><Text style={newCustomerState ? s.selectorValue : s.selectorPlaceholder}>{newCustomerState || 'Select state'}</Text><Text style={s.chevron}>⌄</Text></Pressable>
            <Field label="Address (Optional)" value={newCustomerAddress} onChangeText={setNewCustomerAddress} placeholder="Billing / delivery address" multiline />
            <Pressable style={[s.primaryButton, creatingCustomer && s.disabled]} onPress={createCustomer} disabled={creatingCustomer}>{creatingCustomer ? <ActivityIndicator color="#FFF" /> : <Text style={s.primaryButtonText}>Save Customer</Text>}</Pressable>
          </ScrollView>
        </View></View>
      </Modal>

      <Modal visible={stateModal} animationType="slide" transparent onRequestClose={() => setStateModal(false)}>
        <View style={s.modalBackdrop}><View style={s.modalSheet}>
          <View style={s.modalHeader}><Text style={s.modalTitle}>Select State</Text><Pressable onPress={() => setStateModal(false)}><Text style={s.close}>✕</Text></Pressable></View>
          <ScrollView>{INDIA_STATES.map((state) => <Pressable key={state} style={s.pickerRow} onPress={() => { setNewCustomerState(state); setStateModal(false); }}><Text style={s.pickerTitle}>{state}</Text>{newCustomerState === state && <Text style={s.check}>✓</Text>}</Pressable>)}</ScrollView>
        </View></View>
      </Modal>
    </Screen>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return <View style={s.card}><Text style={s.cardTitle}>{title}</Text>{children}</View>;
}

function Field(props: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'decimal-pad' | 'phone-pad';
  multiline?: boolean;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
}) {
  return <View style={s.field}><Text style={s.label}>{props.label}</Text><TextInput style={[s.input, props.multiline && s.textarea]} value={props.value} onChangeText={props.onChangeText} placeholder={props.placeholder} placeholderTextColor="#94A3B8" keyboardType={props.keyboardType ?? 'default'} multiline={props.multiline} autoCapitalize={props.autoCapitalize} /></View>;
}

function Segment({ selected, label, onPress }: { selected: boolean; label: string; onPress: () => void }) {
  return <Pressable style={[s.segment, selected && s.segmentSelected]} onPress={onPress}><Text style={[s.segmentText, selected && s.segmentTextSelected]}>{label}</Text></Pressable>;
}

function Choice({ selected, title, subtitle, onPress }: { selected: boolean; title: string; subtitle: string; onPress: () => void }) {
  return <Pressable style={[s.choice, selected && s.choiceSelected]} onPress={onPress}><View style={[s.radio, selected && s.radioSelected]}>{selected && <View style={s.radioDot} />}</View><View style={{ flex: 1 }}><Text style={s.choiceTitle}>{title}</Text><Text style={s.choiceSubtitle}>{subtitle}</Text></View></Pressable>;
}

function SummaryRow({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return <View style={s.summaryRow}><Text style={[s.summaryLabel, strong && s.bold]}>{label}</Text><Text style={[s.summaryValue, strong && s.grandTotal]}>{value}</Text></View>;
}

function MiniTotal({ label, value, positive, danger }: { label: string; value: string; positive?: boolean; danger?: boolean }) {
  return <View style={s.miniTotal}><Text style={s.miniLabel}>{label}</Text><Text style={[s.miniValue, positive && s.positive, danger && s.danger]}>{value}</Text></View>;
}

function Banner({ tone, text }: { tone: 'error' | 'warning' | 'success' | 'info'; text: string }) {
  return <View style={[s.banner, tone === 'error' && s.bannerError, tone === 'warning' && s.bannerWarning, tone === 'success' && s.bannerSuccess]}><Text style={[s.bannerText, tone === 'error' && s.bannerErrorText, tone === 'warning' && s.bannerWarningText, tone === 'success' && s.bannerSuccessText]}>{text}</Text></View>;
}

function PickerModal({ visible, title, search, setSearch, onClose, hideSearch = false, children }: { visible: boolean; title: string; search: string; setSearch: (value: string) => void; onClose: () => void; hideSearch?: boolean; children: React.ReactNode }) {
  return <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}><View style={s.modalBackdrop}><View style={s.modalSheet}><View style={s.modalHeader}><Text style={s.modalTitle}>{title}</Text><Pressable onPress={onClose}><Text style={s.close}>✕</Text></Pressable></View>{!hideSearch && <TextInput style={s.input} value={search} onChangeText={setSearch} placeholder="Search…" placeholderTextColor="#94A3B8" />}<ScrollView keyboardShouldPersistTaps="handled">{children}</ScrollView></View></View></Modal>;
}

const s = StyleSheet.create({
  headerAction: { borderWidth: 1, borderColor: '#0D8A58', backgroundColor: '#FFFFFF', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10 },
  headerActionText: { color: '#0D8A58', fontWeight: '800', fontSize: 12 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1, borderColor: '#E2E8F0', padding: 16, gap: 12 },
  cardTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  field: { gap: 6, flex: 1 },
  label: { fontSize: 12, fontWeight: '700', color: '#475569' },
  input: { minHeight: 48, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, backgroundColor: '#FFFFFF', paddingHorizontal: 13, paddingVertical: 10, color: '#0F172A', fontSize: 15 },
  textarea: { minHeight: 82, textAlignVertical: 'top' },
  selector: { minHeight: 50, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#FFFFFF' },
  selectorValue: { flex: 1, color: '#0F172A', fontSize: 15, fontWeight: '600' },
  selectorPlaceholder: { flex: 1, color: '#94A3B8', fontSize: 15 },
  chevron: { color: '#64748B', fontSize: 18 },
  row: { flexDirection: 'row', gap: 10 },
  helperText: { fontSize: 12, color: '#64748B', lineHeight: 17 },
  secondaryButton: { alignSelf: 'flex-start', borderWidth: 1, borderColor: '#C2410C', borderRadius: 10, paddingHorizontal: 13, paddingVertical: 9 },
  secondaryButtonText: { color: '#C2410C', fontWeight: '800' },
  segmentRow: { flexDirection: 'row', gap: 8 },
  segmentWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  segment: { flex: 1, minWidth: 78, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 11, paddingHorizontal: 10, paddingVertical: 11, alignItems: 'center', backgroundColor: '#FFFFFF' },
  segmentSelected: { borderColor: '#0D8A58', backgroundColor: '#E8F7F0' },
  segmentText: { color: '#475569', fontSize: 12, fontWeight: '700', textAlign: 'center' },
  segmentTextSelected: { color: '#087249' },
  optionStack: { gap: 8 },
  choice: { flexDirection: 'row', gap: 10, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, padding: 12, alignItems: 'center' },
  choiceSelected: { borderColor: '#0D8A58', backgroundColor: '#F0FAF5' },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: '#94A3B8', alignItems: 'center', justifyContent: 'center' },
  radioSelected: { borderColor: '#0D8A58' },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#0D8A58' },
  choiceTitle: { color: '#0F172A', fontWeight: '800', fontSize: 14 },
  choiceSubtitle: { color: '#64748B', fontSize: 11.5, marginTop: 2, lineHeight: 16 },
  stockStrip: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: '#ECFDF5', borderRadius: 10, padding: 11 },
  stockText: { color: '#047857', fontSize: 12 },
  bold: { fontWeight: '800' },
  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 5, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E2E8F0' },
  summaryLabel: { color: '#475569', fontSize: 13 },
  summaryValue: { color: '#0F172A', fontSize: 13, fontWeight: '700' },
  grandTotal: { fontSize: 17, color: '#0F172A' },
  documentBadge: { alignSelf: 'flex-start', backgroundColor: '#FFF7ED', borderColor: '#FDBA74', borderWidth: 1, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 5, marginBottom: 8 },
  documentBadgeText: { color: '#C2410C', fontSize: 11, fontWeight: '900' },
  switchRow: { flexDirection: 'row', alignItems: 'center' },
  settlementGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  miniTotal: { width: '48%', flexGrow: 1, borderRadius: 10, borderWidth: 1, borderColor: '#E2E8F0', padding: 10, backgroundColor: '#F8FAFC' },
  miniLabel: { color: '#64748B', fontSize: 11 },
  miniValue: { color: '#0F172A', fontSize: 14, fontWeight: '800', marginTop: 2 },
  positive: { color: '#059669' },
  danger: { color: '#DC2626' },
  primaryButton: { minHeight: 54, borderRadius: 14, backgroundColor: '#C2410C', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  primaryButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '900' },
  disabled: { opacity: 0.6 },
  warningCard: { backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#FDE68A', borderRadius: 14, padding: 14, gap: 7 },
  warningTitle: { color: '#92400E', fontSize: 14, fontWeight: '900' },
  warningText: { color: '#92400E', fontSize: 12, lineHeight: 17 },
  linkButton: { alignSelf: 'flex-start', marginTop: 2 },
  linkButtonText: { color: '#9A3412', textDecorationLine: 'underline', fontWeight: '800', fontSize: 12 },
  banner: { borderRadius: 12, padding: 12, backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE' },
  bannerText: { color: '#1E40AF', fontSize: 12.5, lineHeight: 18, fontWeight: '600' },
  bannerError: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  bannerErrorText: { color: '#B91C1C' },
  bannerWarning: { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' },
  bannerWarningText: { color: '#92400E' },
  bannerSuccess: { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' },
  bannerSuccessText: { color: '#047857' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'flex-end' },
  modalSheet: { maxHeight: '84%', backgroundColor: '#FFFFFF', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 16, gap: 12 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  modalTitle: { fontSize: 19, color: '#0F172A', fontWeight: '900' },
  close: { color: '#64748B', fontSize: 20, padding: 4 },
  pickerRow: { minHeight: 54, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E2E8F0', flexDirection: 'row', alignItems: 'center', paddingVertical: 9, paddingHorizontal: 3, gap: 8 },
  pickerTitle: { color: '#0F172A', fontSize: 14, fontWeight: '700' },
  pickerSubtitle: { color: '#64748B', fontSize: 11.5, marginTop: 2 },
  check: { color: '#0D8A58', fontSize: 18, fontWeight: '900' },
});
