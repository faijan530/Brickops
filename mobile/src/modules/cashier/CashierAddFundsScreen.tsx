import React, { useState } from 'react';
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
  Banknote,
  CheckCircle2,
  CircleDollarSign,
  Info,
  Landmark,
  ShieldCheck,
  UserRound,
  WalletCards,
} from 'lucide-react-native';
import { ApiRequestError } from '@/core/api/client';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { useAppStore } from '@/core/state/app-store';
import { formatCurrencyINR, type SupportedLocale } from '@/core/i18n';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { BrickBrandFooter } from '@/design-system/components/BrickBrandFooter';
import { PressableMotion } from '@/design-system/motion/BrickMotion';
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
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function emptyForm(): CashierFundingForm {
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
  const accessMode = useAuthAccessStore((s) => s.mode);
  const user = useAuthAccessStore((s) => s.user);
  const role = user?.role?.name;
  const canManage = role === 'Owner' || role === 'Manager';
  const qc = useQueryClient();

  const [form, setForm] = useState<CashierFundingForm>(emptyForm);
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
  const amount = Number(form.amount);
  const safeAmount = Number.isFinite(amount) && amount > 0 ? amount : 0;
  const projectedBalance = currentBalance + safeAmount;
  const selectedSource = CASHIER_FUNDING_OPTIONS.find((option) => option.value === form.sourceType)!;

  const updateField = <K extends keyof CashierFundingForm,>(
    key: K,
    value: CashierFundingForm[K]
  ) => {
    setForm((current) => ({ ...current, [key]: value }));
    // If the user edits anything after a failed/unknown response, the edited request gets
    // a new identity. An unchanged retry keeps the previous key and is safe server-side.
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

    const validationError = validateCashierFundingForm(form);
    if (validationError) {
      setError(validationError);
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
          : t('cashier.fundingFailed', { defaultValue: 'Funds could not be added. Please try again.' })
      );
    } finally {
      setBusy(false);
    }
  };

  if (accessMode === 'BOOTSTRAPPING') {
    return (
      <Screen scroll={false} style={styles.screenSafeArea} contentStyle={styles.screenContent}>
        <Header title="Add Funds" subtitle="External cash funding" />
        <View style={styles.blockedBody}>
          <ActivityIndicator size="large" color="#0D8A58" />
          <Text style={styles.blockedText}>Checking your access…</Text>
        </View>
      </Screen>
    );
  }

  if (!canManage) {
    return (
      <Screen scroll={false} style={styles.screenSafeArea} contentStyle={styles.screenContent}>
        <Header title="Add Funds" subtitle="External cash funding" />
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
      <Header title="Add Funds" subtitle="Add non-sales money to cashier" />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.body}>
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          {error ? (
            <View style={styles.errorBanner}>
              <Info size={18} color="#B91C1C" />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <View style={styles.balanceCard}>
            <View style={styles.rowBetween}>
              <View style={styles.flexOne}>
                <Text style={styles.eyebrow}>CASHIER ACCOUNT</Text>
                <Text style={styles.cashierName}>{cashier?.user?.fullName ?? 'Cashier'}</Text>
                <Text style={styles.muted}>{cashier?.plant?.name ?? 'Plant'}</Text>
              </View>
              <View style={styles.walletIcon}>
                <WalletCards size={22} color="#0D8A58" />
              </View>
            </View>
            {cashiersQuery.isLoading || summaryQuery.isLoading ? (
              <ActivityIndicator size="small" color="#0D8A58" />
            ) : (
              <View style={styles.metrics}>
                <Metric label="Current cash" value={formatCurrencyINR(currentBalance, locale)} />
                <View style={styles.metricDivider} />
                <Metric label="External funds added" value={formatCurrencyINR(totalFundsAdded, locale)} />
              </View>
            )}
            {cashier && !cashier.isActive ? (
              <View style={styles.warningBox}>
                <Info size={15} color="#B45309" />
                <Text style={styles.warningText}>This cashier is inactive. New funds cannot be posted.</Text>
              </View>
            ) : null}
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Where did this money come from?</Text>
            <Text style={styles.sectionSub}>Choose the real source so the cash remains auditable.</Text>
            <View style={styles.sourceGrid}>
              {CASHIER_FUNDING_OPTIONS.map((option) => {
                const selected = option.value === form.sourceType;
                const Icon = fundingIcon(option.value);
                return (
                  <PressableMotion
                    key={option.value}
                    style={[styles.sourceOption, selected && styles.sourceOptionSelected]}
                    scaleOnPress={0.97}
                    onPress={() => updateField('sourceType', option.value)}
                  >
                    <Icon size={17} color={selected ? '#0D8A58' : '#64748B'} />
                    <Text style={[styles.sourceText, selected && styles.sourceTextSelected]}>{option.label}</Text>
                  </PressableMotion>
                );
              })}
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Funding details</Text>
            <Text style={styles.sectionSub}>{selectedSource.shortLabel} increases cash, not customer collections.</Text>

            <Field label="Amount (₹)" required>
              <TextInput
                style={styles.input}
                value={form.amount}
                onChangeText={(value) => updateField('amount', value)}
                keyboardType="decimal-pad"
                placeholder="e.g. 50000"
                placeholderTextColor="#94A3B8"
              />
            </Field>

            <Field label={fundingSourceNameLabel(form.sourceType)} required>
              <TextInput
                style={styles.input}
                value={form.sourceName}
                onChangeText={(value) => updateField('sourceName', value)}
                placeholder={fundingSourceNamePlaceholder(form.sourceType)}
                placeholderTextColor="#94A3B8"
                maxLength={160}
              />
            </Field>

            <Field label="Transaction Date" required hint="YYYY-MM-DD">
              <TextInput
                style={styles.input}
                value={form.transactionDate}
                onChangeText={(value) => updateField('transactionDate', value)}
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
                onChangeText={(value) => updateField('referenceNumber', value)}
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
                onChangeText={(value) => updateField('remarks', value)}
                placeholder="Add useful context for audit history"
                placeholderTextColor="#94A3B8"
                multiline
                textAlignVertical="top"
                maxLength={1000}
              />
            </Field>
          </View>

          <View style={styles.impactCard}>
            <View style={styles.impactHeader}>
              <ArrowLeftRight size={17} color="#0369A1" />
              <Text style={styles.impactTitle}>Transaction impact</Text>
            </View>
            <ImpactRow label="Current cash" value={formatCurrencyINR(currentBalance, locale)} />
            <ImpactRow label="Funds being added" value={`+${formatCurrencyINR(safeAmount, locale)}`} positive />
            <ImpactRow label="Cash after entry" value={formatCurrencyINR(projectedBalance, locale)} strong />
            <View style={styles.noRevenueBox}>
              <ShieldCheck size={15} color="#047857" />
              <Text style={styles.noRevenueText}>Customer collections / sales revenue: No impact</Text>
            </View>
          </View>

          <PressableMotion
            style={[styles.submitButton, (busy || !cashier?.isActive) && styles.disabled]}
            scaleOnPress={0.98}
            disabled={busy || !cashier?.isActive}
            onPress={submit}
          >
            {busy ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Banknote size={18} color="#FFFFFF" />}
            <Text style={styles.submitText}>{busy ? 'Adding funds…' : 'Add Funds'}</Text>
          </PressableMotion>

          <Text style={styles.safetyNote}>
            Customer payments must use the customer payment flow. Add Funds is only for non-sales money entering the cashier.
          </Text>
          <BrickBrandFooter delay={120} />
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal visible={Boolean(success)} transparent animationType="fade" onRequestClose={() => undefined}>
        <View style={styles.modalOverlay}>
          <View style={styles.successModal}>
            <View style={styles.successIcon}>
              <CheckCircle2 size={34} color="#0D8A58" />
            </View>
            <Text style={styles.successTitle}>Funds added successfully</Text>
            <Text style={styles.successAmount}>{formatCurrencyINR(Number(success?.amount ?? 0), locale)}</Text>
            <Text style={styles.successSub}>
              {selectedSource.shortLabel} was posted to the cashier ledger without changing customer collections.
            </Text>
            {success?.duplicate ? (
              <View style={styles.retryBox}>
                <Info size={14} color="#0369A1" />
                <Text style={styles.retryText}>Safe retry detected. No duplicate cash entry was created.</Text>
              </View>
            ) : null}
            <Pressable
              style={styles.doneButton}
              onPress={() => {
                setSuccess(null);
                setForm(emptyForm());
                setIdempotencyKey(Crypto.randomUUID());
                router.back();
              }}
            >
              <Text style={styles.doneText}>Back to Cashier</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

function Header({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <BrickScreenHeader
      title={title}
      subtitle={subtitle}
      illustration={<AccountsHeaderIllustration width={108} height={98} />}
      showBack
      onBack={() => router.back()}
      delay={0}
    />
  );
}

function Field({ label, hint, required, children }: { label: string; hint?: string; required?: boolean; children: React.ReactNode }) {
  return (
    <View style={styles.field}>
      <View style={styles.rowBetween}>
        <Text style={styles.fieldLabel}>{label}{required ? ' *' : ''}</Text>
        {hint ? <Text style={styles.fieldHint}>{hint}</Text> : null}
      </View>
      {children}
    </View>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue}>{value}</Text>
    </View>
  );
}

function ImpactRow({ label, value, positive, strong }: { label: string; value: string; positive?: boolean; strong?: boolean }) {
  return (
    <View style={styles.rowBetween}>
      <Text style={styles.impactLabel}>{label}</Text>
      <Text style={[styles.impactValue, positive && styles.positive, strong && styles.strong]}>{value}</Text>
    </View>
  );
}

function fundingIcon(sourceType: CashierFundingSourceType) {
  switch (sourceType) {
    case 'OWNER_CONTRIBUTION': return UserRound;
    case 'LOAN_RECEIVED': return Landmark;
    case 'ACCOUNT_TRANSFER': return ArrowLeftRight;
    case 'OTHER_RECEIPT': return CircleDollarSign;
  }
}

const styles = StyleSheet.create({
  screenSafeArea: { backgroundColor: '#C8EAD9' },
  screenContent: { padding: 0, flex: 1 },
  body: { flex: 1, backgroundColor: '#F8FAFC', borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: 'hidden' },
  scrollContent: { padding: 16, paddingBottom: 36, gap: 14 },
  blockedBody: { flex: 1, backgroundColor: '#F8FAFC', alignItems: 'center', justifyContent: 'center', padding: 28, gap: 10 },
  blockedTitle: { fontSize: 18, fontWeight: '800', color: '#0F172A', textAlign: 'center' },
  blockedText: { fontSize: 13, lineHeight: 19, color: '#64748B', textAlign: 'center' },
  errorBanner: { flexDirection: 'row', gap: 9, borderRadius: 14, borderWidth: 1, borderColor: '#FECACA', backgroundColor: '#FEF2F2', padding: 12 },
  errorText: { flex: 1, color: '#991B1B', fontSize: 13, lineHeight: 18, fontWeight: '600' },
  balanceCard: { backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1, borderColor: '#D7E4DD', padding: 16, gap: 14 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  flexOne: { flex: 1 },
  eyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 1, color: '#0D8A58' },
  cashierName: { marginTop: 3, fontSize: 18, fontWeight: '800', color: '#0F172A' },
  muted: { marginTop: 2, fontSize: 12, color: '#64748B' },
  walletIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#E8F8F0', alignItems: 'center', justifyContent: 'center' },
  metrics: { flexDirection: 'row', backgroundColor: '#F8FAFC', borderRadius: 14, padding: 12 },
  metric: { flex: 1, gap: 4 },
  metricLabel: { fontSize: 11, color: '#64748B', fontWeight: '600' },
  metricValue: { fontSize: 15, color: '#0F172A', fontWeight: '800' },
  metricDivider: { width: 1, backgroundColor: '#E2E8F0', marginHorizontal: 12 },
  warningBox: { flexDirection: 'row', alignItems: 'center', gap: 7, padding: 10, borderRadius: 12, backgroundColor: '#FFF7ED' },
  warningText: { flex: 1, color: '#92400E', fontSize: 12, lineHeight: 17, fontWeight: '600' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1, borderColor: '#E2E8F0', padding: 16, gap: 13 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  sectionSub: { marginTop: -8, fontSize: 11.5, lineHeight: 16, color: '#64748B' },
  sourceGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  sourceOption: { width: '48%', minHeight: 76, borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 14, padding: 11, gap: 7, backgroundColor: '#FFFFFF' },
  sourceOptionSelected: { borderColor: '#6EE7B7', backgroundColor: '#ECFDF5' },
  sourceText: { fontSize: 12, lineHeight: 16, fontWeight: '700', color: '#475569' },
  sourceTextSelected: { color: '#065F46' },
  field: { gap: 6 },
  fieldLabel: { fontSize: 12.5, fontWeight: '700', color: '#334155' },
  fieldHint: { fontSize: 10.5, color: '#94A3B8', fontWeight: '600' },
  input: { minHeight: 46, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: '#0F172A', backgroundColor: '#FFFFFF' },
  textArea: { minHeight: 88 },
  impactCard: { borderRadius: 18, borderWidth: 1, borderColor: '#BAE6FD', backgroundColor: '#F0F9FF', padding: 16, gap: 10 },
  impactHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  impactTitle: { fontSize: 14, fontWeight: '800', color: '#0C4A6E' },
  impactLabel: { flex: 1, fontSize: 12, color: '#475569' },
  impactValue: { fontSize: 12.5, fontWeight: '700', color: '#0F172A' },
  positive: { color: '#047857' },
  strong: { fontSize: 14, fontWeight: '900', color: '#0C4A6E' },
  noRevenueBox: { flexDirection: 'row', alignItems: 'center', gap: 7, padding: 10, borderRadius: 12, backgroundColor: '#ECFDF5' },
  noRevenueText: { flex: 1, color: '#065F46', fontSize: 11.5, lineHeight: 16, fontWeight: '700' },
  submitButton: { minHeight: 50, borderRadius: 14, backgroundColor: '#0D8A58', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  disabled: { opacity: 0.5 },
  submitText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  safetyNote: { paddingHorizontal: 8, fontSize: 11, lineHeight: 16, color: '#64748B', textAlign: 'center' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  successModal: { width: '100%', maxWidth: 390, borderRadius: 22, backgroundColor: '#FFFFFF', padding: 22, alignItems: 'center', gap: 10 },
  successIcon: { width: 58, height: 58, borderRadius: 29, backgroundColor: '#ECFDF5', alignItems: 'center', justifyContent: 'center' },
  successTitle: { fontSize: 18, fontWeight: '900', color: '#0F172A' },
  successAmount: { fontSize: 24, fontWeight: '900', color: '#0D8A58' },
  successSub: { fontSize: 12, lineHeight: 18, color: '#64748B', textAlign: 'center' },
  retryBox: { width: '100%', flexDirection: 'row', gap: 7, borderRadius: 12, backgroundColor: '#EFF6FF', padding: 10 },
  retryText: { flex: 1, fontSize: 11.5, lineHeight: 16, color: '#075985' },
  doneButton: { width: '100%', marginTop: 4, minHeight: 46, borderRadius: 13, backgroundColor: '#0F172A', alignItems: 'center', justifyContent: 'center' },
  doneText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' },
});
