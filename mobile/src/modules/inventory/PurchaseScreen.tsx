import React, { useEffect, useMemo, useState } from 'react';
import * as Crypto from 'expo-crypto';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  AlertTriangle,
  Banknote,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileText,
  Landmark,
  Layers,
  Receipt,
  Search,
  Smartphone,
  Trash2,
  Truck,
  Users,
  X,
} from 'lucide-react-native';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { useAppStore } from '@/core/state/app-store';
import {
  DEFAULT_LOCALE,
  formatCurrencyINR,
  formatDate,
  formatNumber,
  isSupportedLocale,
  type SupportedLocale,
} from '@/core/i18n';
import { readLatestDraft, saveDraft, deleteDraft } from '@/core/storage/drafts';
import { useDurableOptions } from '@/core/storage/use-durable-options';
import { enqueueOutbox } from '@/core/sync/outbox';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { BrickDatePickerModal } from '@/design-system/components/BrickDatePickerModal';
import { BrickConfirmModal } from '@/design-system/components/BrickConfirmModal';
import { MotionView, PressableMotion } from '@/design-system/motion';
import {
  IconCheck,
  IconRotateCcw,
  IconShieldAlert,
  IconShieldCheck,
  IconTruckPurchase,
  InventoryHeaderIllustration,
} from '@/design-system/components/BrickIcons';
import { managementApi, type MasterRow } from '@/modules/management/api';
import { vendorsApi } from '@/modules/vendors/api';
import { isValidGstin, isValidIndianMobile } from '@/modules/vendors/model';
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
  totalValue: string;
  transport: string;
  purchaseDate: string; // YYYY-MM-DD
  paymentStatus: PaymentStatus;
  paid: string;
  paymentMethod: PaymentMethod;
  cashierId: string;
  invoice: string;
  notes: string;
  paymentNotes: string;
  useAdvance: boolean;
  advanceChoice: 'DUE' | 'PAY_NOW';
}

type TabType = 'form' | 'entries';

const PAYMENT_METHODS: {
  id: PaymentMethod;
  label: string;
  sub: string;
  iconType: 'cash' | 'upi' | 'bank' | 'cheque';
}[] = [
  {
    id: 'CASH',
    label: 'Cash Payment',
    sub: 'Physical cash paid from plant cash desk',
    iconType: 'cash',
  },
  {
    id: 'UPI',
    label: 'UPI / QR',
    sub: 'Instant transfer via UPI handle / QR code',
    iconType: 'upi',
  },
  {
    id: 'BANK_TRANSFER',
    label: 'Bank Transfer',
    sub: 'Direct bank transfer / NEFT / IMPS',
    iconType: 'bank',
  },
  {
    id: 'CHEQUE',
    label: 'Cheque Payment',
    sub: 'Bank payee cheque or clearance voucher',
    iconType: 'cheque',
  },
];

function formatRateForInput(val: number): string {
  if (!Number.isFinite(val) || val < 0) return '';
  const str = val.toString();
  const parts = str.split('.');
  if (parts.length === 1 || !parts[1]) return val.toFixed(2);
  const decimals = parts[1];
  if (decimals.length <= 2) return val.toFixed(2);
  if (decimals.length > 4) return val.toFixed(4);
  return val.toString();
}

function getTodayDateString(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = (d.getMonth() + 1).toString().padStart(2, '0');
  const day = d.getDate().toString().padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getInitials(name?: string): string {
  if (!name) return 'V';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'V';
  if (parts.length === 1) {
    const first = parts[0] ?? '';
    return first.slice(0, 2).toUpperCase() || 'V';
  }
  const first = parts[0] ?? '';
  const second = parts[1] ?? '';
  const char1 = first[0] ?? '';
  const char2 = second[0] ?? '';
  return (char1 + char2).toUpperCase() || 'V';
}

const INITIAL_FORM: PurchaseDraft = {
  vendorId: '',
  materialId: '',
  quantity: '',
  rate: '',
  totalValue: '',
  transport: '0',
  purchaseDate: getTodayDateString(),
  paymentStatus: 'DUE',
  paid: '0',
  paymentMethod: 'CASH',
  cashierId: '',
  invoice: '',
  notes: '',
  paymentNotes: '',
  useAdvance: false,
  advanceChoice: 'DUE',
};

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
  const [form, setForm] = useState<PurchaseDraft>(INITIAL_FORM);
  const [showDatePicker, setShowDatePicker] = useState(false);

  // Dropdown Bottom Sheet Modals
  const [showVendorModal, setShowVendorModal] = useState(false);
  const [vendorSearch, setVendorSearch] = useState('');
  const [showMaterialModal, setShowMaterialModal] = useState(false);
  const [materialSearch, setMaterialSearch] = useState('');
  const [showPaymentStatusModal, setShowPaymentStatusModal] = useState(false);
  const [showPaymentMethodModal, setShowPaymentMethodModal] = useState(false);
  const [showCashierModal, setShowCashierModal] = useState(false);
  const [cashierSearch, setCashierSearch] = useState('');

  // Quick Add Vendor Modal State
  const [showAddVendorModal, setShowAddVendorModal] = useState(false);
  const [newVendorName, setNewVendorName] = useState('');
  const [newVendorMobile, setNewVendorMobile] = useState('');
  const [newVendorGstin, setNewVendorGstin] = useState('');
  const [newVendorAddress, setNewVendorAddress] = useState('');
  const [vendorCreateError, setVendorCreateError] = useState<string | null>(null);
  const [isCreatingVendor, setIsCreatingVendor] = useState(false);

  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [searchEntries, setSearchEntries] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | PaymentStatus>('ALL');
  const [refreshing, setRefreshing] = useState(false);
  const [deletePurchaseItem, setDeletePurchaseItem] = useState<Purchase | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const handleDeletePurchase = async () => {
    if (!deletePurchaseItem) return;
    setDeleteBusy(true);
    try {
      await inventoryApi.deletePurchase(deletePurchaseItem.id, 'Cancelled from mobile app');
      await Promise.all([
        purchasesQuery.refetch(),
        qc.invalidateQueries({ queryKey: ['inventory'] }),
        qc.invalidateQueries({ queryKey: ['vendors'] }),
        qc.invalidateQueries({ queryKey: ['vendor-summary', deletePurchaseItem.vendorId] }),
      ]);
      setDeletePurchaseItem(null);
      setStatusMessage({
        type: 'success',
        text: 'Purchase entry deleted and raw material stock reversed successfully.',
      });
    } catch (error: any) {
      setDeletePurchaseItem(null);
      setStatusMessage({
        type: 'error',
        text:
          error?.userMessage ??
          error?.message ??
          'Purchase could not be deleted. If there is a recorded payment or advance settlement, reverse it first.',
      });
    } finally {
      setDeleteBusy(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        purchasesQuery.refetch(),
        qc.invalidateQueries({ queryKey: ['masters', 'materials'] }),
        qc.invalidateQueries({ queryKey: ['inventory', 'vendors'] }),
        qc.invalidateQueries({ queryKey: ['inventory', 'cashiers'] }),
      ]);
    } finally {
      setRefreshing(false);
    }
  };

  const patch = (fields: Partial<PurchaseDraft>) => {
    setStatusMessage(null);
    setForm((prev) => ({ ...prev, ...fields }));
  };

  const filteredVendors = useMemo(() => {
    if (!vendorSearch.trim()) return vendors.data;
    const q = vendorSearch.trim().toLowerCase();
    return vendors.data.filter(
      (v) =>
        v.name.toLowerCase().includes(q) ||
        (v.phone && v.phone.includes(q))
    );
  }, [vendors.data, vendorSearch]);

  const filteredMaterials = useMemo(() => {
    if (!materialSearch.trim()) return materials.data;
    const q = materialSearch.trim().toLowerCase();
    return materials.data.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        (m.code && m.code.toLowerCase().includes(q)) ||
        (m.unit?.code && m.unit.code.toLowerCase().includes(q))
    );
  }, [materials.data, materialSearch]);

  // Vendor summary for available advance
  const vendorSummaryQuery = useQuery({
    queryKey: ['vendor-summary', form.vendorId],
    queryFn: () => vendorsApi.summary(form.vendorId),
    enabled: Boolean(form.vendorId && access !== 'OFFLINE_LAST_VERIFIED'),
  });

  const availableAdvance = Number(vendorSummaryQuery.data?.availableAdvance ?? 0);

  // Load existing draft
  useEffect(() => {
    if (user) {
      void readLatestDraft<PurchaseDraft>(user.tenantId, user.id, 'PURCHASE_DRAFT').then((r) => {
        if (r && r.payload) {
          setDraftId(r.id);
          setForm({
            ...INITIAL_FORM,
            ...r.payload,
            purchaseDate: r.payload.purchaseDate || getTodayDateString(),
          });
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

  // Selected Material & Unit
  const selectedMaterial = useMemo(() => {
    return materials.data.find((m) => m.id === form.materialId);
  }, [materials.data, form.materialId]);

  const selectedVendor = useMemo(() => {
    return vendors.data.find((v) => v.id === form.vendorId);
  }, [vendors.data, form.vendorId]);

  const activeCashiers = useMemo(() => {
    return cashiers.data.filter((c) => c.isActive);
  }, [cashiers.data]);

  const selectedCashier = useMemo(() => {
    return activeCashiers.find((c) => c.id === form.cashierId);
  }, [activeCashiers, form.cashierId]);

  const selectedPaymentMethod = useMemo(() => {
    return PAYMENT_METHODS.find((m) => m.id === form.paymentMethod) ?? PAYMENT_METHODS[0]!;
  }, [form.paymentMethod]);

  const filteredCashiers = useMemo(() => {
    if (!cashierSearch.trim()) return activeCashiers;
    const q = cashierSearch.trim().toLowerCase();
    return activeCashiers.filter(
      (c) =>
        (c.user?.fullName && c.user.fullName.toLowerCase().includes(q)) ||
        (c.user?.mobile && c.user.mobile.includes(q))
    );
  }, [activeCashiers, cashierSearch]);

  // Default cashier fallback if not set
  useEffect(() => {
    if (!form.cashierId && activeCashiers.length > 0) {
      const match =
        activeCashiers.find(
          (c) => c.user?.fullName?.toLowerCase() === user?.fullName?.toLowerCase()
        ) ?? activeCashiers[0];
      if (match) {
        setForm((prev) => (prev.cashierId ? prev : { ...prev, cashierId: match.id }));
      }
    }
  }, [activeCashiers, form.cashierId, user]);

  const unitCode = selectedMaterial?.unit?.code ?? 'TON';

  // Live Numeric Calculations
  const qtyNum = Number(form.quantity || 0);
  const rateNum = Number(form.rate || 0);
  const transportNum = Math.max(0, Number(form.transport || 0));

  const materialAmount = useMemo(() => {
    if (qtyNum > 0 && rateNum >= 0) {
      return qtyNum * rateNum;
    }
    const tv = Number(form.totalValue || 0);
    return Number.isFinite(tv) && tv >= 0 ? tv : 0;
  }, [qtyNum, rateNum, form.totalValue]);

  const totalPurchase = useMemo(() => {
    return Math.max(0, materialAmount + transportNum);
  }, [materialAmount, transportNum]);

  // Advance Calculation
  const isAdvanceApplicable = form.useAdvance && availableAdvance > 0;
  const advanceApplyAmount = isAdvanceApplicable ? Math.min(availableAdvance, totalPurchase) : 0;
  const remainingAfterAdvance = isAdvanceApplicable
    ? Math.max(0, totalPurchase - advanceApplyAmount)
    : totalPurchase;

  // Effective Settlement Values
  const effectiveSettlement = useMemo(() => {
    if (isAdvanceApplicable) {
      if (remainingAfterAdvance === 0) {
        return {
          status: 'PAID' as PaymentStatus,
          paidNow: 0,
          due: 0,
          advanceApplied: advanceApplyAmount,
        };
      }
      if (form.advanceChoice === 'DUE') {
        return {
          status: 'DUE' as PaymentStatus,
          paidNow: 0,
          due: remainingAfterAdvance,
          advanceApplied: advanceApplyAmount,
        };
      }
      return {
        status: 'PARTIAL' as PaymentStatus,
        paidNow: remainingAfterAdvance,
        due: 0,
        advanceApplied: advanceApplyAmount,
      };
    }

    if (form.paymentStatus === 'PAID') {
      return {
        status: 'PAID' as PaymentStatus,
        paidNow: totalPurchase,
        due: 0,
        advanceApplied: 0,
      };
    }

    if (form.paymentStatus === 'PARTIAL') {
      const enteredPaid = Number(form.paid || 0);
      const paidNow = Math.max(0, Number.isFinite(enteredPaid) ? enteredPaid : 0);
      const due = Math.max(0, totalPurchase - paidNow);
      return {
        status: 'PARTIAL' as PaymentStatus,
        paidNow,
        due,
        advanceApplied: 0,
      };
    }

    return {
      status: 'DUE' as PaymentStatus,
      paidNow: 0,
      due: totalPurchase,
      advanceApplied: 0,
    };
  }, [
    isAdvanceApplicable,
    remainingAfterAdvance,
    form.advanceChoice,
    form.paymentStatus,
    form.paid,
    totalPurchase,
    advanceApplyAmount,
  ]);

  // Two-Way Pricing Handlers
  const handleQtyChange = (raw: string) => {
    const qty = Number(raw);
    const currentRate = Number(form.rate);
    if (raw.trim() !== '' && !Number.isNaN(qty) && Number.isFinite(qty) && currentRate > 0) {
      const calculatedTotal = qty * currentRate;
      patch({ quantity: raw, totalValue: calculatedTotal.toFixed(2) });
    } else {
      patch({ quantity: raw });
    }
  };

  const handleRateChange = (raw: string) => {
    const rate = Number(raw);
    const currentQty = Number(form.quantity);
    if (raw.trim() !== '' && !Number.isNaN(rate) && Number.isFinite(rate) && currentQty > 0) {
      const calculatedTotal = currentQty * rate;
      patch({ rate: raw, totalValue: calculatedTotal.toFixed(2) });
    } else {
      patch({ rate: raw });
    }
  };

  const handleTotalValChange = (raw: string) => {
    const totalVal = Number(raw);
    const currentQty = Number(form.quantity);
    if (raw.trim() !== '' && !Number.isNaN(totalVal) && Number.isFinite(totalVal) && currentQty > 0) {
      const calculatedRate = totalVal / currentQty;
      patch({ totalValue: raw, rate: formatRateForInput(calculatedRate) });
    } else {
      patch({ totalValue: raw });
    }
  };

  // Quick Add Vendor Handler
  const handleCreateVendor = async () => {
    setVendorCreateError(null);
    const trimmedName = newVendorName.trim();
    const trimmedMobile = newVendorMobile.trim();
    const trimmedGstin = newVendorGstin.trim().toUpperCase();
    const trimmedAddress = newVendorAddress.trim();

    if (!trimmedName) {
      setVendorCreateError('Vendor name is required.');
      return;
    }
    if (trimmedName.length < 2) {
      setVendorCreateError('Vendor name must be at least 2 characters long.');
      return;
    }
    if (trimmedMobile && !isValidIndianMobile(trimmedMobile)) {
      setVendorCreateError(
        'Vendor mobile must be a valid 10-digit Indian number starting with 6, 7, 8, or 9.'
      );
      return;
    }
    if (trimmedGstin && !isValidGstin(trimmedGstin)) {
      setVendorCreateError('Vendor GSTIN must be a valid 15-character GSTIN.');
      return;
    }

    setIsCreatingVendor(true);
    try {
      const created = await vendorsApi.create({
        name: trimmedName,
        ...(trimmedMobile ? { mobile: trimmedMobile } : {}),
        ...(trimmedGstin ? { gstin: trimmedGstin } : {}),
        ...(trimmedAddress ? { address: trimmedAddress } : {}),
      });
      await qc.invalidateQueries({ queryKey: ['inventory', 'vendors'] });
      await qc.invalidateQueries({ queryKey: ['vendors'] });
      patch({ vendorId: created.id, useAdvance: false, advanceChoice: 'DUE' });
      setNewVendorName('');
      setNewVendorMobile('');
      setNewVendorGstin('');
      setNewVendorAddress('');
      setShowAddVendorModal(false);
      setStatusMessage({
        type: 'success',
        text: `Vendor "${created.name}" created and selected.`,
      });
    } catch (err: any) {
      setVendorCreateError(err?.message || 'Could not create vendor. Please try again.');
    } finally {
      setIsCreatingVendor(false);
    }
  };

  // Repeat Last Purchase Values
  const handleRepeatLast = async () => {
    if (!user) return;
    try {
      const last = await readLatestDraft<PurchaseDraft>(user.tenantId, user.id, 'PURCHASE_LAST');
      if (last && last.payload) {
        const p = last.payload;
        const q = Number(p.quantity || 0);
        const r = Number(p.rate || 0);
        const tv = q > 0 && r >= 0 ? (q * r).toFixed(2) : p.totalValue || '';
        setForm((prev) => ({
          ...prev,
          vendorId: p.vendorId || prev.vendorId,
          materialId: p.materialId || prev.materialId,
          rate: p.rate || prev.rate,
          totalValue: tv || prev.totalValue,
          transport: p.transport || prev.transport,
          paymentStatus: p.paymentStatus || prev.paymentStatus,
          paymentMethod: p.paymentMethod || prev.paymentMethod,
          cashierId: p.cashierId || prev.cashierId,
          useAdvance: false,
          advanceChoice: 'DUE',
        }));
        setStatusMessage({
          type: 'info',
          text: t('inventory.lastLoaded', {
            defaultValue: 'Loaded previous purchase preferences.',
          }),
        });
      }
    } catch {
      // Ignore
    }
  };

  // Submit Purchase
  const handleSubmit = async () => {
    if (!user || !plantId) return;

    if (
      !form.vendorId ||
      !form.materialId ||
      Number(form.quantity) <= 0 ||
      Number(form.rate) < 0
    ) {
      setStatusMessage({
        type: 'error',
        text: t('inventory.validation', {
          defaultValue: 'Please select a vendor & material, and enter valid quantity and rate.',
        }),
      });
      return;
    }

    const { status: effectiveStatus, paidNow: effectivePaid } = effectiveSettlement;

    if (
      effectiveStatus === 'PARTIAL' &&
      !isAdvanceApplicable &&
      (!(effectivePaid > 0) || effectivePaid >= totalPurchase)
    ) {
      setStatusMessage({
        type: 'error',
        text: t('inventory.validation', {
          defaultValue: 'Partial paid amount must be greater than 0 and less than total amount.',
        }),
      });
      return;
    }

    if (effectivePaid > 0 && !form.cashierId) {
      setStatusMessage({
        type: 'error',
        text: t('inventory.cashierRequired', {
          defaultValue: 'Please select an active cashier when payment is made.',
        }),
      });
      return;
    }

    const key = Crypto.randomUUID();
    const purchaseDateISO = new Date(
      form.purchaseDate ? `${form.purchaseDate}T12:00:00` : Date.now()
    ).toISOString();

    const payload: PurchasePayload = {
      plantId,
      vendorId: form.vendorId,
      materialId: form.materialId,
      quantity: Number(form.quantity),
      rate: Number(form.rate),
      transportCost: transportNum,
      paymentStatus: effectiveStatus,
      paidAmount: effectivePaid,
      purchaseDate: purchaseDateISO,
      idempotencyKey: key,
      ...(isAdvanceApplicable ? { useAdvance: true, advanceApplyAmount } : {}),
      ...(effectivePaid > 0
        ? {
            paymentMethod: form.paymentMethod,
            paymentDate: new Date().toISOString(),
            cashierId: form.cashierId,
            ...(form.paymentNotes.trim() ? { paymentNotes: form.paymentNotes.trim() } : {}),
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
          text: t('sync.savedOnPhone', {
            defaultValue: 'Purchase recorded offline. Will sync automatically.',
          }),
        });
      } else {
        await inventoryApi.createPurchase(payload);
        await Promise.all([
          qc.invalidateQueries({ queryKey: ['inventory'] }),
          qc.invalidateQueries({ queryKey: ['vendors'] }),
          qc.invalidateQueries({ queryKey: ['vendor-summary', form.vendorId] }),
        ]);
        setStatusMessage({
          type: 'success',
          text: t('sync.savedToBrickOps', {
            defaultValue: 'Purchase recorded successfully!',
          }),
        });
      }

      if (draftId) await deleteDraft(draftId);
      await saveDraft({
        tenantId: user.tenantId,
        userId: user.id,
        plantId,
        type: 'PURCHASE_LAST',
        payload: {
          ...form,
          quantity: '',
          totalValue: '',
          paid: '0',
          invoice: '',
          notes: '',
          paymentNotes: '',
        },
      });

      setForm({
        ...INITIAL_FORM,
        vendorId: form.vendorId,
        purchaseDate: getTodayDateString(),
      });
      setDraftId(null);
    } catch {
      setStatusMessage({
        type: 'error',
        text: t('inventory.saveFailed', {
          defaultValue: 'Purchase could not be saved. Please try again.',
        }),
      });
    } finally {
      setBusy(false);
    }
  };

  // Purchase entries calculation for History Tab
  const rawPurchases = useMemo(() => purchasesQuery.data ?? [], [purchasesQuery.data]);
  
  const entriesSummary = useMemo(() => {
    let totalAmt = 0;
    let totalPaid = 0;
    let totalDue = 0;
    let paidCount = 0;
    let partialCount = 0;
    let dueCount = 0;

    rawPurchases.forEach((p) => {
      totalAmt += Number(p.totalAmount || 0);
      totalPaid += Number(p.paidAmount || 0);
      totalDue += Number(p.dueAmount || 0);
      if (p.paymentStatus === 'PAID') paidCount++;
      else if (p.paymentStatus === 'PARTIAL') partialCount++;
      else if (p.paymentStatus === 'DUE') dueCount++;
    });

    return {
      totalAmt,
      totalPaid,
      totalDue,
      count: rawPurchases.length,
      paidCount,
      partialCount,
      dueCount,
    };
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
    <Screen scroll={false} style={styles.screenSafeArea} contentStyle={styles.screenContent}>
      {/* 1. Mint Header */}
      <BrickScreenHeader
        title={
          activeTab === 'form'
            ? t('inventory.newPurchase', { defaultValue: 'Record purchase' })
            : t('inventory.purchaseEntries', { defaultValue: 'Purchase entries' })
        }
        subtitle={
          activeTab === 'form'
            ? t('inventory.purchaseSubtitle', {
                defaultValue: 'Log supplier material intake, rates & payments',
              })
            : t('inventory.entriesSubtitle', {
                defaultValue: 'Track supplier delivery receipts and payables',
              })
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
          refreshControl={
            <RefreshControl
              refreshing={refreshing || purchasesQuery.isRefetching}
              onRefresh={handleRefresh}
              colors={['#078A45']}
              tintColor="#078A45"
            />
          }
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
              <View style={styles.tabEntriesLabelRow}>
                <Text
                  style={[
                    styles.tabButtonText,
                    activeTab === 'entries' && styles.tabButtonTextActive,
                  ]}
                >
                  {t('inventory.tabEntries', { defaultValue: 'Purchase history' })}
                </Text>
                <View
                  style={[
                    styles.tabBadge,
                    activeTab === 'entries' && styles.tabBadgeActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.tabBadgeText,
                      activeTab === 'entries' && styles.tabBadgeTextActive,
                    ]}
                  >
                    {rawPurchases.length}
                  </Text>
                </View>
              </View>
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
              {/* SECTION 1: Purchase Details & Pricing (Unified Card) */}
              <View style={styles.sectionCard}>
                <View style={styles.sectionHeaderRow}>
                  <View style={styles.sectionTitleGroup}>
                    <Text style={styles.sectionTitle}>
                      {t('inventory.purchaseDetails', { defaultValue: '1. Purchase Details & Pricing' })}
                    </Text>
                    <Text style={styles.sectionSubtitle}>
                      Supplier, raw material intake, weight & rates
                    </Text>
                  </View>
                  <PressableMotion
                    scaleOnPress={0.96}
                    style={styles.repeatButton}
                    onPress={() => void handleRepeatLast()}
                  >
                    <IconRotateCcw size={12} color="#047857" />
                    <Text style={styles.repeatButtonText}>Repeat last</Text>
                  </PressableMotion>
                </View>

                {/* Vendor Dropdown Selector Area */}
                <View style={styles.inputGroup}>
                  <View style={styles.fieldHeaderRow}>
                    <Text style={styles.fieldLabel}>
                      {t('inventory.vendor', { defaultValue: 'Supplier / Vendor' })} *
                    </Text>
                    <PressableMotion
                      scaleOnPress={0.95}
                      style={styles.addVendorBtn}
                      onPress={() => {
                        setVendorCreateError(null);
                        setShowAddVendorModal(true);
                      }}
                    >
                      <Text style={styles.addVendorBtnPlus}>+</Text>
                      <Text style={styles.addVendorBtnText}>Add vendor</Text>
                    </PressableMotion>
                  </View>

                  {/* Vendor Dropdown Trigger Card */}
                  <PressableMotion
                    scaleOnPress={0.98}
                    style={[
                      styles.dropdownTriggerCard,
                      selectedVendor ? styles.dropdownTriggerCardActive : styles.dropdownTriggerCardEmpty,
                    ]}
                    onPress={() => {
                      setVendorSearch('');
                      setShowVendorModal(true);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Select vendor dropdown"
                  >
                    <View style={styles.dropdownTriggerLeft}>
                      <View
                        style={[
                          styles.dropdownIconTile,
                          selectedVendor && styles.dropdownIconTileActive,
                        ]}
                      >
                        {selectedVendor ? (
                          <Text style={styles.dropdownAvatarInitials}>
                            {getInitials(selectedVendor.name)}
                          </Text>
                        ) : (
                          <Building2 size={18} color="#64748B" strokeWidth={2.2} />
                        )}
                      </View>
                      <View style={styles.dropdownTextCol}>
                        {selectedVendor ? (
                          <>
                            <View style={styles.dropdownTitleRow}>
                              <Text style={styles.dropdownSelectedTitle} numberOfLines={1}>
                                {selectedVendor.name}
                              </Text>
                              {availableAdvance > 0 ? (
                                <View style={styles.vendorAdvancePill}>
                                  <Text style={styles.vendorAdvancePillText}>
                                    Adv: {formatCurrencyINR(availableAdvance, locale)}
                                  </Text>
                                </View>
                              ) : null}
                            </View>
                            <Text style={styles.dropdownSelectedSub} numberOfLines={1}>
                              {selectedVendor.phone ? `📱 ${selectedVendor.phone}` : 'Registered Supplier'}
                            </Text>
                          </>
                        ) : (
                          <>
                            <Text style={styles.dropdownPlaceholderTitle}>
                              {t('inventory.selectVendor', { defaultValue: 'Select supplier / vendor' })}
                            </Text>
                            <Text style={styles.dropdownPlaceholderSub}>
                              Tap to choose from registered suppliers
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

                {/* Material Dropdown Selector Area */}
                <View style={styles.inputGroup}>
                  <Text style={styles.fieldLabel}>
                    {t('inventory.material', { defaultValue: 'Raw material' })} *
                  </Text>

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
                    accessibilityLabel="Select raw material dropdown"
                  >
                    <View style={styles.dropdownTriggerLeft}>
                      <View
                        style={[
                          styles.dropdownIconTile,
                          selectedMaterial && styles.dropdownIconTileActive,
                        ]}
                      >
                        <Layers
                          size={18}
                          color={selectedMaterial ? '#047857' : '#64748B'}
                          strokeWidth={2.2}
                        />
                      </View>
                      <View style={styles.dropdownTextCol}>
                        {selectedMaterial ? (
                          <>
                            <View style={styles.dropdownTitleRow}>
                              <Text style={styles.dropdownSelectedTitle} numberOfLines={1}>
                                {selectedMaterial.name}
                              </Text>
                              <View style={styles.materialUnitPill}>
                                <Text style={styles.materialUnitPillText}>
                                  Unit: {selectedMaterial.unit?.code ?? 'UNIT'}
                                </Text>
                              </View>
                            </View>
                            <Text style={styles.dropdownSelectedSub} numberOfLines={1}>
                              {selectedMaterial.code ? `Code: ${selectedMaterial.code} • ` : ''}Standard Raw Material
                            </Text>
                          </>
                        ) : (
                          <>
                            <Text style={styles.dropdownPlaceholderTitle}>
                              {t('inventory.selectMaterial', { defaultValue: 'Select raw material' })}
                            </Text>
                            <Text style={styles.dropdownPlaceholderSub}>
                              Tap to choose material for intake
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

                {/* Purchase Date Picker Row */}
                <View style={styles.inputGroup}>
                  <Text style={styles.fieldLabel}>Purchase Date *</Text>
                  <Pressable
                    style={styles.datePickerTrigger}
                    onPress={() => setShowDatePicker(true)}
                  >
                    <View style={styles.dateIconWrapper}>
                      <Calendar size={18} color="#047857" strokeWidth={2.2} />
                    </View>
                    <View style={styles.dateTextGroup}>
                      <Text style={styles.datePickerSub}>RECORDED DATE</Text>
                      <Text style={styles.datePickerText}>
                        {form.purchaseDate
                          ? formatDate(form.purchaseDate, locale)
                          : 'Select Date'}
                      </Text>
                    </View>
                    <View style={styles.datePickerBadge}>
                      <Text style={styles.datePickerBadgeText}>Change</Text>
                    </View>
                  </Pressable>
                </View>

                {/* Inner Section Divider */}
                <View style={styles.innerSectionDivider} />

                {/* Integrated Quantity & 2-Way Pricing Header */}
                <View style={styles.pricingHeaderRow}>
                  <View>
                    <Text style={styles.innerSubheadTitle}>
                      Quantity & Valuation
                    </Text>
                    <Text style={styles.innerSubheadSubtitle}>
                      Intake weight, unit rates & freight calculation
                    </Text>
                  </View>
                  <View style={styles.infoPill}>
                    <Text style={styles.infoPillText}>⚡ Auto-calculated</Text>
                  </View>
                </View>

                {/* Quantity & Rate 2-Column Row */}
                <View style={styles.rowInputs}>
                  <View style={styles.colInput}>
                    <Text style={styles.fieldLabel}>
                      {t('inventory.quantity', { defaultValue: 'Quantity' })}{' '}
                      <Text style={styles.unitBadge}>({unitCode})</Text> *
                    </Text>
                    <View style={styles.inputBoxContainer}>
                      <TextInput
                        style={styles.textInputFramed}
                        placeholder="0.00"
                        placeholderTextColor="#94A3B8"
                        value={form.quantity}
                        onChangeText={handleQtyChange}
                        keyboardType="decimal-pad"
                      />
                    </View>
                  </View>

                  <View style={styles.colInput}>
                    <Text style={styles.fieldLabel}>
                      {t('inventory.rate', { defaultValue: 'Rate' })}{' '}
                      <Text style={styles.unitBadge}>(₹/{unitCode})</Text> *
                    </Text>
                    <View style={styles.inputBoxContainer}>
                      <Text style={styles.inputCurrencyPrefix}>₹</Text>
                      <TextInput
                        style={[styles.textInputFramed, styles.textInputPrefixed]}
                        placeholder="0.00"
                        placeholderTextColor="#94A3B8"
                        value={form.rate}
                        onChangeText={handleRateChange}
                        keyboardType="decimal-pad"
                      />
                    </View>
                  </View>
                </View>

                {/* Total Material Value & Transport Cost 2-Column Row */}
                <View style={styles.rowInputs}>
                  <View style={styles.colInput}>
                    <Text style={styles.fieldLabel}>Material Value (₹)</Text>
                    <View style={styles.inputBoxContainer}>
                      <Text style={styles.inputCurrencyPrefix}>₹</Text>
                      <TextInput
                        style={[styles.textInputFramed, styles.textInputPrefixed]}
                        placeholder="0.00"
                        placeholderTextColor="#94A3B8"
                        value={form.totalValue}
                        onChangeText={handleTotalValChange}
                        keyboardType="decimal-pad"
                      />
                    </View>
                  </View>

                  <View style={styles.colInput}>
                    <Text style={styles.fieldLabel}>
                      {t('inventory.transport', { defaultValue: 'Transport (₹)' })}
                    </Text>
                    <View style={styles.inputBoxContainer}>
                      <Text style={styles.inputCurrencyPrefix}>₹</Text>
                      <TextInput
                        style={[styles.textInputFramed, styles.textInputPrefixed]}
                        placeholder="0"
                        placeholderTextColor="#94A3B8"
                        value={form.transport}
                        onChangeText={(v) => patch({ transport: v })}
                        keyboardType="decimal-pad"
                      />
                    </View>
                  </View>
                </View>

                {/* Live Total Amount Breakdown */}
                <View style={styles.totalCalculationBox}>
                  <View style={styles.totalRow}>
                    <View>
                      <Text style={styles.totalSubHeader}>PURCHASE TOTAL</Text>
                      <Text style={styles.totalLabel}>
                        {t('inventory.expectedTotal', { defaultValue: 'Expected gross total' })}
                      </Text>
                    </View>
                    <Text style={styles.totalAmount}>
                      {formatCurrencyINR(totalPurchase, locale)}
                    </Text>
                  </View>
                  <View style={styles.totalFormulaBox}>
                    <Text style={styles.totalFormula}>
                      ({qtyNum} {unitCode} × ₹{rateNum}) + ₹{transportNum} transport
                    </Text>
                  </View>
                </View>
              </View>

              {/* Vendor Advance Banner (if vendor has available advance) */}
              {availableAdvance > 0 ? (
                <View style={styles.advanceBannerCard}>
                  <View style={styles.advanceTopRow}>
                    <View>
                      <Text style={styles.advanceSubLabel}>VENDOR ADVANCE DETECTED</Text>
                      <Text style={styles.advanceAmountText}>
                        {formatCurrencyINR(availableAdvance, locale)}
                      </Text>
                    </View>
                    <Pressable
                      style={[
                        styles.advanceTogglePill,
                        form.useAdvance && styles.advanceTogglePillActive,
                      ]}
                      onPress={() => patch({ useAdvance: !form.useAdvance })}
                    >
                      <IconShieldCheck
                        size={16}
                        color={form.useAdvance ? '#FFFFFF' : '#92400E'}
                      />
                      <Text
                        style={[
                          styles.advanceToggleText,
                          form.useAdvance && styles.advanceToggleTextActive,
                        ]}
                      >
                        {form.useAdvance ? 'Advance Applied ✓' : 'Use Advance'}
                      </Text>
                    </Pressable>
                  </View>

                  {form.useAdvance && remainingAfterAdvance > 0 ? (
                    <View style={styles.advanceSplitBox}>
                      <Text style={styles.advanceSplitTitle}>
                        Advance Applied: {formatCurrencyINR(advanceApplyAmount, locale)}. Choose
                        handling for remaining {formatCurrencyINR(remainingAfterAdvance, locale)}:
                      </Text>
                      <View style={styles.advanceChoiceRow}>
                        <Pressable
                          style={[
                            styles.advanceChoiceBtn,
                            form.advanceChoice === 'DUE' && styles.advanceChoiceBtnActive,
                          ]}
                          onPress={() => patch({ advanceChoice: 'DUE' })}
                        >
                          <Text
                            style={[
                              styles.advanceChoiceText,
                              form.advanceChoice === 'DUE' && styles.advanceChoiceTextActive,
                            ]}
                          >
                            Keep as Due
                          </Text>
                        </Pressable>

                        <Pressable
                          style={[
                            styles.advanceChoiceBtn,
                            form.advanceChoice === 'PAY_NOW' && styles.advanceChoiceBtnActive,
                          ]}
                          onPress={() => patch({ advanceChoice: 'PAY_NOW' })}
                        >
                          <Text
                            style={[
                              styles.advanceChoiceText,
                              form.advanceChoice === 'PAY_NOW' && styles.advanceChoiceTextActive,
                            ]}
                          >
                            Pay Now
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  ) : null}
                </View>
              ) : null}

              {/* SECTION 2: Payment Settlement */}
              <View style={styles.sectionCard}>
                <View style={styles.sectionTitleGroup}>
                  <Text style={styles.sectionTitle}>
                    {t('inventory.paymentSection', { defaultValue: '2. Payment Settlement' })}
                  </Text>
                  <Text style={styles.sectionSubtitle}>
                    Payment status, amount paid & assigned cashier
                  </Text>
                </View>

                {!isAdvanceApplicable ? (
                  <>
                    <View style={styles.inputGroup}>
                      <Text style={styles.fieldLabel}>
                        {t('inventory.paymentStatus', { defaultValue: 'Payment status' })} *
                      </Text>
                      {/* Payment Status Dropdown Trigger Card */}
                      <PressableMotion
                        scaleOnPress={0.98}
                        style={[
                          styles.dropdownTriggerCard,
                          form.paymentStatus === 'PAID' && styles.dropdownCardPaid,
                          form.paymentStatus === 'PARTIAL' && styles.dropdownCardPartial,
                          form.paymentStatus === 'DUE' && styles.dropdownCardDue,
                        ]}
                        onPress={() => setShowPaymentStatusModal(true)}
                        accessibilityRole="button"
                        accessibilityLabel="Select payment settlement status dropdown"
                      >
                        <View style={styles.dropdownTriggerLeft}>
                          <View
                            style={[
                              styles.statusIconTile,
                              form.paymentStatus === 'PAID' && styles.statusIconTilePaid,
                              form.paymentStatus === 'PARTIAL' && styles.statusIconTilePartial,
                              form.paymentStatus === 'DUE' && styles.statusIconTileDue,
                            ]}
                          >
                            {form.paymentStatus === 'PAID' && (
                              <CheckCircle2 size={18} color="#047857" strokeWidth={2.5} />
                            )}
                            {form.paymentStatus === 'PARTIAL' && (
                              <Clock size={18} color="#0284C7" strokeWidth={2.5} />
                            )}
                            {form.paymentStatus === 'DUE' && (
                              <AlertTriangle size={18} color="#C2410C" strokeWidth={2.5} />
                            )}
                          </View>
                          <View style={styles.dropdownTextCol}>
                            <View style={styles.statusTitleBadgeRow}>
                              <Text
                                style={[
                                  styles.statusSelectedTitle,
                                  form.paymentStatus === 'PAID' && { color: '#047857' },
                                  form.paymentStatus === 'PARTIAL' && { color: '#0284C7' },
                                  form.paymentStatus === 'DUE' && { color: '#C2410C' },
                                ]}
                              >
                                {form.paymentStatus === 'PAID'
                                  ? 'PAID (Full Settlement)'
                                  : form.paymentStatus === 'PARTIAL'
                                  ? 'PARTIAL (Partial Payment)'
                                  : 'DUE (Full Balance Due)'}
                              </Text>
                            </View>
                            <Text style={styles.dropdownSelectedSub} numberOfLines={1}>
                              {form.paymentStatus === 'PAID'
                                ? `Full ${formatCurrencyINR(totalPurchase, locale)} settled now`
                                : form.paymentStatus === 'PARTIAL'
                                ? `${formatCurrencyINR(effectiveSettlement.paidNow, locale)} paid now • ${formatCurrencyINR(effectiveSettlement.due, locale)} due`
                                : `₹0 paid now • Full ${formatCurrencyINR(totalPurchase, locale)} due`}
                            </Text>
                          </View>
                        </View>
                        <View style={styles.dropdownChevronPill}>
                          <ChevronDown size={15} color="#64748B" strokeWidth={2.2} />
                        </View>
                      </PressableMotion>
                    </View>

                    {form.paymentStatus === 'PARTIAL' ? (
                      <View style={styles.fullInput}>
                        <Text style={styles.fieldLabel}>
                          {t('inventory.paid', { defaultValue: 'Paid amount (₹)' })} *
                        </Text>
                        <View style={styles.inputBoxContainer}>
                          <Text style={styles.inputCurrencyPrefix}>₹</Text>
                          <TextInput
                            style={[styles.textInputFramed, styles.textInputPrefixed]}
                            placeholder="0.00"
                            placeholderTextColor="#94A3B8"
                            value={form.paid}
                            onChangeText={(v) => patch({ paid: v })}
                            keyboardType="decimal-pad"
                          />
                        </View>
                        <View style={styles.dueBadgeRow}>
                          <Text style={styles.dueBadgeText}>
                            Remaining Due: {formatCurrencyINR(effectiveSettlement.due, locale)}
                          </Text>
                        </View>
                      </View>
                    ) : form.paymentStatus === 'PAID' ? (
                      <View style={styles.fullPaidNotice}>
                        <CheckCircle2 size={16} color="#047857" strokeWidth={2.5} />
                        <Text style={styles.fullPaidText}>
                          Full payment of {formatCurrencyINR(totalPurchase, locale)} will be logged.
                        </Text>
                      </View>
                    ) : null}
                  </>
                ) : (
                  <View style={styles.advanceSettlementSummaryNotice}>
                    <IconShieldCheck size={18} color="#047857" />
                    <Text style={styles.advanceSettlementSummaryText}>
                      Settled via Vendor Advance ({formatCurrencyINR(advanceApplyAmount, locale)}
                      applied)
                      {remainingAfterAdvance > 0
                        ? form.advanceChoice === 'PAY_NOW'
                          ? ` + ${formatCurrencyINR(remainingAfterAdvance, locale)} paid now`
                          : ` + ${formatCurrencyINR(remainingAfterAdvance, locale)} balance due`
                        : ' • Fully settled'}
                    </Text>
                  </View>
                )}

                {/* Payment Method & Cashier selector whenever cash is paid */}
                {effectiveSettlement.paidNow > 0 ? (
                  <>
                    {/* Payment Method Dropdown Trigger */}
                    <View style={styles.inputGroup}>
                      <Text style={styles.fieldLabel}>
                        {t('inventory.paymentMethod', { defaultValue: 'Payment method' })} *
                      </Text>
                      <TouchableOpacity
                        activeOpacity={0.7}
                        style={styles.dropdownTriggerCard}
                        onPress={() => setShowPaymentMethodModal(true)}
                        accessibilityRole="button"
                        accessibilityLabel="Select payment method dropdown"
                      >
                        <View style={styles.dropdownTriggerLeft}>
                          <View style={[styles.dropdownIconTile, styles.dropdownIconTileActive]}>
                            {selectedPaymentMethod.iconType === 'cash' && (
                              <Banknote size={18} color="#0D8A58" strokeWidth={2.2} />
                            )}
                            {selectedPaymentMethod.iconType === 'upi' && (
                              <Smartphone size={18} color="#0D8A58" strokeWidth={2.2} />
                            )}
                            {selectedPaymentMethod.iconType === 'bank' && (
                              <Landmark size={18} color="#0D8A58" strokeWidth={2.2} />
                            )}
                            {selectedPaymentMethod.iconType === 'cheque' && (
                              <Receipt size={18} color="#0D8A58" strokeWidth={2.2} />
                            )}
                          </View>
                          <View style={styles.dropdownTextCol}>
                            <Text style={styles.dropdownSelectedTitle}>
                              {selectedPaymentMethod.label}
                            </Text>
                            <Text style={styles.dropdownSelectedSub} numberOfLines={1}>
                              {selectedPaymentMethod.sub}
                            </Text>
                          </View>
                        </View>
                        <View style={styles.dropdownChevronPill}>
                          <ChevronDown size={15} color="#64748B" strokeWidth={2.2} />
                        </View>
                      </TouchableOpacity>
                    </View>

                    {/* Disbursing Cashier Dropdown Trigger */}
                    <View style={styles.inputGroup}>
                      <View style={styles.fieldLabelRow}>
                        <Text style={styles.fieldLabel}>
                          {t('inventory.cashier', { defaultValue: 'Assigned Cashier' })} *
                        </Text>
                        <View style={styles.mandatoryBadge}>
                          <Text style={styles.mandatoryBadgeText}>Mandatory</Text>
                        </View>
                      </View>
                      <TouchableOpacity
                        activeOpacity={0.7}
                        style={[
                          styles.dropdownTriggerCard,
                          !selectedCashier && styles.dropdownTriggerCardEmpty,
                        ]}
                        onPress={() => {
                          setCashierSearch('');
                          setShowCashierModal(true);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel="Select disbursing cashier dropdown"
                      >
                        <View style={styles.dropdownTriggerLeft}>
                          <View
                            style={[
                              styles.dropdownAvatarWrap,
                              selectedCashier
                                ? styles.dropdownAvatarWrapSelected
                                : styles.dropdownAvatarWrapEmpty,
                            ]}
                          >
                            {selectedCashier ? (
                              <Text style={styles.dropdownAvatarText}>
                                {getInitials(selectedCashier.user?.fullName)}
                              </Text>
                            ) : (
                              <Users size={18} color="#64748B" />
                            )}
                          </View>
                          <View style={styles.dropdownTextCol}>
                            <Text
                              style={[
                                styles.dropdownSelectedTitle,
                                !selectedCashier && styles.dropdownPlaceholderTitle,
                              ]}
                              numberOfLines={1}
                            >
                              {selectedCashier
                                ? selectedCashier.user?.fullName || 'Cashier'
                                : t('inventory.selectCashierPlaceholder', {
                                    defaultValue: 'Choose disbursing cashier...',
                                  })}
                            </Text>
                            <Text
                              style={[
                                styles.dropdownSelectedSub,
                                !selectedCashier && styles.dropdownPlaceholderSub,
                              ]}
                              numberOfLines={1}
                            >
                              {selectedCashier
                                ? `₹${Number(selectedCashier.currentBalance || 0).toLocaleString()} bal · ${
                                    selectedCashier.user?.mobile || 'Plant cash desk'
                                  }`
                                : t('inventory.selectCashierSub', {
                                    defaultValue: 'Tap to pick plant cashier account',
                                  })}
                            </Text>
                          </View>
                        </View>
                        <View style={styles.dropdownChevronPill}>
                          <ChevronDown size={15} color="#64748B" strokeWidth={2.2} />
                        </View>
                      </TouchableOpacity>
                    </View>
                  </>
                ) : null}
              </View>

              {/* SECTION 3: Additional Details (Invoice & Notes) */}
              <View style={styles.sectionCard}>
                <View style={styles.sectionTitleGroup}>
                  <Text style={styles.sectionTitle}>
                    {t('inventory.referenceDetails', {
                      defaultValue: '3. Invoice & Additional Details',
                    })}
                  </Text>
                  <Text style={styles.sectionSubtitle}>
                    Challan reference, intake remarks & payment notes
                  </Text>
                </View>

                <View style={styles.fullInput}>
                  <Text style={styles.fieldLabel}>
                    {t('inventory.invoiceOptional', {
                      defaultValue: 'Supplier Invoice / Challan no. (optional)',
                    })}
                  </Text>
                  <View style={styles.inputBoxContainer}>
                    <TextInput
                      style={styles.textInputFramed}
                      placeholder="e.g. INV-2026-8941"
                      placeholderTextColor="#94A3B8"
                      value={form.invoice}
                      onChangeText={(v) => patch({ invoice: v })}
                      autoCapitalize="characters"
                    />
                  </View>
                </View>

                <View style={styles.fullInput}>
                  <Text style={styles.fieldLabel}>
                    {t('production.notes', { defaultValue: 'Notes & remarks (optional)' })}
                  </Text>
                  <TextInput
                    style={[styles.textInputFramed, styles.notesInput]}
                    placeholder="e.g. Received via truck #HR55-9012, verified by plant guard"
                    placeholderTextColor="#94A3B8"
                    value={form.notes}
                    onChangeText={(v) => patch({ notes: v })}
                    multiline
                    numberOfLines={3}
                  />
                </View>

                {effectiveSettlement.paidNow > 0 ? (
                  <View style={styles.fullInput}>
                    <Text style={styles.fieldLabel}>Payment Notes (optional)</Text>
                    <View style={styles.inputBoxContainer}>
                      <TextInput
                        style={styles.textInputFramed}
                        placeholder="e.g. UPI Ref #89234812, paid at gate"
                        placeholderTextColor="#94A3B8"
                        value={form.paymentNotes}
                        onChangeText={(v) => patch({ paymentNotes: v })}
                      />
                    </View>
                  </View>
                ) : null}
              </View>

              {/* SECTION 5: Live Summary Card */}
              <View style={styles.summaryCard}>
                <View style={styles.summaryTopRow}>
                  <Text style={styles.summaryCardTitle}>Financial Summary</Text>
                  <Text style={styles.summaryCardSub}>Calculated in real-time</Text>
                </View>

                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Material Amount</Text>
                  <Text style={styles.summaryValue}>
                    {formatCurrencyINR(materialAmount, locale)}
                  </Text>
                </View>

                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Transport Cost</Text>
                  <Text style={styles.summaryValue}>
                    +{formatCurrencyINR(transportNum, locale)}
                  </Text>
                </View>

                <View style={styles.summaryDivider} />

                <View style={styles.summaryRowBold}>
                  <Text style={styles.summaryLabelBold}>Total Purchase Value</Text>
                  <Text style={styles.summaryValueBold}>
                    {formatCurrencyINR(totalPurchase, locale)}
                  </Text>
                </View>

                {effectiveSettlement.advanceApplied > 0 ? (
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabelAdvance}>- Deduct Vendor Advance</Text>
                    <Text style={styles.summaryValueAdvance}>
                      -{formatCurrencyINR(effectiveSettlement.advanceApplied, locale)}
                    </Text>
                  </View>
                ) : null}

                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabelGreen}>Paid / Settled Now</Text>
                  <Text style={styles.summaryValueGreen}>
                    {formatCurrencyINR(effectiveSettlement.paidNow, locale)}
                  </Text>
                </View>

                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabelOrange}>Outstanding Balance Due</Text>
                  <Text style={styles.summaryValueOrange}>
                    {formatCurrencyINR(effectiveSettlement.due, locale)}
                  </Text>
                </View>
              </View>

              {/* Primary Save Purchase CTA */}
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
              {/* Financial KPI Summary Cards */}
              <View style={styles.kpiRow}>
                {/* Total Intake Card */}
                <View style={styles.kpiCardIntake}>
                  <View style={styles.kpiHeaderRow}>
                    <View style={styles.kpiIconWrapperEmerald}>
                      <Truck size={14} color="#047857" strokeWidth={2.5} />
                    </View>
                    <Text style={styles.kpiLabelEmerald}>TOTAL INTAKE</Text>
                  </View>
                  <Text
                    style={styles.kpiValueEmerald}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.75}
                  >
                    {formatCurrencyINR(entriesSummary.totalAmt, locale)}
                  </Text>
                  <Text style={styles.kpiSubText} numberOfLines={1}>
                    {entriesSummary.count} delivery {entriesSummary.count === 1 ? 'receipt' : 'receipts'}
                  </Text>
                </View>

                {/* Outstanding Due Card */}
                <View style={styles.kpiCardDue}>
                  <View style={styles.kpiHeaderRow}>
                    <View style={styles.kpiIconWrapperAmber}>
                      <AlertCircle size={14} color="#D97706" strokeWidth={2.5} />
                    </View>
                    <Text style={styles.kpiLabelAmber}>OUTSTANDING DUE</Text>
                  </View>
                  <Text
                    style={styles.kpiValueAmber}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.75}
                  >
                    {formatCurrencyINR(entriesSummary.totalDue, locale)}
                  </Text>
                  <Text style={styles.kpiSubTextAmber} numberOfLines={1}>
                    {entriesSummary.dueCount + entriesSummary.partialCount} pending dues
                  </Text>
                </View>
              </View>

              {/* Search Box */}
              <View style={styles.searchBoxCard}>
                <Search size={16} color="#64748B" strokeWidth={2.2} />
                <TextInput
                  style={styles.searchInput}
                  placeholder={t('inventory.searchPurchases', {
                    defaultValue: 'Search by vendor, material, or invoice...',
                  })}
                  placeholderTextColor="#94A3B8"
                  value={searchEntries}
                  onChangeText={setSearchEntries}
                />
                {searchEntries.length > 0 ? (
                  <Pressable
                    style={styles.clearSearchBtn}
                    onPress={() => setSearchEntries('')}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <X size={15} color="#94A3B8" strokeWidth={2.5} />
                  </Pressable>
                ) : null}
              </View>

              {/* Filter Pills with dynamic counts */}
              <View style={styles.filterPillsRow}>
                <PressableMotion
                  scaleOnPress={0.96}
                  style={[styles.filterPill, statusFilter === 'ALL' && styles.filterPillActiveAll]}
                  onPress={() => setStatusFilter('ALL')}
                >
                  <Text
                    style={[
                      styles.filterPillText,
                      statusFilter === 'ALL' && styles.filterPillTextActive,
                    ]}
                  >
                    All ({entriesSummary.count})
                  </Text>
                </PressableMotion>

                <PressableMotion
                  scaleOnPress={0.96}
                  style={[styles.filterPill, statusFilter === 'PAID' && styles.filterPillActivePaid]}
                  onPress={() => setStatusFilter('PAID')}
                >
                  <Text
                    style={[
                      styles.filterPillText,
                      statusFilter === 'PAID' && styles.filterPillTextActive,
                    ]}
                  >
                    Paid ({entriesSummary.paidCount})
                  </Text>
                </PressableMotion>

                <PressableMotion
                  scaleOnPress={0.96}
                  style={[styles.filterPill, statusFilter === 'PARTIAL' && styles.filterPillActivePartial]}
                  onPress={() => setStatusFilter('PARTIAL')}
                >
                  <Text
                    style={[
                      styles.filterPillText,
                      statusFilter === 'PARTIAL' && styles.filterPillTextActive,
                    ]}
                  >
                    Partial ({entriesSummary.partialCount})
                  </Text>
                </PressableMotion>

                <PressableMotion
                  scaleOnPress={0.96}
                  style={[styles.filterPill, statusFilter === 'DUE' && styles.filterPillActiveDue]}
                  onPress={() => setStatusFilter('DUE')}
                >
                  <Text
                    style={[
                      styles.filterPillText,
                      statusFilter === 'DUE' && styles.filterPillTextActive,
                    ]}
                  >
                    Due ({entriesSummary.dueCount})
                  </Text>
                </PressableMotion>
              </View>

              {/* Purchases List */}
              {filteredPurchases.length > 0 ? (
                <View style={styles.purchaseList}>
                  {filteredPurchases.map((item) => (
                    <PurchaseItemCard
                      key={item.id}
                      item={item}
                      locale={locale}
                      onDelete={(p) => setDeletePurchaseItem(p)}
                    />
                  ))}
                </View>
              ) : (
                <View style={styles.emptyStateContainer}>
                  <View style={styles.emptyIconCircle}>
                    <IconTruckPurchase size={36} color="#94A3B8" />
                  </View>
                  <Text style={styles.emptyStateTitle}>
                    {t('inventory.noPurchasesFound', { defaultValue: 'No purchase entries found' })}
                  </Text>
                  <Text style={styles.emptyStateSubtitle}>
                    {searchEntries
                      ? 'Try modifying your search query or filter tags'
                      : 'Record a new purchase entry to start tracking vendor shipments.'}
                  </Text>
                </View>
              )}
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Date Picker Modal */}
      <BrickDatePickerModal
        visible={showDatePicker}
        selectedDate={form.purchaseDate}
        onSelectDate={(dateStr) => {
          patch({ purchaseDate: dateStr });
          setShowDatePicker(false);
        }}
        onClose={() => setShowDatePicker(false)}
        title="Select Purchase Date"
      />

      {/* 1. Vendor Selection Bottom Sheet Modal (slides up from bottom) */}
      <Modal
        visible={showVendorModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowVendorModal(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
          style={styles.sheetBackdrop}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setShowVendorModal(false)} />
          <Pressable style={styles.sheetContainer} onPress={(e) => e.stopPropagation()}>
            <View style={styles.sheetHandleWrap}>
              <View style={styles.sheetHandleBar} />
            </View>

            <View style={styles.sheetHeader}>
              <View style={styles.sheetHeaderTitleRow}>
                <View style={styles.sheetHeaderIconTile}>
                  <Building2 size={18} color="#0D8A58" />
                </View>
                <View>
                  <Text style={styles.sheetHeaderTitle}>
                    {t('inventory.selectVendor', { defaultValue: 'Select Supplier / Vendor' })}
                  </Text>
                  <Text style={styles.sheetHeaderSub}>
                    {vendors.data.length} registered suppliers
                  </Text>
                </View>
              </View>
              <View style={styles.sheetHeaderActions}>
                <PressableMotion
                  scaleOnPress={0.95}
                  style={styles.sheetAddBtn}
                  onPress={() => {
                    setShowVendorModal(false);
                    setVendorCreateError(null);
                    setShowAddVendorModal(true);
                  }}
                >
                  <Text style={styles.addVendorBtnPlus}>+</Text>
                  <Text style={styles.sheetAddBtnText}>Add</Text>
                </PressableMotion>
                <Pressable
                  style={styles.sheetCloseBtn}
                  onPress={() => setShowVendorModal(false)}
                  hitSlop={8}
                >
                  <X size={16} color="#64748B" />
                </Pressable>
              </View>
            </View>

            {/* Search Input Box */}
            <View style={styles.sheetSearchBox}>
              <Search size={15} color="#94A3B8" strokeWidth={2.2} />
              <TextInput
                style={styles.sheetSearchInput}
                placeholder="Search vendor by name, phone, GSTIN..."
                placeholderTextColor="#94A3B8"
                value={vendorSearch}
                onChangeText={setVendorSearch}
                autoCorrect={false}
              />
              {vendorSearch ? (
                <Pressable onPress={() => setVendorSearch('')} hitSlop={6}>
                  <X size={14} color="#94A3B8" />
                </Pressable>
              ) : null}
            </View>

            <ScrollView style={styles.sheetListScroll} keyboardShouldPersistTaps="handled">
              {filteredVendors.length > 0 ? (
                filteredVendors.map((v) => {
                  const isSelected = form.vendorId === v.id;
                  return (
                    <PressableMotion
                      key={v.id}
                      scaleOnPress={0.98}
                      style={[
                        styles.sheetOptionCard,
                        isSelected && styles.sheetOptionCardSelected,
                      ]}
                      onPress={() => {
                        patch({
                          vendorId: v.id,
                          useAdvance: false,
                          advanceChoice: 'DUE',
                        });
                        setShowVendorModal(false);
                      }}
                    >
                      <View style={styles.sheetOptionLeft}>
                        <View
                          style={[
                            styles.sheetOptionAvatar,
                            isSelected && styles.sheetOptionAvatarSelected,
                          ]}
                        >
                          <Text
                            style={[
                              styles.sheetOptionAvatarText,
                              isSelected && styles.sheetOptionAvatarTextSelected,
                            ]}
                          >
                            {getInitials(v.name)}
                          </Text>
                        </View>
                        <View style={styles.sheetOptionTextCol}>
                          <Text
                            style={[
                              styles.sheetOptionTitle,
                              isSelected && styles.sheetOptionTitleSelected,
                            ]}
                            numberOfLines={1}
                          >
                            {v.name}
                          </Text>
                          <Text style={styles.sheetOptionSub} numberOfLines={1}>
                            {v.phone ? `📱 ${v.phone}` : 'Registered Vendor'}
                          </Text>
                        </View>
                      </View>

                      {isSelected ? (
                        <View style={styles.sheetCheckPill}>
                          <Check size={12} color="#FFFFFF" strokeWidth={3} />
                        </View>
                      ) : null}
                    </PressableMotion>
                  );
                })
              ) : (
                <View style={styles.sheetEmptyBox}>
                  <Text style={styles.sheetEmptyText}>
                    {`No suppliers found matching "${vendorSearch}"`}
                  </Text>
                  <PressableMotion
                    scaleOnPress={0.96}
                    style={styles.sheetEmptyAddBtn}
                    onPress={() => {
                      setNewVendorName(vendorSearch);
                      setShowVendorModal(false);
                      setVendorCreateError(null);
                      setShowAddVendorModal(true);
                    }}
                  >
                    <Text style={styles.sheetEmptyAddBtnText}>
                      {`+ Create "${vendorSearch}" as new vendor`}
                    </Text>
                  </PressableMotion>
                </View>
              )}
            </ScrollView>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      {/* 2. Material Selection Bottom Sheet Modal (slides up from bottom) */}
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
                  <Layers size={18} color="#0D8A58" />
                </View>
                <View>
                  <Text style={styles.sheetHeaderTitle}>
                    {t('inventory.selectMaterial', { defaultValue: 'Select Raw Material' })}
                  </Text>
                  <Text style={styles.sheetHeaderSub}>
                    {materials.data.length} registered raw materials
                  </Text>
                </View>
              </View>
              <Pressable
                style={styles.sheetCloseBtn}
                onPress={() => setShowMaterialModal(false)}
                hitSlop={8}
              >
                <X size={16} color="#64748B" />
              </Pressable>
            </View>

            {/* Search Input Box */}
            <View style={styles.sheetSearchBox}>
              <Search size={15} color="#94A3B8" strokeWidth={2.2} />
              <TextInput
                style={styles.sheetSearchInput}
                placeholder="Search raw material by name or code..."
                placeholderTextColor="#94A3B8"
                value={materialSearch}
                onChangeText={setMaterialSearch}
                autoCorrect={false}
              />
              {materialSearch ? (
                <Pressable onPress={() => setMaterialSearch('')} hitSlop={6}>
                  <X size={14} color="#94A3B8" />
                </Pressable>
              ) : null}
            </View>

            <ScrollView style={styles.sheetListScroll} keyboardShouldPersistTaps="handled">
              {filteredMaterials.length > 0 ? (
                filteredMaterials.map((m) => {
                  const isSelected = form.materialId === m.id;
                  const unit = m.unit?.code ?? 'UNIT';
                  return (
                    <PressableMotion
                      key={m.id}
                      scaleOnPress={0.98}
                      style={[
                        styles.sheetOptionCard,
                        isSelected && styles.sheetOptionCardSelected,
                      ]}
                      onPress={() => {
                        patch({ materialId: m.id });
                        setShowMaterialModal(false);
                      }}
                    >
                      <View style={styles.sheetOptionLeft}>
                        <View
                          style={[
                            styles.sheetOptionAvatar,
                            isSelected && styles.sheetOptionAvatarSelected,
                          ]}
                        >
                          <Layers
                            size={18}
                            color={isSelected ? '#047857' : '#64748B'}
                            strokeWidth={2.2}
                          />
                        </View>
                        <View style={styles.sheetOptionTextCol}>
                          <View style={styles.sheetOptionTitleRow}>
                            <Text
                              style={[
                                styles.sheetOptionTitle,
                                isSelected && styles.sheetOptionTitleSelected,
                              ]}
                              numberOfLines={1}
                            >
                              {m.name}
                            </Text>
                            <View style={styles.materialUnitPill}>
                              <Text style={styles.materialUnitPillText}>
                                Unit: {unit}
                              </Text>
                            </View>
                          </View>
                          <Text style={styles.sheetOptionSub} numberOfLines={1}>
                            {m.code ? `Code: ${m.code} • ` : ''}Raw Material Inventory
                          </Text>
                        </View>
                      </View>

                      {isSelected ? (
                        <View style={styles.sheetCheckPill}>
                          <Check size={12} color="#FFFFFF" strokeWidth={3} />
                        </View>
                      ) : null}
                    </PressableMotion>
                  );
                })
              ) : (
                <View style={styles.sheetEmptyBox}>
                  <Text style={styles.sheetEmptyText}>
                    {`No materials found matching "${materialSearch}"`}
                  </Text>
                </View>
              )}
            </ScrollView>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      {/* 3. Payment Status Bottom Sheet Modal (slides up from bottom) */}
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
                  <Receipt size={18} color="#0D8A58" />
                </View>
                <View>
                  <Text style={styles.sheetHeaderTitle}>
                    {t('inventory.paymentStatus', { defaultValue: 'Payment Settlement Mode' })}
                  </Text>
                  <Text style={styles.sheetHeaderSub}>
                    Choose how this purchase is accounted
                  </Text>
                </View>
              </View>
              <Pressable
                style={styles.sheetCloseBtn}
                onPress={() => setShowPaymentStatusModal(false)}
                hitSlop={8}
              >
                <X size={16} color="#64748B" />
              </Pressable>
            </View>

            <ScrollView style={styles.sheetListScroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {/* Option 1: PAID */}
              <PressableMotion
                scaleOnPress={0.98}
                style={[
                  styles.sheetOptionCard,
                  form.paymentStatus === 'PAID' && styles.sheetOptionCardPaid,
                ]}
                onPress={() => {
                  patch({
                    paymentStatus: 'PAID',
                    paid: String(totalPurchase),
                  });
                  setShowPaymentStatusModal(false);
                }}
              >
                <View style={styles.sheetOptionLeft}>
                  <View style={[styles.statusIconTile, styles.statusIconTilePaid]}>
                    <CheckCircle2 size={19} color="#047857" strokeWidth={2.5} />
                  </View>
                  <View style={styles.sheetOptionTextCol}>
                    <View style={styles.sheetOptionTitleRow}>
                      <Text style={[styles.sheetOptionTitle, { color: '#047857' }]}>
                        PAID
                      </Text>
                      <View style={styles.statusDetailPillPaid}>
                        <Text style={styles.statusDetailPillTextPaid}>
                          Full {formatCurrencyINR(totalPurchase, locale)} Now
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.sheetOptionSub}>
                      Fully settle 100% of purchase amount immediately
                    </Text>
                  </View>
                </View>
                {form.paymentStatus === 'PAID' ? (
                  <View style={[styles.sheetCheckPill, { backgroundColor: '#047857' }]}>
                    <Check size={12} color="#FFFFFF" strokeWidth={3} />
                  </View>
                ) : null}
              </PressableMotion>

              {/* Option 2: PARTIAL */}
              <PressableMotion
                scaleOnPress={0.98}
                style={[
                  styles.sheetOptionCard,
                  form.paymentStatus === 'PARTIAL' && styles.sheetOptionCardPartial,
                ]}
                onPress={() => {
                  patch({
                    paymentStatus: 'PARTIAL',
                    paid: form.paid === '0' || form.paid === String(totalPurchase) ? '' : form.paid,
                  });
                  setShowPaymentStatusModal(false);
                }}
              >
                <View style={styles.sheetOptionLeft}>
                  <View style={[styles.statusIconTile, styles.statusIconTilePartial]}>
                    <Clock size={19} color="#0284C7" strokeWidth={2.5} />
                  </View>
                  <View style={styles.sheetOptionTextCol}>
                    <View style={styles.sheetOptionTitleRow}>
                      <Text style={[styles.sheetOptionTitle, { color: '#0284C7' }]}>
                        PARTIAL
                      </Text>
                      <View style={styles.statusDetailPillPartial}>
                        <Text style={styles.statusDetailPillTextPartial}>
                          Custom Split
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.sheetOptionSub}>
                      Pay an amount now; remaining balance recorded as due
                    </Text>
                  </View>
                </View>
                {form.paymentStatus === 'PARTIAL' ? (
                  <View style={[styles.sheetCheckPill, { backgroundColor: '#0284C7' }]}>
                    <Check size={12} color="#FFFFFF" strokeWidth={3} />
                  </View>
                ) : null}
              </PressableMotion>

              {/* Option 3: DUE */}
              <PressableMotion
                scaleOnPress={0.98}
                style={[
                  styles.sheetOptionCard,
                  form.paymentStatus === 'DUE' && styles.sheetOptionCardDue,
                ]}
                onPress={() => {
                  patch({
                    paymentStatus: 'DUE',
                    paid: '0',
                  });
                  setShowPaymentStatusModal(false);
                }}
              >
                <View style={styles.sheetOptionLeft}>
                  <View style={[styles.statusIconTile, styles.statusIconTileDue]}>
                    <AlertTriangle size={19} color="#C2410C" strokeWidth={2.5} />
                  </View>
                  <View style={styles.sheetOptionTextCol}>
                    <View style={styles.sheetOptionTitleRow}>
                      <Text style={[styles.sheetOptionTitle, { color: '#C2410C' }]}>
                        DUE
                      </Text>
                      <View style={styles.statusDetailPillDue}>
                        <Text style={styles.statusDetailPillTextDue}>
                          ₹0 Now • 100% Due
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.sheetOptionSub}>
                      Pay ₹0 now; entire amount added to vendor balance
                    </Text>
                  </View>
                </View>
                {form.paymentStatus === 'DUE' ? (
                  <View style={[styles.sheetCheckPill, { backgroundColor: '#C2410C' }]}>
                    <Check size={12} color="#FFFFFF" strokeWidth={3} />
                  </View>
                ) : null}
              </PressableMotion>
            </ScrollView>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      {/* 4. Payment Method Bottom Sheet Modal (slides up from bottom) */}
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
                  <Banknote size={18} color="#0D8A58" />
                </View>
                <View>
                  <Text style={styles.sheetHeaderTitle}>
                    {t('inventory.selectPaymentMethod', { defaultValue: 'Payment Method' })}
                  </Text>
                  <Text style={styles.sheetHeaderSub}>
                    Choose how disbursement is made to vendor
                  </Text>
                </View>
              </View>
              <Pressable
                style={styles.sheetCloseBtn}
                onPress={() => setShowPaymentMethodModal(false)}
                hitSlop={8}
              >
                <X size={16} color="#64748B" />
              </Pressable>
            </View>

            <ScrollView style={styles.sheetListScroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {PAYMENT_METHODS.map((m) => {
                const isSelected = form.paymentMethod === m.id;
                return (
                  <TouchableOpacity
                    key={m.id}
                    activeOpacity={0.7}
                    style={[
                      styles.sheetOptionCard,
                      isSelected && styles.sheetOptionCardSelected,
                    ]}
                    onPress={() => {
                      patch({ paymentMethod: m.id });
                      setShowPaymentMethodModal(false);
                    }}
                  >
                    <View style={styles.sheetOptionLeft}>
                      <View
                        style={[
                          styles.dropdownIconTile,
                          isSelected && styles.dropdownIconTileActive,
                        ]}
                      >
                        {m.iconType === 'cash' && (
                          <Banknote size={18} color="#0D8A58" strokeWidth={2.2} />
                        )}
                        {m.iconType === 'upi' && (
                          <Smartphone size={18} color="#0D8A58" strokeWidth={2.2} />
                        )}
                        {m.iconType === 'bank' && (
                          <Landmark size={18} color="#0D8A58" strokeWidth={2.2} />
                        )}
                        {m.iconType === 'cheque' && (
                          <Receipt size={18} color="#0D8A58" strokeWidth={2.2} />
                        )}
                      </View>
                      <View style={styles.sheetOptionTextCol}>
                        <Text
                          style={[
                            styles.sheetOptionTitle,
                            isSelected && styles.sheetOptionTitleSelected,
                          ]}
                        >
                          {m.label}
                        </Text>
                        <Text style={styles.sheetOptionSub}>{m.sub}</Text>
                      </View>
                    </View>
                    {isSelected ? (
                      <View style={styles.sheetCheckPill}>
                        <Check size={12} color="#FFFFFF" strokeWidth={3} />
                      </View>
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      {/* 5. Cashier Selection Bottom Sheet Modal (slides up from bottom) */}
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
                  <Users size={18} color="#0D8A58" />
                </View>
                <View>
                  <Text style={styles.sheetHeaderTitle}>
                    {t('inventory.selectCashier', { defaultValue: 'Select Disbursing Cashier' })}
                  </Text>
                  <Text style={styles.sheetHeaderSub}>
                    {activeCashiers.length} active plant cash accounts
                  </Text>
                </View>
              </View>
              <Pressable
                style={styles.sheetCloseBtn}
                onPress={() => setShowCashierModal(false)}
                hitSlop={8}
              >
                <X size={16} color="#64748B" />
              </Pressable>
            </View>

            {/* Search Input Box */}
            <View style={styles.sheetSearchBox}>
              <Search size={15} color="#94A3B8" strokeWidth={2.2} />
              <TextInput
                style={styles.sheetSearchInput}
                placeholder="Search cashier by name, mobile..."
                placeholderTextColor="#94A3B8"
                value={cashierSearch}
                onChangeText={setCashierSearch}
                autoCorrect={false}
              />
              {cashierSearch ? (
                <Pressable onPress={() => setSearchEntries('')} hitSlop={6}>
                  <X size={14} color="#94A3B8" />
                </Pressable>
              ) : null}
            </View>

            <ScrollView style={styles.sheetListScroll} keyboardShouldPersistTaps="handled">
              {filteredCashiers.length > 0 ? (
                filteredCashiers.map((c) => {
                  const isSelected = form.cashierId === c.id;
                  const bal = Number(c.currentBalance || 0);
                  return (
                    <TouchableOpacity
                      key={c.id}
                      activeOpacity={0.7}
                      style={[
                        styles.sheetOptionCard,
                        isSelected && styles.sheetOptionCardSelected,
                      ]}
                      onPress={() => {
                        patch({ cashierId: c.id });
                        setShowCashierModal(false);
                      }}
                    >
                      <View style={styles.sheetOptionLeft}>
                        <View
                          style={[
                            styles.sheetOptionAvatar,
                            isSelected && styles.sheetOptionAvatarSelected,
                          ]}
                        >
                          <Text
                            style={[
                              styles.sheetOptionAvatarText,
                              isSelected && styles.sheetOptionAvatarTextSelected,
                            ]}
                          >
                            {getInitials(c.user?.fullName)}
                          </Text>
                        </View>
                        <View style={styles.sheetOptionTextCol}>
                          <Text
                            style={[
                              styles.sheetOptionTitle,
                              isSelected && styles.sheetOptionTitleSelected,
                            ]}
                            numberOfLines={1}
                          >
                            {c.user?.fullName || 'Cashier'}
                          </Text>
                          <Text style={styles.sheetOptionSub} numberOfLines={1}>
                            {c.user?.mobile ? `📱 ${c.user.mobile} · ` : ''}
                            {formatCurrencyINR(bal, locale)} balance
                          </Text>
                        </View>
                      </View>

                      <View style={styles.sheetCashierRight}>
                        <View
                          style={[
                            styles.balancePill,
                            isSelected && styles.balancePillSelected,
                          ]}
                        >
                          <Text
                            style={[
                              styles.balancePillText,
                              isSelected && styles.balancePillTextSelected,
                            ]}
                          >
                            {formatCurrencyINR(bal, locale)}
                          </Text>
                        </View>
                        {isSelected ? (
                          <View style={styles.sheetCheckPill}>
                            <Check size={12} color="#FFFFFF" strokeWidth={3} />
                          </View>
                        ) : null}
                      </View>
                    </TouchableOpacity>
                  );
                })
              ) : (
                <View style={styles.sheetEmptyBox}>
                  <Text style={styles.sheetEmptyText}>
                    {`No active cashiers found matching "${cashierSearch}"`}
                  </Text>
                </View>
              )}
            </ScrollView>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      {/* Quick Add Vendor Modal */}
      <Modal
        visible={showAddVendorModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowAddVendorModal(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalHeaderRow}>
              <View>
                <Text style={styles.modalTitle}>Add New Vendor</Text>
                <Text style={styles.modalSubtitle}>Create vendor & select for this purchase</Text>
              </View>
              <Pressable
                onPress={() => setShowAddVendorModal(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <X size={20} color="#94A3B8" strokeWidth={2.5} />
              </Pressable>
            </View>

            {vendorCreateError ? (
              <View style={styles.modalErrorBanner}>
                <Text style={styles.modalErrorText}>{vendorCreateError}</Text>
              </View>
            ) : null}

            <View style={styles.modalInputGroup}>
              <Text style={styles.modalFieldLabel}>Vendor Name *</Text>
              <TextInput
                style={styles.modalTextInput}
                placeholder="e.g. UltraTech Cement / Sharma Sand Suppliers"
                placeholderTextColor="#94A3B8"
                value={newVendorName}
                onChangeText={setNewVendorName}
                autoFocus
              />
            </View>

            <View style={styles.modalInputGroup}>
              <Text style={styles.modalFieldLabel}>Mobile Number (Optional, 10 digits)</Text>
              <TextInput
                style={styles.modalTextInput}
                placeholder="e.g. 9876543210"
                placeholderTextColor="#94A3B8"
                value={newVendorMobile}
                onChangeText={setNewVendorMobile}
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
                value={newVendorGstin}
                onChangeText={(v) => setNewVendorGstin(v.toUpperCase())}
                autoCapitalize="characters"
              />
            </View>

            <View style={styles.modalInputGroup}>
              <Text style={styles.modalFieldLabel}>Address / Location (Optional)</Text>
              <TextInput
                style={styles.modalTextInput}
                placeholder="e.g. Industrial Area, Plot 42"
                placeholderTextColor="#94A3B8"
                value={newVendorAddress}
                onChangeText={setNewVendorAddress}
              />
            </View>

            <View style={styles.modalActionsRow}>
              <Pressable
                style={styles.modalCancelBtn}
                onPress={() => setShowAddVendorModal(false)}
                disabled={isCreatingVendor}
              >
                <Text style={styles.modalCancelBtnText}>Cancel</Text>
              </Pressable>
              <PressableMotion
                scaleOnPress={0.96}
                style={[styles.modalSaveBtn, isCreatingVendor && styles.modalSaveBtnBusy]}
                onPress={() => void handleCreateVendor()}
                disabled={isCreatingVendor}
              >
                {isCreatingVendor ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.modalSaveBtnText}>Save & Select</Text>
                )}
              </PressableMotion>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Delete / Cancel Purchase Confirmation Modal */}
      {deletePurchaseItem ? (
        <BrickConfirmModal
          visible={Boolean(deletePurchaseItem)}
          onClose={() => setDeletePurchaseItem(null)}
          onConfirm={handleDeletePurchase}
          loading={deleteBusy}
          variant="danger"
          title="Delete Purchase Entry"
          subtitle={
            deletePurchaseItem.invoiceNumber
              ? `Invoice #${deletePurchaseItem.invoiceNumber}`
              : 'Cancel Material Intake'
          }
          message="Are you sure you want to delete this purchase receipt? This will reverse the raw material inventory and update the vendor ledger balance."
          highlightAmount={formatCurrencyINR(Number(deletePurchaseItem.totalAmount || 0), locale)}
          highlightLabel="Total Purchase Value"
          highlightRows={[
            { label: 'Supplier / Vendor', value: deletePurchaseItem.vendor?.name || 'Vendor' },
            {
              label: 'Material Intake',
              value: `${deletePurchaseItem.quantity} ${deletePurchaseItem.material?.unit?.code || 'units'} of ${deletePurchaseItem.material?.name || 'Material'}`,
            },
            { label: 'Payment Status', value: deletePurchaseItem.paymentStatus || 'DUE' },
          ]}
          noticeText="If a cash payment or vendor advance was recorded on this purchase, reverse the payment before deleting."
          noticeType="warning"
          confirmText="Yes, Delete Purchase"
          cancelText="Keep Purchase"
        />
      ) : null}
    </Screen>
  );
}

function PurchaseItemCard({
  item,
  locale,
  onDelete,
}: {
  item: Purchase;
  locale: SupportedLocale;
  onDelete?: (item: Purchase) => void;
}) {
  const matName = item.material?.name ?? 'Raw Material';
  const venName = item.vendor?.name ?? 'Direct Vendor';
  const unit = item.material?.unit?.code ?? 'TON';
  const dateFormatted = item.purchaseDate ? formatDate(item.purchaseDate, locale) : 'Today';
  const qty = Number(item.quantity || 0);
  const rate = Number(item.rate || 0);
  const totalVal = Number(item.totalAmount || 0);
  const paidVal = Number(item.paidAmount || 0);
  const dueVal = Number(item.dueAmount || 0);
  const transportVal = Number(item.transportCost || 0);

  const statusBg =
    item.paymentStatus === 'PAID'
      ? '#ECFDF5'
      : item.paymentStatus === 'PARTIAL'
      ? '#EFF6FF'
      : '#FFF7ED';

  const statusBorder =
    item.paymentStatus === 'PAID'
      ? '#A7F3D0'
      : item.paymentStatus === 'PARTIAL'
      ? '#BFDBFE'
      : '#FDE68A';

  const statusColor =
    item.paymentStatus === 'PAID'
      ? '#047857'
      : item.paymentStatus === 'PARTIAL'
      ? '#0284C7'
      : '#C2410C';

  return (
    <View style={styles.entryCard}>
      {/* Left Vertical Status Accent Strip */}
      <View
        style={[
          styles.cardStatusAccentStrip,
          {
            backgroundColor:
              item.paymentStatus === 'PAID'
                ? '#10B981'
                : item.paymentStatus === 'PARTIAL'
                ? '#3B82F6'
                : '#F97316',
          },
        ]}
      />

      <View style={styles.entryCardInner}>
        {/* Top Header Row */}
        <View style={styles.entryCardTop}>
          <View style={styles.entryHeaderLeft}>
            <View style={styles.materialAvatarBox}>
              <Layers size={17} color="#047857" strokeWidth={2.2} />
            </View>
            <View style={styles.entryTitleGroup}>
              <Text style={styles.entryMaterialName}>{matName}</Text>
              <View style={styles.vendorRow}>
                <Building2 size={12} color="#64748B" strokeWidth={2} />
                <Text style={styles.entryVendorName} numberOfLines={1}>
                  {venName}
                </Text>
              </View>
            </View>
          </View>

          {/* Status Badge */}
          <View
            style={[
              styles.entryStatusBadge,
              { backgroundColor: statusBg, borderColor: statusBorder },
            ]}
          >
            {item.paymentStatus === 'PAID' && (
              <CheckCircle2 size={12} color="#047857" strokeWidth={2.5} />
            )}
            {item.paymentStatus === 'PARTIAL' && (
              <Clock size={12} color="#0284C7" strokeWidth={2.5} />
            )}
            {item.paymentStatus === 'DUE' && (
              <AlertTriangle size={12} color="#C2410C" strokeWidth={2.5} />
            )}
            <Text style={[styles.entryStatusText, { color: statusColor }]}>
              {item.paymentStatus}
            </Text>
          </View>
        </View>

        {/* 3-Column Metrics Surface */}
        <View style={styles.entryMetricSurface}>
          {/* Column 1: Received Qty & Rate */}
          <View style={styles.entryMetricCol}>
            <Text style={styles.entryMetricLabel}>RECEIVED</Text>
            <Text style={styles.entryMetricValueQty}>
              {formatNumber(qty, locale, 0)} <Text style={styles.unitCodeText}>{unit}</Text>
            </Text>
            <Text style={styles.entryMetricSubRate}>
              {rate > 0 ? `@ ₹${rate}/${unit}` : 'Direct intake'}
            </Text>
          </View>

          <View style={styles.entryMetricDivider} />

          {/* Column 2: Total Value & Freight */}
          <View style={styles.entryMetricCol}>
            <Text style={styles.entryMetricLabel}>TOTAL VALUE</Text>
            <Text style={styles.entryMetricValueTotal}>
              {formatCurrencyINR(totalVal, locale)}
            </Text>
            <Text style={styles.entryMetricSubTransport}>
              {transportVal > 0 ? `+₹${transportVal} freight` : 'No freight'}
            </Text>
          </View>

          <View style={styles.entryMetricDivider} />

          {/* Column 3: Paid & Balance Due */}
          <View style={styles.entryMetricCol}>
            <Text style={styles.entryMetricLabel}>
              {item.paymentStatus === 'PAID' ? 'SETTLED' : 'DUE BALANCE'}
            </Text>
            <Text
              style={[
                styles.entryMetricValueDue,
                { color: dueVal > 0 ? '#EA580C' : '#047857' },
              ]}
            >
              {dueVal > 0
                ? formatCurrencyINR(dueVal, locale)
                : formatCurrencyINR(paidVal || totalVal, locale)}
            </Text>
            <Text
              style={[
                styles.entryMetricSubPaid,
                { color: dueVal > 0 ? '#D97706' : '#059669' },
              ]}
            >
              {dueVal > 0 ? `Paid: ₹${paidVal.toLocaleString()}` : 'Fully Settled ✓'}
            </Text>
          </View>
        </View>

        {/* Footer Row */}
        <View style={styles.entryFooter}>
          <View style={styles.entryDateRow}>
            <Calendar size={13} color="#047857" strokeWidth={2} />
            <Text style={styles.entryDateText}>{dateFormatted}</Text>
          </View>

          <View style={styles.entryFooterBadges}>
            {item.paymentMethod && paidVal > 0 ? (
              <View style={styles.paymentMethodPill}>
                {item.paymentMethod === 'CASH' && (
                  <Banknote size={11} color="#334155" strokeWidth={2} />
                )}
                {item.paymentMethod === 'UPI' && (
                  <Smartphone size={11} color="#334155" strokeWidth={2} />
                )}
                {item.paymentMethod === 'BANK_TRANSFER' && (
                  <Landmark size={11} color="#334155" strokeWidth={2} />
                )}
                {item.paymentMethod === 'CHEQUE' && (
                  <Receipt size={11} color="#334155" strokeWidth={2} />
                )}
                <Text style={styles.paymentMethodPillText}>
                  {item.paymentMethod === 'CASH'
                    ? 'Cash'
                    : item.paymentMethod === 'UPI'
                    ? 'UPI'
                    : item.paymentMethod === 'BANK_TRANSFER'
                    ? 'Bank'
                    : 'Cheque'}
                </Text>
              </View>
            ) : null}

            {item.invoiceNumber ? (
              <View style={styles.entryInvoicePill}>
                <FileText size={11} color="#1E40AF" strokeWidth={2} />
                <Text style={styles.entryInvoiceText}>#{item.invoiceNumber}</Text>
              </View>
            ) : null}

            {onDelete ? (
              <PressableMotion
                scaleOnPress={0.9}
                style={styles.entryDeleteBtn}
                onPress={() => onDelete(item)}
                hitSlop={6}
              >
                <Trash2 size={13} color="#E11D48" strokeWidth={2} />
              </PressableMotion>
            ) : null}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  entryDeleteBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#FFE4E6',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#FECDD3',
  },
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
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 48,
  },

  /* Tabs Switcher */
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: 14,
    padding: 4,
    marginBottom: 16,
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
  tabEntriesLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tabBadge: {
    backgroundColor: '#CBD5E1',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 999,
  },
  tabBadgeActive: {
    backgroundColor: '#E8F8F0',
  },
  tabBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  tabBadgeTextActive: {
    color: '#047857',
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
    backgroundColor: '#ECFDF5',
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
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitleGroup: {
    flex: 1,
    paddingRight: 8,
  },
  sectionTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 1,
  },
  repeatButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    paddingHorizontal: 10,
    paddingVertical: 5.5,
    borderRadius: 8,
  },
  repeatButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#047857',
  },
  inputGroup: {
    gap: 6,
  },
  fieldHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fieldLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#334155',
    letterSpacing: -0.1,
  },
  addVendorBtn: {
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
  addVendorBtnPlus: {
    fontSize: 13,
    fontWeight: '800',
    color: '#047857',
    lineHeight: 14,
  },
  addVendorBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#047857',
  },

  /* Dropdown Trigger Card */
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
  fieldLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  mandatoryBadge: {
    backgroundColor: '#FEF2F2',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  mandatoryBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#DC2626',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  dropdownAvatarWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropdownAvatarWrapSelected: {
    backgroundColor: '#DCFCE7',
  },
  dropdownAvatarWrapEmpty: {
    backgroundColor: '#F1F5F9',
  },
  dropdownAvatarText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#047857',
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
  sheetCashierRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  balancePill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  balancePillSelected: {
    backgroundColor: '#DCFCE7',
    borderColor: '#86EFAC',
  },
  balancePillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#475569',
  },
  balancePillTextSelected: {
    color: '#047857',
  },
  vendorAdvancePill: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  vendorAdvancePillText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#92400E',
  },
  materialUnitPill: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  materialUnitPillText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#047857',
  },
  vendorChipActive: {
    backgroundColor: '#ECFDF5',
    borderColor: '#0D8A58',
    borderWidth: 1.5,
  },
  vendorChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  vendorChipTextActive: {
    color: '#065F46',
    fontWeight: '700',
  },

  /* Material Selection Grid (2-Column Cards) */
  materialGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  materialCard: {
    position: 'relative',
    width: '48.5%',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    paddingVertical: 10,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  materialCardSelected: {
    borderColor: '#0D8A58',
    backgroundColor: '#F0FDF4',
    shadowColor: '#0D8A58',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 1,
  },
  materialIconTile: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  materialIconTileSelected: {
    backgroundColor: '#DCFCE7',
  },
  materialTextCol: {
    flex: 1,
  },
  materialName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
  materialNameSelected: {
    color: '#0D8A58',
  },
  materialUnitCodeText: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '500',
    marginTop: 1,
  },
  materialUnitCodeTextSelected: {
    color: '#047857',
    fontWeight: '700',
  },
  materialCheckBadge: {
    position: 'absolute',
    top: -5,
    right: -5,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#0D8A58',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },

  /* Date Picker Trigger */
  datePickerTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 12,
    gap: 12,
  },
  dateIconWrapper: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateTextGroup: {
    flex: 1,
  },
  datePickerSub: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: 0.5,
  },
  datePickerText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 1,
  },
  datePickerBadge: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 10,
    paddingVertical: 4.5,
    borderRadius: 8,
  },
  datePickerBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#047857',
  },

  /* Unified Section Inner Elements */
  innerSectionDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 4,
  },
  innerSubheadTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  innerSubheadSubtitle: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 1,
    fontWeight: '500',
  },

  /* Pricing Card */
  pricingCard: {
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
  pricingHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pricingCardHeader: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  infoPill: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  infoPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0284C7',
  },
  pricingHelperBanner: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    padding: 10,
  },
  pricingHelperText: {
    fontSize: 12,
    color: '#475569',
    lineHeight: 16,
    fontWeight: '500',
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
    gap: 5,
  },
  unitBadge: {
    color: '#047857',
    fontWeight: '800',
  },
  inputBoxContainer: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
  },
  inputCurrencyPrefix: {
    position: 'absolute',
    left: 12,
    fontSize: 15,
    fontWeight: '700',
    color: '#64748B',
    zIndex: 1,
  },
  textInputFramed: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: '#0F172A',
    fontWeight: '700',
  },
  textInputPrefixed: {
    paddingLeft: 26,
  },
  notesInput: {
    height: 72,
    textAlignVertical: 'top',
    paddingTop: 10,
    fontWeight: '500',
  },
  totalCalculationBox: {
    backgroundColor: '#F0FDF4',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    padding: 14,
    gap: 8,
  },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  totalSubHeader: {
    fontSize: 10,
    fontWeight: '800',
    color: '#047857',
    letterSpacing: 0.5,
  },
  totalLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#065F46',
    marginTop: 1,
  },
  totalAmount: {
    fontSize: 22,
    fontWeight: '900',
    color: '#047857',
    letterSpacing: -0.5,
  },
  totalFormulaBox: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DCFCE7',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  totalFormula: {
    fontSize: 11.5,
    color: '#047857',
    fontWeight: '600',
  },

  /* Advance Banner Card */
  advanceBannerCard: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 18,
    padding: 16,
    gap: 12,
  },
  advanceTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  advanceSubLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#92400E',
    letterSpacing: 0.5,
  },
  advanceAmountText: {
    fontSize: 18,
    fontWeight: '900',
    color: '#78350F',
    marginTop: 1,
  },
  advanceTogglePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#F59E0B',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  advanceTogglePillActive: {
    backgroundColor: '#047857',
    borderColor: '#047857',
  },
  advanceToggleText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#92400E',
  },
  advanceToggleTextActive: {
    color: '#FFFFFF',
  },
  advanceSplitBox: {
    borderTopWidth: 1,
    borderTopColor: '#FEF3C7',
    paddingTop: 10,
    gap: 8,
  },
  advanceSplitTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#92400E',
  },
  advanceChoiceRow: {
    flexDirection: 'row',
    gap: 10,
  },
  advanceChoiceBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FDE68A',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
  },
  advanceChoiceBtnActive: {
    backgroundColor: '#047857',
    borderColor: '#047857',
  },
  advanceChoiceText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#78350F',
  },
  advanceChoiceTextActive: {
    color: '#FFFFFF',
  },

  /* Payment Settlement Styles */
  dropdownCardPaid: {
    backgroundColor: '#F0FDF4',
    borderColor: '#86EFAC',
  },
  dropdownCardPartial: {
    backgroundColor: '#EFF6FF',
    borderColor: '#93C5FD',
  },
  dropdownCardDue: {
    backgroundColor: '#FFF7ED',
    borderColor: '#FDBA74',
  },
  statusIconTile: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusIconTilePaid: {
    backgroundColor: '#DCFCE7',
  },
  statusIconTilePartial: {
    backgroundColor: '#DBEAFE',
  },
  statusIconTileDue: {
    backgroundColor: '#FFEDD5',
  },
  statusTitleBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusSelectedTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  dueBadgeRow: {
    marginTop: 4,
  },
  dueBadgeText: {
    fontSize: 12,
    color: '#EA580C',
    fontWeight: '700',
  },
  fullPaidNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    padding: 12,
    borderRadius: 12,
  },
  fullPaidText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#047857',
  },
  advanceSettlementSummaryNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    padding: 12,
    borderRadius: 12,
  },
  advanceSettlementSummaryText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: '#065F46',
    lineHeight: 17,
  },
  paymentMethodRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  paymentMethodChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#FAFAFA',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  paymentMethodChipActive: {
    backgroundColor: '#07152F',
    borderColor: '#07152F',
  },
  paymentMethodText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#334155',
  },
  paymentMethodTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  cashierRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  cashierCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: '#FAFAFA',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cashierCardActive: {
    backgroundColor: '#ECFDF5',
    borderColor: '#059669',
  },
  cashierAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cashierAvatarActive: {
    backgroundColor: '#059669',
  },
  cashierAvatarText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#475569',
  },
  cashierAvatarTextActive: {
    color: '#FFFFFF',
  },
  cashierName: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#07152F',
  },
  cashierNameActive: {
    color: '#065F46',
  },
  cashierBalance: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  cashierBalanceActive: {
    color: '#047857',
  },

  /* Live Summary Card (SaaS Receipt Style) */
  summaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E6E9EE',
    padding: 16,
    gap: 9,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  summaryTopRow: {
    marginBottom: 4,
  },
  summaryCardTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#07152F',
    letterSpacing: -0.2,
  },
  summaryCardSub: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 1,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  summaryRowBold: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 3,
  },
  summaryLabel: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '500',
  },
  summaryValue: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  summaryLabelBold: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#07152F',
  },
  summaryValueBold: {
    fontSize: 17,
    fontWeight: '900',
    color: '#047857',
  },
  summaryLabelAdvance: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#92400E',
  },
  summaryValueAdvance: {
    fontSize: 13,
    fontWeight: '800',
    color: '#92400E',
  },
  summaryLabelGreen: {
    fontSize: 13,
    fontWeight: '700',
    color: '#047857',
  },
  summaryValueGreen: {
    fontSize: 14,
    fontWeight: '800',
    color: '#047857',
  },
  summaryLabelOrange: {
    fontSize: 13,
    fontWeight: '700',
    color: '#EA580C',
  },
  summaryValueOrange: {
    fontSize: 14,
    fontWeight: '800',
    color: '#EA580C',
  },
  summaryDivider: {
    height: 1,
    backgroundColor: '#E2E8F0',
    marginVertical: 4,
  },

  /* Primary CTA Button */
  submitButton: {
    backgroundColor: '#079447',
    minHeight: 52,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    shadowColor: '#079447',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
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
    fontWeight: '800',
    letterSpacing: -0.2,
  },

  /* ==================== ENTRIES VIEW & CARDS STYLES ==================== */
  entriesContainer: {
    gap: 12,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 12,
  },
  kpiCardIntake: {
    flex: 1,
    minHeight: 112,
    justifyContent: 'space-between',
    backgroundColor: '#F0FDF4',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#DCFCE7',
    padding: 14,
    shadowColor: '#047857',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  kpiCardDue: {
    flex: 1,
    minHeight: 112,
    justifyContent: 'space-between',
    backgroundColor: '#FFFBEB',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#FEF3C7',
    padding: 14,
    shadowColor: '#EA580C',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  kpiHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  kpiIconWrapperEmerald: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiIconWrapperAmber: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiLabelEmerald: {
    fontSize: 10,
    fontWeight: '800',
    color: '#065F46',
    letterSpacing: 0.6,
  },
  kpiLabelAmber: {
    fontSize: 10,
    fontWeight: '800',
    color: '#92400E',
    letterSpacing: 0.6,
  },
  kpiValueEmerald: {
    fontSize: 18,
    fontWeight: '900',
    color: '#064E3B',
    letterSpacing: -0.4,
    marginVertical: 2,
  },
  kpiValueAmber: {
    fontSize: 18,
    fontWeight: '900',
    color: '#9A3412',
    letterSpacing: -0.4,
    marginVertical: 2,
  },
  kpiSubText: {
    fontSize: 11,
    color: '#059669',
    fontWeight: '600',
  },
  kpiSubTextAmber: {
    fontSize: 11,
    color: '#D97706',
    fontWeight: '600',
  },

  /* Search Box */
  searchBoxCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 2,
    minHeight: 46,
    gap: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.02,
    shadowRadius: 3,
    elevation: 1,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 13.5,
    color: '#0F172A',
    fontWeight: '500',
  },
  clearSearchBtn: {
    padding: 4,
  },

  /* Filter Pills */
  filterPillsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterPill: {
    minHeight: 36,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterPillActiveAll: {
    backgroundColor: '#07152F',
    borderColor: '#07152F',
  },
  filterPillActivePaid: {
    backgroundColor: '#047857',
    borderColor: '#047857',
  },
  filterPillActivePartial: {
    backgroundColor: '#0284C7',
    borderColor: '#0284C7',
  },
  filterPillActiveDue: {
    backgroundColor: '#EA580C',
    borderColor: '#EA580C',
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  filterPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },

  /* Purchase List & Item Cards */
  purchaseList: {
    gap: 12,
  },
  entryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E6E9EE',
    position: 'relative',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  cardStatusAccentStrip: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: 4,
    zIndex: 1,
  },
  entryCardInner: {
    padding: 15,
    paddingLeft: 18,
    gap: 12,
  },
  entryCardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  entryHeaderLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingRight: 8,
  },
  materialAvatarBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#D1FAE5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  entryTitleGroup: {
    flex: 1,
  },
  entryMaterialName: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#07152F',
    letterSpacing: -0.2,
  },
  vendorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  entryVendorName: {
    fontSize: 12.5,
    color: '#475569',
    fontWeight: '600',
  },
  entryStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4.5,
    paddingHorizontal: 8.5,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  entryStatusText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.2,
  },

  /* 3-Column Metrics Surface */
  entryMetricSurface: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    paddingVertical: 11,
    paddingHorizontal: 10,
  },
  entryMetricCol: {
    flex: 1,
    alignItems: 'center',
  },
  entryMetricLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#64748B',
    marginBottom: 2,
    letterSpacing: 0.5,
  },
  entryMetricValueQty: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  unitCodeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#047857',
  },
  entryMetricSubRate: {
    fontSize: 10.5,
    color: '#64748B',
    fontWeight: '600',
    marginTop: 1,
  },
  entryMetricValueTotal: {
    fontSize: 14,
    fontWeight: '900',
    color: '#07152F',
  },
  entryMetricSubTransport: {
    fontSize: 10.5,
    color: '#64748B',
    fontWeight: '500',
    marginTop: 1,
  },
  entryMetricValueDue: {
    fontSize: 14,
    fontWeight: '900',
  },
  entryMetricSubPaid: {
    fontSize: 10.5,
    fontWeight: '700',
    marginTop: 1,
  },
  entryMetricDivider: {
    width: 1,
    height: 28,
    backgroundColor: '#E2E8F0',
  },

  /* Footer Row */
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
    fontWeight: '600',
  },
  entryFooterBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  paymentMethodPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  paymentMethodPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
  },
  entryInvoicePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  entryInvoiceText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1E40AF',
  },
  emptyStateContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E6E9EE',
    padding: 36,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emptyIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyStateTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#07152F',
  },
  emptyStateSubtitle: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
  },

  /* Quick Add Vendor Modal Styles */
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 22,
    gap: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 8,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#07152F',
  },
  modalSubtitle: {
    fontSize: 12.5,
    color: '#64748B',
    marginTop: 2,
  },
  modalErrorBanner: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    padding: 10,
  },
  modalErrorText: {
    fontSize: 12.5,
    color: '#991B1B',
    fontWeight: '600',
  },
  modalInputGroup: {
    gap: 5,
  },
  modalFieldLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#334155',
  },
  modalTextInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
    fontWeight: '600',
  },
  modalActionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 6,
  },
  modalCancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCancelBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#64748B',
  },
  modalSaveBtn: {
    backgroundColor: '#047857',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 120,
  },
  modalSaveBtnBusy: {
    opacity: 0.7,
  },
  modalSaveBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },

  /* Bottom Sheet Modal Styles */
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '85%',
    paddingBottom: Platform.OS === 'ios' ? 36 : 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 10,
  },
  sheetHandleWrap: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  sheetHandleBar: {
    width: 42,
    height: 4.5,
    borderRadius: 2.5,
    backgroundColor: '#CBD5E1',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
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
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetHeaderTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  sheetHeaderSub: {
    fontSize: 11.5,
    color: '#64748B',
    fontWeight: '500',
  },
  sheetHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sheetAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  sheetAddBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#047857',
  },
  sheetCloseBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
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
    marginHorizontal: 16,
    marginTop: 10,
    marginBottom: 8,
    paddingHorizontal: 12,
    gap: 8,
  },
  sheetSearchInput: {
    flex: 1,
    height: 40,
    fontSize: 13.5,
    color: '#0F172A',
    fontWeight: '500',
  },
  sheetListScroll: {
    paddingHorizontal: 16,
    paddingTop: 6,
  },
  sheetOptionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
  },
  sheetOptionCardSelected: {
    borderColor: '#059669',
    backgroundColor: '#F0FDF4',
  },
  sheetOptionCardPaid: {
    borderColor: '#86EFAC',
    backgroundColor: '#F0FDF4',
  },
  sheetOptionCardPartial: {
    borderColor: '#93C5FD',
    backgroundColor: '#EFF6FF',
  },
  sheetOptionCardDue: {
    borderColor: '#FDBA74',
    backgroundColor: '#FFF7ED',
  },
  sheetOptionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  sheetOptionAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetOptionAvatarSelected: {
    backgroundColor: '#DCFCE7',
  },
  sheetOptionAvatarText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#334155',
  },
  sheetOptionAvatarTextSelected: {
    color: '#047857',
  },
  sheetOptionTextCol: {
    flex: 1,
  },
  sheetOptionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  sheetOptionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  sheetOptionTitleSelected: {
    color: '#065F46',
  },
  sheetOptionSub: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 1,
  },
  sheetOptionBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
    backgroundColor: '#FEF3C7',
  },
  sheetOptionBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#92400E',
  },
  statusDetailPillPaid: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  statusDetailPillTextPaid: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#047857',
  },
  statusDetailPillPartial: {
    backgroundColor: '#DBEAFE',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  statusDetailPillTextPartial: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#0284C7',
  },
  statusDetailPillDue: {
    backgroundColor: '#FFEDD5',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  statusDetailPillTextDue: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#C2410C',
  },
  sheetCheckPill: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#059669',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetEmptyBox: {
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  sheetEmptyText: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
  },
  sheetEmptyAddBtn: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  sheetEmptyAddBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#047857',
  },
});
