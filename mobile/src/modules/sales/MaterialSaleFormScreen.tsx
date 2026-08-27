import React, { useEffect, useMemo, useState } from 'react';
import * as Crypto from 'expo-crypto';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { PrimaryButton } from '@/design-system/components/PrimaryButton';
import { PressableMotion } from '@/design-system/motion/BrickMotion';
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
  customerId: '', materialId: '', quantity: '', rate: '', transport: '0', paymentMode: 'DUE', received: '0',
  paymentMethod: 'CASH', cashierId: '', useAdvance: true, notes: '', transportNotes: ''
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
  const [message, setMessage] = useState<{type:'error'|'info'|'success';text:string}|null>(null);
  const [busy, setBusy] = useState(false);
  const patch = (x: Partial<Draft>) => setD((v) => ({ ...v, ...x }));

  const customers = useDurableOptions<CustomerOption[]>({
    namespace: 'sales:customers', queryKey: ['sales','customers'], queryFn: salesApi.customers, empty: []
  });
  const cashiers = useDurableOptions<CashierOption[]>({
    namespace: 'sales:cashiers', queryKey: ['sales','cashiers',plantId], queryFn: () => salesApi.cashiers(plantId ?? undefined), empty: [], plantScoped: true
  });
  const materials = useQuery({
    queryKey: ['sales','material-options',plantId],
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
      if (row) { setDraftId(row.id); setD(row.payload); }
    });
  }, [user]);

  useEffect(() => {
    if (!user || !plantId || (!d.customerId && !d.materialId && !d.quantity)) return;
    const timer = setTimeout(() => {
      void saveDraft({ id: draftId ?? undefined, tenantId: user.tenantId, userId: user.id, plantId, type: 'MATERIAL_SALE_DRAFT', payload: d }).then(setDraftId);
    }, 600);
    return () => clearTimeout(timer);
  }, [d, draftId, plantId, user]);

  const selectedMaterial = materials.data?.find((row) => row.materialId === d.materialId);
  useEffect(() => {
    if (selectedMaterial?.defaultSaleRate && !d.rate) {
      // Async material options intentionally hydrate the default rate for restored drafts.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      patch({ rate: selectedMaterial.defaultSaleRate });
    }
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
    if (!d.customerId) return setMessage({ type: 'error', text: 'Select a customer.' });
    if (!selectedMaterial) return setMessage({ type: 'error', text: 'Select a purchased material.' });
    if (!selectedMaterial.isTrusted || selectedMaterial.costStatus !== 'TRUSTED') return setMessage({ type: 'error', text: 'Confirm this material cost baseline in Material Sale Settings before selling it.' });
    if (!Number.isFinite(quantity) || quantity <= 0) return setMessage({ type: 'error', text: 'Quantity must be greater than zero.' });
    if (!Number.isFinite(rate) || rate < 0) return setMessage({ type: 'error', text: 'Selling rate must be zero or greater.' });
    if (quantity > availableStock) return setMessage({ type: 'error', text: `Insufficient stock. Available ${availableStock} ${selectedMaterial.unitCode}.` });
    if (d.paymentMode === 'PARTIAL' && (receivedNow <= 0 || receivedNow >= afterAdvance)) return setMessage({ type: 'error', text: 'Partial payment must be greater than zero and lower than the remaining amount.' });
    if (receivedNow > afterAdvance) return setMessage({ type: 'error', text: 'Received amount cannot exceed the remaining amount.' });
    if (receivedNow > 0 && !d.cashierId) return setMessage({ type: 'error', text: 'Select a cashier/collector.' });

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
      setD(initialDraft); setDraftId(null);
      setMessage({ type: 'success', text: 'Material sale saved to BrickOps and invoice generated.' });
      const saleId = row?.id ?? row?.sale?.id;
      setTimeout(() => saleId ? router.replace(`/sales/${saleId}`) : router.replace('/sales'), 500);
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.userMessage ?? err?.message ?? 'Could not save material sale.' });
    } finally { setBusy(false); }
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
        <View style={styles.warning}><Text style={styles.warningText}>Non-GST only for direct material resale in this release. GST remains blocked until item-level HSN/tax rules are enabled.</Text></View>
        {onlineRequired ? <View style={styles.offline}><Text style={styles.offlineText}>Internet required: current material stock and cost must be verified before posting this sale.</Text></View> : null}
        {message ? <View style={[styles.message, message.type === 'error' ? styles.messageError : message.type === 'success' ? styles.messageSuccess : null]}><Text style={styles.messageText}>{message.text}</Text></View> : null}

        <Section title="1. Customer">
          <TextInput style={styles.input} value={customerSearch} onChangeText={setCustomerSearch} placeholder="Search customer name or mobile" placeholderTextColor="#94A3B8" />
          <View style={styles.chips}>
            {filteredCustomers.map((row) => <Chip key={row.id} label={row.name} selected={d.customerId === row.id} onPress={() => patch({ customerId: row.id })} />)}
          </View>
        </Section>

        <Section title="2. Purchased material">
          {materials.isLoading ? <Text style={styles.muted}>Loading current material stock…</Text> : null}
          {(materials.data ?? []).map((row) => (
            <PressableMotion key={row.materialId} scaleOnPress={0.99} style={[styles.materialCard, d.materialId === row.materialId && styles.materialSelected]} onPress={() => patch({ materialId: row.materialId, rate: row.defaultSaleRate ?? '' })}>
              <View style={styles.rowBetween}><Text style={styles.materialName}>{row.name}</Text><Text style={styles.stock}>{row.currentQuantity} {row.unitCode}</Text></View>
              <Text style={styles.muted}>{row.costStatus === 'TRUSTED' ? `Avg cost ${formatCurrencyINR(Number(row.averageUnitCost ?? 0), locale)} / ${row.unitCode}` : 'Cost baseline needs confirmation'}</Text>
            </PressableMotion>
          ))}
          {!materials.isLoading && (materials.data?.length ?? 0) === 0 ? <Text style={styles.muted}>No material is enabled for direct sale. Open Material Sale Settings.</Text> : null}
          <Pressable style={styles.linkButton} onPress={() => router.push('/sales/material-settings')}><Text style={styles.linkText}>Material Sale Settings</Text></Pressable>
        </Section>

        <Section title="3. Quantity & selling rate">
          <Field label={`Quantity${selectedMaterial ? ` (${selectedMaterial.unitCode})` : ''}`} value={d.quantity} onChangeText={(v) => patch({ quantity: v })} />
          <Field label="Selling rate" value={d.rate} onChangeText={(v) => patch({ rate: v })} />
          <Field label="Transport charge" value={d.transport} onChangeText={(v) => patch({ transport: v })} />
          {selectedMaterial ? <View style={styles.metrics}>
            <Metric label="Available" value={`${formatNumber(availableStock, locale)} ${selectedMaterial.unitCode}`} />
            <Metric label="Sale value" value={formatCurrencyINR(subtotal, locale)} />
            <Metric label="Est. COGS" value={estimatedCost === null ? 'Confirm cost' : formatCurrencyINR(estimatedCost, locale)} />
            <Metric label="Est. margin" value={margin === null ? '—' : formatCurrencyINR(margin, locale)} danger={margin !== null && margin < 0} />
          </View> : null}
        </Section>

        <Section title="4. Settlement">
          {availableAdvance > 0 ? <Pressable style={styles.toggle} onPress={() => patch({ useAdvance: !d.useAdvance })}><View style={[styles.check, d.useAdvance && styles.checkOn]} /><Text style={styles.toggleText}>Use customer advance ({formatCurrencyINR(availableAdvance, locale)})</Text></Pressable> : null}
          <View style={styles.chips}>
            {(['DUE','PARTIAL','PAID'] as PaymentMode[]).map((mode) => <Chip key={mode} label={mode === 'PAID' ? 'Receive full' : mode === 'PARTIAL' ? 'Partial' : 'Due'} selected={d.paymentMode === mode} onPress={() => patch({ paymentMode: mode })} />)}
          </View>
          {d.paymentMode === 'PARTIAL' ? <Field label="Received amount" value={d.received} onChangeText={(v) => patch({ received: v })} /> : null}
          {receivedNow > 0 ? <>
            <View style={styles.chips}>{(['CASH','UPI','BANK_TRANSFER','CHEQUE'] as PaymentMethod[]).map((m) => <Chip key={m} label={m.replace('_',' ')} selected={d.paymentMethod === m} onPress={() => patch({ paymentMethod: m })} />)}</View>
            <Text style={styles.label}>Cashier / collector</Text>
            <View style={styles.chips}>{cashiers.data.filter((c) => c.isActive).map((c) => <Chip key={c.id} label={c.user.fullName} selected={d.cashierId === c.id} onPress={() => patch({ cashierId: c.id })} />)}</View>
          </> : null}
          <View style={styles.metrics}>
            <Metric label="Total" value={formatCurrencyINR(total, locale)} />
            <Metric label="Advance used" value={formatCurrencyINR(advanceApplied, locale)} />
            <Metric label="Received now" value={formatCurrencyINR(receivedNow, locale)} />
            <Metric label="Customer due" value={formatCurrencyINR(due, locale)} danger={due > 0} />
          </View>
        </Section>

        <Section title="5. Notes">
          <TextInput style={[styles.input, styles.multiline]} multiline value={d.notes} onChangeText={(v) => patch({ notes: v })} placeholder="Sale notes (optional)" placeholderTextColor="#94A3B8" />
          <TextInput style={[styles.input, styles.multiline]} multiline value={d.transportNotes} onChangeText={(v) => patch({ transportNotes: v })} placeholder="Transport notes (optional)" placeholderTextColor="#94A3B8" />
        </Section>

        <PrimaryButton label={busy ? 'Saving…' : 'Save Material Sale'} onPress={() => void submit()} disabled={busy || onlineRequired || !selectedMaterial?.isTrusted} />
      </View>
    </Screen>
  );
}

function Section({ title, children }: { title:string; children:React.ReactNode }) { return <View style={styles.section}><Text style={styles.sectionTitle}>{title}</Text>{children}</View>; }
function Field({ label, value, onChangeText }: { label:string; value:string; onChangeText:(v:string)=>void }) { return <View style={styles.field}><Text style={styles.label}>{label}</Text><TextInput style={styles.input} value={value} onChangeText={onChangeText} keyboardType="decimal-pad" placeholder="0" placeholderTextColor="#94A3B8" /></View>; }
function Chip({ label, selected, onPress }: { label:string; selected:boolean; onPress:()=>void }) { return <Pressable onPress={onPress} style={[styles.chip, selected && styles.chipSelected]}><Text style={[styles.chipText, selected && styles.chipTextSelected]} numberOfLines={1}>{label}</Text></Pressable>; }
function Metric({ label, value, danger=false }: { label:string; value:string; danger?:boolean }) { return <View style={styles.metric}><Text style={styles.metricLabel}>{label}</Text><Text style={[styles.metricValue,danger&&styles.danger]}>{value}</Text></View>; }

const styles = StyleSheet.create({
  safe:{backgroundColor:'#C8EAD9'}, content:{padding:0,backgroundColor:'#F8F9FA',flexGrow:1,gap:0}, body:{padding:18,gap:14},
  warning:{backgroundColor:'#FFFBEB',borderColor:'#FDE68A',borderWidth:1,borderRadius:14,padding:12}, warningText:{color:'#92400E',fontSize:12,lineHeight:18,fontWeight:'600'},
  offline:{backgroundColor:'#FEF2F2',borderColor:'#FECACA',borderWidth:1,borderRadius:14,padding:12}, offlineText:{color:'#B91C1C',fontSize:12,lineHeight:18,fontWeight:'700'},
  message:{backgroundColor:'#EFF6FF',borderColor:'#BFDBFE',borderWidth:1,borderRadius:14,padding:12}, messageError:{backgroundColor:'#FEF2F2',borderColor:'#FECACA'}, messageSuccess:{backgroundColor:'#ECFDF5',borderColor:'#A7F3D0'}, messageText:{color:'#334155',fontSize:13,lineHeight:18},
  section:{backgroundColor:'#FFFFFF',borderColor:'#E2E8F0',borderWidth:1,borderRadius:16,padding:14,gap:10}, sectionTitle:{fontSize:16,fontWeight:'800',color:'#0F172A'},
  input:{borderWidth:1,borderColor:'#CBD5E1',backgroundColor:'#FFFFFF',borderRadius:12,paddingHorizontal:12,paddingVertical:11,fontSize:14,color:'#0F172A'}, multiline:{minHeight:76,textAlignVertical:'top'}, field:{gap:5},label:{fontSize:12,fontWeight:'700',color:'#475569'},
  chips:{flexDirection:'row',flexWrap:'wrap',gap:8}, chip:{maxWidth:'100%',borderWidth:1,borderColor:'#CBD5E1',backgroundColor:'#FFFFFF',borderRadius:999,paddingHorizontal:12,paddingVertical:8}, chipSelected:{borderColor:'#0D8A58',backgroundColor:'#ECFDF5'}, chipText:{fontSize:12,fontWeight:'600',color:'#475569'},chipTextSelected:{color:'#047857'},
  materialCard:{borderWidth:1,borderColor:'#E2E8F0',backgroundColor:'#FFFFFF',borderRadius:14,padding:12,gap:5},materialSelected:{borderColor:'#10B981',backgroundColor:'#ECFDF5'},rowBetween:{flexDirection:'row',justifyContent:'space-between',gap:10},materialName:{fontSize:14,fontWeight:'800',color:'#0F172A',flex:1},stock:{fontSize:12,fontWeight:'800',color:'#047857'},muted:{fontSize:12,color:'#64748B'},
  linkButton:{alignSelf:'flex-start',paddingVertical:6},linkText:{fontSize:12,fontWeight:'800',color:'#C2410C'},
  metrics:{flexDirection:'row',flexWrap:'wrap',gap:8},metric:{minWidth:'46%',flexGrow:1,backgroundColor:'#F8FAFC',borderRadius:12,padding:10},metricLabel:{fontSize:10,fontWeight:'700',color:'#64748B',textTransform:'uppercase'},metricValue:{marginTop:3,fontSize:13,fontWeight:'800',color:'#0F172A'},danger:{color:'#B91C1C'},
  toggle:{flexDirection:'row',alignItems:'center',gap:9},check:{width:18,height:18,borderRadius:5,borderWidth:1,borderColor:'#94A3B8'},checkOn:{backgroundColor:'#0D8A58',borderColor:'#0D8A58'},toggleText:{fontSize:13,color:'#334155',fontWeight:'600'}
});
