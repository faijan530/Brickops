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
import {
  Banknote,
  Check,
  FileCheck2,
  FileText,
  IndianRupee,
  Info,
  Landmark,
  QrCode,
  Receipt,
  ShieldAlert,
  UserCheck,
  Wallet,
  Zap,
} from 'lucide-react-native';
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
  IconShieldAlert,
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

interface PaymentMethodItem {
  id: PaymentMethod;
  label: string;
  icon: React.ComponentType<{ size: number; color: string; strokeWidth?: number }>;
}

const PAYMENT_METHODS: PaymentMethodItem[] = [
  { id: 'CASH', label: 'Cash', icon: Banknote },
  { id: 'UPI', label: 'UPI / QR', icon: QrCode },
  { id: 'BANK_TRANSFER', label: 'Bank Transfer', icon: Landmark },
  { id: 'CHEQUE', label: 'Cheque', icon: FileCheck2 },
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
  const [selectedCashierId, setSelectedCashierId] = useState<string>('');
  const [notes, setNotes] = useState('');
  const [msg, setMsg] = useState<{ text: string; type: 'error' | 'success' } | null>(null);
  const [busy, setBusy] = useState(false);

  const dueAmount = Number(sm.data?.currentOutstanding ?? 0);
  const advanceAmount = Number(sm.data?.availableAdvance ?? 0);

  // Active Cashiers (Mandatory, no "No Cashier" option)
  const activeCashiers = useMemo(
    () => cashiers.data.filter((x) => x.isActive),
    [cashiers.data]
  );

  const cashierOpts = useMemo(
    () => activeCashiers.map((x) => ({ id: x.id, label: x.user.fullName })),
    [activeCashiers]
  );

  const effectiveCashierId = selectedCashierId || activeCashiers[0]?.id || '';

  const parsedAmount = Number(amount) || 0;
  const isFormValid =
    Boolean(id) &&
    isValidAmount(parsedAmount) &&
    Boolean(effectiveCashierId);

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
          defaultValue: 'Please select a handling cashier. Cashier is required.',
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

  return (
    <View style={s.outerContainer}>
      <Screen scroll={false} style={s.screenSafeArea} contentStyle={s.screenContent}>
        {/* 1. Header */}
        <BrickScreenHeader
          title={purpose === 'ADVANCE' ? t('vendors.payAdvance', { defaultValue: 'Vendor Advance' }) : t('vendors.payVendor', { defaultValue: 'Vendor payment' })}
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

            {/* Current Balance Status Card */}
            <MotionView delay={30} duration={240} translateY={4}>
              <View style={s.contextCard}>
                <Text style={s.contextTitle}>Current Balance Status</Text>
                <View style={s.contextGrid}>
                  {/* Payable */}
                  <View style={s.contextItem}>
                    <View style={s.contextIconRow}>
                      <View style={s.payableIconTile}>
                        <IndianRupee size={12} color="#DC2626" strokeWidth={2.5} />
                      </View>
                      <Text style={s.contextLabel}>
                        {t('vendors.payable', { defaultValue: 'Payable' }).toUpperCase()}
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

                  {/* Advance */}
                  <View style={s.contextItem}>
                    <View style={s.contextIconRow}>
                      <View style={s.advanceIconTile}>
                        <Wallet size={12} color="#0D8A58" strokeWidth={2.5} />
                      </View>
                      <Text style={s.contextLabel}>
                        {t('vendors.advance', { defaultValue: 'Advance' }).toUpperCase()}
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

            {/* SECTION 1: Payment Purpose (Dual Selection Cards) */}
            <MotionView delay={50} duration={240} translateY={4}>
              <View style={s.sectionCard}>
                <Text style={s.sectionTitle}>
                  {t('vendors.paymentPurpose', { defaultValue: 'Payment purpose' })}
                </Text>
                <Text style={s.sectionSubtitle}>
                  Choose allocation against pending payables or advance deposit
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
                      <View style={[s.purposeIconBadge, purpose === 'AUTO' && s.purposeIconBadgeSelected]}>
                        <Receipt
                          size={16}
                          color={purpose === 'AUTO' ? '#0D8A58' : '#64748B'}
                          strokeWidth={2.2}
                        />
                      </View>
                      {purpose === 'AUTO' && (
                        <View style={s.purposeSelectedCheck}>
                          <Check size={10} color="#FFFFFF" strokeWidth={3} />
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
                      <View style={[s.purposeIconBadge, purpose === 'ADVANCE' && s.purposeIconBadgeSelected]}>
                        <Wallet
                          size={16}
                          color={purpose === 'ADVANCE' ? '#0D8A58' : '#64748B'}
                          strokeWidth={2.2}
                        />
                      </View>
                      {purpose === 'ADVANCE' && (
                        <View style={s.purposeSelectedCheck}>
                          <Check size={10} color="#FFFFFF" strokeWidth={3} />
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

                {/* Helpful Explanation */}
                <View style={s.helpBox}>
                  <Info size={14} color="#0D8A58" style={{ marginTop: 1 }} />
                  <Text style={s.helpText}>
                    {purpose === 'AUTO'
                      ? t('vendors.autoHelp', {
                          defaultValue:
                            'BrickOps applies this amount to vendor payable first. Any excess becomes vendor advance.',
                        })
                      : t('vendors.advanceHelp', {
                          defaultValue:
                            'This payment is recorded directly as vendor advance / deposit and does not automatically reduce current payable.',
                        })}
                  </Text>
                </View>
              </View>
            </MotionView>

            {/* SECTION 2: Amount Entry */}
            <MotionView delay={70} duration={240} translateY={4}>
              <View style={s.sectionCard}>
                <Text style={s.sectionTitle}>
                  {t('vendors.amount', { defaultValue: 'Amount' })}{' '}
                  <Text style={s.requiredAsterisk}>*</Text>
                </Text>
                <Text style={s.sectionSubtitle}>
                  Enter the supplier payout value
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

                {/* Quick amount suggestion: Pay Full Due */}
                {dueAmount > 0 && purpose === 'AUTO' && (
                  <PressableMotion
                    scaleOnPress={0.96}
                    style={s.quickFillBtn}
                    onPress={() => setAmount(String(dueAmount))}
                  >
                    <Zap size={13} color="#2563EB" strokeWidth={2.4} />
                    <Text style={s.quickFillBtnText}>
                      Pay Full Due: {formatCurrencyINR(dueAmount, locale)}
                    </Text>
                  </PressableMotion>
                )}
              </View>
            </MotionView>

            {/* SECTION 3: Payment Method */}
            <MotionView delay={90} duration={240} translateY={4}>
              <View style={s.sectionCard}>
                <Text style={s.sectionTitle}>Payment Method</Text>
                <Text style={s.sectionSubtitle}>
                  Select payout mode for transaction voucher
                </Text>

                <View style={s.paymentMethodGrid}>
                  {PAYMENT_METHODS.map((pm) => {
                    const isSelected = method === pm.id;
                    const IconComponent = pm.icon;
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
                        <View
                          style={[
                            s.methodIconTile,
                            isSelected && s.methodIconTileSelected,
                          ]}
                        >
                          <IconComponent
                            size={17}
                            color={isSelected ? '#0D8A58' : '#64748B'}
                            strokeWidth={2}
                          />
                        </View>
                        <Text
                          style={[
                            s.methodLabel,
                            isSelected && s.methodLabelSelected,
                          ]}
                        >
                          {pm.label}
                        </Text>
                        {isSelected ? (
                          <View style={s.methodCheckBadge}>
                            <Check size={10} color="#FFFFFF" strokeWidth={3} />
                          </View>
                        ) : null}
                      </PressableMotion>
                    );
                  })}
                </View>
              </View>
            </MotionView>

            {/* SECTION 4: Handling Cashier (Mandatory) & Notes */}
            <MotionView delay={110} duration={240} translateY={4}>
              <View style={s.sectionCard}>
                <View style={s.sectionHeaderWithIcon}>
                  <UserCheck size={16} color="#0D8A58" strokeWidth={2.2} />
                  <Text style={s.sectionTitle}>
                    Handling Cashier <Text style={s.requiredAsterisk}>*</Text>
                  </Text>
                </View>
                <Text style={s.sectionSubtitle}>
                  Assign the accountable cashier responsible for this supplier disbursement
                </Text>

                {cashierOpts.length > 0 ? (
                  <View style={s.cashierOptionGroup}>
                    <OptionChips
                      label=""
                      options={cashierOpts}
                      value={effectiveCashierId}
                      onChange={(v) => setSelectedCashierId(v)}
                    />
                  </View>
                ) : (
                  <View style={s.noCashierWarningBox}>
                    <ShieldAlert size={16} color="#EA580C" />
                    <Text style={s.noCashierWarningText}>
                      No active cashier found for this plant. Please configure a cashier master.
                    </Text>
                  </View>
                )}

                {/* Notes Input */}
                <View style={s.notesInputGroup}>
                  <View style={s.notesHeaderRow}>
                    <FileText size={14} color="#64748B" />
                    <Text style={s.inputLabel}>
                      {t('production.notes', { defaultValue: 'Notes (Optional)' })}
                    </Text>
                  </View>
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
                style={[
                  s.submitBtn,
                  (!isFormValid || busy) && s.submitBtnDisabled,
                ]}
                onPress={() => void submit()}
                disabled={!isFormValid || busy}
              >
                {busy ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={s.submitBtnText}>
                    {t('vendors.savePayment', { defaultValue: 'Save vendor payment' })}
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

  // Context Balance Card
  contextCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: 16,
    marginBottom: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },
  contextTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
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
    gap: 6,
    marginBottom: 3,
  },
  payableIconTile: {
    width: 20,
    height: 20,
    borderRadius: 6,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  advanceIconTile: {
    width: 20,
    height: 20,
    borderRadius: 6,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  contextLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: 0.3,
  },
  contextValue: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  contextDivider: {
    width: 1,
    height: 36,
    backgroundColor: '#F1F5F9',
    marginHorizontal: 12,
  },

  // Section Cards
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: 16,
    marginBottom: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },
  sectionHeaderWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  sectionTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  sectionSubtitle: {
    fontSize: 11.5,
    color: '#64748B',
    marginBottom: 10,
    marginTop: 1,
  },
  requiredAsterisk: {
    color: '#DC2626',
    fontWeight: '700',
  },

  // Purpose Selector Dual Cards
  purposeCardsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
  },
  purposeCard: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: 12,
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
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  purposeIconBadgeSelected: {
    backgroundColor: '#DCFCE7',
  },
  purposeSelectedCheck: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#0D8A58',
    alignItems: 'center',
    justifyContent: 'center',
  },
  purposeCardTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 3,
  },
  purposeCardTitleSelected: {
    color: '#0D8A58',
    fontWeight: '800',
  },
  purposeCardDesc: {
    fontSize: 11,
    color: '#64748B',
    lineHeight: 15,
  },
  helpBox: {
    backgroundColor: '#F0FDF4',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    padding: 10,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  helpText: {
    fontSize: 11.5,
    color: '#065F46',
    lineHeight: 16,
    flex: 1,
  },

  // Amount
  amountInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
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
    marginTop: 10,
    paddingVertical: 7,
    paddingHorizontal: 12,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 8,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  quickFillBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2563EB',
  },

  // Payment Method Grid
  paymentMethodGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  methodCard: {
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
  methodCardSelected: {
    borderColor: '#0D8A58',
    backgroundColor: '#F0FDF4',
  },
  methodIconTile: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  methodIconTileSelected: {
    backgroundColor: '#DCFCE7',
  },
  methodLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#475569',
  },
  methodLabelSelected: {
    color: '#0D8A58',
    fontWeight: '700',
  },
  methodCheckBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 15,
    height: 15,
    borderRadius: 7.5,
    backgroundColor: '#0D8A58',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Cashier & Notes
  cashierOptionGroup: {
    marginBottom: 12,
  },
  noCashierWarningBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FFEDD5',
    padding: 10,
    borderRadius: 10,
    marginBottom: 12,
  },
  noCashierWarningText: {
    fontSize: 12,
    color: '#C2410C',
    fontWeight: '600',
    flex: 1,
  },
  notesInputGroup: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  notesHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 6,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  textInput: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingHorizontal: 12,
    height: 46,
    fontSize: 13.5,
    color: '#0F172A',
  },
  multilineInput: {
    height: 64,
    paddingTop: 8,
    textAlignVertical: 'top',
  },

  // Submit CTA
  submitBtn: {
    backgroundColor: '#0D8A58',
    height: 52,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0D8A58',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  submitBtnDisabled: {
    opacity: 0.5,
    backgroundColor: '#94A3B8',
    shadowOpacity: 0,
    elevation: 0,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  bottomSpacer: {
    height: 32,
  },
});
