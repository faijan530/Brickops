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
import { router } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  FileText,
  Layers,
  MinusCircle,
  Package,
  PlusCircle,
  Scale,
  ShieldAlert,
  Sparkles,
} from 'lucide-react-native';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { useAppStore } from '@/core/state/app-store';
import { DEFAULT_LOCALE, formatNumber, isSupportedLocale, type SupportedLocale } from '@/core/i18n';
import { useDurableOptions } from '@/core/storage/use-durable-options';
import { enqueueOutbox } from '@/core/sync/outbox';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { MotionView, PressableMotion } from '@/design-system/motion';
import {
  IconCheck,
  IconShieldAlert,
  InventoryHeaderIllustration,
} from '@/design-system/components/BrickIcons';
import { managementApi, type MasterRow } from '@/modules/management/api';
import { inventoryApi, type AdjustmentPayload } from './api';

const REASON_PRESETS = [
  'Physical count mismatch',
  'Spillage / Handling loss',
  'Moisture / Quality variation',
  'Production discrepancy',
  'Supplier short delivery',
  'Routine stock audit',
  'Other',
];

export function AdjustmentScreen() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const plantId = useAppStore((s) => s.activePlantId);
  const user = useAuthAccessStore((s) => s.user);
  const access = useAuthAccessStore((s) => s.mode);
  const rawLocale = useAppStore((s) => s.locale);
  const locale: SupportedLocale = isSupportedLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE;

  const materials = useDurableOptions<MasterRow[]>({
    namespace: 'adjustment:materials',
    queryKey: ['masters', 'materials'],
    queryFn: managementApi.materials,
    empty: [],
  });

  // Query live stocks to know the current quantity
  const stocksQuery = useQuery({
    queryKey: ['inventory', 'stocks', plantId],
    queryFn: () => inventoryApi.stocks(plantId ?? undefined),
  });

  const [materialId, setMaterialId] = useState('');
  const [adjustmentType, setAdjustmentType] = useState<'INCREMENT' | 'DECREMENT'>('INCREMENT');
  const [quantity, setQuantity] = useState('');
  const [selectedPreset, setSelectedPreset] = useState<string>(REASON_PRESETS[0]!);
  const [customReason, setCustomReason] = useState('');
  const [notes, setNotes] = useState('');

  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  // Selected Material & Live Stock Level
  const selectedMaterial = useMemo(() => {
    return materials.data.find((m) => m.id === materialId);
  }, [materials.data, materialId]);

  const currentStockRecord = useMemo(() => {
    return stocksQuery.data?.find((s) => s.materialId === materialId);
  }, [stocksQuery.data, materialId]);

  const unitCode = selectedMaterial?.unit?.code ?? currentStockRecord?.unit?.code ?? 'TON';
  const currentQtyNum = Number(currentStockRecord?.currentQuantity || 0);

  // Calculate live impact
  const adjQtyNum = Number(quantity || 0);
  const newExpectedQty =
    adjustmentType === 'INCREMENT'
      ? currentQtyNum + adjQtyNum
      : Math.max(0, currentQtyNum - adjQtyNum);

  const effectiveReason =
    selectedPreset === 'Other'
      ? customReason.trim()
      : customReason.trim()
      ? `${selectedPreset} - ${customReason.trim()}`
      : selectedPreset;

  const isFormValid =
    Boolean(plantId) &&
    Boolean(materialId) &&
    adjQtyNum > 0 &&
    Boolean(effectiveReason) &&
    !(adjustmentType === 'DECREMENT' && adjQtyNum > currentQtyNum && currentQtyNum > 0);

  const handleSave = async () => {
    if (!plantId || !user) return;

    if (!materialId || adjQtyNum <= 0 || !effectiveReason) {
      setStatusMessage({
        type: 'error',
        text: t('inventory.adjustValidation', {
          defaultValue: 'Please choose a material, enter a valid quantity, and specify a reason.',
        }),
      });
      return;
    }

    if (adjustmentType === 'DECREMENT' && adjQtyNum > currentQtyNum && currentQtyNum > 0) {
      setStatusMessage({
        type: 'error',
        text: `Cannot decrease stock by ${adjQtyNum} ${unitCode}. Current available stock is only ${currentQtyNum} ${unitCode}.`,
      });
      return;
    }

    const key = Crypto.randomUUID();
    const payload: AdjustmentPayload = {
      plantId,
      materialId,
      adjustmentType,
      quantity: adjQtyNum,
      reason: effectiveReason,
      ...(notes.trim() ? { notes: notes.trim() } : {}),
      idempotencyKey: key,
    };

    setBusy(true);
    setStatusMessage(null);

    try {
      if (access === 'OFFLINE_LAST_VERIFIED') {
        await enqueueOutbox({
          clientMutationId: key,
          operation: 'MATERIAL_ADJUSTMENT_CREATE',
          tenantId: user.tenantId,
          userId: user.id,
          plantId,
          payload,
          aggregateKey: `material:${materialId}`,
        });
        setStatusMessage({
          type: 'success',
          text: t('sync.savedOnPhone', { defaultValue: 'Adjustment queued offline. Will sync automatically.' }),
        });
      } else {
        await inventoryApi.adjust(payload);
        await qc.invalidateQueries({ queryKey: ['inventory'] });
        setStatusMessage({
          type: 'success',
          text: t('sync.savedToBrickOps', { defaultValue: 'Stock balance adjusted successfully!' }),
        });
      }

      setQuantity('');
      setCustomReason('');
      setNotes('');
    } catch {
      setStatusMessage({
        type: 'error',
        text: t('inventory.adjustFailed', { defaultValue: 'Adjustment could not be saved. Please try again.' }),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen style={styles.screenSafeArea} contentStyle={styles.screenContent}>
      {/* 1. Header */}
      <BrickScreenHeader
        title={t('inventory.adjust', { defaultValue: 'Adjust' })}
        subtitle={t('inventory.adjustSubtitle', {
          defaultValue: 'Manually correct plant material balances with audit record',
        })}
        illustration={<InventoryHeaderIllustration width={108} height={96} />}
        showBack={true}
        onBack={() => router.back()}
        delay={0}
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardContainer}
      >
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Status Alert Banner */}
          {statusMessage ? (
            <MotionView delay={10} duration={200} translateY={-4}>
              <View
                style={[
                  styles.alertBox,
                  statusMessage.type === 'success' ? styles.alertSuccess : styles.alertError,
                ]}
              >
                {statusMessage.type === 'success' ? (
                  <IconCheck size={18} color="#0D8A58" />
                ) : (
                  <IconShieldAlert size={18} color="#DC2626" />
                )}
                <Text
                  style={[
                    styles.alertText,
                    statusMessage.type === 'success'
                      ? styles.alertTextSuccess
                      : styles.alertTextError,
                  ]}
                >
                  {statusMessage.text}
                </Text>
              </View>
            </MotionView>
          ) : null}

          {/* SECTION 1: Material Selection */}
          <MotionView delay={30} duration={240} translateY={4}>
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>
                  {t('inventory.material', { defaultValue: 'Material' })}{' '}
                  <Text style={styles.requiredAsterisk}>*</Text>
                </Text>
                <Text style={styles.sectionSubtitle}>
                  Choose the raw material to reconcile
                </Text>
              </View>

              <View style={styles.materialGrid}>
                {materials.data.map((m) => {
                  const isSelected = materialId === m.id;
                  const stockMatch = stocksQuery.data?.find((s) => s.materialId === m.id);
                  const currentStockFormatted = stockMatch
                    ? `${formatNumber(Number(stockMatch.currentQuantity || 0), locale, 0)} ${m.unit?.code ?? ''}`
                    : m.unit?.code ?? '0 TON';

                  return (
                    <PressableMotion
                      key={m.id}
                      scaleOnPress={0.96}
                      style={[
                        styles.materialCard,
                        isSelected && styles.materialCardSelected,
                      ]}
                      onPress={() => {
                        setStatusMessage(null);
                        setMaterialId(m.id);
                      }}
                    >
                      <View
                        style={[
                          styles.materialIconTile,
                          isSelected && styles.materialIconTileSelected,
                        ]}
                      >
                        <Layers
                          size={16}
                          color={isSelected ? '#0D8A58' : '#64748B'}
                          strokeWidth={2}
                        />
                      </View>
                      <View style={styles.materialTextCol}>
                        <Text
                          style={[
                            styles.materialName,
                            isSelected && styles.materialNameSelected,
                          ]}
                          numberOfLines={1}
                        >
                          {m.name}
                        </Text>
                        <Text
                          style={[
                            styles.materialStock,
                            isSelected && styles.materialStockSelected,
                          ]}
                          numberOfLines={1}
                        >
                          {currentStockFormatted}
                        </Text>
                      </View>
                      {isSelected ? (
                        <View style={styles.materialCheckBadge}>
                          <Check size={11} color="#FFFFFF" strokeWidth={3} />
                        </View>
                      ) : null}
                    </PressableMotion>
                  );
                })}
              </View>
            </View>
          </MotionView>

          {/* SECTION 2: Adjustment Direction */}
          <MotionView delay={50} duration={240} translateY={4}>
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>
                  {t('inventory.adjustType', { defaultValue: 'Adjustment type' })}{' '}
                  <Text style={styles.requiredAsterisk}>*</Text>
                </Text>
                <Text style={styles.sectionSubtitle}>
                  Specify whether stock is being added or written off
                </Text>
              </View>

              <View style={styles.typeSelectorRow}>
                {/* Increase Stock Button */}
                <PressableMotion
                  scaleOnPress={0.97}
                  style={[
                    styles.typeButton,
                    adjustmentType === 'INCREMENT' && styles.typeButtonIncrementActive,
                  ]}
                  onPress={() => setAdjustmentType('INCREMENT')}
                >
                  <View
                    style={[
                      styles.typeIconBox,
                      adjustmentType === 'INCREMENT' && styles.typeIconBoxIncrement,
                    ]}
                  >
                    <PlusCircle
                      size={18}
                      color={adjustmentType === 'INCREMENT' ? '#FFFFFF' : '#0D8A58'}
                      strokeWidth={2.4}
                    />
                  </View>
                  <View style={styles.typeTextGroup}>
                    <Text
                      style={[
                        styles.typeTitle,
                        adjustmentType === 'INCREMENT' && styles.typeTitleIncrement,
                      ]}
                    >
                      {t('inventory.increment', { defaultValue: 'Increase stock' })}
                    </Text>
                    <Text style={styles.typeSubtitle}>Found stock, inward surplus</Text>
                  </View>
                </PressableMotion>

                {/* Decrease Stock Button */}
                <PressableMotion
                  scaleOnPress={0.97}
                  style={[
                    styles.typeButton,
                    adjustmentType === 'DECREMENT' && styles.typeButtonDecrementActive,
                  ]}
                  onPress={() => setAdjustmentType('DECREMENT')}
                >
                  <View
                    style={[
                      styles.typeIconBox,
                      adjustmentType === 'DECREMENT' && styles.typeIconBoxDecrement,
                    ]}
                  >
                    <MinusCircle
                      size={18}
                      color={adjustmentType === 'DECREMENT' ? '#FFFFFF' : '#EA580C'}
                      strokeWidth={2.4}
                    />
                  </View>
                  <View style={styles.typeTextGroup}>
                    <Text
                      style={[
                        styles.typeTitle,
                        adjustmentType === 'DECREMENT' && styles.typeTitleDecrement,
                      ]}
                    >
                      {t('inventory.decrement', { defaultValue: 'Decrease stock' })}
                    </Text>
                    <Text style={styles.typeSubtitle}>Spillage, wastage, recount</Text>
                  </View>
                </PressableMotion>
              </View>
            </View>
          </MotionView>

          {/* SECTION 3: Quantity Input & Impact */}
          <MotionView delay={70} duration={240} translateY={4}>
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>
                  {t('inventory.quantity', { defaultValue: 'Quantity' })}{' '}
                  <Text style={styles.unitBadge}>({unitCode})</Text>{' '}
                  <Text style={styles.requiredAsterisk}>*</Text>
                </Text>
                <Text style={styles.sectionSubtitle}>
                  Enter the exact quantity to adjust
                </Text>
              </View>

              <View style={styles.quantityInputWrapper}>
                <TextInput
                  style={styles.quantityInput}
                  placeholder="0.00"
                  placeholderTextColor="#94A3B8"
                  value={quantity}
                  onChangeText={(v) => {
                    setStatusMessage(null);
                    setQuantity(v);
                  }}
                  keyboardType="decimal-pad"
                  autoFocus={false}
                />
                <View style={styles.unitPill}>
                  <Text style={styles.unitPillText}>{unitCode}</Text>
                </View>
              </View>

              {/* Calculated Balance Impact Card */}
              {materialId ? (
                <View style={styles.impactCard}>
                  <View style={styles.impactHeader}>
                    <Scale size={15} color="#0D8A58" strokeWidth={2.2} />
                    <Text style={styles.impactTitle}>Calculated balance impact</Text>
                  </View>

                  <View style={styles.impactFlowRow}>
                    {/* Current */}
                    <View style={styles.impactCol}>
                      <Text style={styles.impactLabel}>Current stock</Text>
                      <Text style={styles.impactValue}>
                        {formatNumber(currentQtyNum, locale, 0)} {unitCode}
                      </Text>
                    </View>

                    {/* Delta Indicator */}
                    <View style={styles.impactArrowCol}>
                      <View
                        style={[
                          styles.deltaBadge,
                          adjustmentType === 'INCREMENT' ? styles.deltaBadgeInc : styles.deltaBadgeDec,
                        ]}
                      >
                        {adjustmentType === 'INCREMENT' ? (
                          <ArrowUpRight size={13} color="#0D8A58" strokeWidth={2.4} />
                        ) : (
                          <ArrowDownRight size={13} color="#EA580C" strokeWidth={2.4} />
                        )}
                        <Text
                          style={[
                            styles.impactDeltaText,
                            adjustmentType === 'INCREMENT' ? styles.deltaPositive : styles.deltaNegative,
                          ]}
                        >
                          {adjustmentType === 'INCREMENT' ? `+${adjQtyNum}` : `-${adjQtyNum}`}
                        </Text>
                      </View>
                    </View>

                    {/* New Expected */}
                    <View style={styles.impactCol}>
                      <Text style={styles.impactLabel}>New balance</Text>
                      <Text style={[styles.impactValue, styles.impactValueNew]}>
                        {formatNumber(newExpectedQty, locale, 0)} {unitCode}
                      </Text>
                    </View>
                  </View>
                </View>
              ) : null}
            </View>
          </MotionView>

          {/* SECTION 4: Reason for Adjustment */}
          <MotionView delay={90} duration={240} translateY={4}>
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>
                  {t('inventory.reason', { defaultValue: 'Reason' })}{' '}
                  <Text style={styles.requiredAsterisk}>*</Text>
                </Text>
                <Text style={styles.sectionSubtitle}>
                  Choose the audit classification for accounting records
                </Text>
              </View>

              <View style={styles.presetChipsWrap}>
                {REASON_PRESETS.map((preset) => {
                  const isSelected = selectedPreset === preset;
                  return (
                    <PressableMotion
                      key={preset}
                      scaleOnPress={0.96}
                      style={[styles.presetChip, isSelected && styles.presetChipActive]}
                      onPress={() => setSelectedPreset(preset)}
                    >
                      <Text
                        style={[styles.presetChipText, isSelected && styles.presetChipTextActive]}
                      >
                        {preset}
                      </Text>
                    </PressableMotion>
                  );
                })}
              </View>

              {/* If "Other" chosen, show required detail input */}
              {selectedPreset === 'Other' ? (
                <View style={styles.otherReasonWrap}>
                  <Text style={styles.subFieldLabel}>
                    {t('inventory.specificReason', { defaultValue: 'Specify reason in detail' })}{' '}
                    <Text style={styles.requiredAsterisk}>*</Text>
                  </Text>
                  <TextInput
                    style={styles.textInput}
                    placeholder="Enter detailed audit reason…"
                    placeholderTextColor="#94A3B8"
                    value={customReason}
                    onChangeText={setCustomReason}
                    autoFocus
                  />
                </View>
              ) : null}
            </View>
          </MotionView>

          {/* SECTION 5: Notes & Remarks */}
          <MotionView delay={110} duration={240} translateY={4}>
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeaderRow}>
                <View style={styles.notesHeaderTitleGroup}>
                  <FileText size={15} color="#64748B" style={{ marginRight: 6 }} />
                  <Text style={styles.sectionTitle}>
                    {t('production.notes', { defaultValue: 'Notes (Optional)' })}
                  </Text>
                </View>
                <Text style={styles.sectionSubtitle}>
                  Audit reference, store manager sign-off, or additional details
                </Text>
              </View>

              <TextInput
                style={[styles.textInput, styles.notesInput]}
                placeholder="e.g. Verified during monthly physical stock audit by store manager"
                placeholderTextColor="#94A3B8"
                value={notes}
                onChangeText={setNotes}
                multiline
                numberOfLines={3}
              />
            </View>
          </MotionView>

          {/* SECTION 6: Submit CTA */}
          <MotionView delay={130} duration={240} translateY={4}>
            <PressableMotion
              scaleOnPress={0.98}
              style={[
                styles.submitButton,
                (!isFormValid || busy) && styles.submitButtonDisabled,
              ]}
              onPress={() => void handleSave()}
              disabled={!isFormValid || busy}
            >
              {busy ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <>
                  <Scale size={18} color="#FFFFFF" strokeWidth={2.4} />
                  <Text style={styles.submitButtonText}>
                    {t('inventory.saveAdjustment', { defaultValue: 'Save stock adjustment' })}
                  </Text>
                </>
              )}
            </PressableMotion>
          </MotionView>

          <View style={styles.bottomSpacer} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenSafeArea: {
    backgroundColor: '#C8EAD9',
  },
  screenContent: {
    padding: 0,
    backgroundColor: '#F8FAFC',
    flexGrow: 1,
  },
  keyboardContainer: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 40,
  },

  // Alert Banner
  alertBox: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 14,
    gap: 10,
    marginBottom: 12,
  },
  alertSuccess: {
    backgroundColor: '#E8F8F0',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  alertError: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  alertText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  alertTextSuccess: {
    color: '#065F46',
  },
  alertTextError: {
    color: '#991B1B',
  },

  // Section Cards
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    marginBottom: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },
  sectionHeaderRow: {
    marginBottom: 10,
  },
  notesHeaderTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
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
    marginTop: 2,
  },
  requiredAsterisk: {
    color: '#DC2626',
    fontWeight: '700',
  },
  unitBadge: {
    color: '#0D8A58',
    fontWeight: '700',
  },
  subFieldLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
  },

  // Material Selection Grid
  materialGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  materialCard: {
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
  materialCardSelected: {
    borderColor: '#0D8A58',
    backgroundColor: '#F0FDF4',
  },
  materialIconTile: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  materialIconTileSelected: {
    backgroundColor: '#DCFCE7',
  },
  materialTextCol: {
    flex: 1,
  },
  materialName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
  materialNameSelected: {
    color: '#0D8A58',
  },
  materialStock: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 1,
  },
  materialStockSelected: {
    color: '#047857',
  },
  materialCheckBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#0D8A58',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Adjustment Type Selector
  typeSelectorRow: {
    flexDirection: 'row',
    gap: 10,
  },
  typeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 10,
    gap: 8,
  },
  typeButtonIncrementActive: {
    backgroundColor: '#F0FDF4',
    borderColor: '#0D8A58',
  },
  typeButtonDecrementActive: {
    backgroundColor: '#FFF7ED',
    borderColor: '#EA580C',
  },
  typeIconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeIconBoxIncrement: {
    backgroundColor: '#0D8A58',
  },
  typeIconBoxDecrement: {
    backgroundColor: '#EA580C',
  },
  typeTextGroup: {
    flex: 1,
  },
  typeTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
  typeTitleIncrement: {
    color: '#0D8A58',
  },
  typeTitleDecrement: {
    color: '#EA580C',
  },
  typeSubtitle: {
    fontSize: 10.5,
    color: '#94A3B8',
    marginTop: 2,
    lineHeight: 14,
  },

  // Quantity Input
  quantityInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingHorizontal: 14,
    height: 54,
  },
  quantityInput: {
    flex: 1,
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
  },
  unitPill: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  unitPillText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0D8A58',
    textTransform: 'uppercase',
  },

  // Impact Card
  impactCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    marginTop: 12,
    gap: 8,
  },
  impactHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  impactTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  impactFlowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  impactCol: {
    flex: 1,
    alignItems: 'center',
  },
  impactLabel: {
    fontSize: 10.5,
    color: '#64748B',
    fontWeight: '600',
    marginBottom: 2,
  },
  impactValue: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#334155',
  },
  impactValueNew: {
    color: '#0D8A58',
    fontWeight: '800',
  },
  impactArrowCol: {
    paddingHorizontal: 6,
    alignItems: 'center',
  },
  deltaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  deltaBadgeInc: {
    backgroundColor: '#DCFCE7',
  },
  deltaBadgeDec: {
    backgroundColor: '#FFEDD5',
  },
  impactDeltaText: {
    fontSize: 12,
    fontWeight: '800',
  },
  deltaPositive: {
    color: '#0D8A58',
  },
  deltaNegative: {
    color: '#EA580C',
  },

  // Preset Reason Chips
  presetChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  presetChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
  },
  presetChipActive: {
    backgroundColor: '#F0FDF4',
    borderColor: '#0D8A58',
  },
  presetChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  presetChipTextActive: {
    color: '#0D8A58',
    fontWeight: '700',
  },
  otherReasonWrap: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },

  // Inputs
  textInput: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 13.5,
    color: '#0F172A',
  },
  notesInput: {
    height: 70,
    textAlignVertical: 'top',
  },

  // Submit Button
  submitButton: {
    backgroundColor: '#0D8A58',
    height: 52,
    borderRadius: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#0D8A58',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
    marginTop: 4,
  },
  submitButtonDisabled: {
    opacity: 0.5,
    backgroundColor: '#94A3B8',
    shadowOpacity: 0,
    elevation: 0,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  bottomSpacer: {
    height: 32,
  },
});
