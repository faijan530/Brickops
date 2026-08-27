import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { PrimaryButton } from '@/design-system/components/PrimaryButton';
import { useAppStore } from '@/core/state/app-store';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { formatCurrencyINR, formatNumber } from '@/core/i18n';
import { salesApi, type SaleMaterialOption } from './api';

type Draft = {
  isSellable: boolean;
  defaultSaleRate: string;
  salesDescription: string;
  hsnCode: string;
  defaultGstRate: string;
  baselineCost: string;
  baselineReason: string;
};

function fromRow(row: SaleMaterialOption): Draft {
  return {
    isSellable: row.isSellable,
    defaultSaleRate: row.defaultSaleRate ?? '',
    salesDescription: row.salesDescription ?? '',
    hsnCode: row.hsnCode ?? '',
    defaultGstRate: row.defaultGstRate ?? '',
    baselineCost: row.averageUnitCost ?? '',
    baselineReason: ''
  };
}

export function MaterialSaleSettingsScreen() {
  const plantId = useAppStore((s) => s.activePlantId);
  const locale = useAppStore((s) => s.locale) ?? 'en-IN';
  const access = useAuthAccessStore((s) => s.mode);
  const qc = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'error' | 'success' | 'info'; text: string } | null>(null);
  const onlineRequired = access === 'OFFLINE_LAST_VERIFIED';

  const materials = useQuery({
    queryKey: ['sales', 'material-options', plantId, 'settings'],
    queryFn: () => salesApi.materialOptions(plantId!, true),
    enabled: Boolean(plantId && !onlineRequired),
    staleTime: 3_000,
    retry: 1
  });

  const rows = materials.data ?? [];
  const selected = useMemo(() => rows.find((row) => row.materialId === selectedId) ?? null, [rows, selectedId]);
  const draft = selected ? (drafts[selected.materialId] ?? fromRow(selected)) : null;

  const patch = (material: SaleMaterialOption, next: Partial<Draft>) => {
    setDrafts((current) => ({
      ...current,
      [material.materialId]: { ...(current[material.materialId] ?? fromRow(material)), ...next }
    }));
  };

  const refresh = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['sales', 'material-options'] }),
      qc.invalidateQueries({ queryKey: ['inventory'] })
    ]);
    await materials.refetch();
  };

  const saveConfig = async (material: SaleMaterialOption) => {
    const d = drafts[material.materialId] ?? fromRow(material);
    const defaultSaleRate = d.defaultSaleRate.trim() ? Number(d.defaultSaleRate) : null;
    const defaultGstRate = d.defaultGstRate.trim() ? Number(d.defaultGstRate) : null;
    if (defaultSaleRate !== null && (!Number.isFinite(defaultSaleRate) || defaultSaleRate < 0)) {
      setMessage({ type: 'error', text: 'Default selling rate must be zero or greater.' }); return;
    }
    if (defaultGstRate !== null && (!Number.isFinite(defaultGstRate) || defaultGstRate < 0 || defaultGstRate > 100)) {
      setMessage({ type: 'error', text: 'GST rate must be between 0 and 100.' }); return;
    }
    setBusyId(material.materialId); setMessage(null);
    try {
      await salesApi.updateMaterialConfig(material.materialId, {
        isSellable: d.isSellable,
        defaultSaleRate,
        salesDescription: d.salesDescription.trim() || null,
        hsnCode: d.hsnCode.trim() || null,
        defaultGstRate
      });
      await refresh();
      setMessage({ type: 'success', text: `${material.name} sale settings saved.` });
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.userMessage ?? err?.message ?? 'Could not save material settings.' });
    } finally { setBusyId(null); }
  };

  const saveBaseline = async (material: SaleMaterialOption) => {
    const d = drafts[material.materialId] ?? fromRow(material);
    const unitCost = Number(d.baselineCost);
    if (!Number.isFinite(unitCost) || unitCost < 0) {
      setMessage({ type: 'error', text: 'Enter a valid inventory unit cost.' }); return;
    }
    if (d.baselineReason.trim().length < 3) {
      setMessage({ type: 'error', text: 'Enter a reason for the valuation baseline.' }); return;
    }
    if (!plantId) return;
    setBusyId(material.materialId); setMessage(null);
    try {
      await salesApi.setMaterialValuationBaseline(material.materialId, { plantId, unitCost, reason: d.baselineReason.trim() });
      await refresh();
      setMessage({ type: 'success', text: `${material.name} inventory cost baseline confirmed.` });
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.userMessage ?? err?.message ?? 'Could not confirm valuation baseline.' });
    } finally { setBusyId(null); }
  };

  return (
    <Screen style={styles.safe} contentStyle={styles.content} scroll={true}>
      <BrickScreenHeader title="Material Sale Settings" subtitle="Choose sellable materials and confirm stock cost" showBack={true} onBack={() => router.back()} delay={0} />
      <View style={styles.body}>
        <View style={styles.notice}><Text style={styles.noticeText}>Direct purchased-material sale is Non-GST only in this release. HSN/GST fields may be stored for future item-level GST invoicing, but GST material invoices remain blocked.</Text></View>
        {onlineRequired ? <View style={styles.errorBox}><Text style={styles.errorText}>Internet is required to change sellability or inventory valuation.</Text></View> : null}
        {message ? <View style={[styles.message, message.type === 'error' ? styles.errorBox : styles.successBox]}><Text style={message.type === 'error' ? styles.errorText : styles.successText}>{message.text}</Text></View> : null}
        {!plantId ? <Text style={styles.muted}>Select an active plant first.</Text> : null}
        {materials.isLoading ? <Text style={styles.muted}>Loading material settings…</Text> : null}

        {rows.map((row) => {
          const d = drafts[row.materialId] ?? fromRow(row);
          const open = selectedId === row.materialId;
          return <View key={row.materialId} style={styles.card}>
            <Pressable onPress={() => setSelectedId(open ? null : row.materialId)}>
              <View style={styles.rowBetween}><View style={styles.flex}><Text style={styles.name}>{row.name}</Text><Text style={styles.muted}>{formatNumber(Number(row.currentQuantity ?? 0), locale)} {row.unitCode} in stock</Text></View><Text style={[styles.badge, row.isSellable ? styles.badgeOn : styles.badgeOff]}>{row.isSellable ? 'SELLABLE' : 'NOT SELLABLE'}</Text></View>
              <Text style={styles.costText}>{row.costStatus === 'TRUSTED' ? `Trusted avg cost: ${formatCurrencyINR(Number(row.averageUnitCost ?? 0), locale)} / ${row.unitCode}` : 'Inventory cost baseline needs confirmation before direct sale.'}</Text>
            </Pressable>
            {open ? <View style={styles.editor}>
              <Pressable style={styles.toggleRow} onPress={() => patch(row, { isSellable: !d.isSellable })}><View style={[styles.toggle, d.isSellable && styles.toggleOn]}><View style={[styles.knob, d.isSellable && styles.knobOn]} /></View><Text style={styles.label}>Allow direct sale from purchased-material stock</Text></Pressable>
              <Field label="Default selling rate" value={d.defaultSaleRate} onChangeText={(value) => patch(row, { defaultSaleRate: value })} keyboardType="decimal-pad" />
              <Field label="Sales description (optional)" value={d.salesDescription} onChangeText={(value) => patch(row, { salesDescription: value })} />
              <Field label="HSN (stored for future GST engine)" value={d.hsnCode} onChangeText={(value) => patch(row, { hsnCode: value })} />
              <Field label="GST rate % (stored, not applied yet)" value={d.defaultGstRate} onChangeText={(value) => patch(row, { defaultGstRate: value })} keyboardType="decimal-pad" />
              <PrimaryButton label={busyId === row.materialId ? 'Saving…' : 'Save Sale Settings'} onPress={() => void saveConfig(row)} disabled={Boolean(busyId) || onlineRequired} />

              {row.costStatus !== 'TRUSTED' ? <View style={styles.baselineBox}>
                <Text style={styles.baselineTitle}>Confirm inventory valuation baseline</Text>
                <Text style={styles.muted}>Use the current average cost per {row.unitCode}. This is required once for legacy/untrusted stock before material resale.</Text>
                <Field label={`Unit cost per ${row.unitCode}`} value={d.baselineCost} onChangeText={(value) => patch(row, { baselineCost: value })} keyboardType="decimal-pad" />
                <Field label="Reason" value={d.baselineReason} onChangeText={(value) => patch(row, { baselineReason: value })} />
                <PrimaryButton label={busyId === row.materialId ? 'Saving…' : 'Confirm Cost Baseline'} onPress={() => void saveBaseline(row)} disabled={Boolean(busyId) || onlineRequired} />
              </View> : null}
            </View> : null}
          </View>;
        })}
        {!materials.isLoading && rows.length === 0 && plantId && !onlineRequired ? <Text style={styles.muted}>No active materials found for this plant.</Text> : null}
      </View>
    </Screen>
  );
}

function Field({ label, value, onChangeText, keyboardType = 'default' }: { label: string; value: string; onChangeText: (value: string) => void; keyboardType?: 'default' | 'decimal-pad' }) {
  return <View style={styles.field}><Text style={styles.label}>{label}</Text><TextInput style={styles.input} value={value} onChangeText={onChangeText} keyboardType={keyboardType} placeholderTextColor="#94A3B8" /></View>;
}

const styles = StyleSheet.create({
  safe: { backgroundColor: '#F8FAFC' }, content: { paddingBottom: 40 }, body: { padding: 16, gap: 12 },
  notice: { borderWidth: 1, borderColor: '#FBBF24', backgroundColor: '#FFFBEB', borderRadius: 14, padding: 12 }, noticeText: { color: '#92400E', fontSize: 12, lineHeight: 18 },
  message: { borderRadius: 12, padding: 11 }, errorBox: { borderWidth: 1, borderColor: '#FCA5A5', backgroundColor: '#FEF2F2', borderRadius: 12, padding: 11 }, errorText: { color: '#B91C1C', fontSize: 12 }, successBox: { borderWidth: 1, borderColor: '#86EFAC', backgroundColor: '#F0FDF4', borderRadius: 12, padding: 11 }, successText: { color: '#166534', fontSize: 12 },
  card: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 16, padding: 14, gap: 8 }, rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }, flex: { flex: 1 }, name: { color: '#0F172A', fontWeight: '700', fontSize: 16 }, muted: { color: '#64748B', fontSize: 12, lineHeight: 18 }, costText: { color: '#475569', fontSize: 12 }, badge: { fontSize: 10, fontWeight: '800', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, overflow: 'hidden' }, badgeOn: { color: '#166534', backgroundColor: '#DCFCE7' }, badgeOff: { color: '#475569', backgroundColor: '#F1F5F9' },
  editor: { borderTopWidth: 1, borderTopColor: '#E2E8F0', paddingTop: 12, gap: 10 }, field: { gap: 5 }, label: { color: '#334155', fontWeight: '600', fontSize: 12, flex: 1 }, input: { minHeight: 44, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, paddingHorizontal: 12, color: '#0F172A', backgroundColor: '#FFFFFF' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 }, toggle: { width: 44, height: 24, borderRadius: 12, backgroundColor: '#CBD5E1', padding: 2 }, toggleOn: { backgroundColor: '#16A34A' }, knob: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#FFFFFF' }, knobOn: { marginLeft: 20 },
  baselineBox: { marginTop: 4, borderWidth: 1, borderColor: '#FED7AA', backgroundColor: '#FFF7ED', borderRadius: 14, padding: 12, gap: 9 }, baselineTitle: { color: '#9A3412', fontWeight: '700', fontSize: 14 }
});
