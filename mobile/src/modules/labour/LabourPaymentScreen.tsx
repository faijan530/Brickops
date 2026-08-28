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
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  Banknote,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  CircleUser,
  Factory,
  FileCheck,
  HardHat,
  IndianRupee,
  Layers,
  QrCode,
  Search,
  ShieldAlert,
  Sparkles,
  User,
  Wallet,
  X,
} from 'lucide-react-native';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { useAppStore } from '@/core/state/app-store';
import { enqueueOutbox } from '@/core/sync/outbox';
import { formatCurrencyINR, formatDate, type SupportedLocale } from '@/core/i18n';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { BrickDatePickerModal } from '@/design-system/components/BrickDatePickerModal';
import { MotionView, PressableMotion } from '@/design-system/motion';
import {
  IconCheck,
  IconIndianRupee,
  PeopleHeaderIllustration,
} from '@/design-system/components/BrickIcons';
import { managementApi, type PlantOption } from '@/modules/management/api';
import { useDurableOptions } from '@/core/storage/use-durable-options';
import { labourApi, type Labour, type PaymentMethod } from './api';
import { labourBalance } from './model';
import { useLabourOptions } from './useLabourOptions';

export interface PaymentMethodOption {
  id: PaymentMethod;
  label: string;
  renderIcon: (props: { size: number; color: string }) => React.ReactElement;
}

const PAYMENT_METHODS: PaymentMethodOption[] = [
  { id: 'CASH', label: 'Cash', renderIcon: (p) => <Banknote {...p} strokeWidth={2.2} /> },
  { id: 'UPI', label: 'UPI / QR', renderIcon: (p) => <QrCode {...p} strokeWidth={2.2} /> },
  { id: 'BANK_TRANSFER', label: 'Bank Transfer', renderIcon: (p) => <Building2 {...p} strokeWidth={2.2} /> },
  { id: 'CHEQUE', label: 'Cheque', renderIcon: (p) => <FileCheck {...p} strokeWidth={2.2} /> },
];

const PRESET_AMOUNTS = [500, 1000, 2000, 5000];

const QUICK_REMARK_TAGS = [
  'Daily wage',
  'Weekly settlement',
  'Advance payout',
  'Overtime',
  'Final settlement',
];

function getTodayDateString(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = (d.getMonth() + 1).toString().padStart(2, '0');
  const day = d.getDate().toString().padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function LabourPaymentScreen() {
  const { t } = useTranslation();
  const { labourId: routeLabourId } = useLocalSearchParams<{ labourId?: string }>();
  const user = useAuthAccessStore((s) => s.user);
  const mode = useAuthAccessStore((s) => s.mode);
  const activePlantId = useAppStore((s) => s.activePlantId);
  const locale = (useAppStore((s) => s.locale) ?? 'en-IN') as SupportedLocale;
  const qc = useQueryClient();

  // Plant options
  const plantOptions = useDurableOptions<PlantOption[]>({
    namespace: 'labour:payment:plants',
    queryKey: ['masters', 'plants'],
    queryFn: managementApi.plants,
    empty: [],
  });
  const plantsList = plantOptions.data ?? [];

  const [selectedPlantId, setSelectedPlantId] = useState<string>(activePlantId ?? '');

  // Sync plantId default if empty
  useEffect(() => {
    if (!selectedPlantId && plantsList.length > 0) {
      const defaultId =
        activePlantId && plantsList.some((p) => p.id === activePlantId)
          ? activePlantId
          : plantsList[0]?.id;
      if (defaultId) {
        setSelectedPlantId(defaultId);
      }
    }
  }, [plantsList, activePlantId, selectedPlantId]);

  const effectivePlant: PlantOption = useMemo(() => {
    const found = plantsList.find((p) => p.id === selectedPlantId);
    if (found) return found;
    const first = plantsList[0];
    if (first) return first;
    return {
      id: selectedPlantId || activePlantId || '',
      name: selectedPlantId ? 'Current Plant' : 'Select Plant',
    };
  }, [plantsList, selectedPlantId, activePlantId]);

  // Fallback options
  const { labours: fallbackLabours, cashiers: fallbackCashiers } = useLabourOptions();

  // Query plant specific labourers & cashiers
  const laboursQuery = useQuery({
    queryKey: ['labour', 'master', effectivePlant.id],
    queryFn: () => labourApi.list(effectivePlant.id || undefined),
    enabled: Boolean(effectivePlant.id) && mode === 'OPERATIONAL',
  });

  const cashiersQuery = useQuery({
    queryKey: ['labour', 'cashiers', effectivePlant.id],
    queryFn: () => labourApi.cashiers(effectivePlant.id || undefined),
    enabled: Boolean(effectivePlant.id) && mode === 'OPERATIONAL',
  });

  const laboursList: Labour[] = useMemo(() => {
    return laboursQuery.data?.items ?? fallbackLabours;
  }, [laboursQuery.data, fallbackLabours]);

  const activeLabours = useMemo(() => {
    return laboursList.filter((x) => x.status === 'ACTIVE');
  }, [laboursList]);

  const activeCashiers = useMemo(() => {
    const list = cashiersQuery.data ?? fallbackCashiers;
    return list.filter((x) => x.isActive);
  }, [cashiersQuery.data, fallbackCashiers]);

  // Form states
  const [selectedLabourId, setSelectedLabourId] = useState<string>('');
  const [paymentDate, setPaymentDate] = useState<string>(getTodayDateString());
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [cashier, setCashier] = useState<string>('');
  const [remarks, setRemarks] = useState('');

  // Bottom Sheets & UI states
  const [showPlantModal, setShowPlantModal] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showLabourModal, setShowLabourModal] = useState(false);
  const [showCashierModal, setShowCashierModal] = useState(false);
  const [labourSearch, setLabourSearch] = useState('');
  const [cashierSearch, setCashierSearch] = useState('');

  // Message & busy state
  const [msg, setMsg] = useState<{ text: string; type: 'error' | 'success' } | null>(null);
  const [busy, setBusy] = useState(false);

  // Auto-select labourer if not selected
  const labourId = selectedLabourId || routeLabourId || (activeLabours[0]?.id ?? '');

  const selectedLabour = useMemo(() => {
    return laboursList.find((x) => x.id === labourId);
  }, [laboursList, labourId]);

  // Auto-select first active cashier if available and not selected
  useEffect(() => {
    if (!cashier && activeCashiers.length > 0 && activeCashiers[0]?.id) {
      setCashier(activeCashiers[0].id);
    }
  }, [activeCashiers, cashier]);

  const selectedCashierObj = useMemo(() => {
    return activeCashiers.find((c) => c.id === cashier);
  }, [activeCashiers, cashier]);

  const rawOutstanding = Number(
    selectedLabour?.accountSummary?.currentOutstanding ?? selectedLabour?.openingBalance ?? 0
  );
  const balance = labourBalance(rawOutstanding);

  const filteredLabours = useMemo(() => {
    if (!labourSearch.trim()) return activeLabours;
    const q = labourSearch.toLowerCase().trim();
    return activeLabours.filter(
      (l) =>
        l.name.toLowerCase().includes(q) ||
        (l.defaultLabourCategory?.name && l.defaultLabourCategory.name.toLowerCase().includes(q))
    );
  }, [activeLabours, labourSearch]);

  const filteredCashiers = useMemo(() => {
    if (!cashierSearch.trim()) return activeCashiers;
    const q = cashierSearch.toLowerCase().trim();
    return activeCashiers.filter((c) => c.user.fullName.toLowerCase().includes(q));
  }, [activeCashiers, cashierSearch]);

  const handleAddPreset = (val: number) => {
    const current = Number(amount) || 0;
    setAmount(String(current + val));
  };

  const handleSettleFullDue = () => {
    if (balance.kind === 'DUE' && balance.amount > 0) {
      setAmount(String(balance.amount));
    }
  };

  const save = async () => {
    const plantToSave = selectedPlantId || effectivePlant.id;

    if (!user || !plantToSave) {
      setMsg({
        text: t('labour.selectPlantError', { defaultValue: 'Please select a plant.' }),
        type: 'error',
      });
      return;
    }

    if (!labourId) {
      setMsg({
        text: t('labour.selectLabourError', { defaultValue: 'Please select a labourer.' }),
        type: 'error',
      });
      return;
    }

    if (!amount || Number(amount) <= 0) {
      setMsg({
        text: t('labour.paymentAmountError', {
          defaultValue: 'Payment amount must be greater than 0.',
        }),
        type: 'error',
      });
      return;
    }

    if (!cashier) {
      setMsg({
        text: t('labour.cashierRequired', {
          defaultValue: 'Please select an accountable cashier.',
        }),
        type: 'error',
      });
      return;
    }

    if (mode !== 'OPERATIONAL' && mode !== 'OFFLINE_LAST_VERIFIED') {
      setMsg({
        text: t('labour.onlineRequired', {
          defaultValue: 'Connect to the internet to record payments.',
        }),
        type: 'error',
      });
      return;
    }

    setBusy(true);
    setMsg(null);

    const key = Crypto.randomUUID();
    const payload = {
      plantId: plantToSave,
      labourId,
      paymentDate: paymentDate
        ? new Date(`${paymentDate}T12:00:00.000Z`).toISOString()
        : new Date().toISOString(),
      amount: Number(amount),
      paymentMethod: method,
      idempotencyKey: key,
      cashierId: cashier,
      ...(remarks.trim() ? { remarks: remarks.trim() } : {}),
    };

    try {
      if (mode === 'OFFLINE_LAST_VERIFIED') {
        await enqueueOutbox({
          clientMutationId: key,
          operation: 'LABOUR_PAYMENT_CREATE',
          tenantId: user.tenantId,
          userId: user.id,
          plantId: plantToSave,
          payload,
          aggregateKey: `labour:${labourId}`,
        });
        setMsg({
          text: t('sync.savedOnPhone', {
            defaultValue: 'Payment recorded offline. Will sync when online.',
          }),
          type: 'success',
        });
      } else {
        await labourApi.createPayment(payload);
        await Promise.allSettled([
          qc.invalidateQueries({ queryKey: ['labour'] }),
          qc.invalidateQueries({ queryKey: ['reports'] }),
          qc.invalidateQueries({ queryKey: ['cashiers'] }),
        ]);
        setMsg({
          text: t('sync.savedToBrickOps', {
            defaultValue: 'Labour payment recorded successfully.',
          }),
          type: 'success',
        });
        setTimeout(() => router.back(), 350);
      }
      setAmount('');
      setRemarks('');
    } catch (err: any) {
      setMsg({
        text:
          err?.response?.data?.message ||
          err?.message ||
          t('labour.paymentFailed', { defaultValue: 'Labour payment could not be saved.' }),
        type: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const isFormValid = Boolean(
    (selectedPlantId || effectivePlant.id) &&
      labourId &&
      Number(amount) > 0 &&
      cashier
  );

  const numericAmount = Number(amount) || 0;
  const simulatedNewBalance = useMemo(() => {
    if (!selectedLabour) return 0;
    return rawOutstanding - numericAmount;
  }, [rawOutstanding, numericAmount]);

  return (
    <View style={styles.outerContainer}>
      <Screen scroll={false} style={styles.screenSafeArea} contentStyle={styles.screenContent}>
        {/* 1. Header */}
        <BrickScreenHeader
          title={t('labour.payments', { defaultValue: 'Labour payment' })}
          subtitle={t('labour.paymentSubtitle', {
            defaultValue: 'Record wage payouts, advances and settlements',
          })}
          illustration={<PeopleHeaderIllustration width={110} height={90} />}
          showBack={true}
          onBack={() => router.back()}
          delay={0}
        />

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.keyboardView}
        >
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Feedback Message Banner */}
            {msg ? (
              <MotionView delay={0} duration={200} translateY={-4}>
                <View
                  style={[
                    styles.msgBanner,
                    msg.type === 'error' ? styles.msgBannerError : styles.msgBannerSuccess,
                  ]}
                >
                  {msg.type === 'error' ? (
                    <ShieldAlert size={18} color="#DC2626" strokeWidth={2.2} />
                  ) : (
                    <Check size={18} color="#0D8A58" strokeWidth={2.2} />
                  )}
                  <Text
                    style={[
                      styles.msgText,
                      msg.type === 'error' ? styles.msgTextError : styles.msgTextSuccess,
                    ]}
                  >
                    {msg.text}
                  </Text>
                </View>
              </MotionView>
            ) : null}

            {/* 2. Plant & Payment Date Selection Row */}
            <MotionView delay={15} duration={240} translateY={4}>
              <View style={styles.metaRow}>
                {/* Plant Selector */}
                <PressableMotion
                  scaleOnPress={plantsList.length > 1 ? 0.98 : 1}
                  style={styles.metaBox}
                  onPress={() => {
                    if (plantsList.length > 1) {
                      setShowPlantModal(true);
                    }
                  }}
                >
                  <View style={styles.metaIconTile}>
                    <Factory size={16} color="#0D8A58" />
                  </View>
                  <View style={styles.metaTextCol}>
                    <Text style={styles.metaLabel}>
                      {t('management.plant', { defaultValue: 'Plant' }).toUpperCase()} *
                    </Text>
                    <Text style={styles.metaValueText} numberOfLines={1}>
                      {effectivePlant.name}
                    </Text>
                  </View>
                  {plantsList.length > 1 ? (
                    <ChevronDown size={14} color="#64748B" />
                  ) : null}
                </PressableMotion>

                {/* Payment Date */}
                <PressableMotion
                  scaleOnPress={0.98}
                  style={styles.metaBox}
                  onPress={() => setShowDatePicker(true)}
                >
                  <View style={styles.metaIconTile}>
                    <CalendarDays size={16} color="#0D8A58" />
                  </View>
                  <View style={styles.metaTextCol}>
                    <Text style={styles.metaLabel}>
                      {t('labour.paymentDate', { defaultValue: 'Payment Date' }).toUpperCase()} *
                    </Text>
                    <Text style={styles.metaValueText} numberOfLines={1}>
                      {formatDate(paymentDate, locale)}
                    </Text>
                  </View>
                  <ChevronDown size={14} color="#64748B" />
                </PressableMotion>
              </View>
            </MotionView>

            {/* 3. Labourer Selection Card (Dropdown style) */}
            <MotionView delay={30} duration={240} translateY={4}>
              <View style={styles.sectionCard}>
                <View style={styles.sectionHeaderRow}>
                  <View style={styles.sectionHeaderLeft}>
                    <User size={16} color="#0D8A58" strokeWidth={2.2} />
                    <Text style={styles.sectionHeading}>
                      {t('labour.labourer', { defaultValue: 'Labourer' })} *
                    </Text>
                  </View>
                  {selectedLabour?.defaultLabourCategory ? (
                    <View style={styles.categoryBadge}>
                      <Text style={styles.categoryBadgeText}>
                        {selectedLabour.defaultLabourCategory.name}
                      </Text>
                    </View>
                  ) : null}
                </View>

                {/* Labourer Dropdown Trigger */}
                <PressableMotion
                  scaleOnPress={0.98}
                  style={styles.dropdownTriggerBox}
                  onPress={() => setShowLabourModal(true)}
                >
                  <View style={styles.dropdownTriggerLeft}>
                    <View style={styles.workerAvatarCircle}>
                      <Text style={styles.workerAvatarText}>
                        {selectedLabour ? selectedLabour.name.charAt(0).toUpperCase() : 'L'}
                      </Text>
                    </View>
                    <View style={styles.dropdownTextWrap}>
                      <Text
                        style={[
                          styles.dropdownValueText,
                          !selectedLabour && styles.dropdownPlaceholderText,
                        ]}
                        numberOfLines={1}
                      >
                        {selectedLabour ? selectedLabour.name : 'Select Labourer...'}
                      </Text>
                      <Text style={styles.dropdownSubtext}>
                        {selectedLabour?.mobile ? `📱 ${selectedLabour.mobile}` : 'Tap to change worker'}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.chevronPill}>
                    <ChevronDown size={15} color="#64748B" />
                  </View>
                </PressableMotion>
              </View>
            </MotionView>

            {/* 4. Balance Context Card */}
            {selectedLabour ? (
              <MotionView delay={45} duration={240} translateY={4}>
                <View style={styles.contextCard}>
                  <View style={styles.contextHeaderRow}>
                    <View style={styles.contextIconRow}>
                      <Wallet
                        size={16}
                        color={
                          balance.kind === 'DUE'
                            ? '#DC2626'
                            : balance.kind === 'ADVANCE'
                            ? '#0D8A58'
                            : '#64748B'
                        }
                        strokeWidth={2.2}
                      />
                      <Text style={styles.contextTitle}>
                        {t(`labour.${balance.kind.toLowerCase()}`, { defaultValue: balance.kind })}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.badgePill,
                        balance.kind === 'DUE'
                          ? styles.badgeDue
                          : balance.kind === 'ADVANCE'
                          ? styles.badgeAdvance
                          : styles.badgeSettled,
                      ]}
                    >
                      <Text
                        style={[
                          styles.badgePillText,
                          balance.kind === 'DUE'
                            ? styles.badgeDueText
                            : balance.kind === 'ADVANCE'
                            ? styles.badgeAdvanceText
                            : styles.badgeSettledText,
                        ]}
                      >
                        {balance.kind === 'DUE'
                          ? 'Payable'
                          : balance.kind === 'ADVANCE'
                          ? 'Advance / Credit'
                          : 'Settled Balance'}
                      </Text>
                    </View>
                  </View>

                  <Text
                    style={[
                      styles.contextAmount,
                      balance.kind === 'DUE'
                        ? styles.amountDue
                        : balance.kind === 'ADVANCE'
                        ? styles.amountAdvance
                        : styles.amountSettled,
                    ]}
                  >
                    {formatCurrencyINR(balance.amount, locale)}
                  </Text>

                  <View style={styles.contextDivider} />

                  <Text style={styles.helpText}>
                    {t('labour.paymentHelp', {
                      defaultValue:
                        'Payments reduce Labour Due. Paying more than the due is allowed and appears as Labour Advance/Credit.',
                    })}
                  </Text>
                </View>
              </MotionView>
            ) : null}

            {/* 5. Payment Amount Section */}
            <MotionView delay={60} duration={240} translateY={4}>
              <View style={styles.sectionCard}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.fieldLabel}>
                    {t('labour.amount', { defaultValue: 'Amount' }).toUpperCase()} *
                  </Text>
                  {balance.kind === 'DUE' && balance.amount > 0 ? (
                    <PressableMotion
                      scaleOnPress={0.95}
                      onPress={handleSettleFullDue}
                      style={styles.fullDueButton}
                    >
                      <Text style={styles.fullDueButtonText}>
                        Settle Full Due ({formatCurrencyINR(balance.amount, locale)})
                      </Text>
                    </PressableMotion>
                  ) : null}
                </View>

                <View style={styles.inputContainer}>
                  <View style={styles.currencyPrefixBox}>
                    <IndianRupee size={20} color="#0D8A58" strokeWidth={2.2} />
                  </View>
                  <TextInput
                    style={styles.amountInput}
                    placeholder="0.00"
                    placeholderTextColor="#94A3B8"
                    value={amount}
                    onChangeText={setAmount}
                    keyboardType="decimal-pad"
                  />
                  {amount ? (
                    <PressableMotion
                      scaleOnPress={0.9}
                      onPress={() => setAmount('')}
                      style={styles.clearInputButton}
                    >
                      <Text style={styles.clearInputText}>Clear</Text>
                    </PressableMotion>
                  ) : null}
                </View>

                {/* Quick Presets */}
                <View style={styles.presetsRow}>
                  {PRESET_AMOUNTS.map((val) => (
                    <PressableMotion
                      key={val}
                      scaleOnPress={0.92}
                      onPress={() => handleAddPreset(val)}
                      style={styles.presetChip}
                    >
                      <Text style={styles.presetChipText}>+{formatCurrencyINR(val, locale)}</Text>
                    </PressableMotion>
                  ))}
                </View>
              </View>
            </MotionView>

            {/* 6. Payment Method Section */}
            <MotionView delay={75} duration={240} translateY={4}>
              <View style={styles.sectionCard}>
                <Text style={styles.fieldLabel}>
                  {t('inventory.paymentMethod', { defaultValue: 'Payment Method' }).toUpperCase()} *
                </Text>

                <View style={styles.methodGrid}>
                  {PAYMENT_METHODS.map((m) => {
                    const isSelected = method === m.id;
                    return (
                      <PressableMotion
                        key={m.id}
                        scaleOnPress={0.95}
                        onPress={() => setMethod(m.id)}
                        style={[
                          styles.methodCard,
                          isSelected && styles.methodCardActive,
                        ]}
                      >
                        {m.renderIcon({ size: 18, color: isSelected ? '#FFFFFF' : '#0D8A58' })}
                        <Text
                          style={[
                            styles.methodLabel,
                            isSelected && styles.methodLabelActive,
                          ]}
                        >
                          {m.label}
                        </Text>
                      </PressableMotion>
                    );
                  })}
                </View>
              </View>
            </MotionView>

            {/* 7. Cashier Section (Dropdown style & MANDATORY) */}
            <MotionView delay={90} duration={240} translateY={4}>
              <View style={styles.sectionCard}>
                <View style={styles.sectionHeaderRow}>
                  <View style={styles.sectionHeaderLeft}>
                    <CircleUser size={16} color="#0D8A58" strokeWidth={2.2} />
                    <Text style={styles.sectionHeading}>
                      {t('cashier.title', { defaultValue: 'Accountable Cashier' })} *
                    </Text>
                  </View>
                  <Text style={styles.mandatoryNote}>Mandatory</Text>
                </View>

                {activeCashiers.length === 0 ? (
                  <View style={styles.noCashierAlert}>
                    <AlertCircle size={15} color="#DC2626" />
                    <Text style={styles.noCashierAlertText}>
                      No active cashier accounts found for {effectivePlant.name}. Please set up a cashier in Management first.
                    </Text>
                  </View>
                ) : (
                  /* Cashier Dropdown Trigger */
                  <PressableMotion
                    scaleOnPress={0.98}
                    style={styles.dropdownTriggerBox}
                    onPress={() => setShowCashierModal(true)}
                  >
                    <View style={styles.dropdownTriggerLeft}>
                      <View
                        style={[
                          styles.workerAvatarCircle,
                          selectedCashierObj ? styles.workerAvatarCircleActive : null,
                        ]}
                      >
                        <User
                          size={16}
                          color={selectedCashierObj ? '#FFFFFF' : '#0D8A58'}
                        />
                      </View>
                      <View style={styles.dropdownTextWrap}>
                        <Text
                          style={[
                            styles.dropdownValueText,
                            !selectedCashierObj && styles.dropdownPlaceholderText,
                          ]}
                          numberOfLines={1}
                        >
                          {selectedCashierObj
                            ? selectedCashierObj.user.fullName
                            : 'Select Disbursing Cashier...'}
                        </Text>
                        <Text style={styles.dropdownSubtext}>
                          {selectedCashierObj
                            ? 'Active Disbursing Cashier'
                            : 'Tap to select cashier'}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.chevronPill}>
                      <ChevronDown size={15} color="#64748B" />
                    </View>
                  </PressableMotion>
                )}
              </View>
            </MotionView>

            {/* 8. Remarks / Notes Section */}
            <MotionView delay={105} duration={240} translateY={4}>
              <View style={styles.sectionCard}>
                <Text style={styles.fieldLabel}>
                  {t('production.notes', { defaultValue: 'Payment Remarks (Optional)' }).toUpperCase()}
                </Text>

                <TextInput
                  style={styles.remarksInput}
                  placeholder="Voucher ref, transaction ID, or settlement notes..."
                  placeholderTextColor="#94A3B8"
                  value={remarks}
                  onChangeText={setRemarks}
                  multiline
                  numberOfLines={2}
                />

                {/* Quick Remarks Tags */}
                <View style={styles.tagsRow}>
                  {QUICK_REMARK_TAGS.map((tag) => (
                    <PressableMotion
                      key={tag}
                      scaleOnPress={0.92}
                      onPress={() => {
                        setRemarks((prev) => (prev ? `${prev}, ${tag}` : tag));
                      }}
                      style={styles.tagChip}
                    >
                      <Text style={styles.tagChipText}>{tag}</Text>
                    </PressableMotion>
                  ))}
                </View>
              </View>
            </MotionView>

            {/* 9. Live Summary Preview Card */}
            <MotionView delay={120} duration={240} translateY={4}>
              <View style={styles.previewCard}>
                <View style={styles.previewHeader}>
                  <View style={styles.previewTitleRow}>
                    <Sparkles size={15} color="#0D8A58" />
                    <Text style={styles.previewTitle}>Payment Summary</Text>
                  </View>
                  <View style={styles.previewBadge}>
                    <Text style={styles.previewBadgeText}>Wage Payout</Text>
                  </View>
                </View>

                <View style={styles.previewGrid}>
                  <View style={styles.previewItem}>
                    <Text style={styles.previewItemLabel}>Labourer</Text>
                    <Text style={styles.previewItemValue} numberOfLines={1}>
                      {selectedLabour?.name || '—'}
                    </Text>
                  </View>

                  <View style={styles.previewItem}>
                    <Text style={styles.previewItemLabel}>Plant</Text>
                    <Text style={styles.previewItemValue} numberOfLines={1}>
                      {effectivePlant.name}
                    </Text>
                  </View>

                  <View style={styles.previewItem}>
                    <Text style={styles.previewItemLabel}>Disbursing Cashier</Text>
                    <Text style={styles.previewItemValue} numberOfLines={1}>
                      {selectedCashierObj?.user.fullName || 'Not selected'}
                    </Text>
                  </View>

                  <View style={styles.previewItem}>
                    <Text style={styles.previewItemLabel}>Payment Method</Text>
                    <Text style={styles.previewItemValue} numberOfLines={1}>
                      {PAYMENT_METHODS.find((m) => m.id === method)?.label || method}
                    </Text>
                  </View>

                  <View style={styles.previewItem}>
                    <Text style={styles.previewItemLabel}>Paying Amount</Text>
                    <Text style={[styles.previewItemValue, styles.previewAmountHighlight]}>
                      {numericAmount > 0 ? formatCurrencyINR(numericAmount, locale) : '₹0.00'}
                    </Text>
                  </View>

                  <View style={styles.previewItem}>
                    <Text style={styles.previewItemLabel}>New Outstanding</Text>
                    <Text
                      style={[
                        styles.previewItemValue,
                        simulatedNewBalance > 0
                          ? styles.previewDueText
                          : simulatedNewBalance < 0
                          ? styles.previewAdvanceText
                          : styles.previewSettledText,
                      ]}
                    >
                      {simulatedNewBalance > 0
                        ? `${formatCurrencyINR(simulatedNewBalance, locale)} Due`
                        : simulatedNewBalance < 0
                        ? `${formatCurrencyINR(Math.abs(simulatedNewBalance), locale)} Advance`
                        : '₹0.00 (Settled)'}
                    </Text>
                  </View>
                </View>
              </View>
            </MotionView>

            {/* 10. Save CTA Button */}
            <MotionView delay={135} duration={240} translateY={4}>
              <PressableMotion
                scaleOnPress={0.96}
                onPress={() => void save()}
                disabled={busy || !isFormValid}
                style={[
                  styles.saveButton,
                  (!isFormValid || busy) && styles.saveButtonDisabled,
                ]}
              >
                {busy ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <IconCheck size={20} color="#FFFFFF" />
                    <Text style={styles.saveButtonText}>
                      {t('common.savePayment', { defaultValue: 'Save Payment' })}
                    </Text>
                  </>
                )}
              </PressableMotion>
            </MotionView>

            <View style={styles.bottomSpacer} />
          </ScrollView>
        </KeyboardAvoidingView>
      </Screen>

      {/* Date Picker Modal */}
      <BrickDatePickerModal
        visible={showDatePicker}
        onClose={() => setShowDatePicker(false)}
        title={t('labour.selectPaymentDate', { defaultValue: 'Select Payment Date' })}
        selectedDate={paymentDate}
        onSelectDate={(newDate) => {
          setPaymentDate(newDate);
          setShowDatePicker(false);
        }}
      />

      {/* Plant Switcher Bottom Sheet */}
      {showPlantModal ? (
        <Modal
          visible={showPlantModal}
          transparent
          animationType="slide"
          onRequestClose={() => setShowPlantModal(false)}
          statusBarTranslucent
        >
          <Pressable style={styles.sheetBackdrop} onPress={() => setShowPlantModal(false)}>
            <Pressable style={styles.sheetContainer} onPress={(e) => e.stopPropagation()}>
              <View style={styles.sheetHandleWrap}>
                <View style={styles.sheetHandleBar} />
              </View>

              <View style={styles.sheetHeader}>
                <View style={styles.sheetHeaderTitleRow}>
                  <View style={styles.sheetHeaderIconTile}>
                    <Factory size={18} color="#0D8A58" />
                  </View>
                  <Text style={styles.sheetHeaderTitle}>
                    {t('management.selectPlant', { defaultValue: 'Select Plant' })}
                  </Text>
                </View>
                <Pressable
                  style={styles.sheetCloseBtn}
                  onPress={() => setShowPlantModal(false)}
                  hitSlop={8}
                >
                  <X size={16} color="#64748B" />
                </Pressable>
              </View>

              <ScrollView style={styles.sheetListScroll}>
                {plantsList.map((pl) => {
                  const isSelected = pl.id === effectivePlant.id;
                  return (
                    <PressableMotion
                      key={pl.id}
                      scaleOnPress={0.98}
                      style={[
                        styles.sheetOptionCard,
                        isSelected && styles.sheetOptionCardSelected,
                      ]}
                      onPress={() => {
                        setSelectedPlantId(pl.id);
                        setShowPlantModal(false);
                      }}
                    >
                      <View style={styles.sheetOptionLeft}>
                        <Building2
                          size={18}
                          color={isSelected ? '#0D8A58' : '#64748B'}
                        />
                        <Text
                          style={[
                            styles.sheetOptionText,
                            isSelected && styles.sheetOptionTextSelected,
                          ]}
                        >
                          {pl.name}
                        </Text>
                      </View>
                      {isSelected ? (
                        <CheckCircle2 size={18} color="#0D8A58" />
                      ) : (
                        <View style={styles.radioUnselected} />
                      )}
                    </PressableMotion>
                  );
                })}
              </ScrollView>
            </Pressable>
          </Pressable>
        </Modal>
      ) : null}

      {/* Labourer Picker Bottom Sheet */}
      {showLabourModal ? (
        <Modal
          visible={showLabourModal}
          transparent
          animationType="slide"
          onRequestClose={() => setShowLabourModal(false)}
          statusBarTranslucent
        >
          <Pressable style={styles.sheetBackdrop} onPress={() => setShowLabourModal(false)}>
            <Pressable style={styles.sheetContainer} onPress={(e) => e.stopPropagation()}>
              <View style={styles.sheetHandleWrap}>
                <View style={styles.sheetHandleBar} />
              </View>

              <View style={styles.sheetHeader}>
                <View style={styles.sheetHeaderTitleRow}>
                  <View style={styles.sheetHeaderIconTile}>
                    <HardHat size={18} color="#0D8A58" />
                  </View>
                  <Text style={styles.sheetHeaderTitle}>
                    {t('labour.selectLabourer', { defaultValue: 'Select Labourer' })}
                  </Text>
                </View>
                <Pressable
                  style={styles.sheetCloseBtn}
                  onPress={() => setShowLabourModal(false)}
                  hitSlop={8}
                >
                  <X size={16} color="#64748B" />
                </Pressable>
              </View>

              {/* Search Bar */}
              <View style={styles.searchBarWrapper}>
                <Search size={15} color="#94A3B8" />
                <TextInput
                  style={styles.searchBarInput}
                  placeholder="Search by worker name or category..."
                  placeholderTextColor="#94A3B8"
                  value={labourSearch}
                  onChangeText={setLabourSearch}
                />
                {labourSearch ? (
                  <Pressable onPress={() => setLabourSearch('')} hitSlop={8}>
                    <X size={14} color="#94A3B8" />
                  </Pressable>
                ) : null}
              </View>

              <ScrollView style={styles.sheetListScroll}>
                {filteredLabours.map((item) => {
                  const isSelected = item.id === labourId;
                  const itemBal = labourBalance(
                    Number(
                      item.accountSummary?.currentOutstanding ?? item.openingBalance ?? 0
                    )
                  );
                  return (
                    <PressableMotion
                      key={item.id}
                      scaleOnPress={0.98}
                      style={[
                        styles.sheetOptionCard,
                        isSelected && styles.sheetOptionCardSelected,
                      ]}
                      onPress={() => {
                        setSelectedLabourId(item.id);
                        setShowLabourModal(false);
                      }}
                    >
                      <View style={styles.sheetOptionLeft}>
                        <View
                          style={[
                            styles.workerAvatarCircle,
                            isSelected && styles.workerAvatarCircleActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.workerAvatarText,
                              isSelected && styles.workerAvatarTextActive,
                            ]}
                          >
                            {item.name.charAt(0).toUpperCase()}
                          </Text>
                        </View>
                        <View style={styles.modalLabourInfo}>
                          <Text
                            style={[
                              styles.sheetOptionText,
                              isSelected && styles.sheetOptionTextSelected,
                            ]}
                          >
                            {item.name}
                          </Text>
                          <View style={styles.modalLabourSubRow}>
                            {item.defaultLabourCategory ? (
                              <Text style={styles.modalCategorySubtext}>
                                {item.defaultLabourCategory.name}
                              </Text>
                            ) : null}
                            <Text
                              style={[
                                styles.modalBalanceTag,
                                itemBal.kind === 'DUE'
                                  ? styles.dueText
                                  : itemBal.kind === 'ADVANCE'
                                  ? styles.advanceText
                                  : styles.settledText,
                              ]}
                            >
                              {itemBal.kind === 'DUE'
                                ? `Due: ${formatCurrencyINR(itemBal.amount, locale)}`
                                : itemBal.kind === 'ADVANCE'
                                ? `Adv: ${formatCurrencyINR(itemBal.amount, locale)}`
                                : 'Settled'}
                            </Text>
                          </View>
                        </View>
                      </View>
                      {isSelected ? (
                        <CheckCircle2 size={18} color="#0D8A58" />
                      ) : (
                        <View style={styles.radioUnselected} />
                      )}
                    </PressableMotion>
                  );
                })}

                {filteredLabours.length === 0 ? (
                  <View style={styles.emptySearchWrap}>
                    <Text style={styles.emptySearchText}>
                      {labourSearch
                        ? `No labourers found matching "${labourSearch}"`
                        : 'No active labourers found for this plant.'}
                    </Text>
                  </View>
                ) : null}
              </ScrollView>
            </Pressable>
          </Pressable>
        </Modal>
      ) : null}

      {/* Cashier Picker Bottom Sheet */}
      {showCashierModal ? (
        <Modal
          visible={showCashierModal}
          transparent
          animationType="slide"
          onRequestClose={() => setShowCashierModal(false)}
          statusBarTranslucent
        >
          <Pressable style={styles.sheetBackdrop} onPress={() => setShowCashierModal(false)}>
            <Pressable style={styles.sheetContainer} onPress={(e) => e.stopPropagation()}>
              <View style={styles.sheetHandleWrap}>
                <View style={styles.sheetHandleBar} />
              </View>

              <View style={styles.sheetHeader}>
                <View style={styles.sheetHeaderTitleRow}>
                  <View style={styles.sheetHeaderIconTile}>
                    <CircleUser size={18} color="#0D8A58" />
                  </View>
                  <Text style={styles.sheetHeaderTitle}>
                    {t('cashier.selectCashier', { defaultValue: 'Select Accountable Cashier' })}
                  </Text>
                </View>
                <Pressable
                  style={styles.sheetCloseBtn}
                  onPress={() => setShowCashierModal(false)}
                  hitSlop={8}
                >
                  <X size={16} color="#64748B" />
                </Pressable>
              </View>

              {/* Search Bar if > 3 cashiers */}
              {activeCashiers.length > 3 ? (
                <View style={styles.searchBarWrapper}>
                  <Search size={15} color="#94A3B8" />
                  <TextInput
                    style={styles.searchBarInput}
                    placeholder="Search cashiers..."
                    placeholderTextColor="#94A3B8"
                    value={cashierSearch}
                    onChangeText={setCashierSearch}
                  />
                  {cashierSearch ? (
                    <Pressable onPress={() => setCashierSearch('')} hitSlop={8}>
                      <X size={14} color="#94A3B8" />
                    </Pressable>
                  ) : null}
                </View>
              ) : null}

              <ScrollView style={styles.sheetListScroll}>
                {filteredCashiers.map((c) => {
                  const isSelected = cashier === c.id;
                  return (
                    <PressableMotion
                      key={c.id}
                      scaleOnPress={0.98}
                      style={[
                        styles.sheetOptionCard,
                        isSelected && styles.sheetOptionCardSelected,
                      ]}
                      onPress={() => {
                        setCashier(c.id);
                        setShowCashierModal(false);
                      }}
                    >
                      <View style={styles.sheetOptionLeft}>
                        <View
                          style={[
                            styles.cashierAvatarTile,
                            isSelected && styles.cashierAvatarTileActive,
                          ]}
                        >
                          <User size={16} color={isSelected ? '#0D8A58' : '#64748B'} />
                        </View>
                        <View style={styles.modalLabourInfo}>
                          <Text
                            style={[
                              styles.sheetOptionText,
                              isSelected && styles.sheetOptionTextSelected,
                            ]}
                          >
                            {c.user.fullName}
                          </Text>
                          <Text style={styles.modalCategorySubtext}>
                            Active Disbursing Cashier
                          </Text>
                        </View>
                      </View>
                      {isSelected ? (
                        <CheckCircle2 size={18} color="#0D8A58" />
                      ) : (
                        <View style={styles.radioUnselected} />
                      )}
                    </PressableMotion>
                  );
                })}

                {filteredCashiers.length === 0 ? (
                  <View style={styles.emptySearchWrap}>
                    <Text style={styles.emptySearchText}>
                      {cashierSearch
                        ? `No cashiers found matching "${cashierSearch}"`
                        : 'No active cashier accounts found.'}
                    </Text>
                  </View>
                ) : null}
              </ScrollView>
            </Pressable>
          </Pressable>
        </Modal>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  outerContainer: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  screenSafeArea: {
    flex: 1,
    backgroundColor: '#C8EAD9',
  },
  screenContent: {
    flex: 1,
    paddingHorizontal: 0,
    paddingTop: 0,
  },
  keyboardView: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  scrollView: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 36,
    gap: 12,
  },

  /* Feedback Banner */
  msgBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
  },
  msgBannerError: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  msgBannerSuccess: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  msgText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  msgTextError: {
    color: '#DC2626',
  },
  msgTextSuccess: {
    color: '#0D8A58',
  },

  /* Meta Row (Plant & Date) */
  metaRow: {
    flexDirection: 'row',
    gap: 10,
  },
  metaBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 10,
    paddingVertical: 10,
    gap: 8,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 2,
    elevation: 1,
  },
  metaIconTile: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaTextCol: {
    flex: 1,
  },
  metaLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: 0.5,
  },
  metaValueText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 1,
  },

  /* Common Section Card */
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    gap: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionHeading: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  fieldLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#475569',
    letterSpacing: 0.5,
  },
  mandatoryNote: {
    fontSize: 11,
    fontWeight: '700',
    color: '#DC2626',
  },
  categoryBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#D1FAE5',
  },
  categoryBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0D8A58',
  },

  /* Dropdown Trigger Box */
  dropdownTriggerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  dropdownTriggerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  workerAvatarCircle: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#D1FAE5',
  },
  workerAvatarCircleActive: {
    backgroundColor: '#0D8A58',
    borderColor: '#0D8A58',
  },
  workerAvatarText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0D8A58',
  },
  workerAvatarTextActive: {
    color: '#FFFFFF',
  },
  dropdownTextWrap: {
    flex: 1,
  },
  dropdownValueText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  dropdownPlaceholderText: {
    color: '#94A3B8',
    fontWeight: '600',
  },
  dropdownSubtext: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  chevronPill: {
    padding: 4,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
  },

  /* Balance Context Card */
  contextCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  contextHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  contextIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  contextTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
    textTransform: 'capitalize',
  },
  badgePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  badgeDue: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  badgeAdvance: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  badgeSettled: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  badgePillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  badgeDueText: {
    color: '#DC2626',
  },
  badgeAdvanceText: {
    color: '#0D8A58',
  },
  badgeSettledText: {
    color: '#64748B',
  },
  contextAmount: {
    fontSize: 26,
    fontWeight: '900',
    letterSpacing: -0.5,
    marginVertical: 4,
  },
  amountDue: {
    color: '#DC2626',
  },
  amountAdvance: {
    color: '#0D8A58',
  },
  amountSettled: {
    color: '#0F172A',
  },
  contextDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 8,
  },
  helpText: {
    fontSize: 11.5,
    color: '#64748B',
    lineHeight: 16,
  },

  /* Amount Input */
  fullDueButton: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  fullDueButtonText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#DC2626',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 12,
    height: 48,
  },
  currencyPrefixBox: {
    marginRight: 8,
  },
  amountInput: {
    flex: 1,
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    paddingVertical: 0,
  },
  clearInputButton: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: '#E2E8F0',
    borderRadius: 6,
  },
  clearInputText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  presetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  presetChip: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  presetChipText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#334155',
  },

  /* Payment Method Grid */
  methodGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  methodCard: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    gap: 8,
  },
  methodCardActive: {
    backgroundColor: '#0D8A58',
    borderColor: '#0D8A58',
    shadowColor: '#0D8A58',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 2,
  },
  methodLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#334155',
  },
  methodLabelActive: {
    color: '#FFFFFF',
  },

  /* Cashier Alert & Avatar */
  noCashierAlert: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    gap: 6,
  },
  noCashierAlertText: {
    fontSize: 12,
    color: '#DC2626',
    fontWeight: '600',
    flex: 1,
  },
  cashierAvatarTile: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cashierAvatarTileActive: {
    backgroundColor: '#DCFCE7',
  },
  radioUnselected: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
  },

  /* Remarks */
  remarksInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13.5,
    color: '#0F172A',
    minHeight: 50,
    textAlignVertical: 'top',
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  tagChip: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  tagChipText: {
    fontSize: 11,
    color: '#475569',
    fontWeight: '600',
  },

  /* Live Summary Preview Card */
  previewCard: {
    backgroundColor: '#F1F5F9',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    gap: 10,
  },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  previewTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  previewTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: 0.2,
  },
  previewBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#D1FAE5',
  },
  previewBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#0D8A58',
  },
  previewGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 10,
    columnGap: 12,
  },
  previewItem: {
    width: '47%',
  },
  previewItemLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#64748B',
    marginBottom: 2,
  },
  previewItemValue: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  previewAmountHighlight: {
    color: '#0D8A58',
  },
  previewDueText: {
    color: '#DC2626',
  },
  previewAdvanceText: {
    color: '#0D8A58',
  },
  previewSettledText: {
    color: '#64748B',
  },

  /* Save CTA */
  saveButton: {
    backgroundColor: '#0D8A58',
    borderRadius: 14,
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#0D8A58',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 3,
  },
  saveButtonDisabled: {
    opacity: 0.55,
  },
  saveButtonText: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
  bottomSpacer: {
    height: 24,
  },

  /* Bottom Sheets */
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    width: '100%',
    maxHeight: '85%',
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 10,
    paddingBottom: Platform.OS === 'ios' ? 24 : 12,
  },
  sheetHandleWrap: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  sheetHandleBar: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CBD5E1',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    backgroundColor: '#FAFAFA',
  },
  sheetHeaderTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sheetHeaderIconTile: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetHeaderTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  sheetCloseBtn: {
    padding: 4,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },

  searchBarWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    marginHorizontal: 16,
    marginVertical: 10,
    paddingHorizontal: 10,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 8,
  },
  searchBarInput: {
    flex: 1,
    fontSize: 13,
    color: '#0F172A',
    paddingVertical: 0,
  },

  sheetListScroll: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  sheetOptionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    backgroundColor: '#FFFFFF',
    marginBottom: 8,
  },
  sheetOptionCardSelected: {
    borderColor: '#A7F3D0',
    backgroundColor: '#F0FDF4',
  },
  sheetOptionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  sheetOptionText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#1E293B',
  },
  sheetOptionTextSelected: {
    color: '#065F46',
  },
  modalLabourInfo: {
    flex: 1,
  },
  modalLabourSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  modalCategorySubtext: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  modalBalanceTag: {
    fontSize: 11,
    fontWeight: '700',
  },
  dueText: {
    color: '#DC2626',
  },
  advanceText: {
    color: '#0D8A58',
  },
  settledText: {
    color: '#64748B',
  },
  emptySearchWrap: {
    paddingVertical: 24,
    alignItems: 'center',
  },
  emptySearchText: {
    fontSize: 13,
    color: '#94A3B8',
  },
});
