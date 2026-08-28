import React, { useEffect, useMemo, useState } from 'react';
import * as Crypto from 'expo-crypto';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { PrimaryButton } from '@/design-system/components/PrimaryButton';
import { SkeletonBox } from '@/design-system/components/BrickSkeleton';
import { MotionView, PressableMotion } from '@/design-system/motion/BrickMotion';
import { SalesHeaderIllustration } from '@/design-system/components/BrickIcons';
import { useAppStore } from '@/core/state/app-store';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { readLatestDraft, saveDraft, deleteDraft } from '@/core/storage/drafts';
import { useDurableOptions } from '@/core/storage/use-durable-options';
import { formatCurrencyINR, formatNumber } from '@/core/i18n';
import { salesApi, type CashierOption, type CustomerOption, type PaymentMethod, type SalePayload } from './api';

type PaymentMode = 'DUE' | 'PARTIAL' | 'PAID';
type Draft = {
  customerId: string;
  materialId: string;
  quantity: string;
  rate: string;
  transport: string;
  paymentMode: PaymentMode;
  received: string;
  paymentMethod: PaymentMethod;
  cashierId: string;
  useAdvance: boolean;
  notes: string;
  transportNotes: string;
};

const initialDraft: Draft = {
  customerId: '',
  materialId: '',
  quantity: '',
  rate: '',
  transport: '0',
  paymentMode: 'DUE',
  received: '0',
  paymentMethod: 'CASH',
  cashierId: '',
  useAdvance: true,
  notes: '',
  transportNotes: ''
};

export function MaterialSaleFormScreen() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const plantId = useAppStore((s) => s.activePlantId);
  const locale = useAppStore((s) => s.locale) ?? 'en-IN';
  const user = useAuthAccessStore((s) => s.user);
  const access = useAuthAccessStore((s) => s.mode);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [d, setD] = useState<Draft>(initialDraft);
  const [customerSearch, setCustomerSearch] = useState('');
  const [message, setMessage] = useState<{ type: 'error' | 'info' | 'success'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const patch = (x: Partial<Draft>) => setD((v) => ({ ...v, ...x }));

  const customers = useDurableOptions<CustomerOption[]>({
    namespace: 'sales:customers',
    queryKey: ['sales', 'customers'],
    queryFn: salesApi.customers,
    empty: []
  });
  const cashiers = useDurableOptions<CashierOption[]>({
    namespace: 'sales:cashiers',
    queryKey: ['sales', 'cashiers', plantId],
    queryFn: () => salesApi.cashiers(plantId ?? undefined),
    empty: [],
    plantScoped: true
  });
  const materials = useQuery({
    queryKey: ['sales', 'material-options', plantId],
    queryFn: () => salesApi.materialOptions(plantId!),
    enabled: Boolean(plantId && access !== 'OFFLINE_LAST_VERIFIED'),
    staleTime: 5_000,
    retry: 1
  });
  const summary = useQuery({
    queryKey: ['customer-summary', d.customerId],
    queryFn: () => salesApi.customerSummary(d.customerId),
    enabled: Boolean(d.customerId && access !== 'OFFLINE_LAST_VERIFIED'),
    staleTime: 5_000
  });

  useEffect(() => {
    if (!user) return;
    void readLatestDraft<Draft>(user.tenantId, user.id, 'MATERIAL_SALE_DRAFT').then((row) => {
      if (row) {
        setDraftId(row.id);
        setD(row.payload);
      }
    });
  }, [user]);

  useEffect(() => {
    if (!user || !plantId || (!d.customerId && !d.materialId && !d.quantity)) return;
    const timer = setTimeout(() => {
      void saveDraft({
        id: draftId ?? undefined,
        tenantId: user.tenantId,
        userId: user.id,
        plantId,
        type: 'MATERIAL_SALE_DRAFT',
        payload: d
      }).then(setDraftId);
    }, 600);
    return () => clearTimeout(timer);
  }, [d, draftId, plantId, user]);

  const selectedMaterial = materials.data?.find((row) => row.materialId === d.materialId);
  useEffect(() => {
    if (selectedMaterial?.defaultSaleRate && !d.rate) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      patch({ rate: selectedMaterial.defaultSaleRate });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMaterial?.materialId]);

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customers.data.slice(0, 12);
    return customers.data.filter((c) => c.name.toLowerCase().includes(q) || c.mobile?.includes(q)).slice(0, 20);
  }, [customers.data, customerSearch]);

  const quantity = Number(d.quantity || 0);
  const rate = Number(d.rate || 0);
  const transport = Math.max(0, Number(d.transport || 0));
  const subtotal = Number.isFinite(quantity * rate) ? quantity * rate : 0;
  const total = subtotal + transport;
  const availableAdvance = Number(summary.data?.availableAdvance ?? 0);
  const advanceApplied = d.useAdvance ? Math.min(availableAdvance, total) : 0;
  const afterAdvance = Math.max(0, total - advanceApplied);
  const receivedNow = d.paymentMode === 'PAID' ? afterAdvance : d.paymentMode === 'PARTIAL' ? Math.max(0, Number(d.received || 0)) : 0;
  const due = Math.max(0, afterAdvance - receivedNow);
  const availableStock = Number(selectedMaterial?.currentQuantity ?? 0);
  const averageCost = Number(selectedMaterial?.averageUnitCost ?? 0);
  const estimatedCost = selectedMaterial?.isTrusted ? quantity * averageCost : null;
  const margin = estimatedCost === null ? null : subtotal - estimatedCost;
  const onlineRequired = access === 'OFFLINE_LAST_VERIFIED';

  const submit = async () => {
    setMessage(null);
    if (!user || !plantId) return setMessage({ type: 'error', text: 'User or active plant is not ready.' });
    if (onlineRequired) return setMessage({ type: 'error', text: 'Purchased-material sales require internet so current stock and weighted-average cost can be verified.' });
    if (!d.customerId) return setMessage({ type: 'error', text: 'Please select a customer.' });
    if (!selectedMaterial) return setMessage({ type: 'error', text: 'Please select a purchased material.' });
    if (!selectedMaterial.isTrusted || selectedMaterial.costStatus !== 'TRUSTED') {
      return setMessage({ type: 'error', text: 'Confirm this material cost baseline in Material Sale Settings before selling it.' });
    }
    if (!Number.isFinite(quantity) || quantity <= 0) return setMessage({ type: 'error', text: 'Quantity must be greater than zero.' });
    if (!Number.isFinite(rate) || rate < 0) return setMessage({ type: 'error', text: 'Selling rate must be zero or greater.' });
    if (quantity > availableStock) {
      return setMessage({ type: 'error', text: `Insufficient stock. Available: ${formatNumber(availableStock, locale)} ${selectedMaterial.unitCode}.` });
    }
    if (d.paymentMode === 'PARTIAL' && (receivedNow <= 0 || receivedNow >= afterAdvance)) {
      return setMessage({ type: 'error', text: 'Partial payment must be greater than zero and lower than the remaining amount.' });
    }
    if (receivedNow > afterAdvance) return setMessage({ type: 'error', text: 'Received amount cannot exceed the remaining amount.' });
    if (receivedNow > 0 && !d.cashierId) return setMessage({ type: 'error', text: 'Please select a cashier/collector.' });

    const payload: SalePayload = {
      plantId,
      customerId: d.customerId,
      salesDate: new Date().toISOString(),
      idempotencyKey: Crypto.randomUUID(),
      invoiceType: 'NON_GST',
      receivedAmount: receivedNow,
      transportCharge: transport,
      useAdvance: d.useAdvance,
      items: [{ itemType: 'MATERIAL', materialId: d.materialId, quantity, rate }],
      ...(receivedNow > 0 ? { paymentMethod: d.paymentMethod, cashierId: d.cashierId } : {}),
      ...(d.notes.trim() ? { notes: d.notes.trim() } : {}),
      ...(d.transportNotes.trim() ? { transportNotes: d.transportNotes.trim() } : {})
    };

    setBusy(true);
    try {
      const row = await salesApi.create(payload);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['sales'] }),
        qc.invalidateQueries({ queryKey: ['inventory'] }),
        qc.invalidateQueries({ queryKey: ['dashboard'] }),
        qc.invalidateQueries({ queryKey: ['customer-summary', d.customerId] })
      ]);
      if (draftId) await deleteDraft(draftId);
      setD(initialDraft);
      setDraftId(null);
      setMessage({ type: 'success', text: 'Material sale saved to BrickOps and invoice generated!' });
      const saleId = row?.id ?? row?.sale?.id;
      setTimeout(() => (saleId ? router.replace(`/sales/${saleId}`) : router.replace('/sales')), 500);
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.userMessage ?? err?.message ?? 'Could not save material sale. Please try again.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen style={styles.safe} contentStyle={styles.content} scroll={true}>
      <BrickScreenHeader
        title={t('sales.materialSale', { defaultValue: 'Sell purchased material' })}
        subtitle="Direct sale from raw-material stock"
        illustration={<SalesHeaderIllustration width={110} height={94} />}
        showBack={true}
        onBack={() => router.back()}
        delay={0}
      />
      <View style={styles.body}>
        {/* Guidance Callout */}
        <View style={styles.warning}>
          <Text style={styles.warningText}>
            Direct purchased-material sale is Non-GST only in this release. Automated COGS and inventory deduction applied.
          </Text>
        </View>

        {onlineRequired ? (
          <View style={styles.offline}>
            <Text style={styles.offlineText}>
              Internet required: current material stock and cost must be verified before posting this sale.
            </Text>
          </View>
        ) : null}

        {message ? (
          <View
            style={[
              styles.message,
              message.type === 'error' ? styles.messageError : message.type === 'success' ? styles.messageSuccess : null
            ]}
          >
            <Text style={message.type === 'error' ? styles.messageErrorText : styles.messageText}>{message.text}</Text>
          </View>
        ) : null}

        {/* 1. Customer */}
        <MotionView delay={20} duration={240} translateY={6}>
          <Section title="1. Customer">
            <TextInput
              style={styles.input}
              value={customerSearch}
              onChangeText={setCustomerSearch}
              placeholder="Search customer name or mobile"
              placeholderTextColor="#94A3B8"
            />
            <View style={styles.chips}>
              {filteredCustomers.map((row) => (
                <Chip
                  key={row.id}
                  label={row.name}
                  selected={d.customerId === row.id}
                  onPress={() => patch({ customerId: row.id })}
                />
              ))}
            </View>
          </Section>
        </MotionView>

        {/* 2. Purchased Material */}
        <MotionView delay={40} duration={260} translateY={8}>
          <Section title="2. Purchased Material">
            {materials.isLoading ? (
              <View style={styles.loadingBox}>
                <SkeletonBox height={48} borderRadius={12} />
              </View>
            ) : null}

            {/* Compact Option Selector Grid */}
            <View style={styles.materialSelectorGrid}>
              {(materials.data ?? []).map((row) => {
                const isSelected = d.materialId === row.materialId;
                const qty = Number(row.currentQuantity ?? 0);
                return (
                  <PressableMotion
                    key={row.materialId}
                    scaleOnPress={0.96}
                    style={[styles.materialOptionPill, isSelected && styles.materialOptionPillSelected]}
                    onPress={() => patch({ materialId: row.materialId, rate: row.defaultSaleRate ?? '' })}
                  >
                    <View style={styles.materialOptionPillHeader}>
                      <Text style={[styles.materialOptionPillName, isSelected && styles.materialOptionPillNameSelected]}>
                        {row.name}
                      </Text>
                      {isSelected ? <Text style={styles.checkMarkText}>✓</Text> : null}
                    </View>
                    <View
                      style={[
                        styles.materialOptionStockPill,
                        isSelected && styles.materialOptionStockPillSelected,
                        qty <= 0 && styles.materialOptionStockPillZero,
                      ]}
                    >
                      <Text
                        style={[
                          styles.materialOptionStockText,
                          isSelected && styles.materialOptionStockTextSelected,
                          qty <= 0 && styles.materialOptionStockTextZero,
                        ]}
                      >
                        {formatNumber(qty, locale)} {row.unitCode}
                      </Text>
                    </View>
                  </PressableMotion>
                );
              })}
            </View>

            {/* Selected Material Details Banner */}
            {selectedMaterial ? (
              <View style={styles.selectedMaterialSummaryCard}>
                <View style={styles.selectedMaterialSummaryRow}>
                  <View style={styles.selectedMaterialSummaryLeft}>
                    <Text style={styles.selectedMaterialSummaryName}>{selectedMaterial.name}</Text>
                    <Text style={styles.selectedMaterialSummaryUnit}>Unit: {selectedMaterial.unitCode}</Text>
                  </View>
                  <View style={styles.selectedMaterialSummaryRight}>
                    <Text style={styles.selectedMaterialCostLabel}>Avg Cost (WAC)</Text>
                    <Text style={styles.selectedMaterialCostVal}>
                      {selectedMaterial.isTrusted
                        ? `${formatCurrencyINR(averageCost, locale)} / ${selectedMaterial.unitCode}`
                        : '⚠️ Untrusted Cost'}
                    </Text>
                  </View>
                </View>
              </View>
            ) : null}

            {!materials.isLoading && (materials.data?.length ?? 0) === 0 ? (
              <View style={styles.noMaterialsBox}>
                <Text style={styles.noMaterialsText}>No materials are currently enabled for direct sale.</Text>
                <PressableMotion
                  style={styles.settingsLinkBtn}
                  onPress={() => router.push('/sales/material-settings')}
                >
                  <Text style={styles.settingsLinkText}>Open Material Sale Settings →</Text>
                </PressableMotion>
              </View>
            ) : (
              <Pressable style={styles.linkButton} onPress={() => router.push('/sales/material-settings')}>
                <Text style={styles.linkText}>Configure Material Sale Settings & Baseline →</Text>
              </Pressable>
            )}
          </Section>
        </MotionView>

        {/* 3. Quantity & Selling Rate */}
        <MotionView delay={60} duration={280} translateY={10}>
          <Section title="3. Quantity & Pricing">
            <Field
              label={`Quantity${selectedMaterial ? ` (${selectedMaterial.unitCode})` : ''}`}
              value={d.quantity}
              onChangeText={(v) => patch({ quantity: v })}
              placeholder="e.g. 50"
            />
            <Field
              label={`Selling Rate (₹ per ${selectedMaterial?.unitCode ?? 'unit'})`}
              value={d.rate}
              onChangeText={(v) => patch({ rate: v })}
              placeholder="e.g. 420"
            />
            <Field
              label="Transport Charge (₹)"
              value={d.transport}
              onChangeText={(v) => patch({ transport: v })}
              placeholder="0"
            />

            {selectedMaterial ? (
              <View style={styles.metrics}>
                <Metric
                  label="Available Stock"
                  value={`${formatNumber(availableStock, locale)} ${selectedMaterial.unitCode}`}
                />
                <Metric label="Sale Value" value={formatCurrencyINR(subtotal, locale)} />
                <Metric
                  label="Estimated COGS"
                  value={estimatedCost === null ? 'Confirm cost' : formatCurrencyINR(estimatedCost, locale)}
                />
                <Metric
                  label="Estimated Margin"
                  value={margin === null ? '—' : formatCurrencyINR(margin, locale)}
                  danger={margin !== null && margin < 0}
                />
              </View>
            ) : null}
          </Section>
        </MotionView>

        {/* 4. Settlement */}
        <MotionView delay={80} duration={300} translateY={12}>
          <Section title="4. Payment & Settlement">
            {availableAdvance > 0 ? (
              <Pressable style={styles.toggle} onPress={() => patch({ useAdvance: !d.useAdvance })}>
                <View style={[styles.check, d.useAdvance && styles.checkOn]} />
                <Text style={styles.toggleText}>
                  Use customer advance balance ({formatCurrencyINR(availableAdvance, locale)})
                </Text>
              </Pressable>
            ) : null}

            <View style={styles.chips}>
              {(['DUE', 'PARTIAL', 'PAID'] as PaymentMode[]).map((mode) => (
                <Chip
                  key={mode}
                  label={mode === 'PAID' ? 'Receive full' : mode === 'PARTIAL' ? 'Partial' : 'Due'}
                  selected={d.paymentMode === mode}
                  onPress={() => patch({ paymentMode: mode })}
                />
              ))}
            </View>

            {d.paymentMode === 'PARTIAL' ? (
              <Field
                label="Received Amount (₹)"
                value={d.received}
                onChangeText={(v) => patch({ received: v })}
                placeholder="0"
              />
            ) : null}

            {receivedNow > 0 ? (
              <>
                <Text style={styles.fieldSubLabel}>Payment Method</Text>
                <View style={styles.chips}>
                  {(['CASH', 'UPI', 'BANK_TRANSFER', 'CHEQUE'] as PaymentMethod[]).map((m) => (
                    <Chip
                      key={m}
                      label={m.replace('_', ' ')}
                      selected={d.paymentMethod === m}
                      onPress={() => patch({ paymentMethod: m })}
                    />
                  ))}
                </View>
                <Text style={styles.fieldSubLabel}>Cashier / Collector</Text>
                <View style={styles.chips}>
                  {cashiers.data
                    .filter((c) => c.isActive)
                    .map((c) => (
                      <Chip
                        key={c.id}
                        label={c.user.fullName}
                        selected={d.cashierId === c.id}
                        onPress={() => patch({ cashierId: c.id })}
                      />
                    ))}
                </View>
              </>
            ) : null}

            <View style={styles.metrics}>
              <Metric label="Grand Total" value={formatCurrencyINR(total, locale)} />
              <Metric label="Advance Used" value={formatCurrencyINR(advanceApplied, locale)} />
              <Metric label="Received Now" value={formatCurrencyINR(receivedNow, locale)} />
              <Metric label="Customer Due" value={formatCurrencyINR(due, locale)} danger={due > 0} />
            </View>
          </Section>
        </MotionView>

        {/* 5. Notes */}
        <MotionView delay={100} duration={320} translateY={14}>
          <Section title="5. Sale Notes">
            <TextInput
              style={[styles.input, styles.multiline]}
              multiline
              value={d.notes}
              onChangeText={(v) => patch({ notes: v })}
              placeholder="Sale notes (optional)"
              placeholderTextColor="#94A3B8"
            />
            <TextInput
              style={[styles.input, styles.multiline]}
              multiline
              value={d.transportNotes}
              onChangeText={(v) => patch({ transportNotes: v })}
              placeholder="Transport notes (optional)"
              placeholderTextColor="#94A3B8"
            />
          </Section>
        </MotionView>

        <PrimaryButton
          label={busy ? 'Saving Sale…' : 'Save Material Sale'}
          onPress={() => void submit()}
          disabled={busy || onlineRequired || !selectedMaterial?.isTrusted}
        />
      </View>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function Field({
  label,
  value,
  onChangeText,
  placeholder = '0'
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        keyboardType="decimal-pad"
        placeholder={placeholder}
        placeholderTextColor="#94A3B8"
      />
    </View>
  );
}

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, selected && styles.chipSelected]}>
      <Text style={[styles.chipText, selected && styles.chipTextSelected]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

function Metric({ label, value, danger = false }: { label: string; value: string; danger?: boolean }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={[styles.metricValue, danger && styles.danger]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { backgroundColor: '#C8EAD9' },
  content: { padding: 0, backgroundColor: '#F8F9FA', flexGrow: 1, gap: 0 },
  body: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 40, gap: 14 },
  warning: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
    borderWidth: 1,
    borderRadius: 14,
    padding: 12
  },
  warningText: { color: '#92400E', fontSize: 12.5, lineHeight: 18, fontWeight: '600' },
  offline: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: 14,
    padding: 12
  },
  offlineText: { color: '#B91C1C', fontSize: 12.5, lineHeight: 18, fontWeight: '700' },
  message: {
    borderRadius: 14,
    padding: 12,
    borderWidth: 1
  },
  messageError: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  messageSuccess: { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' },
  messageText: { color: '#065F46', fontSize: 13, lineHeight: 18, fontWeight: '700' },
  messageErrorText: { color: '#B91C1C', fontSize: 13, lineHeight: 18, fontWeight: '700' },
  section: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
    gap: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 5,
    elevation: 1
  },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 14,
    color: '#0F172A'
  },
  multiline: { minHeight: 76, textAlignVertical: 'top', paddingTop: 10 },
  field: { gap: 6 },
  label: { fontSize: 12.5, fontWeight: '700', color: '#334155' },
  fieldSubLabel: { fontSize: 12, fontWeight: '700', color: '#475569', marginTop: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    maxWidth: '100%',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 8
  },
  chipSelected: { borderColor: '#0D8A58', backgroundColor: '#ECFDF5' },
  chipText: { fontSize: 12.5, fontWeight: '600', color: '#475569' },
  chipTextSelected: { color: '#047857', fontWeight: '700' },
  loadingBox: { gap: 8 },
  materialSelectorGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  materialOptionPill: {
    flexBasis: '48%',
    flexGrow: 1,
    minWidth: 140,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 10,
    gap: 4,
  },
  materialOptionPillSelected: {
    borderColor: '#0D8A58',
    backgroundColor: '#F0FDF4',
  },
  materialOptionPillHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  materialOptionPillName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E293B',
  },
  materialOptionPillNameSelected: {
    color: '#0D8A58',
    fontWeight: '800',
  },
  checkMarkText: {
    fontSize: 12,
    fontWeight: '900',
    color: '#0D8A58',
  },
  materialOptionStockPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#DCFCE7',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  materialOptionStockPillSelected: {
    backgroundColor: '#0D8A58',
  },
  materialOptionStockPillZero: {
    backgroundColor: '#FEE2E2',
  },
  materialOptionStockText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#166534',
  },
  materialOptionStockTextSelected: {
    color: '#FFFFFF',
  },
  materialOptionStockTextZero: {
    color: '#DC2626',
  },
  selectedMaterialSummaryCard: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 12,
    padding: 10,
    marginTop: 4,
  },
  selectedMaterialSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  selectedMaterialSummaryLeft: {
    gap: 1,
  },
  selectedMaterialSummaryName: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  selectedMaterialSummaryUnit: {
    fontSize: 11,
    color: '#64748B',
  },
  selectedMaterialSummaryRight: {
    alignItems: 'flex-end',
    gap: 1,
  },
  selectedMaterialCostLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
  },
  selectedMaterialCostVal: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0D8A58',
  },
  noMaterialsBox: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FED7AA',
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    gap: 8
  },
  noMaterialsText: { color: '#9A3412', fontSize: 13, fontWeight: '600', textAlign: 'center' },
  settingsLinkBtn: {
    backgroundColor: '#EA580C',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10
  },
  settingsLinkText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },
  linkButton: { alignSelf: 'flex-start', paddingVertical: 4 },
  linkText: { fontSize: 12.5, fontWeight: '800', color: '#0D8A58' },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  metric: {
    minWidth: '46%',
    flexGrow: 1,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 11
  },
  metricLabel: { fontSize: 10.5, fontWeight: '700', color: '#64748B', textTransform: 'uppercase' },
  metricValue: { marginTop: 3, fontSize: 14, fontWeight: '800', color: '#0F172A' },
  danger: { color: '#B91C1C' },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  check: { width: 20, height: 20, borderRadius: 6, borderWidth: 1.5, borderColor: '#94A3B8' },
  checkOn: { backgroundColor: '#0D8A58', borderColor: '#0D8A58' },
  toggleText: { fontSize: 13, color: '#334155', fontWeight: '600' }
});

