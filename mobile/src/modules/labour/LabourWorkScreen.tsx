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
  Boxes,
  Calculator,
  Calendar,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  HardHat,
  Layers,
  Plus,
  ProductionHeaderIllustration,
  RotateCcw,
  Sparkles,
  Sun,
  Truck,
  Wallet,
  Wrench,
  Zap,
} from '@/design-system/components/BrickIcons';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { useAppStore } from '@/core/state/app-store';
import { enqueueOutbox } from '@/core/sync/outbox';
import { formatCurrencyINR, formatDate } from '@/core/i18n';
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

  // Date helpers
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

  const renderCategoryLucideIcon = (name: string, isSelected: boolean, size = 16) => {
    const lower = name.toLowerCase();
    const color = isSelected ? '#FFFFFF' : '#059669';
    if (lower.includes('clean') || lower.includes('machine')) {
      return <Sparkles size={size} color={color} />;
    }
    if (lower.includes('mould') || lower.includes('press')) {
      return <Boxes size={size} color={color} />;
    }
    if (lower.includes('load') || lower.includes('unloading')) {
      return <Truck size={size} color={color} />;
    }
    if (lower.includes('stack') || lower.includes('brick')) {
      return <Layers size={size} color={color} />;
    }
    if (lower.includes('driver') || lower.includes('tractor')) {
      return <Truck size={size} color={color} />;
    }
    if (lower.includes('maint') || lower.includes('repair')) {
      return <Wrench size={size} color={color} />;
    }
    return <Zap size={size} color={color} />;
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
      {/* 1. Curved Mint Header with Lucide Back Icon & Illustration */}
      <BrickScreenHeader
        title={t('labour.recordWork', { defaultValue: 'Record work' })}
        subtitle={t('labour.recordWorkDesc', {
          defaultValue: 'Log daily labour shifts, piece-rate and wage entries',
        })}
        illustration={<ProductionHeaderIllustration width={120} height={96} />}
        showBack={true}
        onBack={() => router.back()}
        delay={0}
      />

      <View style={s.bodyContainer}>
        {/* 1. Shift Date Selector Card */}
        <MotionView delay={20} duration={240} translateY={6}>
          <View style={s.cardSection}>
            <View style={s.sectionHeaderRow}>
              <View style={s.sectionTitleLeft}>
                <View style={s.iconBadge}>
                  <CalendarDays size={16} color="#059669" />
                </View>
                <Text style={s.sectionHeading}>
                  {t('labour.workDate', { defaultValue: 'Work date' })}
                </Text>
              </View>
              <View style={s.datePillBadge}>
                <Text style={s.currentDateBadgeText}>
                  {formatDate(selectedDate.toISOString(), locale)}
                </Text>
              </View>
            </View>

            <View style={s.datePillsRow}>
              <PressableMotion
                scaleOnPress={0.95}
                style={[s.datePill, isToday(selectedDate) && s.datePillActive]}
                onPress={handleSetToday}
                accessibilityRole="button"
              >
                <Sun size={13} color={isToday(selectedDate) ? '#FFFFFF' : '#475569'} />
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
                <Clock size={13} color={isYesterday(selectedDate) ? '#FFFFFF' : '#475569'} />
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
                <Calendar
                  size={13}
                  color={!isToday(selectedDate) && !isYesterday(selectedDate) ? '#FFFFFF' : '#475569'}
                />
                <Text
                  style={[
                    s.datePillText,
                    !isToday(selectedDate) && !isYesterday(selectedDate) && s.datePillTextActive,
                  ]}
                >
                  {t('common.customDate', { defaultValue: 'Custom' })}
                </Text>
              </PressableMotion>
            </View>
          </View>
        </MotionView>

        {/* 2. Labourer Selection Card */}
        <MotionView delay={40} duration={240} translateY={6}>
          <View style={s.cardSection}>
            <View style={s.sectionHeaderRow}>
              <View style={s.sectionTitleLeft}>
                <View style={s.iconBadge}>
                  <HardHat size={16} color="#059669" />
                </View>
                <Text style={s.sectionHeading}>
                  {t('labour.labourer', { defaultValue: 'Labourer' })}
                </Text>
              </View>
              <Text style={s.countHint}>
                {activeLabours.length} {t('common.active', { defaultValue: 'Active' })}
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
                            <Check size={11} color="#FFFFFF" strokeWidth={3} />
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
          </View>
        </MotionView>

        {/* 3. Category Selection Card */}
        <MotionView delay={60} duration={240} translateY={6}>
          <View style={s.cardSection}>
            <View style={s.sectionHeaderRow}>
              <View style={s.sectionTitleLeft}>
                <View style={s.iconBadge}>
                  <Layers size={16} color="#059669" />
                </View>
                <Text style={s.sectionHeading}>
                  {t('labour.category', { defaultValue: 'Category' })}
                </Text>
              </View>
            </View>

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
                      <View style={s.categoryIconBox}>
                        {renderCategoryLucideIcon(c.name, isSelected, 15)}
                      </View>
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
          </View>
        </MotionView>

        {/* 4. Entry Mode & Calculation Configurator */}
        <MotionView delay={80} duration={240} translateY={6}>
          <View style={s.cardSection}>
            <View style={s.sectionHeaderRow}>
              <View style={s.sectionTitleLeft}>
                <View style={s.iconBadge}>
                  <Zap size={16} color="#059669" />
                </View>
                <Text style={s.sectionHeading}>
                  {t('labour.entryMode', { defaultValue: 'Entry mode' })}
                </Text>
              </View>
            </View>

            {/* Segmented Mode Selector */}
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
                <Sun size={15} color={entryMode === 'DAY_WISE' ? '#078A45' : '#64748B'} />
                <Text
                  style={[
                    s.segmentTabText,
                    entryMode === 'DAY_WISE' ? s.segmentTabTextActive : s.segmentTabTextInactive,
                  ]}
                >
                  {t('labour.dayWise', { defaultValue: 'Day-wise' })}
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
                <Zap size={15} color={entryMode === 'CUSTOM_WORK' ? '#078A45' : '#64748B'} />
                <Text
                  style={[
                    s.segmentTabText,
                    entryMode === 'CUSTOM_WORK' ? s.segmentTabTextActive : s.segmentTabTextInactive,
                  ]}
                >
                  {t('labour.customWork', { defaultValue: 'Custom work' })}
                </Text>
              </PressableMotion>
            </View>

            {/* 5. Inputs based on Entry Mode */}
            {entryMode === 'DAY_WISE' ? (
              <View style={s.dayWiseBlock}>
                {/* Work Type: Full / Half / Quarter */}
                <Text style={s.subSectionLabel}>
                  {t('labour.workType', { defaultValue: 'Work type' })}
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
                <View style={[s.sectionTitleRow, { marginTop: 16 }]}>
                  <Text style={s.subSectionLabel}>
                    {t('labour.dailyRate', { defaultValue: 'Daily rate' })}
                  </Text>
                  {selectedLabour?.defaultDailyRate != null &&
                  rate !== String(selectedLabour.defaultDailyRate) ? (
                    <PressableMotion
                      scaleOnPress={0.92}
                      onPress={handleResetRate}
                      style={s.resetRateBtn}
                      accessibilityRole="button"
                    >
                      <RotateCcw size={11} color="#078A45" />
                      <Text style={s.resetRateText}>Reset to ₹{selectedLabour.defaultDailyRate}</Text>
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
                      <Plus size={11} color="#475569" />
                      <Text style={s.quickAddText}>₹{step}</Text>
                    </PressableMotion>
                  ))}
                </View>
              </View>
            ) : (
              <View style={s.customWorkBlock}>
                {/* Custom / Piece Rate Mode */}
                <Text style={s.subSectionLabel}>
                  {t('labour.finalAmount', { defaultValue: 'Total custom work amount' })}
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
                  <View style={s.pieceCalcTitleRow}>
                    <Calculator size={15} color="#0D8A58" />
                    <Text style={s.pieceCalcTitle}>
                      Piece-rate calculation helper
                    </Text>
                  </View>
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
              </View>
            )}
          </View>
        </MotionView>

        {/* 6. Live Hero Wage Summary Preview Card */}
        <MotionView delay={100} duration={240} translateY={6}>
          <View style={s.wageSummaryCard}>
            <View style={s.wageSummaryHeaderRow}>
              <View style={s.wageSummaryHeaderLeft}>
                <Wallet size={18} color="#34D399" />
                <Text style={s.wageSummaryLabel}>
                  {t('labour.workAmount', { defaultValue: 'Work amount' })}
                </Text>
              </View>
              <View style={s.wageLiveBadge}>
                <Text style={s.wageLiveBadgeText}>LIVE</Text>
              </View>
            </View>

            <View style={s.wageSummaryBodyRow}>
              <View style={s.wageFormulaCol}>
                {entryMode === 'DAY_WISE' ? (
                  <Text style={s.wageCalculationFormula}>
                    ₹{effectiveRate || 0} × {dayFraction(workType)} ({t(`labour.${workType.toLowerCase()}`, { defaultValue: workType })})
                  </Text>
                ) : (
                  <Text style={s.wageCalculationFormula}>
                    {t('labour.fixedPieceRate', { defaultValue: 'Fixed / Piece-rate amount' })}
                  </Text>
                )}
                <Text style={s.wageCreditedNote} numberOfLines={1}>
                  Credited to {selectedLabour?.name || 'worker'}&apos;s ledger
                </Text>
              </View>

              <Text style={s.wageSummaryAmount}>
                {formatCurrencyINR(finalAmount || 0, locale)}
              </Text>
            </View>
          </View>
        </MotionView>

        {/* 7. Remarks & Notes */}
        <MotionView delay={120} duration={240} translateY={6}>
          <View style={s.cardSection}>
            <Text style={s.sectionHeading}>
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
                    {isActive ? (
                      <Check size={11} color="#078A45" />
                    ) : (
                      <Plus size={11} color="#64748B" />
                    )}
                    <Text
                      style={[
                        s.quickRemarkTagText,
                        isActive && s.quickRemarkTagTextActive,
                      ]}
                    >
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
          </View>
        </MotionView>

        {/* Feedback Alert Banner */}
        {feedback ? (
          <MotionView delay={0} duration={200}>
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
          </MotionView>
        ) : null}

        {/* 8. Save Primary Action Button */}
        <MotionView delay={140} duration={260} translateY={10}>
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
                <CheckCircle2 size={20} color="#FFFFFF" />
                <Text style={s.submitButtonText}>
                  {t('labour.recordWork', { defaultValue: 'Record Work Entry' })} · {formatCurrencyINR(finalAmount || 0, locale)}
                </Text>
              </View>
            )}
          </PressableMotion>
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
    flex: 1,
  },
  screenContent: {
    padding: 0,
    backgroundColor: '#F8FAFC',
    flexGrow: 1,
    gap: 0,
  },
  bodyContainer: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 48,
    gap: 16,
  },

  /* Card Section Container */
  cardSection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    padding: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
    gap: 12,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBadge: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  subSectionLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#334155',
    letterSpacing: -0.1,
  },
  datePillBadge: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 8,
  },
  currentDateBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#059669',
  },
  countHint: {
    fontSize: 12,
    fontWeight: '700',
    color: '#059669',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },

  /* 1. Date Selector Pills */
  datePillsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  datePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 11,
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
    width: 130,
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
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  labourAvatarSelected: {
    backgroundColor: '#078A45',
  },
  labourAvatarText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#475569',
  },
  labourAvatarTextSelected: {
    color: '#FFFFFF',
  },
  selectedCheckBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#078A45',
    alignItems: 'center',
    justifyContent: 'center',
  },
  labourCardName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 2,
  },
  labourCardNameSelected: {
    color: '#078A45',
  },
  labourCardRate: {
    fontSize: 11.5,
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
    fontSize: 10.5,
    fontWeight: '700',
  },
  miniTextDue: {
    color: '#DC2626',
  },
  miniTextAdvance: {
    color: '#2563EB',
  },

  /* Empty state */
  emptyHintBox: {
    padding: 14,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    alignItems: 'center',
  },
  emptyHintText: {
    fontSize: 12.5,
    color: '#64748B',
    textAlign: 'center',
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
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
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
  categoryIconBox: {
    alignItems: 'center',
    justifyContent: 'center',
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

  /* 4. Segmented Container */
  segmentedContainer: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    padding: 4,
    borderRadius: 12,
    gap: 4,
  },
  segmentTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 9,
  },
  segmentTabActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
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
    fontWeight: '700',
  },
  segmentTabTextActive: {
    color: '#078A45',
  },
  segmentTabTextInactive: {
    color: '#64748B',
  },

  /* Day-wise & Custom Blocks */
  dayWiseBlock: {
    gap: 12,
    marginTop: 4,
  },
  customWorkBlock: {
    gap: 12,
    marginTop: 4,
  },

  /* Work Types Grid */
  workTypesGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  workTypeCard: {
    flex: 1,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    gap: 4,
  },
  workTypeCardSelected: {
    backgroundColor: '#F0FDF4',
    borderColor: '#078A45',
  },
  workTypeCardUnselected: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
  },
  workTypeLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  workTypeLabelSelected: {
    color: '#078A45',
  },
  workTypeLabelUnselected: {
    color: '#475569',
  },
  multiplierBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 5,
  },
  multiplierBadgeSelected: {
    backgroundColor: '#DCFCE7',
  },
  multiplierBadgeUnselected: {
    backgroundColor: '#E2E8F0',
  },
  multiplierText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  multiplierTextSelected: {
    color: '#15803D',
  },
  multiplierTextUnselected: {
    color: '#64748B',
  },
  workTypeWagePreview: {
    fontSize: 13,
    fontWeight: '800',
    marginTop: 2,
  },
  wagePreviewSelected: {
    color: '#078A45',
  },
  wagePreviewUnselected: {
    color: '#64748B',
  },

  /* Rate Inputs */
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  resetRateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  resetRateText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#078A45',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 48,
  },
  currencyPrefix: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    marginRight: 6,
  },
  textInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    paddingVertical: 0,
  },
  inputUnitSuffix: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#64748B',
  },

  /* Quick Add Chips */
  quickAddRow: {
    flexDirection: 'row',
    gap: 8,
  },
  quickAddChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 8,
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  quickAddText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },

  /* Piece Calculator */
  pieceCalcBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  pieceCalcTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pieceCalcTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0D8A58',
  },
  pieceCalcRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  pieceCalcCol: {
    flex: 1,
    gap: 4,
  },
  pieceCalcLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  pieceMiniInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 8,
    height: 38,
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  pieceCalcMultiply: {
    fontSize: 16,
    fontWeight: '800',
    color: '#94A3B8',
    marginBottom: 8,
  },
  pieceCalcApplyBtn: {
    backgroundColor: '#078A45',
    paddingHorizontal: 12,
    height: 38,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pieceCalcApplyText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  /* Wage Summary Hero Card */
  wageSummaryCard: {
    backgroundColor: '#0F172A',
    borderRadius: 18,
    padding: 16,
    gap: 8,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  wageSummaryHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
    paddingBottom: 8,
  },
  wageSummaryHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  wageSummaryLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#94A3B8',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  wageLiveBadge: {
    backgroundColor: '#065F46',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  wageLiveBadgeText: {
    fontSize: 10,
    fontWeight: '900',
    color: '#34D399',
    letterSpacing: 0.5,
  },
  wageSummaryBodyRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  wageFormulaCol: {
    flex: 1,
    gap: 2,
  },
  wageCalculationFormula: {
    fontSize: 13,
    fontWeight: '700',
    color: '#E2E8F0',
  },
  wageCreditedNote: {
    fontSize: 11,
    fontWeight: '500',
    color: '#94A3B8',
  },
  wageSummaryAmount: {
    fontSize: 24,
    fontWeight: '900',
    color: '#34D399',
    letterSpacing: -0.5,
  },

  /* Remarks */
  quickRemarksRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  quickRemarkTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  quickRemarkTagActive: {
    backgroundColor: '#DCFCE7',
    borderColor: '#86EFAC',
  },
  quickRemarkTagText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#475569',
  },
  quickRemarkTagTextActive: {
    color: '#15803D',
    fontWeight: '700',
  },
  remarksInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
    fontSize: 13.5,
    color: '#0F172A',
    textAlignVertical: 'top',
    minHeight: 70,
  },

  /* Feedback */
  feedbackBanner: {
    padding: 12,
    borderRadius: 12,
  },
  feedbackSuccess: {
    backgroundColor: '#ECFDF5',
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
    fontWeight: '700',
    textAlign: 'center',
  },
  feedbackTextSuccess: {
    color: '#059669',
  },
  feedbackTextError: {
    color: '#DC2626',
  },

  /* Submit CTA */
  submitButton: {
    backgroundColor: '#079447',
    height: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#079447',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  submitButtonDisabled: {
    opacity: 0.65,
  },
  submitBtnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  submitButtonText: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
});
