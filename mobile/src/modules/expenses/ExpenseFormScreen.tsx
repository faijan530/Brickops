import React, { useEffect, useState } from 'react';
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
import { router } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { useAppStore } from '@/core/state/app-store';
import {
  readReadCache,
  writeReadCache,
  type CachedRead,
} from '@/core/storage/read-cache';
import { enqueueOutbox } from '@/core/sync/outbox';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { OptionChips } from '@/design-system/components/OptionChips';
import { MotionView, PressableMotion } from '@/design-system/motion';
import {
  AccountsHeaderIllustration,
  IconCheck,
  IconShieldAlert,
} from '@/design-system/components/BrickIcons';
import {
  expensesApi,
  type CashierOption,
  type ExpenseSync,
  type PaymentMethod,
} from './api';
import {
  getCategoryVisual,
  PAYMENT_METHOD_OPTIONS,
} from './model';

const NONE = '__NONE__';
type Source = 'OTHER' | 'CASHIER';

const QUICK_AMOUNTS = [100, 500, 1000, 2000, 5000];

export function ExpenseFormScreen() {
  const { t } = useTranslation();
  const user = useAuthAccessStore((s) => s.user);
  const mode = useAuthAccessStore((s) => s.mode);
  const p = useAppStore((s) => s.activePlantId);
  const qc = useQueryClient();

  const syncKey = `expense:sync:${user?.tenantId ?? 'none'}:${user?.id ?? 'none'}:${p ?? 'all'}`;
  const cashierKey = `expense:cashiers:${user?.tenantId ?? 'none'}:${user?.id ?? 'none'}:${p ?? 'all'}`;

  const sync = useQuery({
    queryKey: ['expenses', 'sync', p],
    queryFn: () => expensesApi.sync(p ?? undefined),
    enabled: mode === 'OPERATIONAL',
  });

  const cashiers = useQuery({
    queryKey: ['expenses', 'cashiers', p],
    queryFn: () => expensesApi.cashiers(p ?? undefined),
    enabled: mode === 'OPERATIONAL',
  });

  const [cachedSync, setCachedSync] = useState<CachedRead<ExpenseSync> | null>(null);
  const [cachedCashiers, setCachedCashiers] = useState<CachedRead<CashierOption[]> | null>(null);

  useEffect(() => {
    if (user) {
      void readReadCache<ExpenseSync>(syncKey, user.tenantId, user.id).then(setCachedSync);
      void readReadCache<CashierOption[]>(cashierKey, user.tenantId, user.id).then(setCachedCashiers);
    }
  }, [user, syncKey, cashierKey]);

  useEffect(() => {
    if (sync.data && user) {
      void writeReadCache({
        key: syncKey,
        tenantId: user.tenantId,
        userId: user.id,
        plantId: p,
        data: sync.data,
      }).then(() =>
        setCachedSync({ data: sync.data!, updatedAt: new Date().toISOString() })
      );
    }
  }, [sync.data, user, syncKey, p]);

  useEffect(() => {
    if (cashiers.data && user) {
      void writeReadCache({
        key: cashierKey,
        tenantId: user.tenantId,
        userId: user.id,
        plantId: p,
        data: cashiers.data,
      }).then(() =>
        setCachedCashiers({ data: cashiers.data!, updatedAt: new Date().toISOString() })
      );
    }
  }, [cashiers.data, user, cashierKey, p]);

  const categories = React.useMemo(
    () => sync.data?.categories ?? cachedSync?.data.categories ?? [],
    [sync.data, cachedSync]
  );
  const cashierRows = React.useMemo(
    () => cashiers.data ?? cachedCashiers?.data ?? [],
    [cashiers.data, cachedCashiers]
  );

  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const activeCategoryId = selectedCategoryId || (categories[0]?.id ?? '');

  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [source, setSource] = useState<Source>('OTHER');
  const [cashier, setCashier] = useState('');
  const [notes, setNotes] = useState('');
  const [msg, setMsg] = useState<{ text: string; type: 'error' | 'success' } | null>(null);
  const [busy, setBusy] = useState(false);

  const handleQuickAmount = (val: number) => {
    setAmount(String(val));
  };

  const save = async () => {
    if (!user || !p || !activeCategoryId || Number(amount) <= 0 || (source === 'CASHIER' && !cashier)) {
      setMsg({
        text: t('expenses.validation', {
          defaultValue: 'Choose category, enter a positive amount and select cashier when Cashier source is used.',
        }),
        type: 'error',
      });
      return;
    }

    const key = Crypto.randomUUID();
    const now = new Date().toISOString();
    const payload = {
      plantId: p,
      categoryId: activeCategoryId,
      amount: Number(amount),
      expenseDate: now,
      paymentMethod: method,
      paymentTimestamp: now,
      idempotencyKey: key,
      ...(source === 'CASHIER' ? { cashierId: cashier } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    };

    setBusy(true);
    setMsg(null);

    try {
      if (mode === 'OFFLINE_LAST_VERIFIED') {
        await enqueueOutbox({
          clientMutationId: key,
          operation: 'EXPENSE_CREATE',
          tenantId: user.tenantId,
          userId: user.id,
          plantId: p,
          payload,
          aggregateKey: `expense:${p}`,
        });
        setMsg({
          text: t('sync.savedOnPhone', { defaultValue: 'Expense saved offline. Will sync when online.' }),
          type: 'success',
        });
      } else {
        await expensesApi.create(payload);
        await Promise.allSettled([
          qc.invalidateQueries({ queryKey: ['expenses'] }),
          qc.invalidateQueries({ queryKey: ['reports'] }),
          qc.invalidateQueries({ queryKey: ['cashiers'] }),
        ]);
        setMsg({
          text: t('sync.savedToBrickOps', { defaultValue: 'Expense recorded successfully.' }),
          type: 'success',
        });
        setTimeout(() => router.back(), 350);
      }
      setAmount('');
      setNotes('');
    } catch {
      setMsg({
        text: t('expenses.saveFailed', { defaultValue: 'Expense could not be saved.' }),
        type: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={s.outerContainer}>
      <Screen scroll={false} style={s.screenSafeArea} contentStyle={s.screenContent}>
        {/* 1. Mint Header */}
        <BrickScreenHeader
          title={t('expenses.add', { defaultValue: 'Record Expense' })}
          subtitle="Log operational expenditure & cashier ledger"
          illustration={<AccountsHeaderIllustration width={120} height={96} />}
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

            {/* Section 1: Expense Category Selection */}
            <MotionView delay={30} duration={240} translateY={4}>
              <View style={s.sectionCard}>
                <Text style={s.sectionTitle}>
                  {t('expenses.category', { defaultValue: 'Expense Category' })}{' '}
                  <Text style={s.requiredAsterisk}>*</Text>
                </Text>
                <Text style={s.sectionSubtitle}>
                  Choose the classification for this operational voucher
                </Text>

                <View style={s.categoryGrid}>
                  {categories.map((c) => {
                    const isSelected = activeCategoryId === c.id;
                    const visual = getCategoryVisual(c.name);

                    return (
                      <PressableMotion
                        key={c.id}
                        scaleOnPress={0.96}
                        style={[
                          s.categoryCard,
                          isSelected && s.categoryCardSelected,
                        ]}
                        onPress={() => setSelectedCategoryId(c.id)}
                      >
                        <View
                          style={[
                            s.categoryCardIconBox,
                            { backgroundColor: isSelected ? '#D1FAE5' : visual.bgColor },
                          ]}
                        >
                          <Text style={s.categoryCardEmoji}>{visual.icon}</Text>
                        </View>
                        <Text
                          style={[
                            s.categoryCardText,
                            isSelected && s.categoryCardTextSelected,
                          ]}
                          numberOfLines={2}
                        >
                          {c.name}
                        </Text>
                        {isSelected && (
                          <View style={s.categorySelectedBadge}>
                            <IconCheck size={12} color="#FFFFFF" />
                          </View>
                        )}
                      </PressableMotion>
                    );
                  })}
                </View>
              </View>
            </MotionView>

            {/* Section 2: Amount Entry */}
            <MotionView delay={50} duration={240} translateY={4}>
              <View style={s.sectionCard}>
                <Text style={s.sectionTitle}>
                  {t('expenses.amount', { defaultValue: 'Expense Amount' })}{' '}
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

                {/* Quick Amount Presets */}
                <View style={s.quickAmountsRow}>
                  {QUICK_AMOUNTS.map((val) => (
                    <PressableMotion
                      key={val}
                      scaleOnPress={0.95}
                      style={[
                        s.quickAmountChip,
                        amount === String(val) && s.quickAmountChipActive,
                      ]}
                      onPress={() => handleQuickAmount(val)}
                    >
                      <Text
                        style={[
                          s.quickAmountChipText,
                          amount === String(val) && s.quickAmountChipTextActive,
                        ]}
                      >
                        ₹{val >= 1000 ? `${val / 1000}k` : val}
                      </Text>
                    </PressableMotion>
                  ))}
                </View>
              </View>
            </MotionView>

            {/* Section 3: Payment Source */}
            <MotionView delay={70} duration={240} translateY={4}>
              <View style={s.sectionCard}>
                <OptionChips
                  label={t('expenses.source', { defaultValue: 'Payment Source' })}
                  options={[
                    {
                      id: 'OTHER',
                      label: t('expenses.otherSource', { defaultValue: 'Direct / General Expense' }),
                    },
                    {
                      id: 'CASHIER',
                      label: t('cashier.title', { defaultValue: 'Cashier Account' }),
                    },
                  ]}
                  value={source}
                  onChange={(v) => {
                    setSource(v as Source);
                    if (v === 'OTHER') setCashier('');
                  }}
                />

                <View style={s.helpBox}>
                  <Text style={s.helpText}>
                    {source === 'OTHER'
                      ? 'Recorded as a direct business operational expense. No cashier balance is deducted.'
                      : 'Linked directly to a designated plant cashier. Will deduct the accountable cashier cash balance.'}
                  </Text>
                </View>

                {/* Handling Cashier Selection (when Cashier source is picked) */}
                {source === 'CASHIER' && (
                  <View style={s.cashierSelectorWrapper}>
                    <Text style={s.inputLabel}>
                      {t('expenses.selectCashier', { defaultValue: 'Select Handling Cashier' })}{' '}
                      <Text style={s.requiredAsterisk}>*</Text>
                    </Text>
                    <OptionChips
                      label=""
                      options={[
                        { id: NONE, label: t('expenses.selectCashier', { defaultValue: 'Choose Cashier…' }) },
                        ...cashierRows
                          .filter((x) => x.isActive)
                          .map((x) => ({ id: x.id, label: x.user.fullName })),
                      ]}
                      value={cashier || NONE}
                      onChange={(v) => setCashier(v === NONE ? '' : v)}
                    />
                  </View>
                )}
              </View>
            </MotionView>

            {/* Section 4: Payment Method */}
            <MotionView delay={90} duration={240} translateY={4}>
              <View style={s.sectionCard}>
                <Text style={s.sectionTitle}>
                  {t('inventory.paymentMethod', { defaultValue: 'Payment Method' })}
                </Text>
                <View style={s.paymentMethodGrid}>
                  {PAYMENT_METHOD_OPTIONS.map((pm) => {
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

            {/* Section 5: Notes & Remarks */}
            <MotionView delay={110} duration={240} translateY={4}>
              <View style={s.sectionCard}>
                <Text style={s.sectionTitle}>
                  {t('production.notes', { defaultValue: 'Notes & Remarks' })}
                </Text>
                <TextInput
                  style={[s.textInput, s.multilineInput]}
                  placeholder="Voucher number, bill details, or internal remark…"
                  placeholderTextColor="#94A3B8"
                  value={notes}
                  onChangeText={setNotes}
                  multiline
                  numberOfLines={3}
                />
              </View>
            </MotionView>

            {/* Submit Action */}
            <MotionView delay={130} duration={240} translateY={4}>
              <PressableMotion
                scaleOnPress={0.98}
                style={[s.submitBtn, busy && s.submitBtnDisabled]}
                onPress={() => void save()}
                disabled={busy}
              >
                {busy ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={s.submitBtnText}>
                    {t('common.save', { defaultValue: 'Save Expense Voucher' })}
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
    marginBottom: 4,
    letterSpacing: -0.1,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginBottom: 10,
  },
  requiredAsterisk: {
    color: '#DC2626',
    fontWeight: '700',
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  categoryCard: {
    position: 'relative',
    width: '48%',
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
  categoryCardSelected: {
    borderColor: '#1E6E4E',
    backgroundColor: '#ECFDF5',
  },
  categoryCardIconBox: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryCardEmoji: {
    fontSize: 16,
  },
  categoryCardText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: '#334155',
  },
  categoryCardTextSelected: {
    color: '#1E6E4E',
    fontWeight: '700',
  },
  categorySelectedBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#1E6E4E',
    alignItems: 'center',
    justifyContent: 'center',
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
  quickAmountsRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 10,
  },
  quickAmountChip: {
    flex: 1,
    paddingVertical: 7,
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickAmountChipActive: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#93C5FD',
  },
  quickAmountChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  quickAmountChipTextActive: {
    color: '#2563EB',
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
  cashierSelectorWrapper: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  inputLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 6,
  },
  paymentMethodGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  methodCard: {
    width: '48%',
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
    height: 72,
    paddingTop: 10,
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
