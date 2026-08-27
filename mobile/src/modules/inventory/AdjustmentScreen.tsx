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
import { useAuthAccessStore } from '@/core/auth/access-state';
import { useAppStore } from '@/core/state/app-store';
import { DEFAULT_LOCALE, formatNumber, isSupportedLocale, type SupportedLocale } from '@/core/i18n';
import { useDurableOptions } from '@/core/storage/use-durable-options';
import { enqueueOutbox } from '@/core/sync/outbox';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { OptionChips } from '@/design-system/components/OptionChips';
import { MotionView, PressableMotion } from '@/design-system/motion';
import {
  IconCheck,
  IconMaterialSilo,
  IconScaleAdjust,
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
        title={t('inventory.adjust', { defaultValue: 'Adjust stock' })}
        subtitle={t('inventory.adjustSubtitle', {
          defaultValue: 'Manually correct plant material balances with audit record',
        })}
        illustration={<InventoryHeaderIllustration width={108} height={96} />}
        showBack={true}
        onBack={() => router.back()}
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardContainer}
      >
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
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

          <View style={styles.formCard}>
            {/* Material Selection */}
            <View style={styles.inputSection}>
              <OptionChips
                label={t('inventory.material', { defaultValue: 'Select raw material' })}
                options={materials.data.map((m) => {
                  const stockMatch = stocksQuery.data?.find((s) => s.materialId === m.id);
                  const cur = stockMatch
                    ? `${formatNumber(Number(stockMatch.currentQuantity || 0), locale, 0)} ${m.unit?.code ?? ''}`
                    : undefined;
                  return {
                    id: m.id,
                    label: m.name,
                    meta: cur ?? m.unit?.code,
                  };
                })}
                value={materialId}
                onChange={(id) => {
                  setStatusMessage(null);
                  setMaterialId(id);
                }}
              />
            </View>

            {/* Adjustment Type Selector (Increase vs Decrease) */}
            <View style={styles.inputSection}>
              <Text style={styles.fieldLabel}>
                {t('inventory.adjustType', { defaultValue: 'Adjustment direction' })}
              </Text>

              <View style={styles.typeSelectorRow}>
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
                      styles.typeIconCircle,
                      adjustmentType === 'INCREMENT' && styles.typeIconCircleIncrement,
                    ]}
                  >
                    <Text
                      style={[
                        styles.typeSymbol,
                        adjustmentType === 'INCREMENT' && styles.typeSymbolActive,
                      ]}
                    >
                      +
                    </Text>
                  </View>
                  <View style={styles.typeTextGroup}>
                    <Text
                      style={[
                        styles.typeTitle,
                        adjustmentType === 'INCREMENT' && styles.typeTitleIncrement,
                      ]}
                    >
                      {t('inventory.increment', { defaultValue: 'Increase Stock (+)' })}
                    </Text>
                    <Text style={styles.typeSubtitle}>Found stock, inward surplus</Text>
                  </View>
                </PressableMotion>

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
                      styles.typeIconCircle,
                      adjustmentType === 'DECREMENT' && styles.typeIconCircleDecrement,
                    ]}
                  >
                    <Text
                      style={[
                        styles.typeSymbol,
                        adjustmentType === 'DECREMENT' && styles.typeSymbolActive,
                      ]}
                    >
                      -
                    </Text>
                  </View>
                  <View style={styles.typeTextGroup}>
                    <Text
                      style={[
                        styles.typeTitle,
                        adjustmentType === 'DECREMENT' && styles.typeTitleDecrement,
                      ]}
                    >
                      {t('inventory.decrement', { defaultValue: 'Decrease Stock (-)' })}
                    </Text>
                    <Text style={styles.typeSubtitle}>Spillage, wastage, recount</Text>
                  </View>
                </PressableMotion>
              </View>
            </View>

            {/* Quantity Input */}
            <View style={styles.inputSection}>
              <Text style={styles.fieldLabel}>
                {t('inventory.quantity', { defaultValue: 'Adjustment quantity' })}{' '}
                <Text style={styles.unitBadge}>({unitCode})</Text>
              </Text>
              <TextInput
                style={styles.textInput}
                placeholder="0.00"
                placeholderTextColor="#94A3B8"
                value={quantity}
                onChangeText={(v) => {
                  setStatusMessage(null);
                  setQuantity(v);
                }}
                keyboardType="decimal-pad"
              />
            </View>

            {/* Live Stock Delta Preview Card */}
            {materialId ? (
              <View style={styles.impactCard}>
                <View style={styles.impactHeader}>
                  <IconScaleAdjust size={18} color="#0D8A58" />
                  <Text style={styles.impactTitle}>Calculated balance impact</Text>
                </View>

                <View style={styles.impactFlowRow}>
                  <View style={styles.impactCol}>
                    <Text style={styles.impactLabel}>Current Stock</Text>
                    <Text style={styles.impactValue}>
                      {formatNumber(currentQtyNum, locale, 0)} {unitCode}
                    </Text>
                  </View>

                  <View style={styles.impactArrowCol}>
                    <Text
                      style={[
                        styles.impactDeltaText,
                        adjustmentType === 'INCREMENT' ? styles.deltaPositive : styles.deltaNegative,
                      ]}
                    >
                      {adjustmentType === 'INCREMENT' ? `+${adjQtyNum}` : `-${adjQtyNum}`}
                    </Text>
                  </View>

                  <View style={styles.impactCol}>
                    <Text style={styles.impactLabel}>New Balance</Text>
                    <Text style={[styles.impactValue, { color: '#07152F' }]}>
                      {formatNumber(newExpectedQty, locale, 0)} {unitCode}
                    </Text>
                  </View>
                </View>
              </View>
            ) : null}

            {/* Reason Presets */}
            <View style={styles.inputSection}>
              <Text style={styles.fieldLabel}>
                {t('inventory.reason', { defaultValue: 'Reason for adjustment' })}
              </Text>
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
            </View>

            {/* Custom Reason / Notes Input */}
            <View style={styles.inputSection}>
              <Text style={styles.fieldLabel}>
                {selectedPreset === 'Other'
                  ? t('inventory.specificReason', { defaultValue: 'Specify reason in detail *' })
                  : t('production.notes', { defaultValue: 'Additional details / remarks' })}
              </Text>
              <TextInput
                style={[styles.textInput, styles.notesInput]}
                placeholder={
                  selectedPreset === 'Other'
                    ? 'Enter detailed audit reason...'
                    : 'e.g. Verified during monthly physical stock audit by store manager'
                }
                placeholderTextColor="#94A3B8"
                value={selectedPreset === 'Other' ? customReason : notes}
                onChangeText={selectedPreset === 'Other' ? setCustomReason : setNotes}
                multiline
                numberOfLines={2}
              />
            </View>

            {/* Primary Submit Button */}
            <PressableMotion
              scaleOnPress={0.98}
              style={[styles.submitButton, busy && styles.submitButtonDisabled]}
              onPress={() => void handleSave()}
              disabled={busy}
            >
              {busy ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <>
                  <IconScaleAdjust size={18} color="#FFFFFF" />
                  <Text style={styles.submitButtonText}>
                    {t('inventory.saveAdjustment', { defaultValue: 'Save stock adjustment' })}
                  </Text>
                </>
              )}
            </PressableMotion>
          </View>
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
    backgroundColor: '#F8F9FA',
    flexGrow: 1,
  },
  keyboardContainer: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 40,
  },

  alertBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    gap: 10,
    marginBottom: 16,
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
    fontSize: 13.5,
    fontWeight: '500',
  },
  alertTextSuccess: {
    color: '#065F46',
  },
  alertTextError: {
    color: '#991B1B',
  },

  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    padding: 18,
    gap: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  inputSection: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#334155',
  },
  unitBadge: {
    color: '#0D8A58',
    fontWeight: '700',
  },
  textInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    color: '#0F172A',
    fontWeight: '500',
  },
  notesInput: {
    height: 64,
    textAlignVertical: 'top',
  },

  /* Type Selector */
  typeSelectorRow: {
    flexDirection: 'row',
    gap: 10,
  },
  typeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 10,
    gap: 8,
  },
  typeButtonIncrementActive: {
    backgroundColor: '#E8F8F0',
    borderColor: '#0D8A58',
  },
  typeButtonDecrementActive: {
    backgroundColor: '#FFF4EC',
    borderColor: '#EA580C',
  },
  typeIconCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeIconCircleIncrement: {
    backgroundColor: '#0D8A58',
  },
  typeIconCircleDecrement: {
    backgroundColor: '#EA580C',
  },
  typeSymbol: {
    fontSize: 16,
    fontWeight: '800',
    color: '#64748B',
  },
  typeSymbolActive: {
    color: '#FFFFFF',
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
    marginTop: 1,
  },

  /* Stock Impact Card */
  impactCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    gap: 10,
  },
  impactHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  impactTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#07152F',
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
    fontSize: 11,
    color: '#64748B',
    marginBottom: 2,
  },
  impactValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0D8A58',
  },
  impactArrowCol: {
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  impactDeltaText: {
    fontSize: 13,
    fontWeight: '800',
  },
  deltaPositive: {
    color: '#0D8A58',
  },
  deltaNegative: {
    color: '#EA580C',
  },

  /* Preset Chips */
  presetChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  presetChip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  presetChipActive: {
    backgroundColor: '#E8F8F0',
    borderColor: '#0D8A58',
  },
  presetChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  presetChipTextActive: {
    color: '#0D8A58',
    fontWeight: '700',
  },

  /* Submit Button */
  submitButton: {
    backgroundColor: '#079447',
    height: 50,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#079447',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
    marginTop: 4,
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
});
