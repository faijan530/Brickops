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
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { MotionView, PressableMotion } from '@/design-system/motion';
import {
  IconCheck,
  IconHandRupeePayment,
  IconPeopleCustomersOutline,
  IconShieldAlert,
  SalesHeaderIllustration,
} from '@/design-system/components/BrickIcons';
import {
  Banknote,
  Building2,
  FileCheck2,
  QrCode,
  Receipt,
  Wallet,
} from 'lucide-react-native';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { useAppStore } from '@/core/state/app-store';
import { useDurableOptions } from '@/core/storage/use-durable-options';
import { enqueueOutbox } from '@/core/sync/outbox';
import { formatCurrencyINR, type SupportedLocale } from '@/core/i18n';
import {
  customersApi,
  type CashierOption,
  type CustomerSummary,
  type PaymentMethod,
  type PaymentPurpose,
} from './api';
import { isValidCustomerPayment } from './model';

const NO_CASHIER = '__NONE__';

const PAYMENT_METHODS: {
  id: PaymentMethod;
  label: string;
  IconComponent: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
}[] = [
  { id: 'CASH', label: 'Cash', IconComponent: Banknote },
  { id: 'UPI', label: 'UPI / QR', IconComponent: QrCode },
  { id: 'BANK_TRANSFER', label: 'Bank Transfer', IconComponent: Building2 },
  { id: 'CHEQUE', label: 'Cheque', IconComponent: FileCheck2 },
];

export function CustomerPaymentScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const user = useAuthAccessStore((s) => s.user);
  const mode = useAuthAccessStore((s) => s.mode);
  const plant = useAppStore((s) => s.activePlantId);
  const locale = (useAppStore((s) => s.locale) ?? 'en-IN') as SupportedLocale;
  const qc = useQueryClient();

  const sm = useDurableOptions<CustomerSummary | null>({
    namespace: `customers:summary:${id ?? 'none'}`,
    queryKey: ['customers', 'summary', id],
    queryFn: () => customersApi.summary(id!),
    empty: null,
    enabled: Boolean(id),
  });

  const cashiers = useDurableOptions<CashierOption[]>({
    namespace: 'customers:cashiers',
    queryKey: ['customers', 'cashiers', plant],
    queryFn: () => customersApi.cashiers(plant ?? undefined),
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
    if (!user || !id || !isValidCustomerPayment(Number(amount))) {
      setMsg({
        text: t('customers.paymentValidation', {
          defaultValue: 'Enter an amount greater than zero.',
        }),
        type: 'error',
      });
      return;
    }
    if (mode !== 'OPERATIONAL' && mode !== 'OFFLINE_LAST_VERIFIED') {
      setMsg({
        text: t('customers.onlineRequired', {
          defaultValue: 'Connect to the internet to change customer master data.',
        }),
        type: 'error',
      });
      return;
    }

    const key = Crypto.randomUUID();
    const payload = {
      customerId: id,
      amount: Number(amount),
      paymentMethod: method,
      paymentDate: new Date().toISOString(),
      idempotencyKey: key,
      purpose,
      ...(cashier ? { cashierId: cashier } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    };

    setBusy(true);
    setMsg(null);

    try {
      if (mode === 'OFFLINE_LAST_VERIFIED') {
        await enqueueOutbox({
          clientMutationId: key,
          operation: 'CUSTOMER_PAYMENT_CREATE',
          tenantId: user.tenantId,
          userId: user.id,
          plantId: plant,
          payload,
          aggregateKey: `customer:${id}`,
        });
        setMsg({
          text: t('sync.savedOnPhone', { defaultValue: 'Saved locally on phone. Will sync automatically.' }),
          type: 'success',
        });
        setTimeout(() => router.back(), 500);
      } else {
        await customersApi.pay(payload);
        await Promise.allSettled([
          qc.invalidateQueries({ queryKey: ['customers'] }),
          qc.invalidateQueries({ queryKey: ['dashboard'] }),
          qc.invalidateQueries({ queryKey: ['reports'] }),
        ]);
        setMsg({
          text: t('sync.savedToBrickOps', { defaultValue: 'Receipt saved successfully.' }),
          type: 'success',
        });
        setTimeout(() => router.back(), 350);
      }
      setAmount('');
      setNotes('');
    } catch {
      setMsg({
        text: t('customers.paymentFailed', { defaultValue: 'Receipt could not be saved. Please try again.' }),
        type: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const cashierOptions = [
    { id: NO_CASHIER, label: t('customers.noCashier', { defaultValue: 'No cashier' }) },
    ...cashiers.data
      .filter((x) => x.isActive)
      .map((x) => ({ id: x.id, label: x.user.fullName })),
  ];

  return (
    <View style={s.outerContainer}>
      <Screen scroll={false} style={s.screenSafeArea} contentStyle={s.screenContent}>
        {/* 1. Header */}
        <BrickScreenHeader
          title={purpose === 'ADVANCE' ? 'Receive Advance' : 'Receive Payment'}
          subtitle="Record customer collection against dues or advance"
          illustration={<SalesHeaderIllustration width={120} height={96} />}
          showBack={true}
          onBack={() => router.back()}
          delay={0}
        />

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1 }}
        >
          <ScrollView
            style={s.scrollView}
            contentContainerStyle={s.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* 2. Customer Balance Snapshot Card */}
            <MotionView delay={30} duration={240} translateY={4}>
              <View style={s.customerSnapshotCard}>
                <View style={s.snapshotHeaderRow}>
                  <View style={s.customerIconCircle}>
                    <IconPeopleCustomersOutline size={18} color="#0D8A58" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.snapshotCustomerName} numberOfLines={1}>
                      Customer Ledger Snapshot
                    </Text>
                    <Text style={s.snapshotSub}>Active balance overview</Text>
                  </View>
                </View>

                <View style={s.snapshotBalancesRow}>
                  <View style={s.snapshotCol}>
                    <Text style={s.snapshotLabel}>
                      {t('customers.outstanding', { defaultValue: 'CURRENT OUTSTANDING' })}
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
                      {t('customers.advance', { defaultValue: 'AVAILABLE ADVANCE' })}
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
              </View>
            </MotionView>

            {/* 3. Receipt Purpose Selector */}
            <MotionView delay={50} duration={240} translateY={4}>
              <View style={s.sectionBlock}>
                <Text style={s.sectionTitle}>
                  {t('customers.receiptType', { defaultValue: 'RECEIPT PURPOSE' })}
                </Text>
                <View style={s.purposeCardsRow}>
                  <PressableMotion
                    scaleOnPress={0.97}
                    style={[
                      s.purposeCard,
                      purpose === 'AUTO' && s.purposeCardSelected,
                    ]}
                    onPress={() => setPurpose('AUTO')}
                  >
                    <View style={s.purposeCardTop}>
                      <View style={[s.purposeIconBadge, purpose === 'AUTO' && s.purposeIconBadgeSelected]}>
                        <Receipt
                          size={17}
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
                      Against Dues
                    </Text>
                    <Text style={s.purposeCardDesc}>
                      Settles oldest invoices first; excess becomes advance
                    </Text>
                  </PressableMotion>

                  <PressableMotion
                    scaleOnPress={0.97}
                    style={[
                      s.purposeCard,
                      purpose === 'ADVANCE' && s.purposeCardSelected,
                    ]}
                    onPress={() => setPurpose('ADVANCE')}
                  >
                    <View style={s.purposeCardTop}>
                      <View style={[s.purposeIconBadge, purpose === 'ADVANCE' && s.purposeIconBadgeSelected]}>
                        <Wallet
                          size={17}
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
                      Direct Advance
                    </Text>
                    <Text style={s.purposeCardDesc}>
                      Kept as customer advance; does not touch dues
                    </Text>
                  </PressableMotion>
                </View>
              </View>
            </MotionView>

            {/* 4. Hero Amount Input */}
            <MotionView delay={70} duration={240} translateY={4}>
              <View style={s.amountSectionCard}>
                <Text style={s.sectionTitle}>
                  {t('customers.amount', { defaultValue: 'COLLECTION AMOUNT' })}
                </Text>
                <View style={s.amountInputRow}>
                  <Text style={s.rupeeSymbol}>₹</Text>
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

                {/* Quick Fill Amount Helpers */}
                <View style={s.quickAmountsRow}>
                  {dueAmount > 0 && (
                    <PressableMotion
                      scaleOnPress={0.96}
                      style={s.fullDueChip}
                      onPress={() => setAmount(String(dueAmount))}
                    >
                      <Text style={s.fullDueChipText}>
                        Full Due ({formatCurrencyINR(dueAmount, locale)})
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
                      <Text style={s.quickAmountChipText}>+₹{formatCurrencyINR(val, locale).replace('₹', '')}</Text>
                    </PressableMotion>
                  ))}
                  {amount.length > 0 && (
                    <PressableMotion
                      scaleOnPress={0.96}
                      style={s.clearAmountChip}
                      onPress={() => setAmount('')}
                    >
                      <Text style={s.clearAmountChipText}>Clear</Text>
                    </PressableMotion>
                  )}
                </View>
              </View>
            </MotionView>

            {/* 5. Payment Method Visual Selector */}
            <MotionView delay={90} duration={240} translateY={4}>
              <View style={s.sectionBlock}>
                <Text style={s.sectionTitle}>PAYMENT METHOD</Text>
                <View style={s.methodsGrid}>
                  {PAYMENT_METHODS.map((m) => {
                    const isSelected = method === m.id;
                    const IconComp = m.IconComponent;
                    return (
                      <PressableMotion
                        key={m.id}
                        scaleOnPress={0.96}
                        style={[s.methodChip, isSelected && s.methodChipSelected]}
                        onPress={() => setMethod(m.id)}
                      >
                        <View style={[s.methodIconBadge, isSelected && s.methodIconBadgeSelected]}>
                          <IconComp
                            size={16}
                            color={isSelected ? '#0D8A58' : '#64748B'}
                            strokeWidth={2.2}
                          />
                        </View>
                        <Text
                          style={[
                            s.methodChipText,
                            isSelected && s.methodChipTextSelected,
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

            {/* 6. Cashier Drawer (Optional) */}
            {cashierOptions.length > 1 && (
              <MotionView delay={110} duration={240} translateY={4}>
                <View style={s.sectionBlock}>
                  <Text style={s.sectionTitle}>
                    {t('customers.cashierOptional', { defaultValue: 'ASSIGNED CASHIER (OPTIONAL)' })}
                  </Text>
                  <View style={s.cashiersRow}>
                    {cashierOptions.map((c) => {
                      const isSelected = (cashier || NO_CASHIER) === c.id;
                      return (
                        <PressableMotion
                          key={c.id}
                          scaleOnPress={0.96}
                          style={[
                            s.cashierChip,
                            isSelected && s.cashierChipSelected,
                          ]}
                          onPress={() => setCashier(c.id === NO_CASHIER ? '' : c.id)}
                        >
                          <Text
                            style={[
                              s.cashierChipText,
                              isSelected && s.cashierChipTextSelected,
                            ]}
                          >
                            {c.label}
                          </Text>
                        </PressableMotion>
                      );
                    })}
                  </View>
                </View>
              </MotionView>
            )}

            {/* 7. Notes / Remarks Input */}
            <MotionView delay={130} duration={240} translateY={4}>
              <View style={s.sectionBlock}>
                <Text style={s.sectionTitle}>
                  {t('production.notes', { defaultValue: 'TRANSACTION NOTES & REFERENCE' })}
                </Text>
                <View style={s.notesContainer}>
                  <TextInput
                    style={s.notesInput}
                    placeholder="Enter cheque number, UPI ref, or remarks…"
                    placeholderTextColor="#94A3B8"
                    value={notes}
                    onChangeText={setNotes}
                    multiline
                    numberOfLines={3}
                  />
                </View>
              </View>
            </MotionView>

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

            {/* 8. Action Button */}
            <View style={s.actionFooter}>
              <PressableMotion
                scaleOnPress={0.97}
                style={[s.saveButton, busy && s.saveButtonDisabled]}
                onPress={() => void submit()}
                disabled={busy}
              >
                {busy ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <IconHandRupeePayment size={20} color="#FFFFFF" />
                    <Text style={s.saveButtonText}>
                      {t('customers.saveReceipt', { defaultValue: 'Save Receipt' })}
                    </Text>
                  </>
                )}
              </PressableMotion>
            </View>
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
    padding: 0,
    backgroundColor: '#F8FAFC',
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 40,
    maxWidth: 620,
    width: '100%',
    alignSelf: 'center',
    gap: 14,
  },

  /* Customer Snapshot Card */
  customerSnapshotCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.07)',
    padding: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.035,
    shadowRadius: 12,
    elevation: 2,
    gap: 12,
  },
  snapshotHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  customerIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#E8F8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  snapshotCustomerName: {
    color: '#07152F',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  snapshotSub: {
    color: '#64748B',
    fontSize: 11.5,
    marginTop: 1,
  },
  snapshotBalancesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    paddingVertical: 10,
    paddingHorizontal: 14,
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
    height: 32,
    backgroundColor: '#E2E8F0',
    marginHorizontal: 10,
  },

  /* Section Blocks */
  sectionBlock: {
    gap: 8,
  },
  sectionTitle: {
    color: '#334155',
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    paddingHorizontal: 2,
  },

  /* Purpose Cards */
  purposeCardsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  purposeCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: 14,
    minHeight: 120,
    justifyContent: 'space-between',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.025,
    shadowRadius: 6,
    elevation: 1,
  },
  purposeCardSelected: {
    borderColor: '#0D8A58',
    backgroundColor: '#F0FDF4',
  },
  purposeCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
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
  purposeCardIcon: {
    fontSize: 18,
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
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 4,
  },
  purposeCardTitleSelected: {
    color: '#0D8A58',
  },
  purposeCardDesc: {
    color: '#64748B',
    fontSize: 11,
    lineHeight: 15,
  },

  /* Amount Section */
  amountSectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.07)',
    padding: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.035,
    shadowRadius: 12,
    elevation: 2,
    gap: 10,
  },
  amountInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#0D8A58',
    paddingHorizontal: 16,
    height: 56,
  },
  rupeeSymbol: {
    fontSize: 26,
    fontWeight: '900',
    color: '#0D8A58',
    marginRight: 6,
  },
  amountInput: {
    flex: 1,
    fontSize: 26,
    fontWeight: '900',
    color: '#07152F',
    letterSpacing: -0.5,
  },
  quickAmountsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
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
  clearAmountChip: {
    backgroundColor: '#FEE2E2',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FECACA',
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  clearAmountChipText: {
    color: '#DC2626',
    fontSize: 11.5,
    fontWeight: '700',
  },

  /* Methods Grid */
  methodsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  methodChip: {
    flex: 1,
    minWidth: '46%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    paddingVertical: 10,
    paddingHorizontal: 12,
    minHeight: 46,
    gap: 8,
  },
  methodChipSelected: {
    borderColor: '#0D8A58',
    backgroundColor: '#F0FDF4',
  },
  methodIconBadge: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  methodIconBadgeSelected: {
    backgroundColor: '#DCFCE7',
    borderColor: '#A7F3D0',
  },
  methodChipText: {
    color: '#475569',
    fontSize: 13,
    fontWeight: '700',
  },
  methodChipTextSelected: {
    color: '#0D8A58',
    fontWeight: '800',
  },

  /* Cashier Chips */
  cashiersRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  cashierChip: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 7,
    paddingHorizontal: 12,
  },
  cashierChipSelected: {
    backgroundColor: '#0D8A58',
    borderColor: '#0D8A58',
  },
  cashierChipText: {
    color: '#475569',
    fontSize: 12,
    fontWeight: '600',
  },
  cashierChipTextSelected: {
    color: '#FFFFFF',
    fontWeight: '700',
  },

  /* Notes */
  notesContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
  },
  notesInput: {
    fontSize: 13.5,
    color: '#07152F',
    minHeight: 56,
    textAlignVertical: 'top',
  },

  /* Messages */
  msgBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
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
  msgBannerText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
  },
  msgTextError: {
    color: '#B91C1C',
  },
  msgTextSuccess: {
    color: '#065F46',
  },

  /* Action Footer */
  actionFooter: {
    marginTop: 4,
    marginBottom: 24,
  },
  saveButton: {
    backgroundColor: '#0D8A58',
    borderRadius: 14,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#0D8A58',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 10,
    elevation: 3,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.1,
  },
});
