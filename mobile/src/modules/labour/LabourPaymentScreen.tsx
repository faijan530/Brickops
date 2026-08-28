import React, { useMemo, useState } from 'react';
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
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { useAppStore } from '@/core/state/app-store';
import { enqueueOutbox } from '@/core/sync/outbox';
import { formatCurrencyINR, type SupportedLocale } from '@/core/i18n';
import {
  Banknote,
  Building2,
  Check,
  FileCheck,
  IndianRupee,
  PeopleHeaderIllustration,
  QrCode,
  ShieldAlert,
  Wallet,
} from '@/design-system/components/BrickIcons';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { MotionView, PressableMotion } from '@/design-system/motion';
import { labourApi, type PaymentMethod } from './api';
import { labourBalance } from './model';
import { useLabourOptions } from './useLabourOptions';

const NONE = '__NONE__';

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

export function LabourPaymentScreen() {
  const { t } = useTranslation();
  const { labourId: routeLabourId } = useLocalSearchParams<{ labourId?: string }>();
  const user = useAuthAccessStore((s) => s.user);
  const mode = useAuthAccessStore((s) => s.mode);
  const plantId = useAppStore((s) => s.activePlantId);
  const locale = (useAppStore((s) => s.locale) ?? 'en-IN') as SupportedLocale;
  const qc = useQueryClient();

  const { labours, cashiers } = useLabourOptions();
  const activeLabours = React.useMemo(
    () => labours.filter((x) => x.status === 'ACTIVE'),
    [labours]
  );

  const [selectedLabourId, setSelectedLabourId] = useState<string>('');
  const labourId = selectedLabourId || routeLabourId || (activeLabours[0]?.id ?? '');

  const selectedLabour = useMemo(
    () => labours.find((x) => x.id === labourId),
    [labours, labourId]
  );

  const rawOutstanding = Number(
    selectedLabour?.accountSummary?.currentOutstanding ?? selectedLabour?.openingBalance ?? 0
  );
  const balance = labourBalance(rawOutstanding);

  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [cashier, setCashier] = useState('');
  const [remarks, setRemarks] = useState('');
  const [msg, setMsg] = useState<{ text: string; type: 'error' | 'success' } | null>(null);
  const [busy, setBusy] = useState(false);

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
    if (!user || !plantId || !labourId || Number(amount) <= 0) {
      setMsg({
        text: t('labour.paymentValidation', {
          defaultValue: 'Select labourer and enter an amount greater than zero.',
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
      plantId,
      labourId,
      paymentDate: new Date().toISOString(),
      amount: Number(amount),
      paymentMethod: method,
      idempotencyKey: key,
      ...(cashier ? { cashierId: cashier } : {}),
      ...(remarks.trim() ? { remarks: remarks.trim() } : {}),
    };

    try {
      if (mode === 'OFFLINE_LAST_VERIFIED') {
        await enqueueOutbox({
          clientMutationId: key,
          operation: 'LABOUR_PAYMENT_CREATE',
          tenantId: user.tenantId,
          userId: user.id,
          plantId,
          payload,
          aggregateKey: `labour:${labourId}`,
        });
        setMsg({
          text: t('sync.savedOnPhone', { defaultValue: 'Payment recorded offline. Will sync when online.' }),
          type: 'success',
        });
      } else {
        await labourApi.createPayment(payload);
        await Promise.allSettled([
          qc.invalidateQueries({ queryKey: ['labour'] }),
          qc.invalidateQueries({ queryKey: ['reports'] }),
        ]);
        setMsg({
          text: t('sync.savedToBrickOps', { defaultValue: 'Labour payment recorded successfully.' }),
          type: 'success',
        });
        setTimeout(() => router.back(), 350);
      }
      setAmount('');
      setRemarks('');
    } catch {
      setMsg({
        text: t('labour.paymentFailed', {
          defaultValue: 'Labour payment could not be saved.',
        }),
        type: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const cashierOptions = useMemo(() => {
    return [
      { id: NONE, label: t('labour.noCashier', { defaultValue: 'No cashier' }) },
      ...cashiers
        .filter((x) => x.isActive)
        .map((x) => ({ id: x.id, label: x.user.fullName })),
    ];
  }, [cashiers, t]);

  return (
    <View style={styles.outerContainer}>
      <Screen scroll={false} style={styles.screenSafeArea} contentStyle={styles.screenContent}>
        {/* 1. Mint Header */}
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

            {/* 2. Labourer Selector Section */}
            <MotionView delay={20} duration={240} translateY={4}>
              <View style={styles.sectionCard}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionLabel}>
                    {t('labour.labourer', { defaultValue: 'Labourer' }).toUpperCase()}
                  </Text>
                  {selectedLabour ? (
                    <Text style={styles.selectedMeta}>
                      {selectedLabour.defaultLabourCategory?.name || t('labour.dailyRate', { defaultValue: 'Daily' })}
                    </Text>
                  ) : null}
                </View>

                {activeLabours.length === 0 ? (
                  <Text style={styles.emptyWarningText}>
                    No active labourers found. Please add a labourer first.
                  </Text>
                ) : (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.chipsScrollContainer}
                  >
                    {activeLabours.map((item) => {
                      const isSelected = item.id === labourId;
                      return (
                        <PressableMotion
                          key={item.id}
                          scaleOnPress={0.94}
                          onPress={() => setSelectedLabourId(item.id)}
                          style={[
                            styles.labourerChip,
                            isSelected && styles.labourerChipActive,
                          ]}
                        >
                          <View
                            style={[
                              styles.avatarCircle,
                              isSelected && styles.avatarCircleActive,
                            ]}
                          >
                            <Text
                              style={[
                                styles.avatarText,
                                isSelected && styles.avatarTextActive,
                              ]}
                            >
                              {item.name.charAt(0).toUpperCase()}
                            </Text>
                          </View>
                          <Text
                            style={[
                              styles.labourerChipText,
                              isSelected && styles.labourerChipTextActive,
                            ]}
                            numberOfLines={1}
                          >
                            {item.name}
                          </Text>
                        </PressableMotion>
                      );
                    })}
                  </ScrollView>
                )}
              </View>
            </MotionView>

            {/* 3. Balance Context Card */}
            {selectedLabour ? (
              <MotionView delay={40} duration={240} translateY={4}>
                <View style={styles.contextCard}>
                  <View style={styles.contextHeaderRow}>
                    <View style={styles.contextIconRow}>
                      <Wallet size={16} color={balance.kind === 'DUE' ? '#DC2626' : balance.kind === 'ADVANCE' ? '#0D8A58' : '#64748B'} strokeWidth={2.2} />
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
                        {balance.kind === 'DUE' ? 'Payable' : balance.kind === 'ADVANCE' ? 'Advance / Credit' : 'Zero Balance'}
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

            {/* 4. Payment Amount Section */}
            <MotionView delay={60} duration={240} translateY={4}>
              <View style={styles.sectionCard}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionLabel}>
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

            {/* 5. Payment Method Section */}
            <MotionView delay={80} duration={240} translateY={4}>
              <View style={styles.sectionCard}>
                <Text style={styles.sectionLabel}>
                  {t('inventory.paymentMethod', { defaultValue: 'Payment Method' }).toUpperCase()}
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
                        {m.renderIcon({ size: 18, color: isSelected ? '#FFFFFF' : '#078A45' })}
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

            {/* 6. Cashier (Optional) Section */}
            <MotionView delay={100} duration={240} translateY={4}>
              <View style={styles.sectionCard}>
                <Text style={styles.sectionLabel}>
                  {t('labour.cashierOptional', { defaultValue: 'Cashier (optional)' }).toUpperCase()}
                </Text>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chipsScrollContainer}
                >
                  {cashierOptions.map((opt) => {
                    const isSelected = (cashier || NONE) === opt.id;
                    return (
                      <PressableMotion
                        key={opt.id}
                        scaleOnPress={0.94}
                        onPress={() => setCashier(opt.id === NONE ? '' : opt.id)}
                        style={[
                          styles.cashierChip,
                          isSelected && styles.cashierChipActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.cashierChipText,
                            isSelected && styles.cashierChipTextActive,
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </PressableMotion>
                    );
                  })}
                </ScrollView>
              </View>
            </MotionView>

            {/* 7. Remarks / Notes Section */}
            <MotionView delay={120} duration={240} translateY={4}>
              <View style={styles.sectionCard}>
                <Text style={styles.sectionLabel}>
                  {t('production.notes', { defaultValue: 'Remarks / Notes (optional)' }).toUpperCase()}
                </Text>

                <TextInput
                  style={styles.remarksInput}
                  placeholder="Add optional payment details, voucher or transaction ref..."
                  placeholderTextColor="#94A3B8"
                  value={remarks}
                  onChangeText={setRemarks}
                  multiline
                  numberOfLines={3}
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

            {/* 8. Save Action Button */}
            <MotionView delay={140} duration={240} translateY={4}>
              <PressableMotion
                scaleOnPress={0.96}
                onPress={() => void save()}
                disabled={busy}
                style={[styles.saveButton, busy && styles.saveButtonDisabled]}
              >
                {busy ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Check size={18} color="#FFFFFF" strokeWidth={2.2} />
                    <Text style={styles.saveButtonText}>
                      {t('common.save', { defaultValue: 'Save Payment' })}
                    </Text>
                  </>
                )}
              </PressableMotion>
            </MotionView>

            <View style={styles.bottomSpacer} />
          </ScrollView>
        </KeyboardAvoidingView>
      </Screen>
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
    paddingBottom: 32,
    gap: 12,
  },

  // Feedback Banner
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

  // Common Card
  sectionCard: {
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
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#475569',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  selectedMeta: {
    fontSize: 12,
    color: '#0D8A58',
    fontWeight: '600',
  },
  emptyWarningText: {
    fontSize: 13,
    color: '#94A3B8',
    fontStyle: 'italic',
    paddingVertical: 8,
  },

  // Chips Scroll
  chipsScrollContainer: {
    gap: 8,
    paddingVertical: 2,
  },
  labourerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 24,
    paddingVertical: 6,
    paddingHorizontal: 12,
    gap: 8,
  },
  labourerChipActive: {
    backgroundColor: '#0D8A58',
    borderColor: '#0D8A58',
    shadowColor: '#0D8A58',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 2,
  },
  avatarCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarCircleActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
  },
  avatarText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  avatarTextActive: {
    color: '#FFFFFF',
  },
  labourerChipText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#334155',
  },
  labourerChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },

  // Balance Context Card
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
    color: '#1E293B',
  },
  badgePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  badgeDue: {
    backgroundColor: '#FEF2F2',
  },
  badgeAdvance: {
    backgroundColor: '#ECFDF5',
  },
  badgeSettled: {
    backgroundColor: '#F1F5F9',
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
    marginTop: 2,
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
    marginVertical: 10,
  },
  helpText: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 17,
  },

  // Amount Input
  fullDueButton: {
    backgroundColor: '#FEF2F2',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FECACA',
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
    height: 52,
  },
  currencyPrefixBox: {
    marginRight: 6,
  },
  amountInput: {
    flex: 1,
    fontSize: 22,
    fontWeight: '700',
    color: '#0F172A',
    paddingVertical: 0,
  },
  clearInputButton: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#E2E8F0',
  },
  clearInputText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },

  // Presets
  presetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  presetChip: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  presetChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },

  // Payment Methods
  methodGrid: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  methodCard: {
    flex: 1,
    minWidth: '46%',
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
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 2,
  },
  methodIcon: {
    fontSize: 16,
  },
  methodLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  methodLabelActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },

  // Cashier Chips
  cashierChip: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 20,
    paddingVertical: 6,
    paddingHorizontal: 14,
  },
  cashierChipActive: {
    backgroundColor: '#0D8A58',
    borderColor: '#0D8A58',
  },
  cashierChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  cashierChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },

  // Remarks
  remarksInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    padding: 12,
    fontSize: 13.5,
    color: '#0F172A',
    minHeight: 70,
    textAlignVertical: 'top',
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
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
    fontWeight: '500',
  },

  // Save Button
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
    marginTop: 4,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
  bottomSpacer: {
    height: 20,
  },
});
