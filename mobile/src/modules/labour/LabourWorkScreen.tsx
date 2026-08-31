import React, { useMemo, useState } from 'react';
import * as Crypto from 'expo-crypto';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  Boxes,
  Calculator,
  Calendar,
  CalendarDays,
  Check,
  ChevronDown,
  Clock,
  HardHat,
  Layers,
  MessageSquare,
  Plus,
  ProductionHeaderIllustration,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Sun,
  Truck,
  User,
  Users,
  Wallet,
  Wrench,
  X,
  Zap,
} from '@/design-system/components/BrickIcons';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { BrickDatePickerModal } from '@/design-system/components/BrickDatePickerModal';
import { MotionView, PressableMotion } from '@/design-system/motion';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { useAppStore } from '@/core/state/app-store';
import { enqueueOutbox } from '@/core/sync/outbox';
import { formatCurrencyINR, formatDate } from '@/core/i18n';
import { labourApi, type EntryMode, type WorkType } from './api';
import { calculatedDayAmount, dayFraction, labourBalance } from './model';
import { useLabourOptions } from './useLabourOptions';

export interface WorkTypeOption {
  id: WorkType;
  labelKey: string;
  defaultLabel: string;
  fraction: string;
  multiplier: number;
  description: string;
}

const WORK_TYPES: WorkTypeOption[] = [
  {
    id: 'FULL_DAY',
    labelKey: 'labour.full_day',
    defaultLabel: 'Full day',
    fraction: '1.0x',
    multiplier: 1.0,
    description: 'Standard complete daily shift',
  },
  {
    id: 'HALF_DAY',
    labelKey: 'labour.half_day',
    defaultLabel: 'Half day',
    fraction: '0.5x',
    multiplier: 0.5,
    description: 'Half daily shift (50% wage)',
  },
  {
    id: 'QUARTER_DAY',
    labelKey: 'labour.quarter_day',
    defaultLabel: 'Quarter day',
    fraction: '0.25x',
    multiplier: 0.25,
    description: 'Short shift / partial support (25% wage)',
  },
];

const QUICK_RATE_STEPS = [50, 100, 200, 500];

const QUICK_REMARK_TAGS = [
  'Overtime shift',
  'Night shift',
  'Loading & stacking',
  'Machine maintenance',
  'Bonus allowance',
];

function capitalizeName(name?: string | null): string {
  if (!name) return 'Labourer';
  return name
    .trim()
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

function getInitials(name?: string | null): string {
  if (!name) return 'LB';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'LB';
  const first = parts[0] ? parts[0].charAt(0) : '';
  const second = parts.length > 1 && parts[1] ? parts[1].charAt(0) : (parts[0] ? parts[0].charAt(1) : '');
  return (first + second).toUpperCase() || 'LB';
}

export function LabourWorkScreen() {
  const { t } = useTranslation();
  const { labourId: routeLabourId } = useLocalSearchParams<{ labourId?: string }>();
  const user = useAuthAccessStore((s) => s.user);
  const mode = useAuthAccessStore((s) => s.mode);
  const activePlantId = useAppStore((s) => s.activePlantId);
  const syncSummary = useAppStore((s) => s.sync);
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

  // Modals for Work Type & Labourer selection
  const [isWorkTypeModalOpen, setIsWorkTypeModalOpen] = useState(false);
  const [isLabourModalOpen, setIsLabourModalOpen] = useState(false);
  const [labourSearchQuery, setLabourSearchQuery] = useState('');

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
    setIsLabourModalOpen(false);
    setFeedback(null);
  };

  const effectiveRate = Number(rate || selectedLabour?.defaultDailyRate || 0);
  const calculated = useMemo(
    () => calculatedDayAmount(effectiveRate, workType),
    [effectiveRate, workType]
  );
  const finalAmount = entryMode === 'CUSTOM_WORK' ? Number(customAmount) : calculated;

  const selectedWorkTypeOption: WorkTypeOption = useMemo(
    () => WORK_TYPES.find((w) => w.id === workType) ?? WORK_TYPES[0]!,
    [workType]
  );

  const filteredLabours = useMemo(() => {
    if (!labourSearchQuery.trim()) return activeLabours;
    const q = labourSearchQuery.trim().toLowerCase();
    return activeLabours.filter((l) => l.name.toLowerCase().includes(q));
  }, [activeLabours, labourSearchQuery]);

  const handleQuickAddRate = (amount: number) => {
    const current = parseFloat(rate) || 0;
    setRate(String(current + amount));
    setFeedback(null);
  };

  const handleResetRate = () => {
    if (selectedLabour?.defaultDailyRate != null) {
      setRate(String(selectedLabour.defaultDailyRate));
    } else {
      setRate('');
    }
    setFeedback(null);
  };

  const handleApplyPieceRate = () => {
    const q = parseFloat(pieceQuantity) || 0;
    const r = parseFloat(pieceUnitRate) || 0;
    if (q > 0 && r > 0) {
      setCustomAmount(String((q * r).toFixed(2)));
      setFeedback(null);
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
    setFeedback(null);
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
    setFeedback(null);
  };

  const handleSetYesterday = () => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    setSelectedDate(d);
    setFeedback(null);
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

  const renderCategoryIcon = (name: string, isSelected: boolean, size = 13) => {
    const lower = name.toLowerCase();
    const color = isSelected ? '#FFFFFF' : '#059669';
    if (lower.includes('clean') || lower.includes('machine')) {
      return <Sparkles size={size} color={color} strokeWidth={2.2} />;
    }
    if (lower.includes('mould') || lower.includes('press')) {
      return <Boxes size={size} color={color} strokeWidth={2.2} />;
    }
    if (lower.includes('load') || lower.includes('unloading')) {
      return <Truck size={size} color={color} strokeWidth={2.2} />;
    }
    if (lower.includes('stack') || lower.includes('brick')) {
      return <Layers size={size} color={color} strokeWidth={2.2} />;
    }
    if (lower.includes('driver') || lower.includes('tractor')) {
      return <Truck size={size} color={color} strokeWidth={2.2} />;
    }
    if (lower.includes('maint') || lower.includes('repair')) {
      return <Wrench size={size} color={color} strokeWidth={2.2} />;
    }
    return <Zap size={size} color={color} strokeWidth={2.2} />;
  };

  const currentLabourBalance = selectedLabour
    ? labourBalance(Number(selectedLabour.accountSummary?.currentOutstanding ?? selectedLabour.openingBalance ?? 0))
    : { amount: 0, kind: 'CLEARED' as const };

  return (
    <Screen style={s.screenSafeArea} contentStyle={s.screenContent}>
      {/* 1. Curved Mint Screen Header */}
      <BrickScreenHeader
        title={t('labour.recordWork', { defaultValue: 'Record work' })}
        subtitle={t('labour.recordWorkDesc', {
          defaultValue: 'Log daily labour shifts, piece-rate\nand wage entries',
        })}
        illustration={<ProductionHeaderIllustration width={128} height={102} />}
        showBack={true}
        onBack={() => router.back()}
        delay={0}
      />

      <View style={s.bodyContainer}>
        {/* 2. Top Sync / Status Bar */}
        <MotionView delay={20} duration={240} translateY={4}>
          <View style={s.syncStatusBar}>
            <View style={s.syncStatusLeft}>
              <View style={s.syncPulseDot} />
              <Text style={s.syncStatusHealthText}>
                Sync health: <Text style={s.syncBold}>Healthy</Text>
              </Text>
            </View>
            <View style={s.syncCountersRow}>
              <Text style={s.syncCounterText}>
                Queued: <Text style={s.syncBold}>{syncSummary.pending}</Text>
              </Text>
              <View style={s.syncDivider} />
              <Text style={s.syncCounterText}>
                Synced: <Text style={s.syncBold}>Live</Text>
              </Text>
            </View>
          </View>
        </MotionView>

        {/* 3. Compact Main Form Container */}
        <MotionView delay={30} duration={260} translateY={6}>
          <View style={s.formWrapper}>
            {/* Field 1: Work Date */}
            <View style={s.fieldHeaderRow}>
              <View style={s.fieldHeaderLeft}>
                <CalendarDays size={15} color="#059669" strokeWidth={2.2} />
                <Text style={s.fieldLabel}>
                  {t('labour.workDate', { defaultValue: 'Work date *' })}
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
                scaleOnPress={0.96}
                style={[s.datePill, isToday(selectedDate) && s.datePillActive]}
                onPress={handleSetToday}
                accessibilityRole="button"
              >
                <Sun size={12} color={isToday(selectedDate) ? '#FFFFFF' : '#475569'} strokeWidth={2.2} />
                <Text style={[s.datePillText, isToday(selectedDate) && s.datePillTextActive]}>
                  {t('common.today', { defaultValue: 'Today' })}
                </Text>
              </PressableMotion>

              <PressableMotion
                scaleOnPress={0.96}
                style={[s.datePill, isYesterday(selectedDate) && s.datePillActive]}
                onPress={handleSetYesterday}
                accessibilityRole="button"
              >
                <Clock size={12} color={isYesterday(selectedDate) ? '#FFFFFF' : '#475569'} strokeWidth={2.2} />
                <Text style={[s.datePillText, isYesterday(selectedDate) && s.datePillTextActive]}>
                  {t('common.yesterday', { defaultValue: 'Yesterday' })}
                </Text>
              </PressableMotion>

              <PressableMotion
                scaleOnPress={0.96}
                style={[
                  s.datePill,
                  !isToday(selectedDate) && !isYesterday(selectedDate) && s.datePillActive,
                ]}
                onPress={() => setShowDatePicker(true)}
                accessibilityRole="button"
              >
                <Calendar
                  size={12}
                  color={!isToday(selectedDate) && !isYesterday(selectedDate) ? '#FFFFFF' : '#475569'}
                  strokeWidth={2.2}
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

            {/* Field 2: Labourer Dropdown Trigger */}
            <View style={[s.fieldHeaderRow, { marginTop: 14 }]}>
              <View style={s.fieldHeaderLeft}>
                <HardHat size={15} color="#059669" strokeWidth={2.2} />
                <Text style={s.fieldLabel}>
                  {t('labour.labourer', { defaultValue: 'Labourer *' })}
                </Text>
              </View>
              {activeLabours.length > 1 ? (
                <Pressable onPress={() => setIsLabourModalOpen(true)} hitSlop={6}>
                  <Text style={s.fieldActionHint}>
                    {activeLabours.length} active • Change
                  </Text>
                </Pressable>
              ) : (
                <Text style={s.fieldCountHint}>1 Active</Text>
              )}
            </View>

            <PressableMotion
              scaleOnPress={0.98}
              style={s.dropdownTrigger}
              onPress={() => setIsLabourModalOpen(true)}
              accessibilityRole="button"
              accessibilityLabel="Select Labourer"
            >
              <View style={s.labourTriggerAvatar}>
                <Text style={s.labourTriggerAvatarText}>
                  {getInitials(selectedLabour?.name)}
                </Text>
              </View>

              <View style={s.dropdownTriggerTextCol}>
                <View style={s.triggerTitleRow}>
                  <Text style={s.dropdownTriggerTitle} numberOfLines={1}>
                    {capitalizeName(selectedLabour?.name)}
                  </Text>
                  {currentLabourBalance.amount > 0 ? (
                    <View
                      style={[
                        s.labourMiniBadge,
                        currentLabourBalance.kind === 'DUE' ? s.miniBadgeDue : s.miniBadgeAdvance,
                      ]}
                    >
                      <Text
                        style={[
                          s.miniBadgeText,
                          currentLabourBalance.kind === 'DUE' ? s.miniTextDue : s.miniTextAdvance,
                        ]}
                      >
                        ₹{currentLabourBalance.amount} {currentLabourBalance.kind === 'DUE' ? 'Due' : 'Adv'}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <Text style={s.dropdownTriggerSubtitle} numberOfLines={1}>
                  {selectedLabour?.defaultDailyRate != null
                    ? `Default rate: ₹${selectedLabour.defaultDailyRate}/day`
                    : 'Piece-rate labourer'}
                </Text>
              </View>

              <View style={s.dropdownChevronBadge}>
                <ChevronDown size={16} color="#64748B" strokeWidth={2.2} />
              </View>
            </PressableMotion>

            {/* Field 3: Category Selector (Compact Chips) */}
            <View style={[s.fieldHeaderRow, { marginTop: 14 }]}>
              <View style={s.fieldHeaderLeft}>
                <Layers size={15} color="#059669" strokeWidth={2.2} />
                <Text style={s.fieldLabel}>
                  {t('labour.category', { defaultValue: 'Category *' })}
                </Text>
              </View>
            </View>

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
                    onPress={() => {
                      setCategoryId(c.id);
                      setFeedback(null);
                    }}
                    accessibilityRole="button"
                  >
                    <View style={s.categoryIconBox}>
                      {renderCategoryIcon(c.name, isSelected, 12)}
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

            {/* Field 4: Entry Mode Segmented Selector */}
            <View style={[s.fieldHeaderRow, { marginTop: 14 }]}>
              <View style={s.fieldHeaderLeft}>
                <Zap size={15} color="#059669" strokeWidth={2.2} />
                <Text style={s.fieldLabel}>
                  {t('labour.entryMode', { defaultValue: 'Entry mode *' })}
                </Text>
              </View>
            </View>

            <View style={s.segmentedContainer}>
              <PressableMotion
                scaleOnPress={0.97}
                style={[
                  s.segmentTab,
                  entryMode === 'DAY_WISE' ? s.segmentTabActive : s.segmentTabInactive,
                ]}
                onPress={() => {
                  setEntryMode('DAY_WISE');
                  setFeedback(null);
                }}
                accessibilityRole="button"
              >
                <Sun size={13} color={entryMode === 'DAY_WISE' ? '#078A45' : '#64748B'} strokeWidth={2.2} />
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
                onPress={() => {
                  setEntryMode('CUSTOM_WORK');
                  setFeedback(null);
                }}
                accessibilityRole="button"
              >
                <Zap size={13} color={entryMode === 'CUSTOM_WORK' ? '#078A45' : '#64748B'} strokeWidth={2.2} />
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

            {/* Sub-section: Day-wise vs Custom Work */}
            {entryMode === 'DAY_WISE' ? (
              <View style={s.modeBlock}>
                {/* Work Type: Dropdown Trigger */}
                <View style={s.fieldHeaderRow}>
                  <Text style={s.subSectionLabel}>
                    {t('labour.workType', { defaultValue: 'Work type *' })}
                  </Text>
                  <Pressable onPress={() => setIsWorkTypeModalOpen(true)} hitSlop={6}>
                    <Text style={s.fieldActionHint}>Change</Text>
                  </Pressable>
                </View>

                <PressableMotion
                  scaleOnPress={0.98}
                  style={s.dropdownTrigger}
                  onPress={() => setIsWorkTypeModalOpen(true)}
                  accessibilityRole="button"
                  accessibilityLabel="Select Work Type"
                >
                  <View style={s.workTypeTriggerIconTile}>
                    <Sun size={15} color="#059669" strokeWidth={2.2} />
                  </View>

                  <View style={s.dropdownTriggerTextCol}>
                    <View style={s.triggerTitleRow}>
                      <Text style={s.dropdownTriggerTitle}>
                        {t(selectedWorkTypeOption.labelKey, {
                          defaultValue: selectedWorkTypeOption.defaultLabel,
                        })}{' '}
                        ({selectedWorkTypeOption.fraction})
                      </Text>
                      <View style={s.wagePreviewBadge}>
                        <Text style={s.wagePreviewBadgeText}>
                          {effectiveRate > 0
                            ? `₹${(effectiveRate * selectedWorkTypeOption.multiplier).toFixed(0)}`
                            : selectedWorkTypeOption.fraction}
                        </Text>
                      </View>
                    </View>
                    <Text style={s.dropdownTriggerSubtitle} numberOfLines={1}>
                      {selectedWorkTypeOption.description}
                    </Text>
                  </View>

                  <View style={s.dropdownChevronBadge}>
                    <ChevronDown size={16} color="#64748B" strokeWidth={2.2} />
                  </View>
                </PressableMotion>

                {/* Daily Rate Input */}
                <View style={[s.fieldHeaderRow, { marginTop: 12 }]}>
                  <Text style={s.subSectionLabel}>
                    {t('labour.dailyRate', { defaultValue: 'Daily rate *' })}
                  </Text>
                  {selectedLabour?.defaultDailyRate != null &&
                  rate !== String(selectedLabour.defaultDailyRate) ? (
                    <PressableMotion
                      scaleOnPress={0.92}
                      onPress={handleResetRate}
                      style={s.resetRateBtn}
                      accessibilityRole="button"
                    >
                      <RotateCcw size={10} color="#078A45" strokeWidth={2.2} />
                      <Text style={s.resetRateText}>Reset to ₹{selectedLabour.defaultDailyRate}</Text>
                    </PressableMotion>
                  ) : null}
                </View>

                <View style={s.inputWrapper}>
                  <Text style={s.currencyPrefix}>₹</Text>
                  <TextInput
                    style={s.textInput}
                    value={rate}
                    onChangeText={(v) => {
                      setRate(v);
                      setFeedback(null);
                    }}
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
              </View>
            ) : (
              <View style={s.modeBlock}>
                {/* Custom Work Total */}
                <Text style={s.subSectionLabel}>
                  {t('labour.finalAmount', { defaultValue: 'Total custom work amount *' })}
                </Text>
                <View style={s.inputWrapper}>
                  <Text style={s.currencyPrefix}>₹</Text>
                  <TextInput
                    style={s.textInput}
                    value={customAmount}
                    onChangeText={(v) => {
                      setCustomAmount(v);
                      setFeedback(null);
                    }}
                    placeholder="0.00"
                    placeholderTextColor="#94A3B8"
                    keyboardType="decimal-pad"
                  />
                </View>

                {/* Piece-rate helper */}
                <View style={s.pieceCalcBox}>
                  <View style={s.pieceCalcTitleRow}>
                    <Calculator size={13} color="#0D8A58" strokeWidth={2.2} />
                    <Text style={s.pieceCalcTitle}>Piece-rate helper</Text>
                  </View>
                  <View style={s.pieceCalcRow}>
                    <View style={s.pieceCalcCol}>
                      <Text style={s.pieceCalcLabel}>Units / Bricks</Text>
                      <TextInput
                        style={s.pieceMiniInput}
                        value={pieceQuantity}
                        onChangeText={setPieceQuantity}
                        placeholder="1000"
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

            {/* Field 5: Remarks & Notes */}
            <View style={[s.fieldHeaderRow, { marginTop: 14 }]}>
              <View style={s.fieldHeaderLeft}>
                <MessageSquare size={15} color="#059669" strokeWidth={2.2} />
                <Text style={s.fieldLabel}>
                  {t('production.notes', { defaultValue: 'Remarks (optional)' })}
                </Text>
              </View>
            </View>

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
                      <Check size={10} color="#078A45" strokeWidth={2.5} />
                    ) : (
                      <Plus size={10} color="#64748B" strokeWidth={2.2} />
                    )}
                    <Text style={[s.quickRemarkTagText, isActive && s.quickRemarkTagTextActive]}>
                      {tag}
                    </Text>
                  </PressableMotion>
                );
              })}
            </View>

            <TextInput
              style={s.remarksInput}
              value={remarks}
              onChangeText={(v) => {
                setRemarks(v);
                setFeedback(null);
              }}
              placeholder="Any shift notes, deduction or bonus remarks…"
              placeholderTextColor="#94A3B8"
              multiline
              numberOfLines={2}
            />

            {/* Compact Live Hero Wage Summary Preview Card */}
            <View style={s.wageSummaryCard}>
              <View style={s.wageSummaryHeaderRow}>
                <View style={s.wageSummaryHeaderLeft}>
                  <Wallet size={14} color="#34D399" strokeWidth={2.2} />
                  <Text style={s.wageSummaryLabel}>
                    {t('labour.workAmount', { defaultValue: 'Work amount preview' })}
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
                    Credited to {capitalizeName(selectedLabour?.name) || 'worker'}&apos;s ledger
                  </Text>
                </View>

                <Text style={s.wageSummaryAmount}>
                  {formatCurrencyINR(finalAmount || 0, locale)}
                </Text>
              </View>
            </View>

            {/* Feedback Alert */}
            {feedback ? (
              <View
                style={[
                  s.feedbackBanner,
                  feedback.type === 'success'
                    ? s.feedbackSuccess
                    : s.feedbackError,
                ]}
              >
                {feedback.type === 'error' ? (
                  <AlertTriangle size={15} color="#DC2626" strokeWidth={2.2} />
                ) : (
                  <Check size={15} color="#0B8F52" strokeWidth={2.2} />
                )}
                <Text
                  style={[
                    s.feedbackText,
                    feedback.type === 'success'
                      ? s.feedbackTextSuccess
                      : s.feedbackTextError,
                  ]}
                >
                  {feedback.message}
                </Text>
              </View>
            ) : null}

            {/* Submit Action Button */}
            <View style={s.actionBtnRow}>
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
                  <View style={s.submitBtnContent}>
                    <Save size={16} color="#FFFFFF" strokeWidth={2.2} />
                    <Text style={s.submitButtonText}>
                      {t('labour.saveEntry', { defaultValue: 'Save Work Entry' })}
                    </Text>
                  </View>
                )}
              </PressableMotion>
            </View>
          </View>
        </MotionView>
      </View>

      {/* 4. Work Type Selection Modal (Bottom Sheet) */}
      <Modal
        visible={isWorkTypeModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsWorkTypeModalOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
          style={s.modalOverlay}
        >
          <Pressable style={s.modalBackdrop} onPress={() => setIsWorkTypeModalOpen(false)} />
          <View style={s.modalSheetContainer}>
            <View style={s.modalDragHandle} />

            <View style={s.modalHeaderRow}>
              <View style={s.modalHeaderTitleCol}>
                <Text style={s.modalHeading}>
                  {t('labour.selectWorkType', { defaultValue: 'Select Work Type' })}
                </Text>
                <Text style={s.modalSubheading}>
                  Choose shift duration and multiplier for this entry
                </Text>
              </View>
              <Pressable
                style={s.modalCloseBtn}
                onPress={() => setIsWorkTypeModalOpen(false)}
                hitSlop={8}
              >
                <X size={18} color="#64748B" strokeWidth={2.2} />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.modalOptionsList} keyboardShouldPersistTaps="handled">
              {WORK_TYPES.map((wt) => {
                const isSelected = workType === wt.id;
                const shiftWage = effectiveRate * wt.multiplier;
                return (
                  <PressableMotion
                    key={wt.id}
                    scaleOnPress={0.98}
                    style={[
                      s.modalOptionCard,
                      isSelected && s.modalOptionCardSelected,
                    ]}
                    onPress={() => {
                      setWorkType(wt.id);
                      setIsWorkTypeModalOpen(false);
                      setFeedback(null);
                    }}
                  >
                    <View style={[s.modalOptionIconTile, isSelected && s.modalOptionIconTileSelected]}>
                      <Sun size={18} color={isSelected ? '#059669' : '#64748B'} strokeWidth={2.2} />
                    </View>

                    <View style={s.modalOptionTextCol}>
                      <View style={s.modalOptionTitleRow}>
                        <Text style={[s.modalOptionTitle, isSelected && s.modalOptionTitleSelected]}>
                          {t(wt.labelKey, { defaultValue: wt.defaultLabel })}
                        </Text>
                        <View style={[s.modalOptionMultiplierBadge, isSelected && s.modalMultiplierBadgeSelected]}>
                          <Text style={[s.modalMultiplierText, isSelected && s.modalMultiplierTextSelected]}>
                            {wt.fraction}
                          </Text>
                        </View>
                      </View>
                      <Text style={s.modalOptionSubtitle}>
                        {wt.description}
                      </Text>
                    </View>

                    <View style={s.modalOptionRightCol}>
                      <Text style={[s.modalOptionWageText, isSelected && s.modalWageTextSelected]}>
                        {effectiveRate > 0 ? `₹${shiftWage.toFixed(0)}` : wt.fraction}
                      </Text>
                      {isSelected ? (
                        <View style={s.modalSelectedRadioActive}>
                          <Check size={11} color="#FFFFFF" strokeWidth={3} />
                        </View>
                      ) : (
                        <View style={s.modalRadioInactive} />
                      )}
                    </View>
                  </PressableMotion>
                );
              })}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* 5. Labourer Selection Modal (Bottom Sheet with Search) */}
      <Modal
        visible={isLabourModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsLabourModalOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
          style={s.modalOverlay}
        >
          <Pressable style={s.modalBackdrop} onPress={() => setIsLabourModalOpen(false)} />
          <View style={[s.modalSheetContainer, { maxHeight: '80%' }]}>
            <View style={s.modalDragHandle} />

            <View style={s.modalHeaderRow}>
              <View style={s.modalHeaderTitleCol}>
                <Text style={s.modalHeading}>
                  {t('labour.selectLabourer', { defaultValue: 'Select Labourer' })}
                </Text>
                <Text style={s.modalSubheading}>
                  {activeLabours.length} active labourers registered
                </Text>
              </View>
              <Pressable
                style={s.modalCloseBtn}
                onPress={() => setIsLabourModalOpen(false)}
                hitSlop={8}
              >
                <X size={18} color="#64748B" strokeWidth={2.2} />
              </Pressable>
            </View>

            {activeLabours.length > 4 ? (
              <View style={s.modalSearchBar}>
                <Search size={15} color="#64748B" strokeWidth={2.2} />
                <TextInput
                  style={s.modalSearchInput}
                  value={labourSearchQuery}
                  onChangeText={setLabourSearchQuery}
                  placeholder="Search labourer by name…"
                  placeholderTextColor="#94A3B8"
                  autoCapitalize="none"
                  autoFocus
                />
                {labourSearchQuery ? (
                  <Pressable onPress={() => setLabourSearchQuery('')} hitSlop={6}>
                    <X size={14} color="#94A3B8" />
                  </Pressable>
                ) : null}
              </View>
            ) : null}

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.modalOptionsList} keyboardShouldPersistTaps="handled">
              {filteredLabours.map((l) => {
                const isSelected = (selectedLabour?.id || labourId) === l.id;
                const b = labourBalance(
                  Number(l.accountSummary?.currentOutstanding ?? l.openingBalance ?? 0)
                );
                return (
                  <PressableMotion
                    key={l.id}
                    scaleOnPress={0.98}
                    style={[
                      s.modalOptionCard,
                      isSelected && s.modalOptionCardSelected,
                    ]}
                    onPress={() => handleSelectLabour(l.id)}
                  >
                    <View style={[s.modalAvatarTile, isSelected && s.modalAvatarTileSelected]}>
                      <Text style={[s.modalAvatarText, isSelected && s.modalAvatarTextSelected]}>
                        {getInitials(l.name)}
                      </Text>
                    </View>

                    <View style={s.modalOptionTextCol}>
                      <View style={s.modalOptionTitleRow}>
                        <Text style={[s.modalOptionTitle, isSelected && s.modalOptionTitleSelected]}>
                          {capitalizeName(l.name)}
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
                      </View>
                      <Text style={s.modalOptionSubtitle}>
                        {l.defaultDailyRate != null ? `₹${l.defaultDailyRate}/day standard wage` : 'Piece-rate worker'}
                      </Text>
                    </View>

                    {isSelected ? (
                      <View style={s.modalSelectedRadioActive}>
                        <Check size={11} color="#FFFFFF" strokeWidth={3} />
                      </View>
                    ) : (
                      <View style={s.modalRadioInactive} />
                    )}
                  </PressableMotion>
                );
              })}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Date Picker Modal */}
      <BrickDatePickerModal
        visible={showDatePicker}
        onClose={() => setShowDatePicker(false)}
        selectedDate={selectedDate.toISOString().slice(0, 10)}
        onSelectDate={(dateStr) => {
          if (dateStr) {
            const [y, m, d] = dateStr.split('-').map(Number);
            if (y && m && d) {
              setSelectedDate(new Date(y, m - 1, d, 12, 0, 0));
            }
          }
          setShowDatePicker(false);
          setFeedback(null);
        }}
        title={t('labour.selectWorkDate', { defaultValue: 'Select Work Date' })}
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
    backgroundColor: '#F8F9FA',
    flexGrow: 1,
    gap: 0,
    paddingBottom: 96,
  },
  bodyContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 32,
    flexGrow: 1,
  },

  /* Sync / Status Bar */
  syncStatusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 10,
  },
  syncStatusLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  syncPulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
  },
  syncStatusHealthText: {
    fontSize: 11,
    color: '#64748B',
  },
  syncBold: {
    fontWeight: '700',
    color: '#0F172A',
  },
  syncCountersRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  syncCounterText: {
    fontSize: 11,
    color: '#64748B',
  },
  syncDivider: {
    width: 1,
    height: 9,
    backgroundColor: '#E2E8F0',
  },

  /* Compact Form Container */
  formWrapper: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    padding: 14,
    marginBottom: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },

  fieldHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  fieldHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    letterSpacing: -0.1,
  },
  fieldCountHint: {
    fontSize: 11.5,
    color: '#64748B',
    fontWeight: '500',
  },
  fieldActionHint: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#078A45',
  },

  /* Date selector */
  datePillBadge: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
    borderWidth: 0.8,
    borderColor: '#A7F3D0',
  },
  currentDateBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
  },
  datePillsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  datePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 7,
    borderRadius: 9,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  datePillActive: {
    backgroundColor: '#078A45',
    borderColor: '#078A45',
  },
  datePillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  datePillTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },

  /* Dropdown Triggers */
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  labourTriggerAvatar: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  labourTriggerAvatarText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#059669',
  },
  workTypeTriggerIconTile: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropdownTriggerTextCol: {
    flex: 1,
    gap: 2,
  },
  triggerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dropdownTriggerTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  dropdownTriggerSubtitle: {
    fontSize: 11,
    fontWeight: '500',
    color: '#64748B',
  },
  dropdownChevronBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  wagePreviewBadge: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 5,
    borderWidth: 0.8,
    borderColor: '#A7F3D0',
  },
  wagePreviewBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#059669',
  },

  /* Categories Wrap */
  categoryChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
    borderWidth: 1.2,
  },
  categoryChipSelected: {
    backgroundColor: '#078A45',
    borderColor: '#078A45',
  },
  categoryChipUnselected: {
    backgroundColor: '#F8FAFC',
    borderColor: '#ECEEF2',
  },
  categoryIconBox: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryChipText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  categoryChipTextSelected: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  categoryChipTextUnselected: {
    color: '#334155',
  },

  /* Segmented Mode Selector */
  segmentedContainer: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    padding: 3,
    marginBottom: 10,
  },
  segmentTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 6.5,
    borderRadius: 8,
  },
  segmentTabActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 1,
  },
  segmentTabInactive: {
    backgroundColor: 'transparent',
  },
  segmentTabText: {
    fontSize: 12,
    fontWeight: '600',
  },
  segmentTabTextActive: {
    color: '#078A45',
    fontWeight: '700',
  },
  segmentTabTextInactive: {
    color: '#64748B',
  },

  /* Mode Blocks */
  modeBlock: {
    gap: 5,
  },
  subSectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },

  /* Rate Inputs */
  resetRateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 5,
  },
  resetRateText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#078A45',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#ECEEF2',
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 44,
  },
  currencyPrefix: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    marginRight: 5,
  },
  textInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    paddingVertical: 0,
  },
  inputUnitSuffix: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#64748B',
  },

  /* Quick Add Chips */
  quickAddRow: {
    flexDirection: 'row',
    gap: 5,
    marginTop: 4,
  },
  quickAddChip: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    backgroundColor: '#F1F5F9',
    borderRadius: 7,
    borderWidth: 1,
    borderColor: '#ECEEF2',
  },
  quickAddText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#475569',
  },

  /* Piece Calculator */
  pieceCalcBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#ECEEF2',
    borderRadius: 10,
    padding: 10,
    gap: 6,
  },
  pieceCalcTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  pieceCalcTitle: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0D8A58',
  },
  pieceCalcRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 6,
  },
  pieceCalcCol: {
    flex: 1,
    gap: 3,
  },
  pieceCalcLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#64748B',
  },
  pieceMiniInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 7,
    paddingHorizontal: 8,
    height: 34,
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  pieceCalcMultiply: {
    fontSize: 14,
    fontWeight: '800',
    color: '#94A3B8',
    marginBottom: 6,
  },
  pieceCalcApplyBtn: {
    backgroundColor: '#078A45',
    paddingHorizontal: 10,
    height: 34,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pieceCalcApplyText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  /* Remarks */
  quickRemarksRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    marginBottom: 5,
  },
  quickRemarkTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: '#ECEEF2',
  },
  quickRemarkTagActive: {
    backgroundColor: '#DCFCE7',
    borderColor: '#86EFAC',
  },
  quickRemarkTagText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  quickRemarkTagTextActive: {
    color: '#15803D',
    fontWeight: '700',
  },
  remarksInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#ECEEF2',
    borderRadius: 10,
    padding: 8,
    fontSize: 12.5,
    color: '#0F172A',
    textAlignVertical: 'top',
    minHeight: 52,
  },

  /* Wage Summary Hero Card */
  wageSummaryCard: {
    backgroundColor: '#0F172A',
    borderRadius: 14,
    padding: 12,
    gap: 6,
    marginTop: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 5,
    elevation: 3,
  },
  wageSummaryHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
    paddingBottom: 5,
  },
  wageSummaryHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  wageSummaryLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94A3B8',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  wageLiveBadge: {
    backgroundColor: '#065F46',
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  wageLiveBadgeText: {
    fontSize: 9,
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
    fontSize: 12,
    fontWeight: '700',
    color: '#E2E8F0',
  },
  wageCreditedNote: {
    fontSize: 10.5,
    fontWeight: '500',
    color: '#94A3B8',
  },
  wageSummaryAmount: {
    fontSize: 20,
    fontWeight: '900',
    color: '#34D399',
    letterSpacing: -0.4,
  },

  /* Badges */
  labourMiniBadge: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  miniBadgeDue: {
    backgroundColor: '#FEE2E2',
  },
  miniBadgeAdvance: {
    backgroundColor: '#E0E7FF',
  },
  miniBadgeText: {
    fontSize: 9.5,
    fontWeight: '700',
  },
  miniTextDue: {
    color: '#DC2626',
  },
  miniTextAdvance: {
    color: '#4338CA',
  },

  /* Feedback */
  feedbackBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    padding: 8,
    borderRadius: 9,
    marginTop: 12,
  },
  feedbackSuccess: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  feedbackError: {
    backgroundColor: '#FFF1F2',
    borderWidth: 1,
    borderColor: '#FECDD3',
  },
  feedbackText: {
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  feedbackTextSuccess: {
    color: '#059669',
  },
  feedbackTextError: {
    color: '#DC2626',
  },

  /* Action Buttons */
  actionBtnRow: {
    marginTop: 14,
  },
  submitButton: {
    height: 46,
    borderRadius: 12,
    backgroundColor: '#078A45',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    shadowColor: '#078A45',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 5,
    elevation: 2,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitBtnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },

  /* Bottom-Sheet Modals */
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
  },
  modalBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  modalSheetContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 32,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 10,
  },
  modalDragHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CBD5E1',
    alignSelf: 'center',
    marginBottom: 10,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    marginBottom: 12,
  },
  modalHeaderTitleCol: {
    flex: 1,
    gap: 2,
  },
  modalHeading: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  modalSubheading: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  modalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSearchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 38,
    marginBottom: 10,
  },
  modalSearchInput: {
    flex: 1,
    fontSize: 13,
    color: '#0F172A',
    paddingVertical: 0,
  },
  modalOptionsList: {
    gap: 8,
  },
  modalOptionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 12,
  },
  modalOptionCardSelected: {
    backgroundColor: '#F0FDF4',
    borderColor: '#078A45',
  },
  modalOptionIconTile: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalOptionIconTileSelected: {
    backgroundColor: '#DCFCE7',
    borderColor: '#86EFAC',
  },
  modalAvatarTile: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalAvatarTileSelected: {
    backgroundColor: '#078A45',
  },
  modalAvatarText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#475569',
  },
  modalAvatarTextSelected: {
    color: '#FFFFFF',
  },
  modalOptionTextCol: {
    flex: 1,
    gap: 2,
  },
  modalOptionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  modalOptionTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  modalOptionTitleSelected: {
    color: '#078A45',
  },
  modalOptionSubtitle: {
    fontSize: 11,
    fontWeight: '500',
    color: '#64748B',
  },
  modalOptionMultiplierBadge: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
  },
  modalMultiplierBadgeSelected: {
    backgroundColor: '#DCFCE7',
  },
  modalMultiplierText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748B',
  },
  modalMultiplierTextSelected: {
    color: '#15803D',
  },
  modalOptionRightCol: {
    alignItems: 'flex-end',
    gap: 4,
  },
  modalOptionWageText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#64748B',
  },
  modalWageTextSelected: {
    color: '#078A45',
  },
  modalSelectedRadioActive: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#078A45',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalRadioInactive: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
  },
});
