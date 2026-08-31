import React, { useState } from 'react';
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
  TouchableOpacity,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Banknote,
  Building2,
  Check,
  ChevronDown,
  FileCheck2,
  Info,
  QrCode,
  Receipt,
  UserCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react-native';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { useAppStore } from '@/core/state/app-store';
import { useDurableOptions } from '@/core/storage/use-durable-options';
import { enqueueOutbox } from '@/core/sync/outbox';
import { formatCurrencyINR, type SupportedLocale } from '@/core/i18n';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { BrickBrandFooter } from '@/design-system/components/BrickBrandFooter';
import { BrickConfirmModal } from '@/design-system/components/BrickConfirmModal';
import { MotionView, PressableMotion } from '@/design-system/motion/BrickMotion';
import {
  IconCheck,
  IconHandRupeePayment,
  IconShieldAlert,
  PeopleHeaderIllustration,
} from '@/design-system/components/BrickIcons';
import {
  vendorsApi,
  type CashierOption,
  type PaymentMethod,
  type PaymentPurpose,
  type Vendor,
  type VendorSummary,
} from './api';
import { isValidAmount } from './model';

const PAYMENT_METHOD_OPTIONS: {
  id: PaymentMethod;
  label: string;
  sub: string;
  IconComponent: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
}[] = [
  {
    id: 'CASH',
    label: 'Cash Payment',
    sub: 'Physical cash paid from plant cash counter',
    IconComponent: Banknote,
  },
  {
    id: 'UPI',
    label: 'UPI / QR Payment',
    sub: 'GPay, PhonePe, Paytm, BHIM instant transfer',
    IconComponent: QrCode,
  },
  {
    id: 'BANK_TRANSFER',
    label: 'Bank Transfer (NEFT / RTGS / IMPS)',
    sub: 'Direct plant bank account transfer',
    IconComponent: Building2,
  },
  {
    id: 'CHEQUE',
    label: 'Cheque / DD',
    sub: 'Bank clearing cheque or demand draft',
    IconComponent: FileCheck2,
  },
];

const QUICK_TAGS = [
  'Invoice clearing',
  'Material advance',
  'Bank NEFT payout',
  'Cheque clearing',
  'Final bill settlement',
];

export function VendorPaymentScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const user = useAuthAccessStore((s) => s.user);
  const mode = useAuthAccessStore((s) => s.mode);
  const plant = useAppStore((s) => s.activePlantId);
  const locale = (useAppStore((s) => s.locale) ?? 'en-IN') as SupportedLocale;
  const qc = useQueryClient();

  const vendorDetail = useDurableOptions<Vendor | null>({
    namespace: `vendors:detail:${id ?? 'none'}`,
    queryKey: ['vendors', 'detail', id],
    queryFn: () => vendorsApi.get(id!),
    empty: null,
    enabled: Boolean(id),
  });

  const sm = useDurableOptions<VendorSummary | null>({
    namespace: `vendors:summary:${id ?? 'none'}`,
    queryKey: ['vendors', 'summary', id],
    queryFn: () => vendorsApi.summary(id!),
    empty: null,
    enabled: Boolean(id),
  });

  const cashiers = useDurableOptions<CashierOption[]>({
    namespace: 'vendors:cashiers',
    queryKey: ['vendors', 'cashiers', plant],
    queryFn: () => vendorsApi.cashiers(plant ?? undefined),
    empty: [],
    plantScoped: true,
  });

  const [purpose, setPurpose] = useState<PaymentPurpose>('AUTO');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [selectedCashierId, setSelectedCashierId] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [msg, setMsg] = useState<{ text: string; type: 'error' | 'success' } | null>(null);
  const [busy, setBusy] = useState(false);
  const [successModalVisible, setSuccessModalVisible] = useState(false);
  const [successData, setSuccessData] = useState<{
    paidAmount: number;
    vendorName: string;
    cashierName: string;
  } | null>(null);

  // Modal pickers
  const [methodModalVisible, setMethodModalVisible] = useState(false);
  const [cashierModalVisible, setCashierModalVisible] = useState(false);

  const activeCashiers = cashiers.data.filter((x) => x.isActive);
  const defaultCashierId =
    activeCashiers.find(
      (c) => c.user.fullName.toLowerCase() === user?.fullName?.toLowerCase()
    )?.id ??
    activeCashiers[0]?.id ??
    '';

  const effectiveCashierId = selectedCashierId ?? defaultCashierId;

  const dueAmount = Number(sm.data?.currentOutstanding ?? 0);
  const advanceAmount = Number(sm.data?.availableAdvance ?? 0);
  const enteredAmount = Number(amount) || 0;

  const selectedMethodObj =
    PAYMENT_METHOD_OPTIONS.find((m) => m.id === method) ?? PAYMENT_METHOD_OPTIONS[0]!;

  const selectedCashierObj = activeCashiers.find((c) => c.id === effectiveCashierId);

  const getInitials = (name?: string) => {
    if (!name) return 'VN';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1 && parts[0]) return parts[0].slice(0, 2).toUpperCase();
    if (parts[0] && parts[1]) return ((parts[0][0] ?? '') + (parts[1][0] ?? '')).toUpperCase();
    return parts[0]?.slice(0, 2).toUpperCase() || 'VN';
  };

  const isFormValid =
    Boolean(id) && isValidAmount(enteredAmount) && Boolean(effectiveCashierId);

  const submit = async () => {
    if (!user || !id || !isValidAmount(Number(amount))) {
      setMsg({
        text: t('vendors.paymentValidation', {
          defaultValue: 'Enter an amount greater than zero.',
        }),
        type: 'error',
      });
      return;
    }

    if (!effectiveCashierId) {
      setMsg({
        text: t('vendors.selectCashierRequired', {
          defaultValue: 'Please select an assigned cashier / disburser.',
        }),
        type: 'error',
      });
      return;
    }

    if (mode !== 'OPERATIONAL' && mode !== 'OFFLINE_LAST_VERIFIED') {
      setMsg({
        text: t('vendors.onlineRequired', {
          defaultValue: 'Connect to the internet to change vendor master data.',
        }),
        type: 'error',
      });
      return;
    }

    const key = Crypto.randomUUID();
    const payload = {
      vendorId: id,
      amount: Number(amount),
      paymentMethod: method,
      paymentDate: new Date().toISOString(),
      idempotencyKey: key,
      purpose,
      cashierId: effectiveCashierId,
      ...(plant ? { plantId: plant } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    };

    setBusy(true);
    setMsg(null);

    try {
      if (mode === 'OFFLINE_LAST_VERIFIED') {
        await enqueueOutbox({
          clientMutationId: key,
          operation: 'VENDOR_PAYMENT_CREATE',
          tenantId: user.tenantId,
          userId: user.id,
          plantId: plant,
          payload,
          aggregateKey: `vendor:${id}`,
        });
      } else {
        await vendorsApi.pay(payload);
        await Promise.allSettled([
          qc.invalidateQueries({ queryKey: ['vendors'] }),
          qc.invalidateQueries({ queryKey: ['dashboard'] }),
          qc.invalidateQueries({ queryKey: ['reports'] }),
          qc.invalidateQueries({ queryKey: ['vendor-summary', id] }),
        ]);
      }

      setSuccessData({
        paidAmount: Number(amount),
        vendorName: vendorDetail.data?.name || 'Vendor',
        cashierName: selectedCashierObj?.user.fullName || 'Cashier',
      });
      setSuccessModalVisible(true);
    } catch {
      setMsg({
        text: t('vendors.paymentFailed', {
          defaultValue: 'Vendor payment could not be saved. Please try again.',
        }),
        type: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const vendorName = vendorDetail.data?.name || 'Vendor';
  const vendorMobile = vendorDetail.data?.mobile;

  return (
    <View style={s.outerContainer}>
      <Screen scroll={false} style={s.screenSafeArea} contentStyle={s.screenContent}>
        {/* 1. Header */}
        <BrickScreenHeader
          title={purpose === 'ADVANCE' ? 'Vendor Advance' : 'Vendor Payment'}
          subtitle="Record supplier payout receipt & balance update"
          illustration={<PeopleHeaderIllustration width={120} height={96} />}
          showBack={true}
          onBack={() => router.back()}
          delay={0}
        />

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={s.keyboardView}
        >
          <ScrollView
            style={s.scrollView}
            contentContainerStyle={s.bodyContainer}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Feedback Message Alert */}
            {msg && (
              <View
                style={[
                  s.msgBanner,
                  msg.type === 'error' ? s.msgBannerError : s.msgBannerSuccess,
                ]}
              >
                {msg.type === 'error' ? (
                  <IconShieldAlert size={16} color="#DC2626" />
                ) : (
                  <IconCheck size={16} color="#0D8A58" />
                )}
                <Text
                  style={[
                    s.msgBannerText,
                    msg.type === 'error' ? s.msgTextError : s.msgTextSuccess,
                  ]}
                >
                  {msg.text}
                </Text>
              </View>
            )}

            {/* ========================================================================= */}
            {/* CARD 1: 1. Vendor & Purpose Context */}
            {/* ========================================================================= */}
            <MotionView delay={30} duration={240} translateY={4}>
              <View style={s.groupedCard}>
                <View style={s.groupedCardHeader}>
                  <View style={s.groupedCardIconWrap}>
                    <Users size={16} color="#2563EB" strokeWidth={2.2} />
                  </View>
                  <View style={s.groupedCardHeaderMeta}>
                    <Text style={s.groupedCardTitle}>
                      {t('vendors.contextTitle', { defaultValue: '1. Vendor & Purpose Context' })}
                    </Text>
                    <Text style={s.groupedCardSub}>
                      {t('vendors.contextSub', {
                        defaultValue: 'Supplier balances & payment classification',
                      })}
                    </Text>
                  </View>
                </View>

                {/* Vendor Snapshot Row */}
                <View style={s.vendorSnapshotRow}>
                  <View style={s.vendorAvatarCircle}>
                    <Text style={s.vendorAvatarText}>{getInitials(vendorName)}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.snapshotVendorName} numberOfLines={1}>
                      {vendorName}
                    </Text>
                    <Text style={s.snapshotSub}>
                      {vendorMobile ? `📱 +91 ${vendorMobile}` : 'Active supplier ledger'}
                    </Text>
                  </View>
                  <View
                    style={[
                      s.statusPill,
                      dueAmount > 0 ? s.statusPillPayable : s.statusPillSettled,
                    ]}
                  >
                    <Text
                      style={[
                        s.statusPillText,
                        dueAmount > 0 ? s.statusPillTextPayable : s.statusPillTextSettled,
                      ]}
                    >
                      {dueAmount > 0 ? 'PENDING PAYABLE' : 'CLEAR PAYABLE'}
                    </Text>
                  </View>
                </View>

                {/* Balances Display */}
                <View style={s.snapshotBalancesRow}>
                  <View style={s.snapshotCol}>
                    <Text style={s.snapshotLabel}>
                      {t('vendors.payable', { defaultValue: 'PAYABLE DUE' })}
                    </Text>
                    <Text
                      style={[
                        s.snapshotAmount,
                        dueAmount > 0 ? { color: '#DC2626' } : { color: '#07152F' },
                      ]}
                      numberOfLines={1}
                    >
                      {formatCurrencyINR(dueAmount, locale)}
                    </Text>
                  </View>

                  <View style={s.snapshotDivider} />

                  <View style={s.snapshotCol}>
                    <Text style={s.snapshotLabel}>
                      {t('vendors.advance', { defaultValue: 'ADVANCE DEPOSIT' })}
                    </Text>
                    <Text
                      style={[
                        s.snapshotAmount,
                        advanceAmount > 0 ? { color: '#0D8A58' } : { color: '#64748B' },
                      ]}
                      numberOfLines={1}
                    >
                      {formatCurrencyINR(advanceAmount, locale)}
                    </Text>
                  </View>
                </View>

                {/* Inner Divider */}
                <View style={s.cardInnerDivider} />

                {/* Payment Purpose Selector */}
                <View style={s.fieldSection}>
                  <Text style={s.fieldLabel}>
                    {t('vendors.paymentPurpose', { defaultValue: 'PAYMENT PURPOSE *' })}
                  </Text>
                  <View style={s.purposeCardsRow}>
                    {/* Option 1: Against Payable */}
                    <PressableMotion
                      scaleOnPress={0.97}
                      style={[
                        s.purposeCard,
                        purpose === 'AUTO' && s.purposeCardSelected,
                      ]}
                      onPress={() => setPurpose('AUTO')}
                    >
                      <View style={s.purposeCardTop}>
                        <View
                          style={[
                            s.purposeIconBadge,
                            purpose === 'AUTO' && s.purposeIconBadgeSelected,
                          ]}
                        >
                          <Receipt
                            size={18}
                            color={purpose === 'AUTO' ? '#0D8A58' : '#64748B'}
                            strokeWidth={2.2}
                          />
                        </View>
                        {purpose === 'AUTO' && (
                          <View style={s.selectedCheckBadge}>
                            <IconCheck size={11} color="#FFFFFF" />
                          </View>
                        )}
                      </View>
                      <Text
                        style={[
                          s.purposeCardTitle,
                          purpose === 'AUTO' && s.purposeCardTitleSelected,
                        ]}
                      >
                        Against Payable
                      </Text>
                      <Text style={s.purposeCardDesc}>
                        Clears pending bills first; excess becomes advance
                      </Text>
                    </PressableMotion>

                    {/* Option 2: Advance */}
                    <PressableMotion
                      scaleOnPress={0.97}
                      style={[
                        s.purposeCard,
                        purpose === 'ADVANCE' && s.purposeCardSelected,
                      ]}
                      onPress={() => setPurpose('ADVANCE')}
                    >
                      <View style={s.purposeCardTop}>
                        <View
                          style={[
                            s.purposeIconBadge,
                            purpose === 'ADVANCE' && s.purposeIconBadgeSelected,
                          ]}
                        >
                          <Wallet
                            size={18}
                            color={purpose === 'ADVANCE' ? '#0D8A58' : '#64748B'}
                            strokeWidth={2.2}
                          />
                        </View>
                        {purpose === 'ADVANCE' && (
                          <View style={s.selectedCheckBadge}>
                            <IconCheck size={11} color="#FFFFFF" />
                          </View>
                        )}
                      </View>
                      <Text
                        style={[
                          s.purposeCardTitle,
                          purpose === 'ADVANCE' && s.purposeCardTitleSelected,
                        ]}
                      >
                        Vendor Advance
                      </Text>
                      <Text style={s.purposeCardDesc}>
                        Holds as deposit for future supplier bills
                      </Text>
                    </PressableMotion>
                  </View>
                </View>
              </View>
            </MotionView>

            {/* ========================================================================= */}
            {/* CARD 2: 2. Payment Details & Settlement */}
            {/* ========================================================================= */}
            <MotionView delay={50} duration={240} translateY={4}>
              <View style={s.groupedCard}>
                <View style={s.groupedCardHeader}>
                  <View style={[s.groupedCardIconWrap, { backgroundColor: '#E0F2FE' }]}>
                    <Banknote size={16} color="#0284C7" strokeWidth={2.2} />
                  </View>
                  <View style={s.groupedCardHeaderMeta}>
                    <Text style={s.groupedCardTitle}>
                      {t('vendors.detailsTitle', { defaultValue: '2. Payment Details & Settlement' })}
                    </Text>
                    <Text style={s.groupedCardSub}>
                      {t('vendors.detailsSub', {
                        defaultValue: 'Payout amount, settlement mode & disbursing desk',
                      })}
                    </Text>
                  </View>
                </View>

                {/* Amount Input */}
                <View style={s.fieldSection}>
                  <View style={s.fieldLabelRow}>
                    <Text style={s.fieldLabel}>
                      {t('vendors.amount', { defaultValue: 'PAYOUT AMOUNT *' })}
                    </Text>
                    {enteredAmount > 0 && (
                      <TouchableOpacity
                        onPress={() => setAmount('')}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <Text style={s.clearBtnText}>Clear</Text>
                      </TouchableOpacity>
                    )}
                  </View>

                  <View style={s.amountInputRow}>
                    <View style={s.rupeeSymbolBox}>
                      <Text style={s.rupeeSymbol}>₹</Text>
                    </View>
                    <TextInput
                      style={s.amountInput}
                      placeholder="0.00"
                      placeholderTextColor="#94A3B8"
                      value={amount}
                      onChangeText={setAmount}
                      keyboardType="decimal-pad"
                      autoFocus={false}
                    />
                  </View>

                  {/* Quick Fill Shortcuts */}
                  <View style={s.quickAmountsRow}>
                    {dueAmount > 0 && (
                      <PressableMotion
                        scaleOnPress={0.96}
                        style={s.fullDueChip}
                        onPress={() => setAmount(String(dueAmount))}
                      >
                        <Text style={s.fullDueChipText}>
                          Pay Full Due ({formatCurrencyINR(dueAmount, locale)})
                        </Text>
                      </PressableMotion>
                    )}
                    {[5000, 10000, 25000, 50000].map((val) => (
                      <PressableMotion
                        key={val}
                        scaleOnPress={0.96}
                        style={s.quickAmountChip}
                        onPress={() => {
                          const cur = Number(amount) || 0;
                          setAmount(String(cur + val));
                        }}
                      >
                        <Text style={s.quickAmountChipText}>
                          +₹{formatCurrencyINR(val, locale).replace('₹', '')}
                        </Text>
                      </PressableMotion>
                    ))}
                  </View>

                  {/* Live Settlement Projection */}
                  {enteredAmount > 0 && (
                    <View style={s.settlementProjectionBox}>
                      {purpose === 'AUTO' ? (
                        enteredAmount <= dueAmount ? (
                          <View style={s.projectionRow}>
                            <Text style={s.projectionLabel}>Remaining Vendor Payable:</Text>
                            <Text style={s.projectionValueDue}>
                              {formatCurrencyINR(dueAmount - enteredAmount, locale)}
                            </Text>
                          </View>
                        ) : (
                          <View style={s.projectionRow}>
                            <Text style={s.projectionLabel}>Payable Cleared + Advance Surplus:</Text>
                            <Text style={s.projectionValueAdvance}>
                              +{formatCurrencyINR(enteredAmount - dueAmount, locale)} advance
                            </Text>
                          </View>
                        )
                      ) : (
                        <View style={s.projectionRow}>
                          <Text style={s.projectionLabel}>New Advance Deposit Balance:</Text>
                          <Text style={s.projectionValueAdvance}>
                            {formatCurrencyINR(advanceAmount + enteredAmount, locale)}
                          </Text>
                        </View>
                      )}
                    </View>
                  )}
                </View>

                {/* Inner Divider */}
                <View style={s.cardInnerDivider} />

                {/* Payment Method Dropdown Trigger */}
                <View style={s.fieldSection}>
                  <Text style={s.fieldLabel}>PAYMENT METHOD *</Text>
                  <TouchableOpacity
                    activeOpacity={0.7}
                    style={s.dropdownTriggerCard}
                    onPress={() => setMethodModalVisible(true)}
                  >
                    <View style={s.dropdownTriggerLeft}>
                      <View style={s.dropdownIconBadge}>
                        <selectedMethodObj.IconComponent size={20} color="#0D8A58" strokeWidth={2.2} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={s.dropdownTriggerTitle}>{selectedMethodObj.label}</Text>
                        <Text style={s.dropdownTriggerSub} numberOfLines={1}>
                          {selectedMethodObj.sub}
                        </Text>
                      </View>
                    </View>
                    <View style={s.dropdownChevronPill}>
                      <ChevronDown size={16} color="#64748B" strokeWidth={2.2} />
                    </View>
                  </TouchableOpacity>
                </View>

                {/* Handling Cashier Dropdown Trigger */}
                <View style={s.fieldSection}>
                  <View style={s.fieldLabelRow}>
                    <Text style={s.fieldLabel}>HANDLING CASHIER / DISBURSER *</Text>
                    <Text style={s.requiredBadge}>REQUIRED</Text>
                  </View>
                  <TouchableOpacity
                    activeOpacity={0.7}
                    style={s.dropdownTriggerCard}
                    onPress={() => setCashierModalVisible(true)}
                  >
                    <View style={s.dropdownTriggerLeft}>
                      <View style={s.cashierAvatarCircle}>
                        <Text style={s.cashierAvatarText}>
                          {getInitials(selectedCashierObj?.user.fullName)}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={s.dropdownTriggerTitle}>
                          {selectedCashierObj?.user.fullName || 'Select Disbursing Cashier'}
                        </Text>
                        <Text style={s.dropdownTriggerSub} numberOfLines={1}>
                          Authorized Plant Staff / Cashier
                        </Text>
                      </View>
                    </View>
                    <View style={s.dropdownChevronPill}>
                      <ChevronDown size={16} color="#64748B" strokeWidth={2.2} />
                    </View>
                  </TouchableOpacity>
                </View>

                {/* Inner Divider */}
                <View style={s.cardInnerDivider} />

                {/* Notes / Reference Input */}
                <View style={s.fieldSection}>
                  <Text style={s.fieldLabel}>
                    {t('production.notes', { defaultValue: 'TRANSACTION NOTES & REFERENCE' })}
                  </Text>
                  <View style={s.notesContainer}>
                    <TextInput
                      style={s.notesInput}
                      placeholder="Bank reference, cheque no., or internal voucher note…"
                      placeholderTextColor="#94A3B8"
                      value={notes}
                      onChangeText={setNotes}
                      multiline
                      numberOfLines={2}
                    />
                  </View>

                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={s.quickTagsScroll}
                  >
                    {QUICK_TAGS.map((tag) => (
                      <TouchableOpacity
                        key={tag}
                        activeOpacity={0.7}
                        style={[
                          s.quickTagChip,
                          notes.includes(tag) && s.quickTagChipActive,
                        ]}
                        onPress={() => {
                          if (!notes.trim()) {
                            setNotes(tag);
                          } else if (!notes.includes(tag)) {
                            setNotes(`${notes.trim()} - ${tag}`);
                          }
                        }}
                      >
                        <Text
                          style={[
                            s.quickTagText,
                            notes.includes(tag) && s.quickTagTextActive,
                          ]}
                        >
                          {tag}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              </View>
            </MotionView>

            {/* ========================================================================= */}
            {/* CARD 3: 3. Payment Impact Preview */}
            {/* ========================================================================= */}
            <MotionView delay={70} duration={240} translateY={4}>
              <View style={s.groupedCard}>
                <View style={s.groupedCardHeader}>
                  <View style={[s.groupedCardIconWrap, { backgroundColor: '#F0FDF4' }]}>
                    <Info size={16} color="#0D8A58" strokeWidth={2.2} />
                  </View>
                  <View style={s.groupedCardHeaderMeta}>
                    <Text style={s.groupedCardTitle}>
                      {t('vendors.previewTitle', { defaultValue: '3. Payment Preview & Impact' })}
                    </Text>
                    <Text style={s.groupedCardSub}>
                      {t('vendors.previewSub', {
                        defaultValue: 'Summary before posting to vendor ledger',
                      })}
                    </Text>
                  </View>
                </View>

                <View style={s.previewTable}>
                  <View style={s.previewRow}>
                    <Text style={s.previewLabel}>Vendor</Text>
                    <Text style={s.previewValue}>{vendorName}</Text>
                  </View>
                  <View style={s.previewRow}>
                    <Text style={s.previewLabel}>Disbursing Cashier</Text>
                    <Text style={s.previewValue}>
                      {selectedCashierObj?.user.fullName ?? 'Not Selected'}
                    </Text>
                  </View>
                  <View style={s.previewRow}>
                    <Text style={s.previewLabel}>Payment Mode</Text>
                    <Text style={s.previewValue}>{selectedMethodObj.label}</Text>
                  </View>
                  <View style={s.previewRow}>
                    <Text style={s.previewLabel}>Purpose</Text>
                    <Text style={s.previewValue}>
                      {purpose === 'AUTO' ? 'Against Payable Dues' : 'Vendor Advance'}
                    </Text>
                  </View>
                  <View style={s.previewDivider} />
                  <View style={s.previewRow}>
                    <Text style={s.previewTotalLabel}>Payout Amount</Text>
                    <Text style={s.previewTotalValue}>
                      {formatCurrencyINR(enteredAmount, locale)}
                    </Text>
                  </View>
                </View>
              </View>
            </MotionView>

            {/* Action Footer */}
            <View style={s.actionFooter}>
              <TouchableOpacity
                activeOpacity={0.85}
                style={[s.saveButton, (!isFormValid || busy) && s.saveButtonDisabled]}
                onPress={() => void submit()}
                disabled={!isFormValid || busy}
              >
                {busy ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <IconHandRupeePayment size={20} color="#FFFFFF" />
                    <Text style={s.saveButtonText}>
                      {t('vendors.savePayment', { defaultValue: 'Save vendor payment' })}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>

            <BrickBrandFooter delay={80} />
          </ScrollView>
        </KeyboardAvoidingView>
      </Screen>

      {/* ========================================================
          BOTTOM SHEET MODAL 1: PAYMENT METHOD
         ======================================================== */}
      <Modal
        visible={methodModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setMethodModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
          style={s.sheetBackdrop}
        >
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setMethodModalVisible(false)}
          />
          <View style={s.sheetContainer}>
            <View style={s.sheetHandle} />

            <View style={s.sheetHeaderRow}>
              <View style={s.sheetTitleGroup}>
                <View style={s.sheetIconBadge}>
                  <Banknote size={20} color="#0D8A58" />
                </View>
                <View>
                  <Text style={s.sheetTitle}>Payment method</Text>
                  <Text style={s.sheetSub}>Mode of cash or electronic payout</Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={() => setMethodModalVisible(false)}
                style={s.sheetCloseBtn}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <X size={18} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={s.sheetList}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {PAYMENT_METHOD_OPTIONS.map((opt) => {
                const isSelected = method === opt.id;
                const IconComp = opt.IconComponent;
                return (
                  <TouchableOpacity
                    key={opt.id}
                    activeOpacity={0.7}
                    style={[s.sheetItem, isSelected && s.sheetItemSelected]}
                    onPress={() => {
                      setMethod(opt.id);
                      setMethodModalVisible(false);
                    }}
                  >
                    <View style={[s.sheetItemIconBadge, isSelected && s.sheetItemIconBadgeSelected]}>
                      <IconComp
                        size={20}
                        color={isSelected ? '#0D8A58' : '#64748B'}
                        strokeWidth={2}
                      />
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={[s.sheetItemTitle, isSelected && s.sheetItemTitleSelected]}>
                        {opt.label}
                      </Text>
                      <Text style={s.sheetItemSub}>{opt.sub}</Text>
                    </View>
                    {isSelected && (
                      <View style={s.sheetCheckBadge}>
                        <Check size={14} color="#0D8A58" strokeWidth={2.6} />
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ========================================================
          BOTTOM SHEET MODAL 2: CASHIER / DISBURSER
         ======================================================== */}
      <Modal
        visible={cashierModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setCashierModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
          style={s.sheetBackdrop}
        >
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setCashierModalVisible(false)}
          />
          <View style={s.sheetContainer}>
            <View style={s.sheetHandle} />

            <View style={s.sheetHeaderRow}>
              <View style={s.sheetTitleGroup}>
                <View style={s.sheetIconBadge}>
                  <UserCheck size={20} color="#0D8A58" />
                </View>
                <View>
                  <Text style={s.sheetTitle}>Select Disbursing Staff</Text>
                  <Text style={s.sheetSub}>
                    {activeCashiers.length} active counter staff
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={() => setCashierModalVisible(false)}
                style={s.sheetCloseBtn}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <X size={18} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={s.sheetList}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {activeCashiers.map((c) => {
                const isSelected = effectiveCashierId === c.id;
                return (
                  <TouchableOpacity
                    key={c.id}
                    activeOpacity={0.7}
                    style={[s.sheetItem, isSelected && s.sheetItemSelected]}
                    onPress={() => {
                      setSelectedCashierId(c.id);
                      setCashierModalVisible(false);
                    }}
                  >
                    <View style={s.cashierAvatarCircle}>
                      <Text style={s.cashierAvatarText}>{getInitials(c.user.fullName)}</Text>
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={[s.sheetItemTitle, isSelected && s.sheetItemTitleSelected]}>
                        {c.user.fullName}
                      </Text>
                      <Text style={s.sheetItemSub}>Authorized Plant Staff / Cashier</Text>
                    </View>
                    {isSelected && (
                      <View style={s.sheetCheckBadge}>
                        <Check size={14} color="#0D8A58" strokeWidth={2.6} />
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ========================================================
          SUCCESS CELEBRATION MODAL
         ======================================================== */}
      <BrickConfirmModal
        visible={successModalVisible}
        onClose={() => {
          setSuccessModalVisible(false);
          router.back();
        }}
        onConfirm={() => {
          setSuccessModalVisible(false);
          router.back();
        }}
        variant="success"
        title={t('vendors.paymentSuccessTitle', { defaultValue: 'Vendor Payment Recorded' })}
        subtitle={t('vendors.paymentSuccessSubtitle', {
          defaultValue: 'Supplier ledger updated successfully',
        })}
        message={t('vendors.paymentSuccessMessage', {
          defaultValue: 'The payout has been successfully credited and vendor payable adjusted.',
        })}
        highlightLabel={t('vendors.paidAmountLabel', { defaultValue: 'Paid Amount' })}
        highlightAmount={formatCurrencyINR(successData?.paidAmount ?? 0, locale)}
        highlightRows={[
          {
            label: t('vendors.vendor', { defaultValue: 'Vendor' }),
            value: successData?.vendorName ?? 'Vendor',
          },
          {
            label: t('vendors.disbursedBy', { defaultValue: 'Disbursed By' }),
            value: successData?.cashierName ?? 'Cashier',
          },
        ]}
        confirmText={t('common.done', { defaultValue: 'Done' })}
        cancelable={false}
      />
    </View>
  );
}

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
  },
  keyboardView: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  bodyContainer: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 48,
    gap: 14,
    maxWidth: 620,
    width: '100%',
    alignSelf: 'center',
  },

  // Grouped Card Layout
  groupedCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    gap: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  groupedCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  groupedCardIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupedCardHeaderMeta: {
    flex: 1,
  },
  groupedCardTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  groupedCardSub: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 1,
  },
  cardInnerDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginHorizontal: -4,
  },

  // Vendor Snapshot Row
  vendorSnapshotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    padding: 12,
    gap: 12,
  },
  vendorAvatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#DCFCE7',
    borderWidth: 1,
    borderColor: '#86EFAC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  vendorAvatarText: {
    color: '#15803D',
    fontSize: 16,
    fontWeight: '900',
  },
  snapshotVendorName: {
    color: '#07152F',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: -0.2,
  },
  snapshotSub: {
    color: '#64748B',
    fontSize: 12,
    marginTop: 2,
    fontWeight: '600',
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusPillPayable: {
    backgroundColor: '#FEE2E2',
  },
  statusPillSettled: {
    backgroundColor: '#DCFCE7',
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  statusPillTextPayable: {
    color: '#DC2626',
  },
  statusPillTextSettled: {
    color: '#15803D',
  },

  // Balances Row
  snapshotBalancesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  snapshotCol: {
    flex: 1,
  },
  snapshotLabel: {
    color: '#64748B',
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.2,
    marginBottom: 2,
  },
  snapshotAmount: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  snapshotDivider: {
    width: 1,
    height: 34,
    backgroundColor: '#E2E8F0',
    marginHorizontal: 12,
  },

  // Field Section
  fieldSection: {
    gap: 7,
  },
  fieldLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fieldLabel: {
    color: '#475569',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  },
  requiredBadge: {
    fontSize: 9.5,
    fontWeight: '900',
    color: '#DC2626',
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    letterSpacing: 0.3,
  },
  clearBtnText: {
    color: '#DC2626',
    fontSize: 12,
    fontWeight: '700',
  },

  // Purpose Cards
  purposeCardsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  purposeCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: 12,
    minHeight: 110,
    justifyContent: 'space-between',
  },
  purposeCardSelected: {
    borderColor: '#0D8A58',
    backgroundColor: '#F0FDF4',
  },
  purposeCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  purposeIconBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  purposeIconBadgeSelected: {
    backgroundColor: '#DCFCE7',
    borderColor: '#A7F3D0',
  },
  selectedCheckBadge: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#0D8A58',
    alignItems: 'center',
    justifyContent: 'center',
  },
  purposeCardTitle: {
    color: '#07152F',
    fontSize: 13.5,
    fontWeight: '800',
    marginBottom: 2,
  },
  purposeCardTitleSelected: {
    color: '#0D8A58',
  },
  purposeCardDesc: {
    color: '#64748B',
    fontSize: 10.5,
    lineHeight: 14,
  },

  // Amount Input Row
  amountInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    overflow: 'hidden',
  },
  rupeeSymbolBox: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#F1F5F9',
    borderRightWidth: 1,
    borderRightColor: '#E2E8F0',
  },
  rupeeSymbol: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0D8A58',
  },
  amountInput: {
    flex: 1,
    fontSize: 20,
    fontWeight: '900',
    color: '#07152F',
    paddingHorizontal: 12,
    paddingVertical: 10,
    letterSpacing: -0.3,
  },
  quickAmountsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  fullDueChip: {
    backgroundColor: '#E8F8F0',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  fullDueChipText: {
    color: '#0D8A58',
    fontSize: 11.5,
    fontWeight: '800',
  },
  quickAmountChip: {
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  quickAmountChipText: {
    color: '#334155',
    fontSize: 11.5,
    fontWeight: '700',
  },
  settlementProjectionBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 10,
    marginTop: 4,
  },
  projectionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  projectionLabel: {
    fontSize: 11.5,
    color: '#64748B',
    fontWeight: '600',
  },
  projectionValueDue: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#DC2626',
  },
  projectionValueAdvance: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0D8A58',
  },

  // Dropdown Trigger Cards
  dropdownTriggerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  dropdownTriggerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  dropdownIconBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#E8F8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropdownTriggerTitle: {
    color: '#07152F',
    fontSize: 13.5,
    fontWeight: '800',
  },
  dropdownTriggerSub: {
    color: '#64748B',
    fontSize: 11,
    marginTop: 1,
  },
  dropdownChevronPill: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
  },
  cashierAvatarCircle: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#E8F8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cashierAvatarText: {
    color: '#0D8A58',
    fontSize: 13,
    fontWeight: '900',
  },

  // Notes Container
  notesContainer: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    padding: 10,
  },
  notesInput: {
    color: '#07152F',
    fontSize: 13,
    lineHeight: 18,
    minHeight: 52,
    textAlignVertical: 'top',
  },
  quickTagsScroll: {
    gap: 6,
    paddingVertical: 2,
  },
  quickTagChip: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  quickTagChipActive: {
    backgroundColor: '#E8F8F0',
    borderColor: '#A7F3D0',
  },
  quickTagText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  quickTagTextActive: {
    color: '#0D8A58',
  },

  // Preview Table
  previewTable: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    gap: 8,
  },
  previewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  previewLabel: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
  },
  previewValue: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  previewDivider: {
    height: 1,
    backgroundColor: '#E2E8F0',
    marginVertical: 2,
  },
  previewTotalLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  previewTotalValue: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0D8A58',
  },

  // Message Banners
  msgBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  msgBannerError: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  msgBannerSuccess: {
    backgroundColor: '#F0FDF4',
    borderColor: '#DCFCE7',
  },
  msgBannerText: {
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  msgTextError: {
    color: '#991B1B',
  },
  msgTextSuccess: {
    color: '#15803D',
  },

  // Action Footer
  actionFooter: {
    paddingTop: 4,
  },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#0D8A58',
    borderRadius: 16,
    paddingVertical: 15,
    shadowColor: '#0D8A58',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
  },
  saveButtonDisabled: {
    backgroundColor: '#94A3B8',
    shadowOpacity: 0,
    elevation: 0,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '900',
    letterSpacing: 0.2,
  },

  // Sheet Modal Styles
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(7, 21, 47, 0.45)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingTop: 8,
    paddingBottom: Platform.OS === 'ios' ? 36 : 24,
    paddingHorizontal: 20,
    maxHeight: '75%',
    shadowColor: '#07152F',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.12,
    shadowRadius: 20,
    elevation: 16,
  },
  sheetHandle: {
    width: 38,
    height: 4,
    backgroundColor: '#CBD5E1',
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 12,
  },
  sheetHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  sheetTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  sheetIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#E8F8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#07152F',
  },
  sheetSub: {
    fontSize: 11.5,
    color: '#64748B',
    fontWeight: '500',
    marginTop: 1,
  },
  sheetCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetList: {
    maxHeight: 320,
  },
  sheetItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 14,
    marginBottom: 6,
    borderWidth: 1.5,
    borderColor: 'transparent',
    backgroundColor: '#F8FAFC',
  },
  sheetItemSelected: {
    backgroundColor: '#F0FDF4',
    borderColor: '#0D8A58',
  },
  sheetItemIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetItemIconBadgeSelected: {
    backgroundColor: '#E8F8F0',
  },
  sheetItemTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#07152F',
  },
  sheetItemTitleSelected: {
    color: '#0D8A58',
  },
  sheetItemSub: {
    fontSize: 11,
    color: '#64748B',
  },
  sheetCheckBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
