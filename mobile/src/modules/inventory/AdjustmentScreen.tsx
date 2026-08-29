import React, { useMemo, useState } from 'react';
import * as Crypto from 'expo-crypto';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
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
  ArrowUpRight,
  Check,
  ChevronDown,
  ClipboardList,
  FileText,
  Layers,
  MinusCircle,
  PlusCircle,
  Scale,
  Search,
  X,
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

const REASON_DETAILS: Record<string, { label: string; desc: string }> = {
  'Physical count mismatch': {
    label: 'Physical count mismatch',
    desc: 'Discrepancy observed during physical stock verification',
  },
  'Spillage / Handling loss': {
    label: 'Spillage / Handling loss',
    desc: 'Material damaged, spilled or lost during plant handling',
  },
  'Moisture / Quality variation': {
    label: 'Moisture / Quality variation',
    desc: 'Weight / density changes due to weather or moisture',
  },
  'Production discrepancy': {
    label: 'Production discrepancy',
    desc: 'Variance against batch output & consumption logs',
  },
  'Supplier short delivery': {
    label: 'Supplier short delivery',
    desc: 'Inward material less than supplier invoice challan',
  },
  'Routine stock audit': {
    label: 'Routine stock audit',
    desc: 'Periodic monthly or weekly inventory reconciliation',
  },
  Other: {
    label: 'Other (Custom reason)',
    desc: 'Specify custom reason or one-off adjustment note',
  },
};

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
  const [showMaterialModal, setShowMaterialModal] = useState(false);
  const [materialSearch, setMaterialSearch] = useState('');
  const [showReasonModal, setShowReasonModal] = useState(false);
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
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        stocksQuery.refetch(),
        qc.invalidateQueries({ queryKey: ['masters', 'materials'] }),
      ]);
    } finally {
      setRefreshing(false);
    }
  };

  // Filtered materials for bottom sheet search
  const filteredMaterials = useMemo(() => {
    if (!materialSearch.trim()) return materials.data;
    const q = materialSearch.trim().toLowerCase();
    return materials.data.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        (m.code && m.code.toLowerCase().includes(q)) ||
        (m.unit?.code && m.unit.code.toLowerCase().includes(q))
    );
  }, [materials.data, materialSearch]);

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
    <Screen scroll={false} style={styles.screenSafeArea} contentStyle={styles.screenContent}>
      {/* 1. Header */}
      <BrickScreenHeader
        title={t('inventory.adjust', { defaultValue: 'Adjust stock' })}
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
          refreshControl={
            <RefreshControl
              refreshing={refreshing || stocksQuery.isRefetching}
              onRefresh={handleRefresh}
              colors={['#078A45']}
              tintColor="#078A45"
            />
          }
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

          {/* SECTION 1: Material & Adjustment Calculation Card */}
          <MotionView delay={30} duration={240} translateY={4}>
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>
                  1. Material & Reconcile Quantity
                </Text>
                <Text style={styles.sectionSubtitle}>
                  Choose item, adjustment mode & enter quantity
                </Text>
              </View>

              {/* Material Dropdown Selector */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>
                  {t('inventory.material', { defaultValue: 'Raw material' })}{' '}
                  <Text style={styles.requiredAsterisk}>*</Text>
                </Text>

                <PressableMotion
                  scaleOnPress={0.98}
                  style={[
                    styles.dropdownTriggerCard,
                    selectedMaterial ? styles.dropdownTriggerCardActive : styles.dropdownTriggerCardEmpty,
                  ]}
                  onPress={() => {
                    setMaterialSearch('');
                    setShowMaterialModal(true);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Select raw material dropdown"
                >
                  <View style={styles.dropdownTriggerLeft}>
                    <View
                      style={[
                        styles.dropdownIconTile,
                        selectedMaterial && styles.dropdownIconTileActive,
                      ]}
                    >
                      <Layers
                        size={18}
                        color={selectedMaterial ? '#047857' : '#64748B'}
                        strokeWidth={2.2}
                      />
                    </View>
                    <View style={styles.dropdownTextCol}>
                      {selectedMaterial ? (
                        <>
                          <View style={styles.dropdownTitleRow}>
                            <Text style={styles.dropdownSelectedTitle} numberOfLines={1}>
                              {selectedMaterial.name}
                            </Text>
                            <View style={styles.materialStockPill}>
                              <Text style={styles.materialStockPillText}>
                                Stock: {formatNumber(currentQtyNum, locale, 0)} {unitCode}
                              </Text>
                            </View>
                          </View>
                          <Text style={styles.dropdownSelectedSub} numberOfLines={1}>
                            {selectedMaterial.code ? `Code: ${selectedMaterial.code} • ` : ''}Unit: {unitCode}
                          </Text>
                        </>
                      ) : (
                        <>
                          <Text style={styles.dropdownPlaceholderTitle}>
                            {t('inventory.selectMaterial', { defaultValue: 'Select raw material' })}
                          </Text>
                          <Text style={styles.dropdownPlaceholderSub}>
                            Tap to select material for adjustment
                          </Text>
                        </>
                      )}
                    </View>
                  </View>
                  <View style={styles.dropdownChevronPill}>
                    <ChevronDown size={15} color="#64748B" strokeWidth={2.2} />
                  </View>
                </PressableMotion>
              </View>

              {/* Adjustment Direction Switcher */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>
                  {t('inventory.adjustType', { defaultValue: 'Adjustment direction' })}{' '}
                  <Text style={styles.requiredAsterisk}>*</Text>
                </Text>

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
                        size={17}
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
                      <Text style={styles.typeSubtitle}>Found / Inward surplus</Text>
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
                        size={17}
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
                      <Text style={styles.typeSubtitle}>Spillage / Wastage</Text>
                    </View>
                  </PressableMotion>
                </View>
              </View>

              {/* Quantity Input */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>
                  {t('inventory.quantity', { defaultValue: 'Adjustment quantity' })}{' '}
                  <Text style={styles.unitBadge}>({unitCode})</Text>{' '}
                  <Text style={styles.requiredAsterisk}>*</Text>
                </Text>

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
              </View>

              {/* Calculated Balance Impact Card */}
              {materialId ? (
                <View style={styles.impactCard}>
                  <View style={styles.impactHeader}>
                    <Scale size={14} color="#0D8A58" strokeWidth={2.2} />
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

          {/* SECTION 2: Audit Reason & Notes Card */}
          <MotionView delay={50} duration={240} translateY={4}>
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>
                  2. Audit Reason & Notes
                </Text>
                <Text style={styles.sectionSubtitle}>
                  Accounting classification and store manager sign-off
                </Text>
              </View>

              {/* Reason Dropdown Trigger Card */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>
                  {t('inventory.reason', { defaultValue: 'Adjustment reason' })}{' '}
                  <Text style={styles.requiredAsterisk}>*</Text>
                </Text>

                <PressableMotion
                  scaleOnPress={0.98}
                  style={[
                    styles.dropdownTriggerCard,
                    styles.dropdownTriggerCardActive,
                  ]}
                  onPress={() => setShowReasonModal(true)}
                  accessibilityRole="button"
                  accessibilityLabel="Select adjustment reason dropdown"
                >
                  <View style={styles.dropdownTriggerLeft}>
                    <View style={[styles.dropdownIconTile, styles.dropdownIconTileActive]}>
                      <ClipboardList size={18} color="#047857" strokeWidth={2.2} />
                    </View>
                    <View style={styles.dropdownTextCol}>
                      <View style={styles.dropdownTitleRow}>
                        <Text style={styles.dropdownSelectedTitle} numberOfLines={1}>
                          {selectedPreset}
                        </Text>
                        <View style={styles.reasonBadgePill}>
                          <Text style={styles.reasonBadgePillText}>Audit</Text>
                        </View>
                      </View>
                      <Text style={styles.dropdownSelectedSub} numberOfLines={1}>
                        {REASON_DETAILS[selectedPreset]?.desc ?? 'Official audit classification'}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.dropdownChevronPill}>
                    <ChevronDown size={15} color="#64748B" strokeWidth={2.2} />
                  </View>
                </PressableMotion>
              </View>

              {/* If "Other" chosen, show required detail input */}
              {selectedPreset === 'Other' ? (
                <View style={styles.otherReasonWrap}>
                  <Text style={styles.fieldLabel}>
                    {t('inventory.specificReason', { defaultValue: 'Specify custom reason' })}{' '}
                    <Text style={styles.requiredAsterisk}>*</Text>
                  </Text>
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. Broken storage silo wall, damaged on 28 Aug"
                    placeholderTextColor="#94A3B8"
                    value={customReason}
                    onChangeText={setCustomReason}
                    autoFocus
                  />
                </View>
              ) : null}

              {/* Notes (Optional) */}
              <View style={styles.fieldGroup}>
                <View style={styles.notesHeaderTitleGroup}>
                  <FileText size={14} color="#64748B" style={{ marginRight: 6 }} />
                  <Text style={styles.fieldLabel}>
                    {t('production.notes', { defaultValue: 'Notes (Optional)' })}
                  </Text>
                </View>

                <TextInput
                  style={[styles.textInput, styles.notesInput]}
                  placeholder="e.g. Verified during monthly physical stock audit by store manager"
                  placeholderTextColor="#94A3B8"
                  value={notes}
                  onChangeText={setNotes}
                  multiline
                  numberOfLines={2}
                />
              </View>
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

      {/* Material Selection Bottom Sheet Modal (slides up from bottom) */}
      <Modal
        visible={showMaterialModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowMaterialModal(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
          style={styles.sheetBackdrop}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setShowMaterialModal(false)} />
          <Pressable style={styles.sheetContainer} onPress={(e) => e.stopPropagation()}>
            <View style={styles.sheetHandleWrap}>
              <View style={styles.sheetHandleBar} />
            </View>

            <View style={styles.sheetHeader}>
              <View style={styles.sheetHeaderTitleRow}>
                <View style={styles.sheetHeaderIconTile}>
                  <Layers size={18} color="#0D8A58" />
                </View>
                <View>
                  <Text style={styles.sheetHeaderTitle}>
                    {t('inventory.selectMaterial', { defaultValue: 'Select Raw Material' })}
                  </Text>
                  <Text style={styles.sheetHeaderSub}>
                    {materials.data.length} registered raw materials
                  </Text>
                </View>
              </View>
              <Pressable
                style={styles.sheetCloseBtn}
                onPress={() => setShowMaterialModal(false)}
                hitSlop={8}
              >
                <X size={16} color="#64748B" />
              </Pressable>
            </View>

            {/* Search Input Box */}
            <View style={styles.sheetSearchBox}>
              <Search size={15} color="#94A3B8" strokeWidth={2.2} />
              <TextInput
                style={styles.sheetSearchInput}
                placeholder="Search raw material by name or code..."
                placeholderTextColor="#94A3B8"
                value={materialSearch}
                onChangeText={setMaterialSearch}
                autoCorrect={false}
              />
              {materialSearch ? (
                <Pressable onPress={() => setMaterialSearch('')} hitSlop={6}>
                  <X size={14} color="#94A3B8" />
                </Pressable>
              ) : null}
            </View>

            <ScrollView style={styles.sheetListScroll} keyboardShouldPersistTaps="handled">
              {filteredMaterials.length > 0 ? (
                filteredMaterials.map((m) => {
                  const isSelected = materialId === m.id;
                  const stockMatch = stocksQuery.data?.find((s) => s.materialId === m.id);
                  const stockFormatted = stockMatch
                    ? `${formatNumber(Number(stockMatch.currentQuantity || 0), locale, 0)} ${m.unit?.code ?? ''}`
                    : `0 ${m.unit?.code ?? 'TON'}`;

                  return (
                    <PressableMotion
                      key={m.id}
                      scaleOnPress={0.98}
                      style={[
                        styles.sheetOptionCard,
                        isSelected && styles.sheetOptionCardSelected,
                      ]}
                      onPress={() => {
                        setStatusMessage(null);
                        setMaterialId(m.id);
                        setShowMaterialModal(false);
                      }}
                    >
                      <View style={styles.sheetOptionLeft}>
                        <View
                          style={[
                            styles.sheetOptionAvatar,
                            isSelected && styles.sheetOptionAvatarSelected,
                          ]}
                        >
                          <Layers
                            size={18}
                            color={isSelected ? '#047857' : '#64748B'}
                            strokeWidth={2.2}
                          />
                        </View>
                        <View style={styles.sheetOptionTextCol}>
                          <View style={styles.sheetOptionTitleRow}>
                            <Text
                              style={[
                                styles.sheetOptionTitle,
                                isSelected && styles.sheetOptionTitleSelected,
                              ]}
                              numberOfLines={1}
                            >
                              {m.name}
                            </Text>
                            <View style={styles.materialStockPill}>
                              <Text style={styles.materialStockPillText}>
                                {stockFormatted}
                              </Text>
                            </View>
                          </View>
                          <Text style={styles.sheetOptionSub} numberOfLines={1}>
                            {m.code ? `Code: ${m.code} • ` : ''}Unit: {m.unit?.code ?? 'TON'}
                          </Text>
                        </View>
                      </View>

                      {isSelected ? (
                        <View style={styles.sheetCheckPill}>
                          <Check size={12} color="#FFFFFF" strokeWidth={3} />
                        </View>
                      ) : null}
                    </PressableMotion>
                  );
                })
              ) : (
                <View style={styles.sheetEmptyBox}>
                  <Text style={styles.sheetEmptyText}>
                    {`No materials found matching "${materialSearch}"`}
                  </Text>
                </View>
              )}
            </ScrollView>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      {/* 2. Reason Selection Bottom Sheet Modal (slides up from bottom) */}
      <Modal
        visible={showReasonModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowReasonModal(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
          style={styles.sheetBackdrop}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setShowReasonModal(false)} />
          <Pressable style={styles.sheetContainer} onPress={(e) => e.stopPropagation()}>
            <View style={styles.sheetHandleWrap}>
              <View style={styles.sheetHandleBar} />
            </View>

            <View style={styles.sheetHeader}>
              <View style={styles.sheetHeaderTitleRow}>
                <View style={styles.sheetHeaderIconTile}>
                  <ClipboardList size={18} color="#0D8A58" />
                </View>
                <View>
                  <Text style={styles.sheetHeaderTitle}>
                    {t('inventory.selectReason', { defaultValue: 'Audit Reason Classification' })}
                  </Text>
                  <Text style={styles.sheetHeaderSub}>
                    Choose classification for accounting ledger
                  </Text>
                </View>
              </View>
              <Pressable
                style={styles.sheetCloseBtn}
                onPress={() => setShowReasonModal(false)}
                hitSlop={8}
              >
                <X size={16} color="#64748B" />
              </Pressable>
            </View>

            <ScrollView style={styles.sheetListScroll} keyboardShouldPersistTaps="handled">
              {REASON_PRESETS.map((preset) => {
                const isSelected = selectedPreset === preset;
                const info = REASON_DETAILS[preset] || { label: preset, desc: 'Audit record' };
                return (
                  <PressableMotion
                    key={preset}
                    scaleOnPress={0.98}
                    style={[
                      styles.sheetOptionCard,
                      isSelected && styles.sheetOptionCardSelected,
                    ]}
                    onPress={() => {
                      setSelectedPreset(preset);
                      setShowReasonModal(false);
                    }}
                  >
                    <View style={styles.sheetOptionLeft}>
                      <View
                        style={[
                          styles.sheetOptionAvatar,
                          isSelected && styles.sheetOptionAvatarSelected,
                        ]}
                      >
                        <ClipboardList
                          size={18}
                          color={isSelected ? '#047857' : '#64748B'}
                          strokeWidth={2.2}
                        />
                      </View>
                      <View style={styles.sheetOptionTextCol}>
                        <Text
                          style={[
                            styles.sheetOptionTitle,
                            isSelected && styles.sheetOptionTitleSelected,
                          ]}
                          numberOfLines={1}
                        >
                          {info.label}
                        </Text>
                        <Text style={styles.sheetOptionSub} numberOfLines={1}>
                          {info.desc}
                        </Text>
                      </View>
                    </View>

                    {isSelected ? (
                      <View style={styles.sheetCheckPill}>
                        <Check size={12} color="#FFFFFF" strokeWidth={3} />
                      </View>
                    ) : null}
                  </PressableMotion>
                );
              })}
            </ScrollView>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>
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
  fieldGroup: {
    marginTop: 12,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
    letterSpacing: -0.1,
  },
  reasonBadgePill: {
    backgroundColor: '#E0E7FF',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  reasonBadgePillText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#4338CA',
    letterSpacing: 0.2,
    textTransform: 'uppercase',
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

  /* Dropdown Trigger Card */
  dropdownTriggerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 11,
    gap: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 2.5,
    elevation: 1,
  },
  dropdownTriggerCardActive: {
    borderColor: '#86EFAC',
    backgroundColor: '#F0FDF4',
  },
  dropdownTriggerCardEmpty: {
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  dropdownTriggerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  dropdownIconTile: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropdownIconTileActive: {
    backgroundColor: '#DCFCE7',
  },
  dropdownTextCol: {
    flex: 1,
  },
  dropdownTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  dropdownSelectedTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    flexShrink: 1,
  },
  dropdownSelectedSub: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 1,
  },
  dropdownPlaceholderTitle: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#334155',
  },
  dropdownPlaceholderSub: {
    fontSize: 11.5,
    color: '#94A3B8',
    marginTop: 1,
  },
  dropdownChevronPill: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  materialStockPill: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  materialStockPillText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#047857',
  },

  /* Bottom Sheet Styles */
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 8,
    paddingBottom: Platform.OS === 'ios' ? 36 : 24,
    paddingHorizontal: 16,
    maxHeight: '80%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 8,
  },
  sheetHandleWrap: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  sheetHandleBar: {
    width: 40,
    height: 4.5,
    borderRadius: 3,
    backgroundColor: '#CBD5E1',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  sheetHeaderTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  sheetHeaderIconTile: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetHeaderTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  sheetHeaderSub: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 1,
  },
  sheetCloseBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 38,
    marginTop: 10,
    marginBottom: 8,
    gap: 8,
  },
  sheetSearchInput: {
    flex: 1,
    fontSize: 13,
    color: '#0F172A',
    padding: 0,
  },
  sheetListScroll: {
    maxHeight: 340,
  },
  sheetOptionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#F1F5F9',
    borderRadius: 13,
    padding: 10,
    marginVertical: 4,
  },
  sheetOptionCardSelected: {
    borderColor: '#10B981',
    backgroundColor: '#F0FDF4',
  },
  sheetOptionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  sheetOptionAvatar: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetOptionAvatarSelected: {
    backgroundColor: '#DCFCE7',
  },
  sheetOptionTextCol: {
    flex: 1,
  },
  sheetOptionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  sheetOptionTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#1E293B',
    flexShrink: 1,
  },
  sheetOptionTitleSelected: {
    color: '#047857',
  },
  sheetOptionSub: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 1,
  },
  sheetCheckPill: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#0D8A58',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
  },
  sheetEmptyBox: {
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetEmptyText: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
  },
});
