import React, { useState } from 'react';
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
import { useDurableOptions } from '@/core/storage/use-durable-options';
import { enqueueOutbox } from '@/core/sync/outbox';
import { formatCurrencyINR, type SupportedLocale } from '@/core/i18n';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { OptionChips } from '@/design-system/components/OptionChips';
import { MotionView, PressableMotion } from '@/design-system/motion';
import {
  IconCheck,
  IconIndianRupee,
  IconShieldAlert,
  IconWallet,
  PeopleHeaderIllustration,
} from '@/design-system/components/BrickIcons';
import {
  vendorsApi,
  type CashierOption,
  type PaymentMethod,
  type PaymentPurpose,
  type VendorSummary,
} from './api';
import { isValidAmount } from './model';

const NO_CASHIER = '__NONE__';

const PAYMENT_METHODS: { id: PaymentMethod; label: string; icon: string }[] = [
  { id: 'CASH', label: 'Cash', icon: '💵' },
  { id: 'UPI', label: 'UPI / QR', icon: '📱' },
  { id: 'BANK_TRANSFER', label: 'Bank Transfer', icon: '🏦' },
  { id: 'CHEQUE', label: 'Cheque', icon: '📝' },
];

export function VendorPaymentScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const user = useAuthAccessStore((s) => s.user);
  const mode = useAuthAccessStore((s) => s.mode);
  const plant = useAppStore((s) => s.activePlantId);
  const locale = (useAppStore((s) => s.locale) ?? 'en-IN') as SupportedLocale;
  const qc = useQueryClient();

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
  const [cashier, setCashier] = useState('');
  const [notes, setNotes] = useState('');
  const [msg, setMsg] = useState<{ text: string; type: 'error' | 'success' } | null>(null);
  const [busy, setBusy] = useState(false);

  const dueAmount = Number(sm.data?.currentOutstanding ?? 0);
  const advanceAmount = Number(sm.data?.availableAdvance ?? 0);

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
      ...(cashier && plant ? { cashierId: cashier, plantId: plant } : {}),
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
        setMsg({
          text: t('sync.savedOnPhone', { defaultValue: 'Payment saved offline. Will sync when online.' }),
          type: 'success',
        });
      } else {
        await vendorsApi.pay(payload);
        await Promise.allSettled([
          qc.invalidateQueries({ queryKey: ['vendors'] }),
          qc.invalidateQueries({ queryKey: ['dashboard'] }),
          qc.invalidateQueries({ queryKey: ['reports'] }),
        ]);
        setMsg({
          text: t('sync.savedToBrickOps', { defaultValue: 'Payment recorded successfully.' }),
          type: 'success',
        });
        setTimeout(() => router.back(), 350);
      }
      setAmount('');
      setNotes('');
    } catch {
      setMsg({
        text: t('vendors.paymentFailed', { defaultValue: 'Vendor payment could not be saved.' }),
        type: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const cashierOpts = [
    { id: NO_CASHIER, label: t('vendors.noCashier', { defaultValue: 'No Cashier' }) },
    ...cashiers.data
      .filter((x) => x.isActive)
      .map((x) => ({ id: x.id, label: x.user.fullName })),
  ];

  return (
    <View style={s.outerContainer}>
      <Screen scroll={false} style={s.screenSafeArea} contentStyle={s.screenContent}>
        {/* 1. Header */}
        <BrickScreenHeader
          title={purpose === 'ADVANCE' ? t('vendors.payAdvance', { defaultValue: 'Vendor Advance' }) : t('vendors.payVendor', { defaultValue: 'Vendor Payment' })}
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
            contentContainerStyle={s.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Feedback Message Banner */}
            {msg ? (
              <MotionView delay={0} duration={200} translateY={-4}>
                <View
                  style={[
                    s.msgBanner,
                    msg.type === 'error' ? s.msgBannerError : s.msgBannerSuccess,
                  ]}
                >
                  {msg.type === 'error' ? (
                    <IconShieldAlert size={18} color="#DC2626" />
                  ) : (
                    <IconCheck size={18} color="#0D8A58" />
                  )}
                  <Text
                    style={[
                      s.msgText,
                      msg.type === 'error' ? s.msgTextError : s.msgTextSuccess,
                    ]}
                  >
                    {msg.text}
                  </Text>
                </View>
              </MotionView>
            ) : null}

            {/* Context Balance Card */}
            <MotionView delay={30} duration={240} translateY={4}>
              <View style={s.contextCard}>
                <Text style={s.contextTitle}>Current Balance Status</Text>
                <View style={s.contextGrid}>
                  <View style={s.contextItem}>
                    <View style={s.contextIconRow}>
                      <IconIndianRupee size={14} color="#DC2626" />
                      <Text style={s.contextLabel}>
                        {t('vendors.payable', { defaultValue: 'Payable Due' }).toUpperCase()}
                      </Text>
                    </View>
                    <Text
                      style={[
                        s.contextValue,
                        { color: dueAmount > 0 ? '#DC2626' : '#0F172A' },
                      ]}
                    >
                      {formatCurrencyINR(dueAmount, locale)}
                    </Text>
                  </View>

                  <View style={s.contextDivider} />

                  <View style={s.contextItem}>
                    <View style={s.contextIconRow}>
                      <IconWallet size={14} color="#0D8A58" />
                      <Text style={s.contextLabel}>
                        {t('vendors.advance', { defaultValue: 'Advance Held' }).toUpperCase()}
                      </Text>
                    </View>
                    <Text
                      style={[
                        s.contextValue,
                        { color: advanceAmount > 0 ? '#0D8A58' : '#0F172A' },
                      ]}
                    >
                      {formatCurrencyINR(advanceAmount, locale)}
                    </Text>
                  </View>
                </View>
              </View>
            </MotionView>

            {/* Section 1: Payment Purpose */}
            <MotionView delay={50} duration={240} translateY={4}>
              <View style={s.sectionCard}>
                <OptionChips
                  label={t('vendors.paymentPurpose', { defaultValue: 'Payment Purpose' })}
                  options={[
                    {
                      id: 'AUTO',
                      label: t('vendors.againstPayable', { defaultValue: 'Against Payable (Auto)' }),
                    },
                    {
                      id: 'ADVANCE',
                      label: t('vendors.advance', { defaultValue: 'Vendor Advance' }),
                    },
                  ]}
                  value={purpose}
                  onChange={(v) => setPurpose(v as PaymentPurpose)}
                />
                <View style={s.helpBox}>
                  <Text style={s.helpText}>
                    {purpose === 'AUTO'
                      ? t('vendors.autoHelp', {
                          defaultValue:
                            'BrickOps applies this payment to pending payables first. Any excess amount is safely recorded as vendor advance.',
                        })
                      : t('vendors.advanceHelp', {
                          defaultValue:
                            'This payment is recorded directly as vendor advance / deposit and does not automatically reduce current payable.',
                        })}
                  </Text>
                </View>
              </View>
            </MotionView>

            {/* Section 2: Amount Entry */}
            <MotionView delay={70} duration={240} translateY={4}>
              <View style={s.sectionCard}>
                <Text style={s.sectionTitle}>
                  {t('vendors.amount', { defaultValue: 'Payment Amount' })}{' '}
                  <Text style={s.requiredAsterisk}>*</Text>
                </Text>

                <View style={s.amountInputWrapper}>
                  <Text style={s.currencyPrefix}>₹</Text>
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

                {/* Quick amount suggestion */}
                {dueAmount > 0 && purpose === 'AUTO' && (
                  <PressableMotion
                    scaleOnPress={0.96}
                    style={s.quickFillBtn}
                    onPress={() => setAmount(String(dueAmount))}
                  >
                    <Text style={s.quickFillBtnText}>
                      ⚡ Pay Full Due: {formatCurrencyINR(dueAmount, locale)}
                    </Text>
                  </PressableMotion>
                )}
              </View>
            </MotionView>

            {/* Section 3: Payment Method */}
            <MotionView delay={90} duration={240} translateY={4}>
              <View style={s.sectionCard}>
                <Text style={s.sectionTitle}>Payment Method</Text>
                <View style={s.paymentMethodGrid}>
                  {PAYMENT_METHODS.map((pm) => {
                    const isSelected = method === pm.id;
                    return (
                      <PressableMotion
                        key={pm.id}
                        scaleOnPress={0.96}
                        style={[
                          s.methodCard,
                          isSelected && s.methodCardSelected,
                        ]}
                        onPress={() => setMethod(pm.id)}
                      >
                        <Text style={s.methodEmoji}>{pm.icon}</Text>
                        <Text
                          style={[
                            s.methodLabel,
                            isSelected && s.methodLabelSelected,
                          ]}
                        >
                          {pm.label}
                        </Text>
                      </PressableMotion>
                    );
                  })}
                </View>
              </View>
            </MotionView>

            {/* Section 4: Cashier & Notes */}
            <MotionView delay={110} duration={240} translateY={4}>
              <View style={s.sectionCard}>
                <Text style={s.sectionTitle}>
                  {t('vendors.cashierOptional', { defaultValue: 'Cashier & Notes (Optional)' })}
                </Text>

                {cashiers.data.length > 0 && (
                  <View style={s.inputGroup}>
                    <OptionChips
                      label="Handling Cashier"
                      options={cashierOpts}
                      value={cashier || NO_CASHIER}
                      onChange={(v) => setCashier(v === NO_CASHIER ? '' : v)}
                    />
                  </View>
                )}

                <View style={s.inputGroup}>
                  <Text style={s.inputLabel}>
                    {t('production.notes', { defaultValue: 'Notes & Transaction Reference' })}
                  </Text>
                  <TextInput
                    style={[s.textInput, s.multilineInput]}
                    placeholder="Bank reference, cheque no., or internal voucher note…"
                    placeholderTextColor="#94A3B8"
                    value={notes}
                    onChangeText={setNotes}
                    multiline
                    numberOfLines={2}
                  />
                </View>
              </View>
            </MotionView>

            {/* Submit Action */}
            <MotionView delay={130} duration={240} translateY={4}>
              <PressableMotion
                scaleOnPress={0.98}
                style={[s.submitBtn, busy && s.submitBtnDisabled]}
                onPress={() => void submit()}
                disabled={busy}
              >
                {busy ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={s.submitBtnText}>
                    {t('vendors.savePayment', { defaultValue: 'Record Payment' })}
                  </Text>
                )}
              </PressableMotion>
            </MotionView>

            <View style={s.bottomSpacer} />
          </ScrollView>
        </KeyboardAvoidingView>
      </Screen>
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
    paddingHorizontal: 0,
    paddingTop: 0,
    paddingBottom: 0,
    backgroundColor: '#F8FAFC',
    flex: 1,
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
    paddingTop: 12,
    paddingBottom: 40,
  },
  msgBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    marginBottom: 12,
    gap: 8,
  },
  msgBannerError: {
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  msgBannerSuccess: {
    backgroundColor: '#E8F8F0',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  msgText: {
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  msgTextError: {
    color: '#991B1B',
  },
  msgTextSuccess: {
    color: '#065F46',
  },
  contextCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    marginBottom: 12,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  contextTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: 0.2,
    marginBottom: 10,
  },
  contextGrid: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  contextItem: {
    flex: 1,
  },
  contextIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 2,
  },
  contextLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: 0.3,
  },
  contextValue: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  contextDivider: {
    width: 1,
    height: 32,
    backgroundColor: '#E2E8F0',
    marginHorizontal: 12,
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 8,
    letterSpacing: -0.1,
  },
  requiredAsterisk: {
    color: '#DC2626',
    fontWeight: '700',
  },
  helpBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 10,
    marginTop: 10,
  },
  helpText: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 17,
  },
  amountInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingHorizontal: 14,
    height: 54,
  },
  currencyPrefix: {
    fontSize: 22,
    fontWeight: '800',
    color: '#64748B',
    marginRight: 6,
  },
  amountInput: {
    flex: 1,
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
  },
  quickFillBtn: {
    marginTop: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#EFF6FF',
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  quickFillBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#2563EB',
  },
  paymentMethodGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  methodCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    paddingVertical: 12,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  methodCardSelected: {
    borderColor: '#1E6E4E',
    backgroundColor: '#ECFDF5',
  },
  methodEmoji: {
    fontSize: 18,
  },
  methodLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  methodLabelSelected: {
    color: '#1E6E4E',
    fontWeight: '700',
  },
  inputGroup: {
    marginTop: 10,
  },
  inputLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 6,
  },
  textInput: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 14,
    height: 46,
    fontSize: 14,
    color: '#0F172A',
  },
  multilineInput: {
    height: 64,
    paddingTop: 8,
    textAlignVertical: 'top',
  },
  submitBtn: {
    backgroundColor: '#1E6E4E',
    height: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    shadowColor: '#1E6E4E',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
  },
  submitBtnDisabled: {
    opacity: 0.65,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  bottomSpacer: {
    height: 32,
  },
});
