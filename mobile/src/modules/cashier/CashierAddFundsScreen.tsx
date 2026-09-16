import React, { useMemo, useState } from 'react';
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
import * as Crypto from 'expo-crypto';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeftRight,
  BadgeIndianRupee,
  Banknote,
  CheckCircle2,
  CircleDollarSign,
  Info,
  Landmark,
  ShieldCheck,
  UserRound,
  WalletCards,
  X,
} from 'lucide-react-native';
import { ApiRequestError } from '@/core/api/client';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { useAppStore } from '@/core/state/app-store';
import { formatCurrencyINR, type SupportedLocale } from '@/core/i18n';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { BrickBrandFooter } from '@/design-system/components/BrickBrandFooter';
import { MotionView, PressableMotion } from '@/design-system/motion/BrickMotion';
import { AccountsHeaderIllustration } from '@/design-system/components/BrickIcons';
import { cashierApi, type CashierFundingResult } from './api';
import {
  CASHIER_FUNDING_OPTIONS,
  fundingSourceNameLabel,
  fundingSourceNamePlaceholder,
  fundingTransactionIsoDate,
  validateCashierFundingForm,
  type CashierFundingForm,
  type CashierFundingSourceType,
} from './funding';

function todayDate() {
  return new Date().toISOString().slice(0, 10);
}

function newForm(): CashierFundingForm {
  return {
    sourceType: 'OWNER_CONTRIBUTION',
    sourceName: '',
    amount: '',
    transactionDate: todayDate(),
    referenceNumber: '',
    remarks: '',
  };
}

export function CashierAddFundsScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const locale = (useAppStore((s) => s.locale) ?? 'en-IN') as SupportedLocale;
  const user = useAuthAccessStore((s) => s.user);
  const role = user?.role?.name;
  const canManage = role === 'Owner' || role === 'Manager';
  const qc = useQueryClient();

  const [form, setForm] = useState<CashierFundingForm>(newForm);
  const [idempotencyKey, setIdempotencyKey] = useState(() => Crypto.randomUUID());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState<CashierFundingResult | null>(null);

  const cashiersQuery = useQuery({
    queryKey: ['cashiers'],
    queryFn: () => cashierApi.list(),
  });
  const summaryQuery = useQuery({
    queryKey: ['cashier-summary', id],
    queryFn: () => cashierApi.summary(id!),
    enabled: Boolean(id),
  });

  const cashier = cashiersQuery.data?.find((item) => item.id === id);
  const currentBalance = Number(summaryQuery.data?.currentBalance ?? cashier?.currentBalance ?? 0);
  const totalFundsAdded = Number(summaryQuery.data?.totalFundsAdded ?? cashier?.totalFundsAdded ?? 0);
  const amountNumber = Number(form.amount);
  const projectedBalance = currentBalance + (Number.isFinite(amountNumber) && amountNumber > 0 ? amountNumber : 0);

  const selectedSource = useMemo(
    () => CASHIER_FUNDING_OPTIONS.find((option) => option.value === form.sourceType)!,
    [form.sourceType]
  );

  const updateForm = <K extends keyof CashierFundingForm>(key: K, value: CashierFundingForm[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    // Any material edit starts a new request identity. If a network response was lost and
    // the user retries without changing the form, the existing key is intentionally reused.
    setIdempotencyKey(Crypto.randomUUID());
    setError(null);
  };

  const submit = async () => {
    if (!id || !cashier) {
      setError(t('cashier.notFound', { defaultValue: 'Cashier account could not be found.' }));
      return;
    }
    if (!canManage) {
      setError(t('cashier.fundingForbidden', { defaultValue: 'Only an Owner or Manager can add funds.' }));
      return;
    }
    if (!cashier.isActive) {
      setError(t('cashier.inactiveFunding', { defaultValue: 'Funds cannot be added to an inactive cashier.' }));
      return;
    }

    const validation = validateCashierFundingForm(form);
    if (validation) {
      setError(validation);
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const result = await cashierApi.addFunds(id, {
        sourceType: form.sourceType,
        sourceName: form.sourceName.trim(),
        amount: Number(form.amount),
        transactionDate: fundingTransactionIsoDate(form.transactionDate),
        ...(form.referenceNumber.trim() ? { referenceNumber: form.referenceNumber.trim() } : {}),
        ...(form.remarks.trim() ? { remarks: form.remarks.trim() } : {}),
        idempotencyKey,
      });

      await Promise.allSettled([
        qc.invalidateQueries({ queryKey: ['cashiers'] }),
        qc.invalidateQueries({ queryKey: ['cashier-summary', id] }),
        qc.invalidateQueries({ queryKey: ['cashier-ledger', id] }),
        qc.invalidateQueries({ queryKey: ['reports'] }),
      ]);

      setSuccess(result);
    } catch (err) {
      setError(
        err instanceof ApiRequestError
          ? err.userMessage
          : t('cashier.fundingFailed', {
              defaultValue: 'Funds could not be added. Please try again.',
            })
      );
    } finally {
      setBusy(false);
    }
  };

  if (!canManage) {
    return (
      <Screen scroll={false} style={styles.screenSafeArea} contentStyle={styles.screenContent}>
        <BrickScreenHeader
          title={t('cashier.addFunds', { defaultValue: 'Add Funds' })}
          subtitle={t('cashier.externalFunding', { defaultValue: 'External cash funding' })}
          illustration={<AccountsHeaderIllustration width={108} height={98} />}
          showBack
          onBack={() => router.back()}
          delay={0}
        />
        <View style={styles.blockedBody}>
          <ShieldCheck size={42} color="#64748B" />
          <Text style={styles.blockedTitle}>Owner / Manager access required</Text>
          <Text style={styles.blockedText}>
            Adding external money changes accountable cash and is restricted to authorised roles.
          </Text>
        </View>
      </Screen>
    );
  }

  return (
    <Screen scroll={false} style={styles.screenSafeArea} contentStyle={styles.screenContent}>
      <BrickScreenHeader
        title={t('cashier.addFunds', { defaultValue: 'Add Funds' })}
        subtitle={t('cashier.externalFunding', { defaultValue: 'Add non-sales money to cashier' })}
        illustration={<AccountsHeaderIllustration width={108} height={98} />}
        showBack
        onBack={() => router.back()}
        delay={0}
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.bodyContainer}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {error ? (
            <MotionView delay={0} duration={180} translateY={-4}>
              <View style={styles.errorBanner}>
                <Info size={18} color="#B91C1C" />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            </MotionView>
          ) : null}

          <MotionView delay={20} duration={240} translateY={6}>
            <View style={styles.balanceCard}>
              <View style={styles.balanceHeader}>
                <View>
                  <Text style={styles.eyebrow}>CASHIER ACCOUNT</Text>
                  <Text style={styles.cashierName}>{cashier?.user?.fullName ?? 'Cashier'}</Text>
                  <Text style={styles.cashierPlant}>{cashier?.plant?.name ?? 'Plant'}</Text>
                </View>
                <View style={styles.balanceIcon}>
                  <WalletCards size={22} color="#0D8A58" />
                </View>
              </View>

              {cashiersQuery.isLoading || summaryQuery.isLoading ? (
                <ActivityIndicator size="small" color="#0D8A58" />
              ) : (
                <View style={styles.balanceMetrics}>
                  <View style={styles.metric}>
                    <Text style={styles.metricLabel}>Current cash</Text>
                    <Text style={styles.metricValue}>{formatCurrencyINR(currentBalance, locale)}</Text>
                  </View>
                  <View style={styles.metricDivider} />
                  <View style={styles.metric}>
                    <Text style={styles.metricLabel}>External funds added</Text>
                    <Text style={styles.metricValue}>{formatCurrencyINR(totalFundsAdded, locale)}</Text>
                  </View>
                </View>
              )}

              {cashier && !cashier.isActive ? (
                <View style={styles.inactiveNotice}>
                  <Info size={15} color="#B45309" />
                  <Text style={styles.inactiveNoticeText}>This cashier is inactive. New funds cannot be posted.</Text>
                </View>
              ) : null}
            </View>
          </MotionView>

          <MotionView delay={50} duration={240} translateY={6}>
            <View style={styles.card}>
              <View style={styles.cardTitleRow}>
                <CircleDollarSign size={19} color="#7C3AED" />
                <View style={styles.cardTitleMeta}>
                  <Text style={styles.cardTitle}>Where did this money come from?</Text>
                  <Text style={styles.cardSub}>Choose the real source so cash remains auditable.</Text>
                </View>
              </View>

              <View style={styles.sourceGrid}>
                {CASHIER_FUNDING_OPTIONS.map((option) => {
                  const selected = form.sourceType === option.value;
                  const Icon = sourceIcon(option.value);
                  return (
                    <PressableMotion
                      key={option.value}
                      style={[styles.sourceOption, selected && styles.sourceOptionSelected]}
                      scaleOnPress={0.97}
                      onPress={() => updateForm('sourceType', option.value)}
                    >
                      <View style={[styles.sourceIconWrap, selected && styles.sourceIconWrapSelected]}>
                        <Icon size={17} color={selected ? '#0D8A58' : '#64748B'} />
                      </View>
                      <Text style={[styles.sourceLabel, selected && styles.sourceLabelSelected]}>
                        {option.label}
                      </Text>
                    </PressableMotion>
                  );
                })}
              </View>
            </View>
          </MotionView>

          <MotionView delay={80} duration={240} translateY={6}>
            <View style={styles.card}>
              <View style={styles.cardTitleRow}>
                <BadgeIndianRupee size={19} color="#0D8A58" />
                <View style={styles.cardTitleMeta}>
                  <Text style={styles.cardTitle}>Funding details</Text>
                  <Text style={styles.cardSub}>{selectedSource.shortLabel} will increase cash, not customer collections.</Text>
                </View>
              </View>

              <Field label="Amount (₹)" required>
                <TextInput
                  style={styles.input}
                  value={form.amount}
                  onChangeText={(value) => updateForm('amount', value)}
                  keyboardType="decimal-pad"
                  placeholder="e.g. 50000"
                  placeholderTextColor="#94A3B8"
                />
              </Field>

              <Field label={fundingSourceNameLabel(form.sourceType)} required>
                <TextInput
                  style={styles.input}
                  value={form.sourceName}
                  onChangeText={(value) => updateForm('sourceName', value)}
                  placeholder={fundingSourceNamePlaceholder(form.sourceType)}
                  placeholderTextColor="#94A3B8"
                  maxLength={160}
                />
              </Field>

              <Field label="Transaction Date" required hint="YYYY-MM-DD">
                <TextInput
                  style={styles.input}
                  value={form.transactionDate}
                  onChangeText={(value) => updateForm('transactionDate', value)}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor="#94A3B8"
                  autoCapitalize="none"
                  maxLength={10}
                />
              </Field>

              <Field label="Reference Number" hint="Optional">
                <TextInput
                  style={styles.input}
                  value={form.referenceNumber}
                  onChangeText={(value) => updateForm('referenceNumber', value)}
                  placeholder="Receipt, transfer or lender reference"
                  placeholderTextColor="#94A3B8"
                  maxLength={100}
                />
              </Field>

              <Field
                label="Notes / Reason"
                required={form.sourceType === 'OTHER_RECEIPT'}
                hint={form.sourceType === 'OTHER_RECEIPT' ? 'Required for Other Source' : 'Optional'}
              >
                <TextInput
                  style={[styles.input, styles.textArea]}
                  value={form.remarks}
                  onChangeText={(value) => updateForm('remarks', value)}
                  placeholder="Add useful context for audit history"
                  placeholderTextColor="#94A3B8"
                  multiline
                  textAlignVertical="top"
                  maxLength={1000}
                />
              </Field>
            </View>
          </MotionView>

          <MotionView delay={110} duration={240} translateY={6}>
            <View style={styles.impactCard}>
              <View style={styles.impactHeader}>
                <ArrowLeftRight size={18} color="#0369A1" />
                <Text style={styles.impactTitle}>Transaction impact</Text>
              </View>
              <ImpactRow label="Current cash" value={formatCurrencyINR(currentBalance, locale)} />
              <ImpactRow
                label="Funds being added"
                value={`+${formatCurrencyINR(Number.isFinite(amountNumber) ? Math.max(0, amountNumber) : 0, locale)}`}
                positive
              />
              <ImpactRow label="Cash after entry" value={formatCurrencyINR(projectedBalance, locale)} strong />
              <View style={styles.noRevenueNotice}>
                <ShieldCheck size={15} color="#047857" />
                <Text style={styles.noRevenueText}>Customer collections / sales revenue: No impact</Text>
              </View>
            </View>
          </MotionView>

          <PressableMotion
            style={[
              styles.submitButton,
              (busy || !cashier?.isActive) && styles.submitButtonDisabled,
            ]}
            scaleOnPress={0.98}
            disabled={busy || !cashier?.isActive}
            onPress={submit}
          >
            {busy ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Banknote size={18} color="#FFFFFF" />}
            <Text style={styles.submitButtonText}>{busy ? 'Adding funds…' : 'Add Funds'}</Text>
          </PressableMotion>

          <Text style={styles.safetyNote}>
            Customer payments must continue through the customer payment flow. Use Add Funds only for non-sales money entering the cashier.
          </Text>

          <BrickBrandFooter delay={140} />
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal visible={Boolean(success)} transparent animationType="fade" onRequestClose={() => undefined}>
        <View style={styles.modalOverlay}>
          <View style={styles.successModal}>
            <View style={styles.successIconWrap}>
              <CheckCircle2 size={34} color="#0D8A58" />
            </View>
            <Text style={styles.successTitle}>Funds added successfully</Text>
            <Text style={styles.successAmount}>
              {formatCurrencyINR(Number(success?.amount ?? form.amount ?? 0), locale)}
            </Text>
            <Text style={styles.successSub}>
              {selectedSource.shortLabel} was posted to the cashier ledger without changing customer collections.
            </Text>
            {success?.duplicate ? (
              <View style={styles.duplicateNotice}>
                <Info size={14} color="#0369A1" />
                <Text style={styles.duplicateText}>This was a safe retry; no duplicate cash entry was created.</Text>
              </View>
            ) : null}
            <Pressable
              style={styles.doneButton}
              onPress={() => {
                setSuccess(null);
                setForm(newForm());
                setIdempotencyKey(Crypto.randomUUID());
                router.back();
              }}
            >
              <Text style={styles.doneButtonText}>Back to Cashier</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

function Field({
  label,
  hint,
  required,
  children,
}: {
  label: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.field}>
      <View style={styles.fieldLabelRow}>
        <Text style={styles.fieldLabel}>
          {label}{required ? ' *' : ''}
        </Text>
        {hint ? <Text style={styles.fieldHint}>{hint}</Text> : null}
      </View>
      {children}
    </View>
  );
}

function ImpactRow({
  label,
  value,
  positive,
  strong,
}: {
  label: string;
  value: string;
  positive?: boolean;
  strong?: boolean;
}) {
  return (
    <View style={styles.impactRow}>
      <Text style={styles.impactLabel}>{label}</Text>
      <Text style={[styles.impactValue, positive && styles.impactPositive, strong && styles.impactStrong]}>
        {value}
      </Text>
    </View>
  );
}

function sourceIcon(sourceType: CashierFundingSourceType) {
  switch (sourceType) {
    case 'OWNER_CONTRIBUTION':
      return UserRound;
    case 'LOAN_RECEIVED':
      return Landmark;
    case 'ACCOUNT_TRANSFER':
      return ArrowLeftRight;
    case 'OTHER_RECEIPT':
      return CircleDollarSign;
  }
}

const styles = StyleSheet.create({
  screenSafeArea: { backgroundColor: '#C8EAD9' },
  screenContent: { padding: 0, flex: 1 },
  bodyContainer: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
  },
  scrollContent: { padding: 16, paddingBottom: 36, gap: 14 },
  blockedBody: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    gap: 10,
  },
  blockedTitle: { fontSize: 18, fontWeight: '800', color: '#0F172A', textAlign: 'center' },
  blockedText: { fontSize: 13, lineHeight: 19, color: '#64748B', textAlign: 'center' },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#FECACA',
    backgroundColor: '#FEF2F2',
    padding: 12,
  },
  errorText: { flex: 1, color: '#991B1B', fontSize: 13, lineHeight: 18, fontWeight: '600' },
  balanceCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#D7E4DD',
    padding: 16,
    gap: 14,
  },
  balanceHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  eyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 1, color: '#0D8A58' },
  cashierName: { marginTop: 3, fontSize: 18, fontWeight: '800', color: '#0F172A' },
  cashierPlant: { marginTop: 2, fontSize: 12, color: '#64748B' },
  balanceIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#E8F8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  balanceMetrics: {
    flexDirection: 'row',
    alignItems: 'stretch',
    borderRadius: 14,
    backgroundColor: '#F8FAFC',
    padding: 12,
  },
  metric: { flex: 1, gap: 4 },
  metricLabel: { fontSize: 11, color: '#64748B', fontWeight: '600' },
  metricValue: { fontSize: 15, color: '#0F172A', fontWeight: '800' },
  metricDivider: { width: 1, backgroundColor: '#E2E8F0', marginHorizontal: 12 },
  inactiveNotice: { flexDirection: 'row', alignItems: 'center', gap: 7, padding: 10, borderRadius: 12, backgroundColor: '#FFF7ED' },
  inactiveNoticeText: { flex: 1, color: '#92400E', fontSize: 12, lineHeight: 17, fontWeight: '600' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    gap: 14,
  },
  cardTitleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 9 },
  cardTitleMeta: { flex: 1 },
  cardTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  cardSub: { marginTop: 2, fontSize: 11.5, lineHeight: 16, color: '#64748B' },
  sourceGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  sourceOption: {
    width: '48.5%',
    minHeight: 82,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 11,
    gap: 8,
    backgroundColor: '#FFFFFF',
  },
  sourceOptionSelected: { borderColor: '#6EE7B7', backgroundColor: '#ECFDF5' },
  sourceIconWrap: { width: 32, height: 32, borderRadius: 10, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' },
  sourceIconWrapSelected: { backgroundColor: '#D1FAE5' },
  sourceLabel: { fontSize: 12, lineHeight: 16, fontWeight: '700', color: '#475569' },
  sourceLabelSelected: { color: '#065F46' },
  field: { gap: 6 },
  fieldLabelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  fieldLabel: { fontSize: 12.5, fontWeight: '700', color: '#334155' },
  fieldHint: { fontSize: 10.5, color: '#94A3B8', fontWeight: '600' },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
    backgroundColor: '#FFFFFF',
  },
  textArea: { minHeight: 88 },
  impactCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#BAE6FD',
    backgroundColor: '#F0F9FF',
    padding: 16,
    gap: 10,
  },
  impactHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 4 },
  impactTitle: { fontSize: 14, fontWeight: '800', color: '#0C4A6E' },
  impactRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  impactLabel: { flex: 1, fontSize: 12, color: '#475569' },
  impactValue: { fontSize: 12.5, fontWeight: '700', color: '#0F172A' },
  impactPositive: { color: '#047857' },
  impactStrong: { fontSize: 14, fontWeight: '900', color: '#0C4A6E' },
  noRevenueNotice: { marginTop: 4, flexDirection: 'row', alignItems: 'center', gap: 7, padding: 10, borderRadius: 12, backgroundColor: '#ECFDF5' },
  noRevenueText: { flex: 1, color: '#065F46', fontSize: 11.5, lineHeight: 16, fontWeight: '700' },
  submitButton: {
    minHeight: 50,
    borderRadius: 14,
    backgroundColor: '#0D8A58',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#0D8A58',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
  },
  submitButtonDisabled: { opacity: 0.5 },
  submitButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  safetyNote: { paddingHorizontal: 8, fontSize: 11, lineHeight: 16, color: '#64748B', textAlign: 'center' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  successModal: { width: '100%', maxWidth: 390, borderRadius: 22, backgroundColor: '#FFFFFF', padding: 22, alignItems: 'center', gap: 10 },
  successIconWrap: { width: 58, height: 58, borderRadius: 29, backgroundColor: '#ECFDF5', alignItems: 'center', justifyContent: 'center' },
  successTitle: { fontSize: 18, fontWeight: '900', color: '#0F172A', textAlign: 'center' },
  successAmount: { fontSize: 24, fontWeight: '900', color: '#0D8A58' },
  successSub: { fontSize: 12, lineHeight: 18, color: '#64748B', textAlign: 'center' },
  duplicateNotice: { width: '100%', flexDirection: 'row', alignItems: 'flex-start', gap: 7, borderRadius: 12, backgroundColor: '#EFF6FF', padding: 10 },
  duplicateText: { flex: 1, fontSize: 11.5, lineHeight: 16, color: '#075985' },
  doneButton: { width: '100%', marginTop: 4, minHeight: 46, borderRadius: 13, backgroundColor: '#0F172A', alignItems: 'center', justifyContent: 'center' },
  doneButtonText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' },
});
