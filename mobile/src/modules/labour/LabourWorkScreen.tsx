import React, { useMemo, useState } from 'react';
import * as Crypto from 'expo-crypto';
import {
  ActivityIndicator,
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
import { MotionView, PressableMotion } from '@/design-system/motion';
import {
  IconCalendarGreen,
  IconHardHat,
  ProductionHeaderIllustration,
} from '@/design-system/components/BrickIcons';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { useAppStore } from '@/core/state/app-store';
import { enqueueOutbox } from '@/core/sync/outbox';
import { formatCurrencyINR, formatNumber } from '@/core/i18n';
import { labourApi, type EntryMode, type WorkType } from './api';
import { calculatedDayAmount, dayFraction } from './model';
import { useLabourOptions } from './useLabourOptions';

const WORK_TYPES: { id: WorkType; labelKey: string; defaultLabel: string; fraction: string }[] = [
  { id: 'FULL_DAY', labelKey: 'labour.full_day', defaultLabel: 'Full day', fraction: '1.0x' },
  { id: 'HALF_DAY', labelKey: 'labour.half_day', defaultLabel: 'Half day', fraction: '0.5x' },
  { id: 'QUARTER_DAY', labelKey: 'labour.quarter_day', defaultLabel: 'Quarter day', fraction: '0.25x' },
];

const QUICK_RATE_STEPS = [50, 100, 200, 500];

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

  const [categoryId, setCategoryId] = useState(
    selectedLabour?.defaultLabourCategoryId || activeCategories[0]?.id || ''
  );
  const [entryMode, setEntryMode] = useState<EntryMode>('DAY_WISE');
  const [workType, setWorkType] = useState<WorkType>('FULL_DAY');
  const [rate, setRate] = useState(
    selectedLabour?.defaultDailyRate != null ? String(selectedLabour.defaultDailyRate) : ''
  );
  const [customAmount, setCustomAmount] = useState('');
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
      workDate: new Date().toISOString(),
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

  return (
    <Screen style={s.screenSafeArea} contentStyle={s.screenContent}>
      {/* 1. Reusable Screen Header */}
      <BrickScreenHeader
        title={t('labour.recordWork', { defaultValue: 'Record work' })}
        subtitle={t('labour.recordWorkDesc', {
          defaultValue: 'Log daily labour shifts,\npiece-rate and wage entries',
        })}
        illustration={<ProductionHeaderIllustration width={128} height={102} />}
        showBack={false}
        delay={0}
      />

      <View style={s.bodyContainer}>
        <MotionView delay={30} duration={260} translateY={6}>
          <View style={s.formWrapper}>
            {/* 1. Labourer Selection */}
            <Text style={s.fieldLabel}>
              {t('labour.labourer', { defaultValue: 'Labourer' })}
            </Text>
            {activeLabours.length === 0 ? (
              <View style={s.emptyHintBox}>
                <Text style={s.emptyHintText}>
                  {t('labour.noActiveLabourers', { defaultValue: 'No active labourers found. Please add a labourer first.' })}
                </Text>
              </View>
            ) : (
              <View style={s.chipsRow}>
                {activeLabours.map((l) => {
                  const isSelected = (selectedLabour?.id || labourId) === l.id;
                  return (
                    <PressableMotion
                      key={l.id}
                      scaleOnPress={0.96}
                      style={[
                        s.chip,
                        isSelected ? s.chipSelected : s.chipUnselected,
                      ]}
                      onPress={() => handleSelectLabour(l.id)}
                      accessibilityRole="button"
                    >
                      <Text
                        style={[
                          s.chipText,
                          isSelected ? s.chipTextSelected : s.chipTextUnselected,
                        ]}
                      >
                        {l.name}
                      </Text>
                      {l.defaultDailyRate != null ? (
                        <Text
                          style={[
                            s.chipMeta,
                            isSelected ? s.chipMetaSelected : s.chipMetaUnselected,
                          ]}
                        >
                          ₹{l.defaultDailyRate}/day
                        </Text>
                      ) : null}
                    </PressableMotion>
                  );
                })}
              </View>
            )}

            {/* 2. Category Selection */}
            <Text style={[s.fieldLabel, { marginTop: 18 }]}>
              {t('labour.category', { defaultValue: 'Category' })}
            </Text>
            {activeCategories.length === 0 ? (
              <View style={s.emptyHintBox}>
                <Text style={s.emptyHintText}>
                  {t('labour.noCategories', { defaultValue: 'No categories found.' })}
                </Text>
              </View>
            ) : (
              <View style={s.chipsRow}>
                {activeCategories.map((c) => {
                  const isSelected = categoryId === c.id;
                  return (
                    <PressableMotion
                      key={c.id}
                      scaleOnPress={0.96}
                      style={[
                        s.chip,
                        isSelected ? s.chipSelected : s.chipUnselected,
                      ]}
                      onPress={() => setCategoryId(c.id)}
                      accessibilityRole="button"
                    >
                      <Text
                        style={[
                          s.chipText,
                          isSelected ? s.chipTextSelected : s.chipTextUnselected,
                        ]}
                      >
                        {c.name}
                      </Text>
                    </PressableMotion>
                  );
                })}
              </View>
            )}

            {/* 3. Entry Mode (Day-wise vs Custom) */}
            <Text style={[s.fieldLabel, { marginTop: 18 }]}>
              {t('labour.entryMode', { defaultValue: 'Entry mode' })}
            </Text>
            <View style={s.segmentedRow}>
              <PressableMotion
                scaleOnPress={0.97}
                style={[
                  s.segmentBtn,
                  entryMode === 'DAY_WISE' ? s.segmentBtnActive : s.segmentBtnInactive,
                ]}
                onPress={() => setEntryMode('DAY_WISE')}
                accessibilityRole="button"
              >
                <Text
                  style={[
                    s.segmentText,
                    entryMode === 'DAY_WISE' ? s.segmentTextActive : s.segmentTextInactive,
                  ]}
                >
                  📅 {t('labour.dayWise', { defaultValue: 'Day-wise' })}
                </Text>
              </PressableMotion>

              <PressableMotion
                scaleOnPress={0.97}
                style={[
                  s.segmentBtn,
                  entryMode === 'CUSTOM_WORK' ? s.segmentBtnActive : s.segmentBtnInactive,
                ]}
                onPress={() => setEntryMode('CUSTOM_WORK')}
                accessibilityRole="button"
              >
                <Text
                  style={[
                    s.segmentText,
                    entryMode === 'CUSTOM_WORK' ? s.segmentTextActive : s.segmentTextInactive,
                  ]}
                >
                  ⚙️ {t('labour.customWork', { defaultValue: 'Custom work' })}
                </Text>
              </PressableMotion>
            </View>

            {/* 4. Day-wise vs Custom Inputs */}
            {entryMode === 'DAY_WISE' ? (
              <>
                {/* Work Type: Full / Half / Quarter */}
                <Text style={[s.fieldLabel, { marginTop: 18 }]}>
                  {t('labour.workType', { defaultValue: 'Work type' })}
                </Text>
                <View style={s.workTypesRow}>
                  {WORK_TYPES.map((wt) => {
                    const isSelected = workType === wt.id;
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
                        <Text
                          style={[
                            s.workTypeLabel,
                            isSelected ? s.workTypeLabelSelected : s.workTypeLabelUnselected,
                          ]}
                        >
                          {t(wt.labelKey, { defaultValue: wt.defaultLabel })}
                        </Text>
                        <Text
                          style={[
                            s.workTypeFraction,
                            isSelected ? s.workTypeFractionSelected : s.workTypeFractionUnselected,
                          ]}
                        >
                          {wt.fraction}
                        </Text>
                      </PressableMotion>
                    );
                  })}
                </View>

                {/* Daily Rate Input */}
                <Text style={[s.fieldLabel, { marginTop: 18 }]}>
                  {t('labour.dailyRate', { defaultValue: 'Daily rate' })}
                </Text>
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
                      <Text style={s.quickAddText}>+{step}</Text>
                    </PressableMotion>
                  ))}
                </View>
              </>
            ) : (
              <>
                {/* Custom Final Amount Input */}
                <Text style={[s.fieldLabel, { marginTop: 18 }]}>
                  {t('labour.finalAmount', { defaultValue: 'Custom Work Amount' })}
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
              </>
            )}

            {/* 5. Live Work Amount Calculation Preview Card */}
            <View style={s.wageSummaryCard}>
              <View style={s.wageSummaryLeft}>
                <Text style={s.wageSummaryLabel}>
                  {t('labour.workAmount', { defaultValue: 'Work amount' })}
                </Text>
                {entryMode === 'DAY_WISE' ? (
                  <Text style={s.wageCalculationFormula}>
                    ₹{effectiveRate || 0} × {dayFraction(workType)} ({t(`labour.${workType.toLowerCase()}`, { defaultValue: workType })})
                  </Text>
                ) : (
                  <Text style={s.wageCalculationFormula}>
                    {t('labour.fixedPieceRate', { defaultValue: 'Fixed / Custom Piece Rate' })}
                  </Text>
                )}
              </View>
              <Text style={s.wageSummaryAmount}>
                {formatCurrencyINR(finalAmount || 0, locale)}
              </Text>
            </View>

            {/* 6. Remarks / Notes */}
            <Text style={[s.fieldLabel, { marginTop: 18 }]}>
              {t('production.notes', { defaultValue: 'Remarks (optional)' })}
            </Text>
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

            {/* 7. Save Primary Action Button */}
            <PressableMotion
              scaleOnPress={0.97}
              style={[s.submitButton, isSubmitting && s.submitButtonDisabled]}
              onPress={() => void handleSave()}
              disabled={isSubmitting}
              accessibilityRole="button"
            >
              {isSubmitting ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={s.submitButtonText}>
                  {t('common.save', { defaultValue: 'Save' })}
                </Text>
              )}
            </PressableMotion>
          </View>
        </MotionView>
      </View>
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
    paddingBottom: 88,
  },
  bodyContainer: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 32,
    flexGrow: 1,
  },
  formWrapper: {
    backgroundColor: '#FFFFFF',
    marginBottom: 24,
  },
  fieldLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 8,
  },

  /* Option Chips */
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipSelected: {
    backgroundColor: '#0B8F52',
    borderColor: '#0B8F52',
  },
  chipUnselected: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
  },
  chipText: {
    fontSize: 14,
    fontWeight: '700',
  },
  chipTextSelected: {
    color: '#FFFFFF',
  },
  chipTextUnselected: {
    color: '#334155',
  },
  chipMeta: {
    fontSize: 11,
    marginTop: 2,
  },
  chipMetaSelected: {
    color: '#C8EAD9',
    fontWeight: '600',
  },
  chipMetaUnselected: {
    color: '#64748B',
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

  /* Segmented Mode Row */
  segmentedRow: {
    flexDirection: 'row',
    gap: 10,
  },
  segmentBtn: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentBtnActive: {
    backgroundColor: '#0B8F52',
    borderColor: '#0B8F52',
  },
  segmentBtnInactive: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
  },
  segmentText: {
    fontSize: 14,
    fontWeight: '700',
  },
  segmentTextActive: {
    color: '#FFFFFF',
  },
  segmentTextInactive: {
    color: '#475569',
  },

  /* Work Type Cards */
  workTypesRow: {
    flexDirection: 'row',
    gap: 8,
  },
  workTypeCard: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  workTypeCardSelected: {
    backgroundColor: '#0B8F52',
    borderColor: '#0B8F52',
  },
  workTypeCardUnselected: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
  },
  workTypeLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  workTypeLabelSelected: {
    color: '#FFFFFF',
  },
  workTypeLabelUnselected: {
    color: '#334155',
  },
  workTypeFraction: {
    fontSize: 11,
    marginTop: 2,
  },
  workTypeFractionSelected: {
    color: '#C8EAD9',
    fontWeight: '600',
  },
  workTypeFractionUnselected: {
    color: '#94A3B8',
  },

  /* Text Inputs */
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
    fontSize: 12.5,
    fontWeight: '700',
    color: '#475569',
  },

  /* Wage Summary Card */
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
  },
  wageSummaryLeft: {
    flex: 1,
  },
  wageSummaryLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#078A45',
    marginBottom: 2,
  },
  wageCalculationFormula: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  wageSummaryAmount: {
    fontSize: 22,
    fontWeight: '900',
    color: '#078A45',
    letterSpacing: -0.3,
  },

  /* Remarks */
  remarksInput: {
    minHeight: 76,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 14,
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
    color: '#0B8F52',
  },
  feedbackTextError: {
    color: '#DC2626',
  },

  /* Submit Button */
  submitButton: {
    height: 52,
    borderRadius: 14,
    backgroundColor: '#078A45',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
    shadowColor: '#078A45',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 6,
    elevation: 2,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
