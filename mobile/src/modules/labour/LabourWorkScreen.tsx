import React, { useMemo, useState } from 'react';
import * as Crypto from 'expo-crypto';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { BrickDatePickerModal } from '@/design-system/components/BrickDatePickerModal';
import { MotionView, PressableMotion } from '@/design-system/motion/BrickMotion';
import {
  IconCalendar,
  IconCalendarGreen,
  IconCheckBadge,
  IconHardHat,
  IconLabourWorkerOutline,
  ProductionHeaderIllustration,
} from '@/design-system/components/BrickIcons';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { useAppStore } from '@/core/state/app-store';
import { enqueueOutbox } from '@/core/sync/outbox';
import { formatCurrencyINR, formatDate, formatNumber } from '@/core/i18n';
import { labourApi, type EntryMode, type WorkType } from './api';
import { calculatedDayAmount, dayFraction, labourBalance } from './model';
import { useLabourOptions } from './useLabourOptions';

const WORK_TYPES: {
  id: WorkType;
  labelKey: string;
  defaultLabel: string;
  fraction: string;
  multiplier: number;
}[] = [
  { id: 'FULL_DAY', labelKey: 'labour.full_day', defaultLabel: 'Full day', fraction: '1.0x', multiplier: 1.0 },
  { id: 'HALF_DAY', labelKey: 'labour.half_day', defaultLabel: 'Half day', fraction: '0.5x', multiplier: 0.5 },
  { id: 'QUARTER_DAY', labelKey: 'labour.quarter_day', defaultLabel: 'Quarter day', fraction: '0.25x', multiplier: 0.25 },
];

const QUICK_RATE_STEPS = [50, 100, 200, 500];

const QUICK_REMARK_TAGS = [
  'Overtime shift',
  'Night shift',
  'Loading & stacking',
  'Machine maintenance',
  'Bonus allowance',
];

export function LabourWorkScreen() {
  const { t } = useTranslation();
  const { labourId: routeLabourId } = useLocalSearchParams<{ labourId?: string }>();
  const user = useAuthAccessStore((s) => s.user);
  const mode = useAuthAccessStore((s) => s.mode);
  const activePlantId = useAppStore((s) => s.activePlantId);
  const locale = useAppStore((s) => s.locale) ?? 'en-IN';
  const qc = useQueryClient();

  const { labours, categories } = useLabourOptions();
  const activeLabours = useMemo(() => labours.filter((x) => x.status === 'ACTIVE'), [labours]);
  const activeCategories = useMemo(() => categories.filter((x) => x.status === 'ACTIVE'), [categories]);

  const initialLabour = routeLabourId ? labours.find((x) => x.id === routeLabourId) : undefined;
  const [labourId, setLabourId] = useState(routeLabourId ?? (activeLabours[0]?.id || ''));

  const selectedLabour = useMemo(
    () => labours.find((l) => l.id === labourId) || initialLabour || activeLabours[0],
    [labours, labourId, initialLabour, activeLabours]
  );

  // Date selection state (defaults to today)
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);

  const [categoryId, setCategoryId] = useState(
    selectedLabour?.defaultLabourCategoryId || activeCategories[0]?.id || ''
  );
  const [entryMode, setEntryMode] = useState<EntryMode>('DAY_WISE');
  const [workType, setWorkType] = useState<WorkType>('FULL_DAY');
  const [rate, setRate] = useState(
    selectedLabour?.defaultDailyRate != null ? String(selectedLabour.defaultDailyRate) : ''
  );
  const [customAmount, setCustomAmount] = useState('');
  const [pieceQuantity, setPieceQuantity] = useState('');
  const [pieceUnitRate, setPieceUnitRate] = useState('');
  const [remarks, setRemarks] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // When labour changes, pre-fill their default category & rate
  const handleSelectLabour = (id: string) => {
    setLabourId(id);
    const l = labours.find((x) => x.id === id);
    if (l?.defaultLabourCategoryId) {
      setCategoryId(l.defaultLabourCategoryId);
    }
    if (l?.defaultDailyRate != null) {
      setRate(String(l.defaultDailyRate));
    }
    setFeedback(null);
  };

  const effectiveRate = Number(rate || selectedLabour?.defaultDailyRate || 0);
  const calculated = useMemo(
    () => calculatedDayAmount(effectiveRate, workType),
    [effectiveRate, workType]
  );
  const finalAmount = entryMode === 'CUSTOM_WORK' ? Number(customAmount) : calculated;

  const handleQuickAddRate = (amount: number) => {
    const current = parseFloat(rate) || 0;
    setRate(String(current + amount));
  };

  const handleResetRate = () => {
    if (selectedLabour?.defaultDailyRate != null) {
      setRate(String(selectedLabour.defaultDailyRate));
    } else {
      setRate('');
    }
  };

  const handleApplyPieceRate = () => {
    const q = parseFloat(pieceQuantity) || 0;
    const r = parseFloat(pieceUnitRate) || 0;
    if (q > 0 && r > 0) {
      setCustomAmount(String((q * r).toFixed(2)));
    }
  };

  const handleToggleRemarkTag = (tag: string) => {
    if (!remarks) {
      setRemarks(tag);
    } else if (remarks.includes(tag)) {
      setRemarks(remarks.replace(tag, '').replace(/,\s*,/g, ',').replace(/^,\s*|,\s*$/g, '').trim());
    } else {
      setRemarks(`${remarks.trim()}, ${tag}`);
    }
  };

  // Date helper
  const isToday = (d: Date) => {
    const today = new Date();
    return d.toDateString() === today.toDateString();
  };

  const isYesterday = (d: Date) => {
    const yest = new Date();
    yest.setDate(yest.getDate() - 1);
    return d.toDateString() === yest.toDateString();
  };

  const handleSetToday = () => {
    setSelectedDate(new Date());
  };

  const handleSetYesterday = () => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    setSelectedDate(d);
  };

  const handleSave = async () => {
    setFeedback(null);

    if (!user || !activePlantId || !labourId || !categoryId || !Number.isFinite(finalAmount) || finalAmount < 0) {
      setFeedback({
        type: 'error',
        message: t('labour.workValidation', { defaultValue: 'Please select labourer, category and valid amount.' }),
      });
      return;
    }

    setIsSubmitting(true);
    const key = Crypto.randomUUID();
    const payload = {
      plantId: activePlantId,
      labourId,
      workDate: selectedDate.toISOString(),
      categoryId,
      entryMode,
      workType: entryMode === 'CUSTOM_WORK' ? ('CUSTOM' as const) : workType,
      rate: entryMode === 'CUSTOM_WORK' ? 0 : effectiveRate,
      calculatedAmount: entryMode === 'CUSTOM_WORK' ? finalAmount : calculated,
      finalAmount,
      ...(remarks.trim() ? { remarks: remarks.trim() } : {}),
      idempotencyKey: key,
    };

    try {
      if (mode === 'OFFLINE_LAST_VERIFIED') {
        await enqueueOutbox({
          clientMutationId: key,
          operation: 'LABOUR_WORK_CREATE',
          tenantId: user.tenantId,
          userId: user.id,
          plantId: activePlantId,
          payload,
          aggregateKey: `labour:${labourId}`,
        });
        setFeedback({
          type: 'success',
          message: t('sync.savedOnPhone', { defaultValue: 'Work entry saved on phone. Will sync automatically.' }),
        });
        setTimeout(() => router.back(), 350);
      } else {
        await labourApi.createWork(payload);
        await Promise.all([
          qc.invalidateQueries({ queryKey: ['labour'] }),
          qc.invalidateQueries({ queryKey: ['production', 'labour'] }),
        ]);
        setFeedback({
          type: 'success',
          message: t('sync.savedToBrickOps', { defaultValue: 'Labour work recorded successfully!' }),
        });
        setTimeout(() => router.back(), 350);
      }
    } catch {
      setFeedback({
        type: 'error',
        message: t('labour.workFailed', { defaultValue: 'Failed to record work. Please try again.' }),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const getCategoryEmoji = (name: string) => {
    const lower = name.toLowerCase();
    if (lower.includes('clean') || lower.includes('machine')) return '🧹';
    if (lower.includes('mould') || lower.includes('press')) return '🧱';
    if (lower.includes('load') || lower.includes('unloading')) return '🚚';
    if (lower.includes('stack') || lower.includes('brick')) return '🏗️';
    if (lower.includes('driver') || lower.includes('tractor')) return '🚜';
    return '⚡';
  };

  const getInitials = (name: string) => {
    if (!name) return 'LB';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1 && parts[0]) return parts[0].slice(0, 2).toUpperCase();
    if (parts[0] && parts[1]) return ((parts[0][0] ?? '') + (parts[1][0] ?? '')).toUpperCase();
    return parts[0]?.slice(0, 2).toUpperCase() || 'LB';
  };

  return (
    <Screen style={s.screenSafeArea} contentStyle={s.screenContent}>
      {/* 1. Curved Mint Header */}
      <BrickScreenHeader
        title={t('labour.recordWork', { defaultValue: 'Record work' })}
        subtitle={t('labour.recordWorkDesc', {
          defaultValue: 'Log daily labour shifts,\npiece-rate and wage entries',
        })}
        illustration={<ProductionHeaderIllustration width={128} height={102} />}
        showBack={true}
        delay={0}
      />

      <View style={s.bodyContainer}>
        <MotionView delay={30} duration={260} translateY={6}>
          <View style={s.formWrapper}>
            {/* 1. Shift Date Selector */}
            <View style={s.sectionTitleRow}>
              <Text style={s.fieldLabel}>
                {t('labour.workDate', { defaultValue: 'Work date' })}
              </Text>
              <Text style={s.currentDateBadge}>
                {formatDate(selectedDate.toISOString(), locale)}
              </Text>
            </View>

            <View style={s.datePillsRow}>
              <PressableMotion
                scaleOnPress={0.95}
                style={[s.datePill, isToday(selectedDate) && s.datePillActive]}
                onPress={handleSetToday}
                accessibilityRole="button"
              >
                <Text style={[s.datePillText, isToday(selectedDate) && s.datePillTextActive]}>
                  {t('common.today', { defaultValue: 'Today' })}
                </Text>
              </PressableMotion>

              <PressableMotion
                scaleOnPress={0.95}
                style={[s.datePill, isYesterday(selectedDate) && s.datePillActive]}
                onPress={handleSetYesterday}
                accessibilityRole="button"
              >
                <Text style={[s.datePillText, isYesterday(selectedDate) && s.datePillTextActive]}>
                  {t('common.yesterday', { defaultValue: 'Yesterday' })}
                </Text>
              </PressableMotion>

              <PressableMotion
                scaleOnPress={0.95}
                style={[
                  s.datePill,
                  !isToday(selectedDate) && !isYesterday(selectedDate) && s.datePillActive,
                ]}
                onPress={() => setShowDatePicker(true)}
                accessibilityRole="button"
              >
                <Text
                  style={[
                    s.datePillText,
                    !isToday(selectedDate) && !isYesterday(selectedDate) && s.datePillTextActive,
                  ]}
                >
                  📅 {t('common.customDate', { defaultValue: 'Custom' })}
                </Text>
              </PressableMotion>
            </View>

            {/* 2. Labourer Selection (Horizontal Carousel / Selector Cards) */}
            <View style={[s.sectionTitleRow, { marginTop: 18 }]}>
              <Text style={s.fieldLabel}>
                {t('labour.labourer', { defaultValue: 'Select Labourer' })}
              </Text>
              <Text style={s.countHint}>
                {activeLabours.length} {t('common.active', { defaultValue: 'active' })}
              </Text>
            </View>

            {activeLabours.length === 0 ? (
              <View style={s.emptyHintBox}>
                <Text style={s.emptyHintText}>
                  {t('labour.noActiveLabourers', { defaultValue: 'No active labourers found. Please add a labourer first.' })}
                </Text>
              </View>
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={s.labourScrollContainer}
              >
                {activeLabours.map((l) => {
                  const isSelected = (selectedLabour?.id || labourId) === l.id;
                  const b = labourBalance(
                    Number(l.accountSummary?.currentOutstanding ?? l.openingBalance ?? 0)
                  );
                  return (
                    <PressableMotion
                      key={l.id}
                      scaleOnPress={0.96}
                      style={[
                        s.labourSelectorCard,
                        isSelected && s.labourSelectorCardSelected,
                      ]}
                      onPress={() => handleSelectLabour(l.id)}
                      accessibilityRole="button"
                    >
                      <View style={s.labourCardHeader}>
                        <View style={[s.labourAvatar, isSelected && s.labourAvatarSelected]}>
                          <Text style={[s.labourAvatarText, isSelected && s.labourAvatarTextSelected]}>
                            {getInitials(l.name)}
                          </Text>
                        </View>
                        {isSelected ? (
                          <View style={s.selectedCheckBadge}>
                            <Text style={s.selectedCheckText}>✓</Text>
                          </View>
                        ) : null}
                      </View>

                      <Text
                        style={[s.labourCardName, isSelected && s.labourCardNameSelected]}
                        numberOfLines={1}
                      >
                        {l.name}
                      </Text>

                      <Text style={s.labourCardRate}>
                        {l.defaultDailyRate != null ? `₹${l.defaultDailyRate}/day` : 'Piece rate'}
                      </Text>

                      {b.amount > 0 ? (
                        <View
                          style={[
                            s.labourMiniBadge,
                            b.kind === 'DUE' ? s.miniBadgeDue : s.miniBadgeAdvance,
                          ]}
                        >
                          <Text
                            style={[
                              s.miniBadgeText,
                              b.kind === 'DUE' ? s.miniTextDue : s.miniTextAdvance,
                            ]}
                          >
                            ₹{b.amount} {b.kind === 'DUE' ? 'Due' : 'Adv'}
                          </Text>
                        </View>
                      ) : null}
                    </PressableMotion>
                  );
                })}
              </ScrollView>
            )}

            {/* 3. Category Selection */}
            <Text style={[s.fieldLabel, { marginTop: 18 }]}>
              {t('labour.category', { defaultValue: 'Work category / Task' })}
            </Text>
            {activeCategories.length === 0 ? (
              <View style={s.emptyHintBox}>
                <Text style={s.emptyHintText}>
                  {t('labour.noCategories', { defaultValue: 'No categories found.' })}
                </Text>
              </View>
            ) : (
              <View style={s.categoryChipsWrap}>
                {activeCategories.map((c) => {
                  const isSelected = categoryId === c.id;
                  const emoji = getCategoryEmoji(c.name);
                  return (
                    <PressableMotion
                      key={c.id}
                      scaleOnPress={0.96}
                      style={[
                        s.categoryChip,
                        isSelected ? s.categoryChipSelected : s.categoryChipUnselected,
                      ]}
                      onPress={() => setCategoryId(c.id)}
                      accessibilityRole="button"
                    >
                      <Text style={s.categoryChipEmoji}>{emoji}</Text>
                      <Text
                        style={[
                          s.categoryChipText,
                          isSelected ? s.categoryChipTextSelected : s.categoryChipTextUnselected,
                        ]}
                      >
                        {c.name}
                      </Text>
                    </PressableMotion>
                  );
                })}
              </View>
            )}

            {/* 4. Entry Mode Toggle (Day-wise vs Piece-rate) */}
            <Text style={[s.fieldLabel, { marginTop: 20 }]}>
              {t('labour.entryMode', { defaultValue: 'Entry mode' })}
            </Text>
            <View style={s.segmentedContainer}>
              <PressableMotion
                scaleOnPress={0.97}
                style={[
                  s.segmentTab,
                  entryMode === 'DAY_WISE' ? s.segmentTabActive : s.segmentTabInactive,
                ]}
                onPress={() => setEntryMode('DAY_WISE')}
                accessibilityRole="button"
              >
                <Text
                  style={[
                    s.segmentTabText,
                    entryMode === 'DAY_WISE' ? s.segmentTabTextActive : s.segmentTabTextInactive,
                  ]}
                >
                  📅 {t('labour.dayWise', { defaultValue: 'Shift / Day-wise' })}
                </Text>
              </PressableMotion>

              <PressableMotion
                scaleOnPress={0.97}
                style={[
                  s.segmentTab,
                  entryMode === 'CUSTOM_WORK' ? s.segmentTabActive : s.segmentTabInactive,
                ]}
                onPress={() => setEntryMode('CUSTOM_WORK')}
                accessibilityRole="button"
              >
                <Text
                  style={[
                    s.segmentTabText,
                    entryMode === 'CUSTOM_WORK' ? s.segmentTabTextActive : s.segmentTabTextInactive,
                  ]}
                >
                  ⚡ {t('labour.customWork', { defaultValue: 'Piece-rate / Custom' })}
                </Text>
              </PressableMotion>
            </View>

            {/* 5. Inputs based on Entry Mode */}
            {entryMode === 'DAY_WISE' ? (
              <>
                {/* Work Type: Full / Half / Quarter */}
                <Text style={[s.fieldLabel, { marginTop: 18 }]}>
                  {t('labour.workType', { defaultValue: 'Shift duration' })}
                </Text>
                <View style={s.workTypesGrid}>
                  {WORK_TYPES.map((wt) => {
                    const isSelected = workType === wt.id;
                    const shiftWage = effectiveRate * wt.multiplier;
                    return (
                      <PressableMotion
                        key={wt.id}
                        scaleOnPress={0.96}
                        style={[
                          s.workTypeCard,
                          isSelected ? s.workTypeCardSelected : s.workTypeCardUnselected,
                        ]}
                        onPress={() => setWorkType(wt.id)}
                        accessibilityRole="button"
                      >
                        <View style={s.workTypeTopRow}>
                          <Text
                            style={[
                              s.workTypeLabel,
                              isSelected ? s.workTypeLabelSelected : s.workTypeLabelUnselected,
                            ]}
                          >
                            {t(wt.labelKey, { defaultValue: wt.defaultLabel })}
                          </Text>
                          <View
                            style={[
                              s.multiplierBadge,
                              isSelected ? s.multiplierBadgeSelected : s.multiplierBadgeUnselected,
                            ]}
                          >
                            <Text
                              style={[
                                s.multiplierText,
                                isSelected ? s.multiplierTextSelected : s.multiplierTextUnselected,
                              ]}
                            >
                              {wt.fraction}
                            </Text>
                          </View>
                        </View>
                        <Text
                          style={[
                            s.workTypeWagePreview,
                            isSelected ? s.wagePreviewSelected : s.wagePreviewUnselected,
                          ]}
                        >
                          {effectiveRate > 0 ? `₹${shiftWage.toFixed(0)}` : wt.fraction}
                        </Text>
                      </PressableMotion>
                    );
                  })}
                </View>

                {/* Daily Rate Input */}
                <View style={[s.sectionTitleRow, { marginTop: 18 }]}>
                  <Text style={s.fieldLabel}>
                    {t('labour.dailyRate', { defaultValue: 'Daily wage rate' })}
                  </Text>
                  {selectedLabour?.defaultDailyRate != null &&
                  rate !== String(selectedLabour.defaultDailyRate) ? (
                    <PressableMotion
                      scaleOnPress={0.92}
                      onPress={handleResetRate}
                      style={s.resetRateBtn}
                      accessibilityRole="button"
                    >
                      <Text style={s.resetRateText}>↺ Reset to ₹{selectedLabour.defaultDailyRate}</Text>
                    </PressableMotion>
                  ) : null}
                </View>

                <View style={s.inputWrapper}>
                  <Text style={s.currencyPrefix}>₹</Text>
                  <TextInput
                    style={s.textInput}
                    value={rate}
                    onChangeText={setRate}
                    placeholder="0.00"
                    placeholderTextColor="#94A3B8"
                    keyboardType="decimal-pad"
                  />
                  <Text style={s.inputUnitSuffix}>/ day</Text>
                </View>

                {/* Quick Add Steppers */}
                <View style={s.quickAddRow}>
                  {QUICK_RATE_STEPS.map((step) => (
                    <PressableMotion
                      key={step}
                      scaleOnPress={0.92}
                      style={s.quickAddChip}
                      onPress={() => handleQuickAddRate(step)}
                      accessibilityRole="button"
                    >
                      <Text style={s.quickAddText}>+₹{step}</Text>
                    </PressableMotion>
                  ))}
                </View>
              </>
            ) : (
              <>
                {/* Custom / Piece Rate Mode */}
                <Text style={[s.fieldLabel, { marginTop: 18 }]}>
                  {t('labour.finalAmount', { defaultValue: 'Total piece work amount' })}
                </Text>
                <View style={s.inputWrapper}>
                  <Text style={s.currencyPrefix}>₹</Text>
                  <TextInput
                    style={s.textInput}
                    value={customAmount}
                    onChangeText={setCustomAmount}
                    placeholder="0.00"
                    placeholderTextColor="#94A3B8"
                    keyboardType="decimal-pad"
                  />
                </View>

                {/* Optional Piece Calculator Helper */}
                <View style={s.pieceCalcBox}>
                  <Text style={s.pieceCalcTitle}>
                    🧮 Piece-rate calculator helper (optional)
                  </Text>
                  <View style={s.pieceCalcRow}>
                    <View style={s.pieceCalcCol}>
                      <Text style={s.pieceCalcLabel}>Units / Bricks</Text>
                      <TextInput
                        style={s.pieceMiniInput}
                        value={pieceQuantity}
                        onChangeText={setPieceQuantity}
                        placeholder="e.g. 1000"
                        placeholderTextColor="#94A3B8"
                        keyboardType="decimal-pad"
                      />
                    </View>
                    <Text style={s.pieceCalcMultiply}>×</Text>
                    <View style={s.pieceCalcCol}>
                      <Text style={s.pieceCalcLabel}>Rate / Unit</Text>
                      <TextInput
                        style={s.pieceMiniInput}
                        value={pieceUnitRate}
                        onChangeText={setPieceUnitRate}
                        placeholder="₹0.75"
                        placeholderTextColor="#94A3B8"
                        keyboardType="decimal-pad"
                      />
                    </View>
                    <PressableMotion
                      scaleOnPress={0.94}
                      style={s.pieceCalcApplyBtn}
                      onPress={handleApplyPieceRate}
                      accessibilityRole="button"
                    >
                      <Text style={s.pieceCalcApplyText}>Apply</Text>
                    </PressableMotion>
                  </View>
                </View>
              </>
            )}

            {/* 6. Live Hero Wage Summary Preview Card */}
            <View style={s.wageSummaryCard}>
              <View style={s.wageSummaryLeft}>
                <View style={s.wageSummaryHeaderRow}>
                  <Text style={s.wageSummaryLabel}>
                    {t('labour.workAmount', { defaultValue: 'Total wage amount' })}
                  </Text>
                  <View style={s.wageLiveBadge}>
                    <Text style={s.wageLiveBadgeText}>LIVE</Text>
                  </View>
                </View>

                {entryMode === 'DAY_WISE' ? (
                  <Text style={s.wageCalculationFormula}>
                    ₹{effectiveRate || 0} × {dayFraction(workType)} ({t(`labour.${workType.toLowerCase()}`, { defaultValue: workType })})
                  </Text>
                ) : (
                  <Text style={s.wageCalculationFormula}>
                    {t('labour.fixedPieceRate', { defaultValue: 'Fixed / Custom Piece Rate' })}
                  </Text>
                )}

                <Text style={s.wageCreditedNote} numberOfLines={1}>
                  Credited to {selectedLabour?.name || 'worker'}'s ledger
                </Text>
              </View>

              <Text style={s.wageSummaryAmount}>
                {formatCurrencyINR(finalAmount || 0, locale)}
              </Text>
            </View>

            {/* 7. Remarks / Notes with Quick Tags */}
            <Text style={[s.fieldLabel, { marginTop: 20 }]}>
              {t('production.notes', { defaultValue: 'Remarks & notes (optional)' })}
            </Text>

            {/* Quick remark pills */}
            <View style={s.quickRemarksRow}>
              {QUICK_REMARK_TAGS.map((tag) => {
                const isActive = remarks.includes(tag);
                return (
                  <PressableMotion
                    key={tag}
                    scaleOnPress={0.92}
                    style={[s.quickRemarkTag, isActive && s.quickRemarkTagActive]}
                    onPress={() => handleToggleRemarkTag(tag)}
                    accessibilityRole="button"
                  >
                    <Text
                      style={[
                        s.quickRemarkTagText,
                        isActive && s.quickRemarkTagTextActive,
                      ]}
                    >
                      {isActive ? '✓ ' : '+ '}
                      {tag}
                    </Text>
                  </PressableMotion>
                );
              })}
            </View>

            <TextInput
              style={s.remarksInput}
              value={remarks}
              onChangeText={setRemarks}
              placeholder={t('labour.remarksPlaceholder', { defaultValue: 'E.g. Extra loading shift, bonus or task notes…' })}
              placeholderTextColor="#94A3B8"
              multiline
              numberOfLines={3}
            />

            {/* Feedback Alert */}
            {feedback ? (
              <View
                style={[
                  s.feedbackBanner,
                  feedback.type === 'success' ? s.feedbackSuccess : s.feedbackError,
                ]}
              >
                <Text
                  style={[
                    s.feedbackText,
                    feedback.type === 'success' ? s.feedbackTextSuccess : s.feedbackTextError,
                  ]}
                >
                  {feedback.message}
                </Text>
              </View>
            ) : null}

            {/* 8. Save Primary Action Button */}
            <PressableMotion
              scaleOnPress={0.98}
              style={[s.submitButton, isSubmitting && s.submitButtonDisabled]}
              onPress={() => void handleSave()}
              disabled={isSubmitting}
              accessibilityRole="button"
              accessibilityLabel="Record work"
            >
              {isSubmitting ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <View style={s.submitBtnContent}>
                  <Text style={s.submitButtonIcon}>✓</Text>
                  <Text style={s.submitButtonText}>
                    {t('labour.recordWork', { defaultValue: 'Record Work Entry' })} · {formatCurrencyINR(finalAmount || 0, locale)}
                  </Text>
                </View>
              )}
            </PressableMotion>
          </View>
        </MotionView>
      </View>

      {/* Date Picker Modal */}
      <BrickDatePickerModal
        visible={showDatePicker}
        selectedDate={selectedDate.toISOString().split('T')[0]}
        onSelectDate={(val: string) => {
          if (val) {
            setSelectedDate(new Date(val));
          }
          setShowDatePicker(false);
        }}
        onClose={() => setShowDatePicker(false)}
      />
    </Screen>
  );
}

const s = StyleSheet.create({
  screenSafeArea: {
    backgroundColor: '#C8EAD9',
  },
  screenContent: {
    padding: 0,
    backgroundColor: '#FFFFFF',
    flexGrow: 1,
    gap: 0,
    paddingBottom: 72,
  },
  bodyContainer: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 32,
    flexGrow: 1,
  },
  formWrapper: {
    backgroundColor: '#FFFFFF',
    marginBottom: 20,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  fieldLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  currentDateBadge: {
    fontSize: 12,
    fontWeight: '700',
    color: '#078A45',
    backgroundColor: '#E8F8F0',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  countHint: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },

  /* 1. Date Selector Pills */
  datePillsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  datePill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
  },
  datePillActive: {
    backgroundColor: '#078A45',
    borderColor: '#078A45',
  },
  datePillText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#475569',
  },
  datePillTextActive: {
    color: '#FFFFFF',
  },

  /* 2. Labourer Selector Carousel */
  labourScrollContainer: {
    gap: 10,
    paddingVertical: 2,
  },
  labourSelectorCard: {
    width: 125,
    padding: 12,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1.5 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  labourSelectorCardSelected: {
    backgroundColor: '#F0FDF4',
    borderColor: '#078A45',
    borderWidth: 2,
  },
  labourCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  labourAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  labourAvatarSelected: {
    backgroundColor: '#078A45',
  },
  labourAvatarText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#475569',
  },
  labourAvatarTextSelected: {
    color: '#FFFFFF',
  },
  selectedCheckBadge: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#078A45',
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedCheckText: {
    fontSize: 10,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  labourCardName: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 2,
  },
  labourCardNameSelected: {
    color: '#078A45',
  },
  labourCardRate: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    marginBottom: 6,
  },
  labourMiniBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  miniBadgeDue: {
    backgroundColor: '#FEF2F2',
  },
  miniBadgeAdvance: {
    backgroundColor: '#EFF6FF',
  },
  miniBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
  },
  miniTextDue: {
    color: '#DC2626',
  },
  miniTextAdvance: {
    color: '#2563EB',
  },
  emptyHintBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 14,
  },
  emptyHintText: {
    fontSize: 13,
    color: '#64748B',
    fontStyle: 'italic',
  },

  /* 3. Category Chips */
  categoryChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  categoryChipSelected: {
    backgroundColor: '#078A45',
    borderColor: '#078A45',
  },
  categoryChipUnselected: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
  },
  categoryChipEmoji: {
    fontSize: 14,
    marginRight: 6,
  },
  categoryChipText: {
    fontSize: 13,
    fontWeight: '700',
  },
  categoryChipTextSelected: {
    color: '#FFFFFF',
  },
  categoryChipTextUnselected: {
    color: '#334155',
  },

  /* 4. Segmented Control */
  segmentedContainer: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    padding: 4,
    gap: 4,
  },
  segmentTab: {
    flex: 1,
    height: 42,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentTabActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1.5 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
  },
  segmentTabInactive: {
    backgroundColor: 'transparent',
  },
  segmentTabText: {
    fontSize: 13,
    fontWeight: '800',
  },
  segmentTabTextActive: {
    color: '#078A45',
  },
  segmentTabTextInactive: {
    color: '#64748B',
  },

  /* 5. Work Type Cards Grid */
  workTypesGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  workTypeCard: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  workTypeCardSelected: {
    backgroundColor: '#F0FDF4',
    borderColor: '#078A45',
  },
  workTypeCardUnselected: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
  },
  workTypeTopRow: {
    alignItems: 'center',
    marginBottom: 4,
  },
  workTypeLabel: {
    fontSize: 12.5,
    fontWeight: '800',
    marginBottom: 3,
  },
  workTypeLabelSelected: {
    color: '#078A45',
  },
  workTypeLabelUnselected: {
    color: '#334155',
  },
  multiplierBadge: {
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  multiplierBadgeSelected: {
    backgroundColor: '#DCFCE7',
  },
  multiplierBadgeUnselected: {
    backgroundColor: '#E2E8F0',
  },
  multiplierText: {
    fontSize: 10,
    fontWeight: '800',
  },
  multiplierTextSelected: {
    color: '#15803D',
  },
  multiplierTextUnselected: {
    color: '#64748B',
  },
  workTypeWagePreview: {
    fontSize: 12.5,
    fontWeight: '800',
    marginTop: 2,
  },
  wagePreviewSelected: {
    color: '#078A45',
  },
  wagePreviewUnselected: {
    color: '#94A3B8',
  },

  /* Monetary Inputs */
  resetRateBtn: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
  },
  resetRateText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#078A45',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
  },
  currencyPrefix: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    marginRight: 6,
  },
  textInput: {
    flex: 1,
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
  },
  inputUnitSuffix: {
    fontSize: 13,
    fontWeight: '600',
    color: '#94A3B8',
  },
  quickAddRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  quickAddChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  quickAddText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },

  /* Piece Calc Box */
  pieceCalcBox: {
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  pieceCalcTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 8,
  },
  pieceCalcRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pieceCalcCol: {
    flex: 1,
  },
  pieceCalcLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#64748B',
    marginBottom: 2,
  },
  pieceMiniInput: {
    height: 38,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  pieceCalcMultiply: {
    fontSize: 16,
    fontWeight: '800',
    color: '#94A3B8',
    marginTop: 14,
  },
  pieceCalcApplyBtn: {
    marginTop: 14,
    height: 38,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: '#078A45',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pieceCalcApplyText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },

  /* 6. Live Hero Wage Summary Card */
  wageSummaryCard: {
    backgroundColor: '#F0FDF4',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#A7F3D0',
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 20,
    shadowColor: '#078A45',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  wageSummaryLeft: {
    flex: 1,
    paddingRight: 10,
  },
  wageSummaryHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 3,
  },
  wageSummaryLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#078A45',
  },
  wageLiveBadge: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  wageLiveBadgeText: {
    fontSize: 8.5,
    fontWeight: '900',
    color: '#15803D',
  },
  wageCalculationFormula: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '600',
    marginTop: 1,
  },
  wageCreditedNote: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '500',
    marginTop: 4,
  },
  wageSummaryAmount: {
    fontSize: 24,
    fontWeight: '900',
    color: '#078A45',
    letterSpacing: -0.5,
  },

  /* 7. Remarks & Quick Tags */
  quickRemarksRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
  },
  quickRemarkTag: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  quickRemarkTagActive: {
    backgroundColor: '#E8F8F0',
    borderColor: '#A7F3D0',
  },
  quickRemarkTagText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#475569',
  },
  quickRemarkTagTextActive: {
    color: '#078A45',
    fontWeight: '700',
  },
  remarksInput: {
    minHeight: 72,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 13.5,
    color: '#0F172A',
    textAlignVertical: 'top',
  },

  /* Feedback Alert */
  feedbackBanner: {
    padding: 12,
    borderRadius: 10,
    marginTop: 14,
  },
  feedbackSuccess: {
    backgroundColor: '#E6F7EE',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  feedbackError: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  feedbackText: {
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  feedbackTextSuccess: {
    color: '#078A45',
  },
  feedbackTextError: {
    color: '#DC2626',
  },

  /* 8. Save Primary Action Button */
  submitButton: {
    height: 52,
    borderRadius: 14,
    backgroundColor: '#078A45',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
    shadowColor: '#078A45',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 3,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitBtnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  submitButtonIcon: {
    fontSize: 16,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
});
