import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { PrimaryButton } from '@/design-system/components/PrimaryButton';
import { SkeletonBox } from '@/design-system/components/BrickSkeleton';
import { MotionView, PressableMotion } from '@/design-system/motion/BrickMotion';
import {
  IconLayers,
  SalesHeaderIllustration
} from '@/design-system/components/BrickIcons';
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
  const user = useAuthAccessStore((s) => s.user);
  const canManageSales = user?.role.name === 'Owner' || user?.role.name === 'Manager';
  const qc = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'error' | 'success' | 'info'; text: string } | null>(null);
  const onlineRequired = access === 'OFFLINE_LAST_VERIFIED';

  const materials = useQuery({
    queryKey: ['sales', 'material-options', plantId, 'settings'],
    queryFn: () => salesApi.materialOptions(plantId!, true),
    enabled: Boolean(plantId && !onlineRequired && canManageSales),
    staleTime: 3_000,
    retry: 1
  });

  const rows = materials.data ?? [];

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
      setMessage({ type: 'error', text: 'Default selling rate must be zero or greater.' });
      return;
    }
    if (defaultGstRate !== null && (!Number.isFinite(defaultGstRate) || defaultGstRate < 0 || defaultGstRate > 100)) {
      setMessage({ type: 'error', text: 'GST rate must be between 0 and 100.' });
      return;
    }
    setBusyId(material.materialId);
    setMessage(null);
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
    } finally {
      setBusyId(null);
    }
  };

  const saveBaseline = async (material: SaleMaterialOption) => {
    const d = drafts[material.materialId] ?? fromRow(material);
    const unitCost = Number(d.baselineCost);
    if (!Number.isFinite(unitCost) || unitCost < 0) {
      setMessage({ type: 'error', text: 'Enter a valid inventory unit cost.' });
      return;
    }
    if (d.baselineReason.trim().length < 3) {
      setMessage({ type: 'error', text: 'Enter a reason for the valuation baseline (min 3 chars).' });
      return;
    }
    if (!plantId) return;
    setBusyId(material.materialId);
    setMessage(null);
    try {
      await salesApi.setMaterialValuationBaseline(material.materialId, { plantId, unitCost, reason: d.baselineReason.trim() });
      await refresh();
      setMessage({ type: 'success', text: `${material.name} inventory cost baseline confirmed.` });
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.userMessage ?? err?.message ?? 'Could not confirm valuation baseline.' });
    } finally {
      setBusyId(null);
    }
  };

  if (!canManageSales) {
    return (
      <Screen style={styles.safe} contentStyle={styles.content} scroll={true}>
        <BrickScreenHeader
          title="Material Sale Settings"
          subtitle="Restricted setting"
          showBack={true}
          onBack={() => router.back()}
          delay={0}
        />
        <View style={styles.body}>
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>Only Owner or Manager accounts can change material sale settings or inventory valuation baselines.</Text>
          </View>
        </View>
      </Screen>
    );
  }

  return (
    <Screen style={styles.safe} contentStyle={styles.content} scroll={true}>
      <BrickScreenHeader
        title="Material Sale Settings"
        subtitle="Choose materials you can sell & cost baseline"
        illustration={<SalesHeaderIllustration width={100} height={88} />}
        showBack={true}
        onBack={() => router.back()}
        delay={0}
      />
      <View style={styles.body}>
        {/* Compact Guidance Banner */}
        <View style={styles.notice}>
          <Text style={styles.noticeText}>
            Material sales are currently Non-GST in this release. HSN & GST fields are stored for future item-level GST invoicing.
          </Text>
        </View>

        {onlineRequired ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>Internet is required to change sellability or confirm inventory valuation.</Text>
          </View>
        ) : null}

        {message ? (
          <View style={[styles.message, message.type === 'error' ? styles.errorBox : styles.successBox]}>
            <Text style={message.type === 'error' ? styles.errorText : styles.successText}>{message.text}</Text>
          </View>
        ) : null}

        {!plantId ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>Please select an active plant first.</Text>
          </View>
        ) : null}

        {/* LOADING STATE */}
        {materials.isLoading ? (
          <View style={styles.loadingContainer}>
            <SkeletonBox height={110} borderRadius={16} />
            <SkeletonBox height={110} borderRadius={16} />
            <SkeletonBox height={110} borderRadius={16} />
          </View>
        ) : null}

        {/* ERROR STATE */}
        {materials.isError ? (
          <View style={styles.errorCard}>
            <Text style={styles.errorTitle}>Unable to load material settings</Text>
            <Text style={styles.errorSub}>Please check your network connection and try again.</Text>
            <PressableMotion style={styles.retryBtn} onPress={() => void materials.refetch()}>
              <Text style={styles.retryBtnText}>Retry Loading</Text>
            </PressableMotion>
          </View>
        ) : null}

        {/* EMPTY STATE */}
        {!materials.isLoading && !materials.isError && rows.length === 0 && plantId && !onlineRequired ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconWrap}>
              <IconLayers size={28} color="#0D8A58" />
            </View>
            <Text style={styles.emptyTitle}>No Materials Available for Sale</Text>
            <Text style={styles.emptyDesc}>
              Add raw materials in Master Data or record raw material purchases before configuring material sales.
            </Text>
            <PressableMotion
              style={styles.emptyAction}
              scaleOnPress={0.98}
              onPress={() => router.push('/masters')}
            >
              <Text style={styles.emptyActionText}>Manage Masters →</Text>
            </PressableMotion>
          </View>
        ) : null}

        {/* LOADED STATE */}
        {!materials.isLoading && !materials.isError && rows.length > 0 ? (
          <View style={styles.materialsList}>
            <Text style={styles.sectionHeader}>Plant Raw Materials ({rows.length})</Text>
            {rows.map((row, index) => {
              const d = drafts[row.materialId] ?? fromRow(row);
              const open = selectedId === row.materialId;
              const isTrusted = row.costStatus === 'TRUSTED';
              const inStockQty = Number(row.currentQuantity ?? 0);

              return (
                <MotionView key={row.materialId} delay={index * 30} duration={240} translateY={6}>
                  <View style={[styles.card, open && styles.cardActive]}>
                    <Pressable
                      style={styles.cardHeaderPressable}
                      onPress={() => setSelectedId(open ? null : row.materialId)}
                    >
                      <View style={styles.rowBetween}>
                        <View style={styles.flex}>
                          <Text style={styles.name}>{row.name}</Text>
                          <Text style={styles.stockText}>
                            {formatNumber(inStockQty, locale)} {row.unitCode} in stock
                          </Text>
                        </View>
                        <View style={styles.badgesCol}>
                          <Text style={[styles.badge, d.isSellable ? styles.badgeOn : styles.badgeOff]}>
                            {d.isSellable ? 'SELLABLE' : 'DISABLED'}
                          </Text>
                          <Text style={[styles.costBadge, isTrusted ? styles.costBadgeTrusted : styles.costBadgeWarn]}>
                            {isTrusted ? 'TRUSTED WAC' : 'COST BASELINE NEEDED'}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.cardFooterHint}>
                        <Text style={styles.costText}>
                          {isTrusted
                            ? `Avg cost: ${formatCurrencyINR(Number(row.averageUnitCost ?? 0), locale)} / ${row.unitCode}`
                            : 'Baseline confirmation required before sale'}
                        </Text>
                        <Text style={styles.chevron}>{open ? '▲ Collapse' : '▼ Configure'}</Text>
                      </View>
                    </Pressable>

                    {open ? (
                      <View style={styles.editor}>
                        <View style={styles.divider} />

                        {/* Sellable Toggle */}
                        <Pressable
                          style={styles.toggleRow}
                          onPress={() => patch(row, { isSellable: !d.isSellable })}
                        >
                          <View style={[styles.toggle, d.isSellable && styles.toggleOn]}>
                            <View style={[styles.knob, d.isSellable && styles.knobOn]} />
                          </View>
                          <View style={styles.toggleLabelWrap}>
                            <Text style={styles.toggleTitle}>Allow Direct Resale</Text>
                            <Text style={styles.toggleSubtitle}>
                              Enable this raw material to be sold directly from stock
                            </Text>
                          </View>
                        </Pressable>

                        <Field
                          label={`Default Selling Rate (₹ per ${row.unitCode})`}
                          value={d.defaultSaleRate}
                          onChangeText={(value) => patch(row, { defaultSaleRate: value })}
                          keyboardType="decimal-pad"
                          placeholder="e.g. 380"
                        />

                        <Field
                          label="Sales Description (optional)"
                          value={d.salesDescription}
                          onChangeText={(value) => patch(row, { salesDescription: value })}
                          placeholder="e.g. Grade 53 OPC Cement bags"
                        />

                        <View style={styles.taxFieldsRow}>
                          <View style={styles.taxCol}>
                            <Field
                              label="HSN Code"
                              value={d.hsnCode}
                              onChangeText={(value) => patch(row, { hsnCode: value })}
                              placeholder="e.g. 2523"
                            />
                          </View>
                          <View style={styles.taxCol}>
                            <Field
                              label="GST Rate (%)"
                              value={d.defaultGstRate}
                              onChangeText={(value) => patch(row, { defaultGstRate: value })}
                              keyboardType="decimal-pad"
                              placeholder="e.g. 18"
                            />
                          </View>
                        </View>

                        <PrimaryButton
                          label={busyId === row.materialId ? 'Saving settings…' : 'Save Sale Settings'}
                          onPress={() => void saveConfig(row)}
                          disabled={Boolean(busyId) || onlineRequired}
                        />

                        {/* Baseline Valuation Confirmation if Untrusted */}
                        {!isTrusted ? (
                          <View style={styles.baselineBox}>
                            <View style={styles.baselineHeader}>
                              <Text style={styles.baselineTitle}>Confirm Inventory Cost Baseline</Text>
                              <Text style={styles.baselineSubtitle}>
                                Required once for unverified stock to establish accurate COGS & gross margin tracking.
                              </Text>
                            </View>
                            <Field
                              label={`Unit Cost (₹ per ${row.unitCode})`}
                              value={d.baselineCost}
                              onChangeText={(value) => patch(row, { baselineCost: value })}
                              keyboardType="decimal-pad"
                              placeholder="e.g. 320"
                            />
                            <Field
                              label="Reason for Baseline Confirmation"
                              value={d.baselineReason}
                              onChangeText={(value) => patch(row, { baselineReason: value })}
                              placeholder="e.g. Initial verified physical stock intake"
                            />
                            <PrimaryButton
                              label={busyId === row.materialId ? 'Confirming…' : 'Confirm Valuation Baseline'}
                              onPress={() => void saveBaseline(row)}
                              disabled={Boolean(busyId) || onlineRequired}
                            />
                          </View>
                        ) : null}
                      </View>
                    ) : null}
                  </View>
                </MotionView>
              );
            })}
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

function Field({
  label,
  value,
  onChangeText,
  keyboardType = 'default',
  placeholder = ''
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  keyboardType?: 'default' | 'decimal-pad';
  placeholder?: string;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType}
        placeholder={placeholder}
        placeholderTextColor="#94A3B8"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { backgroundColor: '#C8EAD9' },
  content: { padding: 0, backgroundColor: '#F8F9FA', flexGrow: 1 },
  body: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 40, gap: 14 },
  notice: {
    borderWidth: 1,
    borderColor: '#FDE68A',
    backgroundColor: '#FFFBEB',
    borderRadius: 14,
    padding: 12
  },
  noticeText: {
    color: '#92400E',
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: '600'
  },
  message: { borderRadius: 12, padding: 12 },
  errorBox: {
    borderWidth: 1,
    borderColor: '#FECACA',
    backgroundColor: '#FEF2F2',
    borderRadius: 12,
    padding: 12
  },
  errorText: { color: '#B91C1C', fontSize: 13, fontWeight: '600' },
  successBox: {
    borderWidth: 1,
    borderColor: '#A7F3D0',
    backgroundColor: '#ECFDF5',
    borderRadius: 12,
    padding: 12
  },
  successText: { color: '#065F46', fontSize: 13, fontWeight: '700' },
  loadingContainer: { gap: 12 },
  errorCard: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    gap: 8
  },
  errorTitle: { color: '#991B1B', fontSize: 16, fontWeight: '800' },
  errorSub: { color: '#B91C1C', fontSize: 13, textAlign: 'center' },
  retryBtn: {
    marginTop: 8,
    backgroundColor: '#B91C1C',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10
  },
  retryBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 18,
    padding: 28,
    alignItems: 'center',
    gap: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1
  },
  emptyIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4
  },
  emptyTitle: { color: '#0F172A', fontSize: 17, fontWeight: '800' },
  emptyDesc: {
    color: '#64748B',
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    maxWidth: 280
  },
  emptyAction: {
    marginTop: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8
  },
  emptyActionText: { color: '#0D8A58', fontSize: 13.5, fontWeight: '800' },
  sectionHeader: {
    fontSize: 14,
    fontWeight: '800',
    color: '#334155',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 2
  },
  materialsList: { gap: 12 },
  card: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    padding: 16,
    gap: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 5,
    elevation: 1
  },
  cardActive: {
    borderColor: '#0D8A58',
    backgroundColor: '#FCFDFD'
  },
  cardHeaderPressable: { gap: 8 },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10
  },
  flex: { flex: 1 },
  name: { color: '#0F172A', fontWeight: '800', fontSize: 16.5 },
  stockText: { color: '#047857', fontSize: 12.5, fontWeight: '700', marginTop: 2 },
  badgesCol: { alignItems: 'flex-end', gap: 4 },
  badge: {
    fontSize: 10,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 999,
    overflow: 'hidden'
  },
  badgeOn: { color: '#065F46', backgroundColor: '#D1FAE5' },
  badgeOff: { color: '#64748B', backgroundColor: '#F1F5F9' },
  costBadge: {
    fontSize: 9.5,
    fontWeight: '700',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
    overflow: 'hidden'
  },
  costBadgeTrusted: { color: '#047857', backgroundColor: '#ECFDF5' },
  costBadgeWarn: { color: '#B45309', backgroundColor: '#FFFBEB' },
  cardFooterHint: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4
  },
  costText: { color: '#64748B', fontSize: 12, fontWeight: '500' },
  chevron: { color: '#0D8A58', fontSize: 12, fontWeight: '700' },
  divider: { height: 1, backgroundColor: '#F1F5F9', marginVertical: 4 },
  editor: { gap: 12 },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0'
  },
  toggle: {
    width: 44,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#CBD5E1',
    padding: 2
  },
  toggleOn: { backgroundColor: '#0D8A58' },
  knob: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#FFFFFF' },
  knobOn: { marginLeft: 20 },
  toggleLabelWrap: { flex: 1 },
  toggleTitle: { fontSize: 13.5, fontWeight: '700', color: '#0F172A' },
  toggleSubtitle: { fontSize: 11.5, color: '#64748B', marginTop: 1 },
  field: { gap: 5 },
  label: { color: '#334155', fontWeight: '700', fontSize: 12 },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    fontSize: 14,
    color: '#0F172A',
    backgroundColor: '#FFFFFF'
  },
  taxFieldsRow: { flexDirection: 'row', gap: 10 },
  taxCol: { flex: 1 },
  baselineBox: {
    marginTop: 6,
    borderWidth: 1,
    borderColor: '#FDBA74',
    backgroundColor: '#FFF7ED',
    borderRadius: 14,
    padding: 14,
    gap: 10
  },
  baselineHeader: { gap: 2 },
  baselineTitle: { color: '#9A3412', fontWeight: '800', fontSize: 14 },
  baselineSubtitle: { color: '#C2410C', fontSize: 12, lineHeight: 17 }
});

