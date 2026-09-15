import React, { useEffect, useMemo, useState } from 'react';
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
import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Factory,
  HardHat,
  Layers,
  MapPin,
  Phone,
  Plus,
  Search,
  Sparkles,
  User,
  X,
} from 'lucide-react-native';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { useAppStore } from '@/core/state/app-store';
import { formatCurrencyINR, formatDate, type SupportedLocale } from '@/core/i18n';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { BrickDatePickerModal } from '@/design-system/components/BrickDatePickerModal';
import { MotionView, PressableMotion } from '@/design-system/motion';
import {
  IconCheck,
  IconIndianRupee,
  IconShieldAlert,
  PeopleHeaderIllustration,
} from '@/design-system/components/BrickIcons';
import { managementApi, type PlantOption } from '@/modules/management/api';
import { useDurableOptions } from '@/core/storage/use-durable-options';
import { labourApi } from './api';
import { useLabourOptions } from './useLabourOptions';

const RATE_PRESETS = [400, 500, 600, 800, 1000, 1200];

function getTodayDateString(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = (d.getMonth() + 1).toString().padStart(2, '0');
  const day = d.getDate().toString().padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function LabourFormScreen() {
  const { t } = useTranslation();
  const mode = useAuthAccessStore((s) => s.mode);
  const activePlantId = useAppStore((s) => s.activePlantId);
  const locale = (useAppStore((s) => s.locale) ?? 'en-IN') as SupportedLocale;
  const qc = useQueryClient();

  const { categories } = useLabourOptions();

  // Plants list with offline cache fallback
  const plantOptions = useDurableOptions<PlantOption[]>({
    namespace: 'labour:plants',
    queryKey: ['masters', 'plants'],
    queryFn: managementApi.plants,
    empty: [],
  });
  const plantsList = plantOptions.data ?? [];

  // Form states
  const [selectedPlantId, setSelectedPlantId] = useState<string>(activePlantId ?? '');
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [category, setCategory] = useState(''); // empty = None
  const [rate, setRate] = useState('');
  const [opening, setOpening] = useState('0');
  const [joiningDate, setJoiningDate] = useState<string>(getTodayDateString());
  const [address, setAddress] = useState('');

  // Modals & UI states
  const [showPlantModal, setShowPlantModal] = useState(false);
  const [showCategoryPickerModal, setShowCategoryPickerModal] = useState(false);
  const [showAddCategoryModal, setShowAddCategoryModal] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [categorySearch, setCategorySearch] = useState('');

  // Add category state
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [creatingCat, setCreatingCat] = useState(false);
  const [catModalError, setCatModalError] = useState<string | null>(null);

  // Status message & busy state
  const [msg, setMsg] = useState<{ text: string; type: 'error' | 'success' } | null>(null);
  const [busy, setBusy] = useState(false);

  // Sync plantId default if empty
  useEffect(() => {
    if (!selectedPlantId && plantsList.length > 0) {
      const defaultId =
        activePlantId && plantsList.some((p) => p.id === activePlantId)
          ? activePlantId
          : plantsList[0]?.id;
      if (defaultId) {
        setSelectedPlantId(defaultId);
      }
    }
  }, [plantsList, activePlantId, selectedPlantId]);

  const effectivePlant: PlantOption = useMemo(() => {
    const found = plantsList.find((p) => p.id === selectedPlantId);
    if (found) return found;
    const first = plantsList[0];
    if (first) return first;
    return {
      id: selectedPlantId || activePlantId || '',
      name: selectedPlantId ? 'Current Plant' : 'Select Plant',
    };
  }, [plantsList, selectedPlantId, activePlantId]);

  const selectedCategoryObj = useMemo(() => {
    return categories.find((c) => c.id === category);
  }, [categories, category]);

  const filteredCategories = useMemo(() => {
    if (!categorySearch.trim()) return categories;
    const q = categorySearch.toLowerCase().trim();
    return categories.filter((c) => c.name.toLowerCase().includes(q));
  }, [categories, categorySearch]);

  const handleCreateCategorySubmit = async () => {
    if (!newCatName.trim()) {
      setCatModalError(t('labour.categoryNameRequired', { defaultValue: 'Category name is required.' }));
      return;
    }

    setCreatingCat(true);
    setCatModalError(null);

    try {
      const res = await labourApi.createCategory(newCatName.trim(), newCatDesc.trim() || undefined);
      await qc.invalidateQueries({ queryKey: ['labour', 'categories'] });
      await qc.invalidateQueries({ queryKey: ['masters', 'labour-categories'] });

      const newId = (res as any)?.id || (res as any)?.data?.id;
      if (newId) {
        setCategory(newId);
      }
      setShowAddCategoryModal(false);
      setShowCategoryPickerModal(false);
      setNewCatName('');
      setNewCatDesc('');
    } catch (err: any) {
      setCatModalError(err?.response?.data?.message || err?.message || 'Failed to create category.');
    } finally {
      setCreatingCat(false);
    }
  };

  const save = async () => {
    if (mode !== 'OPERATIONAL') {
      setMsg({
        text: t('labour.onlineRequired', {
          defaultValue: 'Connect to the internet to register a new labourer.',
        }),
        type: 'error',
      });
      return;
    }

    const plantToSave = selectedPlantId || effectivePlant.id;

    if (!plantToSave) {
      setMsg({
        text: t('labour.selectPlantError', { defaultValue: 'Please select a plant.' }),
        type: 'error',
      });
      return;
    }

    if (!name.trim()) {
      setMsg({
        text: t('labour.nameRequired', { defaultValue: 'Labourer name is required.' }),
        type: 'error',
      });
      return;
    }

    if (Number(rate || 0) < 0 || Number(opening || 0) < 0) {
      setMsg({
        text: t('labour.validation', {
          defaultValue: 'Enter valid daily rate and non-negative opening balance.',
        }),
        type: 'error',
      });
      return;
    }

    setBusy(true);
    setMsg(null);

    try {
      await labourApi.create({
        plantId: plantToSave,
        name: name.trim(),
        ...(mobile.trim() ? { mobile: mobile.trim() } : {}),
        ...(category ? { defaultCategoryId: category } : {}),
        ...(rate ? { defaultDailyRate: Number(rate) } : {}),
        openingBalance: Number(opening || 0),
        ...(joiningDate ? { joiningDate } : {}),
        ...(address.trim() ? { address: address.trim() } : {}),
      });

      await Promise.allSettled([
        qc.invalidateQueries({ queryKey: ['labour'] }),
        qc.invalidateQueries({ queryKey: ['reports'] }),
      ]);

      setMsg({
        text: t('labour.saveSuccess', { defaultValue: 'Labourer registered successfully!' }),
        type: 'success',
      });

      setTimeout(() => {
        router.back();
      }, 350);
    } catch (err: any) {
      setMsg({
        text: err?.message || t('labour.saveFailed', { defaultValue: 'Labourer could not be saved.' }),
        type: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const isFormValid = Boolean(name.trim() && (selectedPlantId || effectivePlant.id));

  return (
    <View style={styles.outerContainer}>
      <Screen scroll={false} style={styles.screenSafeArea} contentStyle={styles.screenContent}>
        {/* 1. Header */}
        <BrickScreenHeader
          title={t('labour.add', { defaultValue: 'Add Labourer' })}
          subtitle="Register new worker & wage structure"
          illustration={<PeopleHeaderIllustration width={105} height={85} />}
          showBack={true}
          onBack={() => router.back()}
          delay={0}
        />

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.keyboardView}
        >
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Feedback Message Banner */}
            {msg ? (
              <MotionView delay={0} duration={200} translateY={-4}>
                <View
                  style={[
                    styles.msgBanner,
                    msg.type === 'error' ? styles.msgBannerError : styles.msgBannerSuccess,
                  ]}
                >
                  {msg.type === 'error' ? (
                    <IconShieldAlert size={18} color="#DC2626" />
                  ) : (
                    <IconCheck size={18} color="#0D8A58" />
                  )}
                  <Text
                    style={[
                      styles.msgText,
                      msg.type === 'error' ? styles.msgTextError : styles.msgTextSuccess,
                    ]}
                  >
                    {msg.text}
                  </Text>
                </View>
              </MotionView>
            ) : null}

            {/* 2. Worker Information Card */}
            <MotionView delay={20} duration={240} translateY={4}>
              <View style={styles.sectionCard}>
                <View style={styles.sectionHeaderRow}>
                  <View style={styles.sectionHeaderIconTile}>
                    <User size={16} color="#0D8A58" strokeWidth={2.2} />
                  </View>
                  <View style={styles.sectionHeaderTextCol}>
                    <Text style={styles.sectionHeading}>Worker Information</Text>
                    <Text style={styles.sectionSubheading}>
                      Plant assignment, personal identification & enrolment date
                    </Text>
                  </View>
                </View>

                {/* Plant Selector Box */}
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>
                    {t('management.plant', { defaultValue: 'Plant' }).toUpperCase()} *
                  </Text>
                  <PressableMotion
                    scaleOnPress={plantsList.length > 1 ? 0.98 : 1}
                    style={styles.selectorInputBox}
                    onPress={() => {
                      if (plantsList.length > 1) {
                        setShowPlantModal(true);
                      }
                    }}
                  >
                    <View style={styles.selectorLeftContent}>
                      <View style={styles.fieldIconBadge}>
                        <Factory size={16} color="#0D8A58" />
                      </View>
                      <View style={styles.selectorTextWrap}>
                        <Text style={styles.selectorValueText} numberOfLines={1}>
                          {effectivePlant.name}
                        </Text>
                        <Text style={styles.selectorSubtext}>
                          {plantsList.length > 1 ? 'Tap to switch plant scope' : 'Active plant'}
                        </Text>
                      </View>
                    </View>
                    {plantsList.length > 1 ? (
                      <View style={styles.chevronPill}>
                        <ChevronDown size={14} color="#64748B" />
                      </View>
                    ) : null}
                  </PressableMotion>
                </View>

                {/* Labourer Name */}
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>
                    {t('labour.name', { defaultValue: 'Labourer Name' }).toUpperCase()} *
                  </Text>
                  <View style={styles.textInputRow}>
                    <User size={17} color="#94A3B8" style={styles.inputLeftIcon} />
                    <TextInput
                      style={styles.textInputWithIcon}
                      placeholder="e.g. Ramesh Kumar"
                      placeholderTextColor="#94A3B8"
                      value={name}
                      onChangeText={setName}
                    />
                  </View>
                </View>

                {/* Mobile Number & Joining Date Row */}
                <View style={styles.twoColRow}>
                  {/* Mobile (Optional) */}
                  <View style={[styles.fieldGroup, styles.colFlex]}>
                    <Text style={styles.fieldLabel}>
                      {t('labour.mobile', { defaultValue: 'Mobile (Optional)' }).toUpperCase()}
                    </Text>
                    <View style={styles.textInputRow}>
                      <Phone size={16} color="#94A3B8" style={styles.inputLeftIcon} />
                      <TextInput
                        style={styles.textInputWithIcon}
                        placeholder="e.g. 9876543210"
                        placeholderTextColor="#94A3B8"
                        value={mobile}
                        onChangeText={setMobile}
                        keyboardType="phone-pad"
                      />
                    </View>
                  </View>

                  {/* Joining Date */}
                  <View style={[styles.fieldGroup, styles.colFlex]}>
                    <Text style={styles.fieldLabel}>
                      {t('labour.joiningDate', { defaultValue: 'Joining Date' }).toUpperCase()}
                    </Text>
                    <PressableMotion
                      scaleOnPress={0.97}
                      style={styles.datePickerBox}
                      onPress={() => setShowDatePicker(true)}
                    >
                      <CalendarDays size={16} color="#0D8A58" style={styles.inputLeftIcon} />
                      <Text style={styles.dateValueText} numberOfLines={1}>
                        {formatDate(joiningDate, locale)}
                      </Text>
                      <ChevronDown size={14} color="#64748B" />
                    </PressableMotion>
                  </View>
                </View>

                {/* Address / Remarks */}
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>
                    {t('labour.address', { defaultValue: 'Address / Remarks' }).toUpperCase()}
                  </Text>
                  <View style={styles.multilineInputRow}>
                    <MapPin size={16} color="#94A3B8" style={styles.multilineLeftIcon} />
                    <TextInput
                      style={styles.multilineInput}
                      placeholder="Village, tehsil, district, or worker remarks..."
                      placeholderTextColor="#94A3B8"
                      value={address}
                      onChangeText={setAddress}
                      multiline
                      numberOfLines={2}
                    />
                  </View>
                </View>
              </View>
            </MotionView>

            {/* 3. Wage & Role Structure Card */}
            <MotionView delay={40} duration={240} translateY={4}>
              <View style={styles.sectionCard}>
                <View style={styles.sectionHeaderRow}>
                  <View style={styles.sectionHeaderIconTile}>
                    <HardHat size={16} color="#0D8A58" strokeWidth={2.2} />
                  </View>
                  <View style={styles.sectionHeaderTextCol}>
                    <Text style={styles.sectionHeading}>Wage & Role Structure</Text>
                    <Text style={styles.sectionSubheading}>
                      Default work classification, daily base rate & opening balance
                    </Text>
                  </View>
                </View>

                {/* Work Category Header with + New Category Button */}
                <View style={styles.fieldGroup}>
                  <View style={styles.fieldHeaderBetween}>
                    <Text style={styles.fieldLabel}>
                      {t('labour.workCategory', { defaultValue: 'Work Category' }).toUpperCase()}
                    </Text>
                    <PressableMotion
                      scaleOnPress={0.94}
                      style={styles.addCategoryHeaderBtn}
                      onPress={() => setShowAddCategoryModal(true)}
                    >
                      <Plus size={13} color="#7A1F2B" strokeWidth={2.5} />
                      <Text style={styles.addCategoryHeaderBtnText}>New Category</Text>
                    </PressableMotion>
                  </View>

                  {/* Category Dropdown Trigger */}
                  <PressableMotion
                    scaleOnPress={0.98}
                    style={styles.categoryDropdownTrigger}
                    onPress={() => setShowCategoryPickerModal(true)}
                  >
                    <View style={styles.selectorLeftContent}>
                      <View
                        style={[
                          styles.fieldIconBadge,
                          category ? styles.fieldIconBadgeActive : null,
                        ]}
                      >
                        <Layers size={16} color={category ? '#0D8A58' : '#64748B'} />
                      </View>
                      <View style={styles.selectorTextWrap}>
                        <Text
                          style={[
                            styles.categoryDropdownValueText,
                            !category && styles.categoryDropdownPlaceholderText,
                          ]}
                          numberOfLines={1}
                        >
                          {selectedCategoryObj
                            ? selectedCategoryObj.name
                            : 'None (Select at work entry)'}
                        </Text>
                        <Text style={styles.selectorSubtext}>
                          {category ? 'Assigned default category' : 'No default category selected'}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.chevronPill}>
                      <ChevronDown size={14} color="#64748B" />
                    </View>
                  </PressableMotion>
                </View>

                {/* Daily Rate (₹) */}
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>
                    {t('labour.dailyRate', { defaultValue: 'Default Daily Rate (₹)' }).toUpperCase()}
                  </Text>
                  <View style={styles.currencyInputRow}>
                    <View style={styles.currencyPrefix}>
                      <IconIndianRupee size={18} color="#0D8A58" />
                    </View>
                    <TextInput
                      style={styles.currencyInput}
                      placeholder="0.00"
                      placeholderTextColor="#94A3B8"
                      value={rate}
                      onChangeText={setRate}
                      keyboardType="decimal-pad"
                    />
                  </View>

                  {/* Quick Preset Rates */}
                  <View style={styles.ratePresetsRow}>
                    {RATE_PRESETS.map((val) => {
                      const isSelected = rate === String(val);
                      return (
                        <PressableMotion
                          key={val}
                          scaleOnPress={0.92}
                          onPress={() => setRate(String(val))}
                          style={[
                            styles.ratePresetChip,
                            isSelected && styles.ratePresetChipActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.ratePresetChipText,
                              isSelected && styles.ratePresetChipTextActive,
                            ]}
                          >
                            {formatCurrencyINR(val, locale)}
                          </Text>
                        </PressableMotion>
                      );
                    })}
                  </View>
                  <Text style={styles.helperText}>
                    Standard base rate used for daily attendance and wage calculations.
                  </Text>
                </View>

                {/* Opening Balance (₹) */}
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>
                    {t('labour.openingBalance', { defaultValue: 'Opening Balance (₹)' }).toUpperCase()}
                  </Text>
                  <View style={styles.currencyInputRow}>
                    <View style={styles.currencyPrefix}>
                      <IconIndianRupee size={18} color="#0D8A58" />
                    </View>
                    <TextInput
                      style={styles.currencyInput}
                      placeholder="0.00"
                      placeholderTextColor="#94A3B8"
                      value={opening}
                      onChangeText={setOpening}
                      keyboardType="decimal-pad"
                    />
                  </View>
                  <Text style={styles.helperText}>
                    Amount BrickOps currently owes to labourer (prior unpaid dues or advances).
                  </Text>
                </View>
              </View>
            </MotionView>

            {/* 4. Live Summary Card */}
            <MotionView delay={55} duration={240} translateY={4}>
              <View style={styles.previewCard}>
                <View style={styles.previewHeader}>
                  <View style={styles.previewTitleRow}>
                    <Sparkles size={15} color="#0D8A58" />
                    <Text style={styles.previewTitle}>Registration Summary</Text>
                  </View>
                  <View style={styles.previewBadge}>
                    <Text style={styles.previewBadgeText}>New Labourer</Text>
                  </View>
                </View>

                <View style={styles.previewGrid}>
                  <View style={styles.previewItem}>
                    <Text style={styles.previewItemLabel}>Worker Name</Text>
                    <Text style={styles.previewItemValue} numberOfLines={1}>
                      {name.trim() || '—'}
                    </Text>
                  </View>

                  <View style={styles.previewItem}>
                    <Text style={styles.previewItemLabel}>Plant</Text>
                    <Text style={styles.previewItemValue} numberOfLines={1}>
                      {effectivePlant.name}
                    </Text>
                  </View>

                  <View style={styles.previewItem}>
                    <Text style={styles.previewItemLabel}>Work Category</Text>
                    <Text style={styles.previewItemValue} numberOfLines={1}>
                      {selectedCategoryObj ? selectedCategoryObj.name : 'None (Select at entry)'}
                    </Text>
                  </View>

                  <View style={styles.previewItem}>
                    <Text style={styles.previewItemLabel}>Joining Date</Text>
                    <Text style={styles.previewItemValue} numberOfLines={1}>
                      {formatDate(joiningDate, locale)}
                    </Text>
                  </View>

                  <View style={styles.previewItem}>
                    <Text style={styles.previewItemLabel}>Base Daily Rate</Text>
                    <Text style={[styles.previewItemValue, styles.previewRateHighlight]}>
                      {rate ? formatCurrencyINR(Number(rate), locale) : '₹0.00'}/day
                    </Text>
                  </View>

                  <View style={styles.previewItem}>
                    <Text style={styles.previewItemLabel}>Opening Balance</Text>
                    <Text style={styles.previewItemValue}>
                      {opening ? formatCurrencyINR(Number(opening), locale) : '₹0.00'}
                    </Text>
                  </View>
                </View>
              </View>
            </MotionView>

            {/* 5. Save Button CTA */}
            <MotionView delay={70} duration={240} translateY={4}>
              <PressableMotion
                scaleOnPress={0.96}
                onPress={() => void save()}
                disabled={busy || !isFormValid}
                style={[
                  styles.saveButton,
                  (!isFormValid || busy) && styles.saveButtonDisabled,
                ]}
              >
                {busy ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <IconCheck size={20} color="#FFFFFF" />
                    <Text style={styles.saveButtonText}>
                      {t('common.saveLabourer', { defaultValue: 'Save Labourer' })}
                    </Text>
                  </>
                )}
              </PressableMotion>
            </MotionView>

            <View style={styles.bottomSpacer} />
          </ScrollView>
        </KeyboardAvoidingView>
      </Screen>

      {/* Date Picker Modal */}
      <BrickDatePickerModal
        visible={showDatePicker}
        onClose={() => setShowDatePicker(false)}
        title={t('labour.selectJoiningDate', { defaultValue: 'Select Joining Date' })}
        selectedDate={joiningDate}
        onSelectDate={(newDate) => {
          setJoiningDate(newDate);
          setShowDatePicker(false);
        }}
      />

      {/* Plant Selection Bottom Sheet */}
      {showPlantModal ? (
        <Modal
          visible={showPlantModal}
          transparent
          animationType="slide"
          onRequestClose={() => setShowPlantModal(false)}
        >
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
            style={styles.sheetBackdrop}
          >
            <Pressable style={StyleSheet.absoluteFill} onPress={() => setShowPlantModal(false)} />
            <Pressable style={styles.sheetContainer} onPress={(e) => e.stopPropagation()}>
              <View style={styles.sheetHandleWrap}>
                <View style={styles.sheetHandleBar} />
              </View>

              <View style={styles.sheetHeader}>
                <View style={styles.sheetHeaderTitleRow}>
                  <View style={styles.sheetHeaderIconTile}>
                    <Factory size={18} color="#0D8A58" />
                  </View>
                  <Text style={styles.sheetHeaderTitle}>
                    {t('management.selectPlant', { defaultValue: 'Select Plant' })}
                  </Text>
                </View>
                <Pressable
                  style={styles.sheetCloseBtn}
                  onPress={() => setShowPlantModal(false)}
                  hitSlop={8}
                >
                  <X size={16} color="#64748B" />
                </Pressable>
              </View>

              <ScrollView style={styles.sheetListScroll} keyboardShouldPersistTaps="handled">
                {plantsList.map((pl) => {
                  const isSelected = pl.id === effectivePlant.id;
                  return (
                    <PressableMotion
                      key={pl.id}
                      scaleOnPress={0.98}
                      style={[
                        styles.sheetOptionCard,
                        isSelected && styles.sheetOptionCardSelected,
                      ]}
                      onPress={() => {
                        setSelectedPlantId(pl.id);
                        setShowPlantModal(false);
                      }}
                    >
                      <View style={styles.sheetOptionLeft}>
                        <Building2
                          size={18}
                          color={isSelected ? '#0D8A58' : '#64748B'}
                        />
                        <Text
                          style={[
                            styles.sheetOptionText,
                            isSelected && styles.sheetOptionTextSelected,
                          ]}
                        >
                          {pl.name}
                        </Text>
                      </View>
                      {isSelected ? (
                        <CheckCircle2 size={18} color="#0D8A58" />
                      ) : (
                        <View style={styles.radioUnselected} />
                      )}
                    </PressableMotion>
                  );
                })}
              </ScrollView>
            </Pressable>
          </KeyboardAvoidingView>
        </Modal>
      ) : null}

      {/* Category Picker Bottom Sheet */}
      {showCategoryPickerModal ? (
        <Modal
          visible={showCategoryPickerModal}
          transparent
          animationType="slide"
          onRequestClose={() => setShowCategoryPickerModal(false)}
        >
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
            style={styles.sheetBackdrop}
          >
            <Pressable style={StyleSheet.absoluteFill} onPress={() => setShowCategoryPickerModal(false)} />
            <Pressable style={styles.sheetContainer} onPress={(e) => e.stopPropagation()}>
              <View style={styles.sheetHandleWrap}>
                <View style={styles.sheetHandleBar} />
              </View>

              <View style={styles.sheetHeader}>
                <View style={styles.sheetHeaderTitleRow}>
                  <View style={styles.sheetHeaderIconTile}>
                    <Layers size={18} color="#0D8A58" />
                  </View>
                  <Text style={styles.sheetHeaderTitle}>
                    {t('labour.selectCategory', { defaultValue: 'Work Category' })}
                  </Text>
                </View>
                <Pressable
                  style={styles.sheetCloseBtn}
                  onPress={() => setShowCategoryPickerModal(false)}
                  hitSlop={8}
                >
                  <X size={16} color="#64748B" />
                </Pressable>
              </View>

              {/* Sheet Subheader with Quick + New Action */}
              <View style={styles.modalCategoryActionsRow}>
                <Text style={styles.modalCategorySubheading}>
                  Choose default category or add a new one
                </Text>
                <PressableMotion
                  scaleOnPress={0.95}
                  style={styles.modalCreateCatBtn}
                  onPress={() => {
                    setShowAddCategoryModal(true);
                  }}
                >
                  <Plus size={13} color="#7A1F2B" strokeWidth={2.5} />
                  <Text style={styles.modalCreateCatBtnText}>New Category</Text>
                </PressableMotion>
              </View>

              {/* Search Bar if multiple items */}
              {categories.length > 3 ? (
                <View style={styles.searchBarWrapper}>
                  <Search size={15} color="#94A3B8" />
                  <TextInput
                    style={styles.searchBarInput}
                    placeholder="Search categories..."
                    placeholderTextColor="#94A3B8"
                    value={categorySearch}
                    onChangeText={setCategorySearch}
                  />
                  {categorySearch ? (
                    <Pressable onPress={() => setCategorySearch('')} hitSlop={8}>
                      <X size={14} color="#94A3B8" />
                    </Pressable>
                  ) : null}
                </View>
              ) : null}

              <ScrollView style={styles.sheetListScroll} keyboardShouldPersistTaps="handled">
                {/* 1. None Option */}
                <PressableMotion
                  scaleOnPress={0.98}
                  style={[
                    styles.sheetOptionCard,
                    !category && styles.sheetOptionCardSelected,
                  ]}
                  onPress={() => {
                    setCategory('');
                    setShowCategoryPickerModal(false);
                  }}
                >
                  <View style={styles.sheetOptionLeft}>
                    <View style={styles.noneBadge}>
                      <Text style={styles.noneBadgeText}>—</Text>
                    </View>
                    <View>
                      <Text
                        style={[
                          styles.sheetOptionText,
                          !category && styles.sheetOptionTextSelected,
                        ]}
                      >
                        None (Select at work entry)
                      </Text>
                      <Text style={styles.modalOptionDesc}>
                        No default role fixed; assigned during work logging
                      </Text>
                    </View>
                  </View>
                  {!category ? (
                    <CheckCircle2 size={18} color="#0D8A58" />
                  ) : (
                    <View style={styles.radioUnselected} />
                  )}
                </PressableMotion>

                {/* Categories List */}
                {filteredCategories.map((c) => {
                  const isSelected = category === c.id;
                  return (
                    <PressableMotion
                      key={c.id}
                      scaleOnPress={0.98}
                      style={[
                        styles.sheetOptionCard,
                        isSelected && styles.sheetOptionCardSelected,
                      ]}
                      onPress={() => {
                        setCategory(c.id);
                        setShowCategoryPickerModal(false);
                      }}
                    >
                      <View style={styles.sheetOptionLeft}>
                        <View
                          style={[
                            styles.categoryOptionIconTile,
                            isSelected && styles.categoryOptionIconTileSelected,
                          ]}
                        >
                          <HardHat
                            size={16}
                            color={isSelected ? '#0D8A58' : '#475569'}
                          />
                        </View>
                        <View>
                          <Text
                            style={[
                              styles.sheetOptionText,
                              isSelected && styles.sheetOptionTextSelected,
                            ]}
                          >
                            {c.name}
                          </Text>
                          {c.description ? (
                            <Text style={styles.modalOptionDesc} numberOfLines={1}>
                              {c.description}
                            </Text>
                          ) : null}
                        </View>
                      </View>
                      {isSelected ? (
                        <CheckCircle2 size={18} color="#0D8A58" />
                      ) : (
                        <View style={styles.radioUnselected} />
                      )}
                    </PressableMotion>
                  );
                })}

                {filteredCategories.length === 0 && categorySearch ? (
                  <View style={styles.emptySearchWrap}>
                    <Text style={styles.emptySearchText}>
                      No category matching &quot;{categorySearch}&quot;
                    </Text>
                  </View>
                ) : null}
              </ScrollView>
            </Pressable>
          </KeyboardAvoidingView>
        </Modal>
      ) : null}

      {/* Add New Category Bottom Sheet */}
      {showAddCategoryModal ? (
        <Modal
          visible={showAddCategoryModal}
          transparent
          animationType="slide"
          onRequestClose={() => setShowAddCategoryModal(false)}
        >
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
            style={styles.sheetBackdrop}
          >
            <Pressable style={StyleSheet.absoluteFill} onPress={() => setShowAddCategoryModal(false)} />
            <Pressable style={styles.sheetContainer} onPress={(e) => e.stopPropagation()}>
              <View style={styles.sheetHandleWrap}>
                <View style={styles.sheetHandleBar} />
              </View>

              <View style={styles.sheetHeader}>
                <View style={styles.sheetHeaderTitleRow}>
                  <View style={styles.sheetHeaderIconTile}>
                    <Plus size={18} color="#0D8A58" strokeWidth={2.5} />
                  </View>
                  <Text style={styles.sheetHeaderTitle}>
                    {t('labour.newCategory', { defaultValue: 'Add New Work Category' })}
                  </Text>
                </View>
                <Pressable
                  style={styles.sheetCloseBtn}
                  onPress={() => setShowAddCategoryModal(false)}
                  hitSlop={8}
                >
                  <X size={16} color="#64748B" />
                </Pressable>
              </View>

              {catModalError ? (
                <View style={styles.categoryModalErrorBanner}>
                  <AlertCircle size={15} color="#DC2626" />
                  <Text style={styles.categoryModalErrorText}>{catModalError}</Text>
                </View>
              ) : null}

              <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                <View style={styles.modalBody}>
                  <View style={styles.modalFieldGroup}>
                    <Text style={styles.modalFieldLabel}>
                      {t('labour.categoryName', { defaultValue: 'Category Name' })}{' '}
                      <Text style={styles.requiredAsterisk}>*</Text>
                    </Text>
                    <TextInput
                      style={styles.textInput}
                      placeholder="e.g. Machine Cleaning, Moulding, Kiln Operator"
                      placeholderTextColor="#94A3B8"
                      value={newCatName}
                      onChangeText={setNewCatName}
                      autoFocus
                    />
                  </View>

                  <View style={styles.modalFieldGroup}>
                    <Text style={styles.modalFieldLabel}>
                      {t('labour.categoryDescription', { defaultValue: 'Description / Notes (Optional)' })}
                    </Text>
                    <TextInput
                      style={[styles.textInput, styles.multilineInputSmall]}
                      placeholder="Optional details about this role..."
                      placeholderTextColor="#94A3B8"
                      value={newCatDesc}
                      onChangeText={setNewCatDesc}
                      multiline
                      numberOfLines={2}
                    />
                  </View>
                </View>

                <View style={styles.modalFooter}>
                  <Pressable
                    style={styles.modalCancelBtn}
                    onPress={() => setShowAddCategoryModal(false)}
                    disabled={creatingCat}
                  >
                    <Text style={styles.modalCancelBtnText}>
                      {t('common.cancel', { defaultValue: 'Cancel' })}
                    </Text>
                  </Pressable>
                  <PressableMotion
                    scaleOnPress={0.96}
                    style={[styles.modalSaveBtn, creatingCat && styles.saveButtonDisabled]}
                    onPress={() => void handleCreateCategorySubmit()}
                    disabled={creatingCat}
                  >
                    {creatingCat ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={styles.modalSaveBtnText}>
                        {t('common.saveCategory', { defaultValue: 'Save Category' })}
                      </Text>
                    )}
                  </PressableMotion>
                </View>
              </ScrollView>
            </Pressable>
          </KeyboardAvoidingView>
        </Modal>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  outerContainer: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  screenSafeArea: {
    flex: 1,
    backgroundColor: '#C8EAD9',
  },
  screenContent: {
    flex: 1,
    paddingHorizontal: 0,
    paddingTop: 0,
  },
  keyboardView: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  scrollView: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 36,
    gap: 14,
  },

  /* Banner */
  msgBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
  },
  msgBannerError: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  msgBannerSuccess: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  msgText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  msgTextError: {
    color: '#DC2626',
  },
  msgTextSuccess: {
    color: '#047857',
  },

  /* Cards */
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    gap: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 2,
  },
  sectionHeaderIconTile: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#D1FAE5',
  },
  sectionHeaderTextCol: {
    flex: 1,
  },
  sectionHeading: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  sectionSubheading: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 1,
  },

  /* Field Groups */
  fieldGroup: {
    gap: 6,
  },
  fieldHeaderBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 20,
  },
  fieldLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#475569',
    letterSpacing: 0.5,
  },
  requiredAsterisk: {
    color: '#DC2626',
    fontWeight: '700',
  },

  addCategoryHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    backgroundColor: '#FFF1F2',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFE4E6',
  },
  addCategoryHeaderBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#7A1F2B',
  },

  /* Text Inputs */
  textInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
  },
  textInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 46,
  },
  inputLeftIcon: {
    marginRight: 8,
  },
  textInputWithIcon: {
    flex: 1,
    fontSize: 14,
    color: '#0F172A',
    paddingVertical: 0,
  },

  /* 2 Col Row */
  twoColRow: {
    flexDirection: 'row',
    gap: 10,
  },
  colFlex: {
    flex: 1,
  },

  /* Date Picker Box */
  datePickerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 46,
    justifyContent: 'space-between',
  },
  dateValueText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    color: '#0F172A',
  },

  /* Multiline Input */
  multilineInputRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  multilineLeftIcon: {
    marginTop: 3,
    marginRight: 8,
  },
  multilineInput: {
    flex: 1,
    minHeight: 52,
    textAlignVertical: 'top',
    fontSize: 13.5,
    color: '#0F172A',
    paddingVertical: 0,
  },
  multilineInputSmall: {
    minHeight: 48,
    textAlignVertical: 'top',
  },

  /* Selector / Dropdown Boxes */
  selectorInputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  categoryDropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  selectorLeftContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  fieldIconBadge: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  fieldIconBadgeActive: {
    backgroundColor: '#ECFDF5',
    borderColor: '#D1FAE5',
  },
  selectorTextWrap: {
    flex: 1,
  },
  selectorValueText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  categoryDropdownValueText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  categoryDropdownPlaceholderText: {
    color: '#64748B',
    fontWeight: '600',
  },
  selectorSubtext: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  chevronPill: {
    padding: 4,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
  },

  /* Currency Input */
  currencyInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 12,
    height: 48,
  },
  currencyPrefix: {
    marginRight: 6,
  },
  currencyInput: {
    flex: 1,
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
    paddingVertical: 0,
  },
  ratePresetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  ratePresetChip: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  ratePresetChipActive: {
    backgroundColor: '#ECFDF5',
    borderColor: '#0D8A58',
  },
  ratePresetChipText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#334155',
  },
  ratePresetChipTextActive: {
    color: '#0D8A58',
    fontWeight: '700',
  },
  helperText: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },

  /* Live Summary Preview Card */
  previewCard: {
    backgroundColor: '#F1F5F9',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    gap: 10,
  },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  previewTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  previewTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: 0.2,
  },
  previewBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    backgroundColor: '#E0F2FE',
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  previewBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#0369A1',
  },
  previewGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 10,
    columnGap: 12,
  },
  previewItem: {
    width: '47%',
  },
  previewItemLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#64748B',
    marginBottom: 2,
  },
  previewItemValue: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  previewRateHighlight: {
    color: '#0D8A58',
  },

  /* Save CTA */
  saveButton: {
    backgroundColor: '#0D8A58',
    borderRadius: 14,
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#0D8A58',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 3,
  },
  saveButtonDisabled: {
    opacity: 0.55,
  },
  saveButtonText: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
  bottomSpacer: {
    height: 24,
  },

  /* Bottom Sheets */
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    width: '100%',
    maxHeight: '85%',
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 10,
    paddingBottom: Platform.OS === 'ios' ? 24 : 12,
  },
  sheetHandleWrap: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  sheetHandleBar: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CBD5E1',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    backgroundColor: '#FAFAFA',
  },
  sheetHeaderTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sheetHeaderIconTile: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetHeaderTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  sheetCloseBtn: {
    padding: 4,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },

  modalCategoryActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 4,
  },
  modalCategorySubheading: {
    fontSize: 11.5,
    color: '#64748B',
    flex: 1,
    marginRight: 8,
  },
  modalCreateCatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: '#FFF1F2',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFE4E6',
  },
  modalCreateCatBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#7A1F2B',
  },

  searchBarWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    marginHorizontal: 16,
    marginVertical: 8,
    paddingHorizontal: 10,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 8,
  },
  searchBarInput: {
    flex: 1,
    fontSize: 13,
    color: '#0F172A',
    paddingVertical: 0,
  },

  sheetListScroll: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  sheetOptionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    backgroundColor: '#FFFFFF',
    marginBottom: 8,
  },
  sheetOptionCardSelected: {
    borderColor: '#A7F3D0',
    backgroundColor: '#F0FDF4',
  },
  sheetOptionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  sheetOptionText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#1E293B',
  },
  sheetOptionTextSelected: {
    color: '#065F46',
    fontWeight: '700',
  },
  modalOptionDesc: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  categoryOptionIconTile: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryOptionIconTileSelected: {
    backgroundColor: '#DCFCE7',
  },
  noneBadge: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  noneBadgeText: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '700',
  },
  radioUnselected: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
  },
  emptySearchWrap: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  emptySearchText: {
    fontSize: 13,
    color: '#94A3B8',
  },

  /* Add Category Modal Body & Footer */
  modalBody: {
    padding: 16,
    gap: 12,
  },
  modalFieldGroup: {
    gap: 6,
  },
  modalFieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  categoryModalErrorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 12,
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    gap: 6,
  },
  categoryModalErrorText: {
    fontSize: 12,
    color: '#DC2626',
    fontWeight: '600',
    flex: 1,
  },
  modalFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    gap: 10,
    backgroundColor: '#FAFAFA',
  },
  modalCancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  modalCancelBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  modalSaveBtn: {
    backgroundColor: '#7A1F2B',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
    shadowColor: '#7A1F2B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },
  modalSaveBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
