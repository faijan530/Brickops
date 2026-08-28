import React, { useEffect, useMemo, useState } from 'react';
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
import { router } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Factory,
  FileText,
  Plus,
  StickyNote,
  X,
} from 'lucide-react-native';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { useAppStore } from '@/core/state/app-store';
import {
  readReadCache,
  writeReadCache,
  type CachedRead,
} from '@/core/storage/read-cache';
import { enqueueOutbox } from '@/core/sync/outbox';
import {
  formatCurrencyINR,
  formatDate,
  type SupportedLocale,
} from '@/core/i18n';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { BrickDatePickerModal } from '@/design-system/components/BrickDatePickerModal';
import { OptionChips } from '@/design-system/components/OptionChips';
import { MotionView, PressableMotion } from '@/design-system/motion';
import {
  AccountsHeaderIllustration,
  IconCheck,
  IconShieldAlert,
} from '@/design-system/components/BrickIcons';
import {
  expensesApi,
  type CashierOption,
  type ExpenseSync,
  type PaymentMethod,
} from './api';
import { managementApi, type PlantOption } from '@/modules/management/api';
import {
  getCategoryVisual,
  PAYMENT_METHOD_OPTIONS,
} from './model';
import {
  CategoryLucideIcon,
  PaymentMethodLucideIcon,
} from './ExpenseIcons';

const NONE = '__NONE__';
type Source = 'OTHER' | 'CASHIER';

const QUICK_AMOUNTS = [100, 500, 1000, 2000, 5000];

function getTodayDateString(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = (d.getMonth() + 1).toString().padStart(2, '0');
  const day = d.getDate().toString().padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function toUtcStartOfDayIso(dateStr: string): string {
  return new Date(`${dateStr}T00:00:00.000Z`).toISOString();
}

export function ExpenseFormScreen() {
  const { t } = useTranslation();
  const user = useAuthAccessStore((s) => s.user);
  const mode = useAuthAccessStore((s) => s.mode);
  const globalPlantId = useAppStore((s) => s.activePlantId);
  const setGlobalPlantId = useAppStore((s) => s.setActivePlantId);
  const locale = (useAppStore((s) => s.locale) ?? 'en-IN') as SupportedLocale;
  const qc = useQueryClient();

  const [selectedPlantId, setSelectedPlantId] = useState<string>(globalPlantId ?? '');
  const effectivePlantId = selectedPlantId || globalPlantId || '';

  const [expenseDate, setExpenseDate] = useState<string>(getTodayDateString());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showPlantModal, setShowPlantModal] = useState(false);

  // Available plants query
  const plantsQuery = useQuery({
    queryKey: ['management', 'plants'],
    queryFn: managementApi.plants,
    enabled: mode === 'OPERATIONAL',
  });
  const plantsList: PlantOption[] = useMemo(() => plantsQuery.data ?? [], [plantsQuery.data]);
  const currentPlant = useMemo(
    () => plantsList.find((pl) => pl.id === effectivePlantId) ?? {
      id: effectivePlantId,
      name: effectivePlantId ? 'Current Plant' : 'Select Plant',
    },
    [plantsList, effectivePlantId]
  );

  const syncKey = `expense:sync:${user?.tenantId ?? 'none'}:${user?.id ?? 'none'}:${effectivePlantId || 'all'}`;
  const cashierKey = `expense:cashiers:${user?.tenantId ?? 'none'}:${user?.id ?? 'none'}:${effectivePlantId || 'all'}`;

  const sync = useQuery({
    queryKey: ['expenses', 'sync', effectivePlantId],
    queryFn: () => expensesApi.sync(effectivePlantId || undefined),
    enabled: mode === 'OPERATIONAL',
  });

  const cashiers = useQuery({
    queryKey: ['expenses', 'cashiers', effectivePlantId],
    queryFn: () => expensesApi.cashiers(effectivePlantId || undefined),
    enabled: mode === 'OPERATIONAL',
  });

  const [cachedSync, setCachedSync] = useState<CachedRead<ExpenseSync> | null>(null);
  const [cachedCashiers, setCachedCashiers] = useState<CachedRead<CashierOption[]> | null>(null);

  useEffect(() => {
    if (user) {
      void readReadCache<ExpenseSync>(syncKey, user.tenantId, user.id).then(setCachedSync);
      void readReadCache<CashierOption[]>(cashierKey, user.tenantId, user.id).then(setCachedCashiers);
    }
  }, [user, syncKey, cashierKey]);

  useEffect(() => {
    if (sync.data && user) {
      void writeReadCache({
        key: syncKey,
        tenantId: user.tenantId,
        userId: user.id,
        plantId: effectivePlantId,
        data: sync.data,
      }).then(() =>
        setCachedSync({ data: sync.data!, updatedAt: new Date().toISOString() })
      );
    }
  }, [sync.data, user, syncKey, effectivePlantId]);

  useEffect(() => {
    if (cashiers.data && user) {
      void writeReadCache({
        key: cashierKey,
        tenantId: user.tenantId,
        userId: user.id,
        plantId: effectivePlantId,
        data: cashiers.data,
      }).then(() =>
        setCachedCashiers({ data: cashiers.data!, updatedAt: new Date().toISOString() })
      );
    }
  }, [cashiers.data, user, cashierKey, effectivePlantId]);

  const categories = useMemo(
    () => sync.data?.categories ?? cachedSync?.data.categories ?? [],
    [sync.data, cachedSync]
  );
  const cashierRows = useMemo(
    () => cashiers.data ?? cachedCashiers?.data ?? [],
    [cashiers.data, cachedCashiers]
  );

  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const activeCategoryId = selectedCategoryId || (categories[0]?.id ?? '');

  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [source, setSource] = useState<Source>('OTHER');
  const [cashier, setCashier] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');
  const [notes, setNotes] = useState('');
  const [msg, setMsg] = useState<{ text: string; type: 'error' | 'success' } | null>(null);
  const [busy, setBusy] = useState(false);

  // Add Category Modal State
  const [showAddCategoryModal, setShowAddCategoryModal] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [addCategoryBusy, setAddCategoryBusy] = useState(false);
  const [addCategoryError, setAddCategoryError] = useState<string | null>(null);

  const handleQuickAmount = (val: number) => {
    setAmount(String(val));
  };

  const handlePlantSelect = (plantId: string) => {
    setSelectedPlantId(plantId);
    setGlobalPlantId(plantId);
    setShowPlantModal(false);
  };

  const handleCreateCategory = async () => {
    const trimmed = newCategoryName.trim();
    if (trimmed.length < 2) {
      setAddCategoryError(t('management.masterValidation', { defaultValue: 'Enter a valid category name (min 2 letters).' }));
      return;
    }

    setAddCategoryBusy(true);
    setAddCategoryError(null);

    try {
      const created = await managementApi.createExpenseCategory(trimmed);
      await Promise.allSettled([
        qc.invalidateQueries({ queryKey: ['expenses'] }),
        qc.invalidateQueries({ queryKey: ['masters'] }),
      ]);
      if (created?.id) {
        setSelectedCategoryId(created.id);
      }
      setNewCategoryName('');
      setShowAddCategoryModal(false);
    } catch (err: unknown) {
      const errorMsg = (err as { userMessage?: string; message?: string })?.userMessage ??
        (err as { message?: string })?.message ??
        t('management.masterSaveFailed', { defaultValue: 'Could not save category.' });
      setAddCategoryError(errorMsg);
    } finally {
      setAddCategoryBusy(false);
    }
  };

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === activeCategoryId),
    [categories, activeCategoryId]
  );
  const selectedCashier = useMemo(
    () => cashierRows.find((c) => c.id === cashier),
    [cashierRows, cashier]
  );
  const selectedMethodOption = useMemo(
    () => PAYMENT_METHOD_OPTIONS.find((pm) => pm.id === method),
    [method]
  );

  const parsedAmount = Number(amount) || 0;
  const isFormValid =
    Boolean(effectivePlantId) &&
    Boolean(activeCategoryId) &&
    parsedAmount > 0 &&
    (source !== 'CASHIER' || Boolean(cashier));

  const save = async () => {
    if (!user || !effectivePlantId || !activeCategoryId || Number(amount) <= 0 || (source === 'CASHIER' && !cashier)) {
      setMsg({
        text: t('expenses.validation', {
          defaultValue: 'Choose category, enter a positive amount and select cashier when Cashier source is used.',
        }),
        type: 'error',
      });
      return;
    }

    const key = Crypto.randomUUID();
    const dateIso = toUtcStartOfDayIso(expenseDate);
    const payload = {
      plantId: effectivePlantId,
      categoryId: activeCategoryId,
      amount: Number(amount),
      expenseDate: dateIso,
      paymentMethod: method,
      paymentTimestamp: dateIso,
      idempotencyKey: key,
      ...(source === 'CASHIER' ? { cashierId: cashier } : {}),
      ...(paymentNotes.trim() ? { paymentNotes: paymentNotes.trim() } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    };

    setBusy(true);
    setMsg(null);

    try {
      if (mode === 'OFFLINE_LAST_VERIFIED') {
        await enqueueOutbox({
          clientMutationId: key,
          operation: 'EXPENSE_CREATE',
          tenantId: user.tenantId,
          userId: user.id,
          plantId: effectivePlantId,
          payload,
          aggregateKey: `expense:${effectivePlantId}`,
        });
        setMsg({
          text: t('sync.savedOnPhone', { defaultValue: 'Expense saved offline. Will sync when online.' }),
          type: 'success',
        });
      } else {
        await expensesApi.create(payload);
        await Promise.allSettled([
          qc.invalidateQueries({ queryKey: ['expenses'] }),
          qc.invalidateQueries({ queryKey: ['reports'] }),
          qc.invalidateQueries({ queryKey: ['cashiers'] }),
        ]);
        setMsg({
          text: t('sync.savedToBrickOps', { defaultValue: 'Expense recorded successfully.' }),
          type: 'success',
        });
        setTimeout(() => router.back(), 350);
      }
      setAmount('');
      setPaymentNotes('');
      setNotes('');
    } catch {
      setMsg({
        text: t('expenses.saveFailed', { defaultValue: 'Expense could not be saved.' }),
        type: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const todayStr = useMemo(() => getTodayDateString(), []);

  return (
    <View style={s.outerContainer}>
      <Screen scroll={false} style={s.screenSafeArea} contentStyle={s.screenContent}>
        {/* 1. Mint Header */}
        <BrickScreenHeader
          title={t('expenses.add', { defaultValue: 'Add expense' })}
          subtitle="Log operational expenditure & cashier ledger"
          illustration={<AccountsHeaderIllustration width={120} height={96} />}
          showBack={true}
          onBack={() => router.back()}
          delay={0}
        />

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={s.keyboardView}
        >
          <ScrollView
            style={s.scrollView}
            contentContainerStyle={s.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Feedback Message Banner */}
            {msg ? (
              <MotionView delay={0} duration={200} translateY={-4}>
                <View
                  style={[
                    s.msgBanner,
                    msg.type === 'error' ? s.msgBannerError : s.msgBannerSuccess,
                  ]}
                >
                  {msg.type === 'error' ? (
                    <IconShieldAlert size={18} color="#DC2626" />
                  ) : (
                    <IconCheck size={18} color="#0D8A58" />
                  )}
                  <Text
                    style={[
                      s.msgText,
                      msg.type === 'error' ? s.msgTextError : s.msgTextSuccess,
                    ]}
                  >
                    {msg.text}
                  </Text>
                </View>
              </MotionView>
            ) : null}

            {/* SECTION 1: Expense Details (Plant, Date, Category, + Add Category) */}
            <MotionView delay={30} duration={240} translateY={4}>
              <View style={s.sectionCard}>
                <Text style={s.sectionTitle}>
                  {t('expenses.details', { defaultValue: 'Expense details' })}
                </Text>
                <Text style={s.sectionSubtitle}>
                  Plant scope, voucher date, and category classification
                </Text>

                {/* Compact Row: Plant & Date Pickers */}
                <View style={s.metaPickersRow}>
                  {/* Plant Context / Selector */}
                  <PressableMotion
                    scaleOnPress={plantsList.length > 1 ? 0.97 : 1}
                    style={s.metaPickerBox}
                    onPress={() => {
                      if (plantsList.length > 1) {
                        setShowPlantModal(true);
                      }
                    }}
                  >
                    <View style={s.metaPickerIconTile}>
                      <Factory size={16} color="#0D8A58" />
                    </View>
                    <View style={s.metaPickerTextCol}>
                      <Text style={s.metaPickerLabel}>
                        {t('management.plant', { defaultValue: 'Plant' })}
                      </Text>
                      <Text style={s.metaPickerValue} numberOfLines={1}>
                        {currentPlant.name}
                      </Text>
                    </View>
                    {plantsList.length > 1 ? (
                      <ChevronDown size={14} color="#64748B" style={s.chevronIcon} />
                    ) : null}
                  </PressableMotion>

                  {/* Expense Date Picker */}
                  <PressableMotion
                    scaleOnPress={0.97}
                    style={s.metaPickerBox}
                    onPress={() => setShowDatePicker(true)}
                  >
                    <View style={s.metaPickerIconTile}>
                      <CalendarDays size={16} color="#0D8A58" />
                    </View>
                    <View style={s.metaPickerTextCol}>
                      <Text style={s.metaPickerLabel}>
                        {t('expenses.date', { defaultValue: 'Expense date' })}
                      </Text>
                      <Text style={s.metaPickerValue} numberOfLines={1}>
                        {formatDate(expenseDate, locale)}
                      </Text>
                    </View>
                    <ChevronDown size={14} color="#64748B" style={s.chevronIcon} />
                  </PressableMotion>
                </View>

                {/* Category Header with + Add Category Action */}
                <View style={s.categoryHeaderRow}>
                  <View style={s.categoryTitleGroup}>
                    <Text style={s.fieldLabel}>
                      {t('expenses.category', { defaultValue: 'Category' })}{' '}
                      <Text style={s.requiredAsterisk}>*</Text>
                    </Text>
                    <Text style={s.fieldHelp}>
                      Choose the expense category
                    </Text>
                  </View>
                  <PressableMotion
                    scaleOnPress={0.94}
                    style={s.addCategoryBtn}
                    onPress={() => setShowAddCategoryModal(true)}
                  >
                    <Plus size={13} color="#0D8A58" strokeWidth={2.5} />
                    <Text style={s.addCategoryBtnText}>
                      {t('expenses.addCategory', { defaultValue: 'Add category' })}
                    </Text>
                  </PressableMotion>
                </View>

                {/* 2-Column Category Grid */}
                <View style={s.categoryGrid}>
                  {categories.map((c) => {
                    const isSelected = activeCategoryId === c.id;
                    const visual = getCategoryVisual(c.name);

                    return (
                      <PressableMotion
                        key={c.id}
                        scaleOnPress={0.96}
                        style={[
                          s.categoryCard,
                          isSelected && s.categoryCardSelected,
                        ]}
                        onPress={() => setSelectedCategoryId(c.id)}
                      >
                        <View
                          style={[
                            s.categoryCardIconBox,
                            { backgroundColor: isSelected ? '#DCFCE7' : visual.bgColor },
                          ]}
                        >
                          <CategoryLucideIcon
                            iconName={visual.iconName}
                            size={16}
                            color={isSelected ? '#0D8A58' : visual.textColor}
                            strokeWidth={2}
                          />
                        </View>
                        <Text
                          style={[
                            s.categoryCardText,
                            isSelected && s.categoryCardTextSelected,
                          ]}
                          numberOfLines={2}
                        >
                          {c.name}
                        </Text>
                        {isSelected ? (
                          <View style={s.categorySelectedBadge}>
                            <Check size={11} color="#FFFFFF" strokeWidth={3} />
                          </View>
                        ) : null}
                      </PressableMotion>
                    );
                  })}
                </View>
              </View>
            </MotionView>

            {/* SECTION 2: Amount Entry */}
            <MotionView delay={50} duration={240} translateY={4}>
              <View style={s.sectionCard}>
                <Text style={s.sectionTitle}>
                  {t('expenses.amount', { defaultValue: 'Amount' })}{' '}
                  <Text style={s.requiredAsterisk}>*</Text>
                </Text>
                <Text style={s.sectionSubtitle}>
                  Enter the transaction voucher value
                </Text>

                <View style={s.amountInputWrapper}>
                  <Text style={s.currencyPrefix}>₹</Text>
                  <TextInput
                    style={s.amountInput}
                    placeholder="0.00"
                    placeholderTextColor="#94A3B8"
                    value={amount}
                    onChangeText={setAmount}
                    keyboardType="decimal-pad"
                    autoFocus={false}
                  />
                </View>

                {/* Quick Amount Presets */}
                <View style={s.quickAmountsRow}>
                  {QUICK_AMOUNTS.map((val) => (
                    <PressableMotion
                      key={val}
                      scaleOnPress={0.94}
                      style={[
                        s.quickAmountChip,
                        amount === String(val) && s.quickAmountChipActive,
                      ]}
                      onPress={() => handleQuickAmount(val)}
                    >
                      <Text
                        style={[
                          s.quickAmountChipText,
                          amount === String(val) && s.quickAmountChipTextActive,
                        ]}
                      >
                        ₹{val >= 1000 ? `${val / 1000}k` : val}
                      </Text>
                    </PressableMotion>
                  ))}
                </View>
              </View>
            </MotionView>

            {/* SECTION 3: Payment Section (Source, Cashier, Method) */}
            <MotionView delay={70} duration={240} translateY={4}>
              <View style={s.sectionCard}>
                <Text style={s.sectionTitle}>
                  {t('inventory.payment', { defaultValue: 'Payment' })}
                </Text>
                <Text style={s.sectionSubtitle}>
                  Accounting source, handler cashier, and payment mode
                </Text>

                {/* Payment Source */}
                <View style={s.paymentControlBlock}>
                  <OptionChips
                    label={t('expenses.source', { defaultValue: 'Payment source' })}
                    options={[
                      {
                        id: 'OTHER',
                        label: t('expenses.otherSource', { defaultValue: 'Direct / General Expense' }),
                      },
                      {
                        id: 'CASHIER',
                        label: t('cashier.title', { defaultValue: 'Cashier accounts' }),
                      },
                    ]}
                    value={source}
                    onChange={(v) => {
                      setSource(v as Source);
                      if (v === 'OTHER') setCashier('');
                    }}
                  />

                  <View style={s.helpBox}>
                    <Text style={s.helpText}>
                      {source === 'OTHER'
                        ? 'Recorded as a direct business operational expense. No cashier balance is deducted.'
                        : 'Linked directly to a designated plant cashier. Will deduct the accountable cashier cash balance.'}
                    </Text>
                  </View>
                </View>

                {/* Cashier Selector (if Cashier source chosen) */}
                {source === 'CASHIER' ? (
                  <View style={s.cashierSelectorWrapper}>
                    <Text style={s.inputLabel}>
                      {t('expenses.selectCashier', { defaultValue: 'Select Handling Cashier' })}{' '}
                      <Text style={s.requiredAsterisk}>*</Text>
                    </Text>
                    <OptionChips
                      label=""
                      options={[
                        { id: NONE, label: t('expenses.selectCashier', { defaultValue: 'Choose Cashier…' }) },
                        ...cashierRows
                          .filter((x) => x.isActive)
                          .map((x) => ({ id: x.id, label: x.user.fullName })),
                      ]}
                      value={cashier || NONE}
                      onChange={(v) => setCashier(v === NONE ? '' : v)}
                    />
                  </View>
                ) : null}

                {/* Payment Method 2-Column Grid */}
                <View style={s.paymentMethodBlock}>
                  <Text style={s.inputLabel}>
                    {t('inventory.paymentMethod', { defaultValue: 'Payment method' })}
                  </Text>
                  <View style={s.paymentMethodGrid}>
                    {PAYMENT_METHOD_OPTIONS.map((pm) => {
                      const isSelected = method === pm.id;
                      return (
                        <PressableMotion
                          key={pm.id}
                          scaleOnPress={0.96}
                          style={[
                            s.methodCard,
                            isSelected && s.methodCardSelected,
                          ]}
                          onPress={() => setMethod(pm.id)}
                        >
                          <View
                            style={[
                              s.methodIconTile,
                              isSelected && s.methodIconTileSelected,
                            ]}
                          >
                            <PaymentMethodLucideIcon
                              iconName={pm.iconName}
                              size={17}
                              color={isSelected ? '#0D8A58' : '#64748B'}
                              strokeWidth={2}
                            />
                          </View>
                          <Text
                            style={[
                              s.methodLabel,
                              isSelected && s.methodLabelSelected,
                            ]}
                          >
                            {pm.label}
                          </Text>
                          {isSelected ? (
                            <View style={s.methodCheckBadge}>
                              <Check size={10} color="#FFFFFF" strokeWidth={3} />
                            </View>
                          ) : null}
                        </PressableMotion>
                      );
                    })}
                  </View>
                </View>
              </View>
            </MotionView>

            {/* SECTION 4: Additional Details (Payment Note & Remarks) */}
            <MotionView delay={90} duration={240} translateY={4}>
              <View style={s.sectionCard}>
                <Text style={s.sectionTitle}>
                  {t('expenses.additionalDetails', { defaultValue: 'Additional details' })}
                </Text>
                <Text style={s.sectionSubtitle}>
                  Payment references, cheque details, or operational remarks
                </Text>

                {/* Payment Note / Reference */}
                <View style={s.inputFieldGroup}>
                  <View style={s.inputFieldHeader}>
                    <StickyNote size={14} color="#64748B" style={s.inputFieldHeaderIcon} />
                    <Text style={s.inputLabel}>
                      {t('expenses.paymentNote', { defaultValue: 'Payment note (Optional)' })}
                    </Text>
                  </View>
                  <TextInput
                    style={s.textInput}
                    placeholder="UPI reference, cheque no., or remarks…"
                    placeholderTextColor="#94A3B8"
                    value={paymentNotes}
                    onChangeText={setPaymentNotes}
                  />
                </View>

                {/* Notes & Operational Remarks */}
                <View style={s.inputFieldGroup}>
                  <View style={s.inputFieldHeader}>
                    <FileText size={14} color="#64748B" style={s.inputFieldHeaderIcon} />
                    <Text style={s.inputLabel}>
                      {t('production.notes', { defaultValue: 'Operational notes (Optional)' })}
                    </Text>
                  </View>
                  <TextInput
                    style={[s.textInput, s.multilineInput]}
                    placeholder="Voucher details, itemised remarks, or bill info…"
                    placeholderTextColor="#94A3B8"
                    value={notes}
                    onChangeText={setNotes}
                    multiline
                    numberOfLines={3}
                  />
                </View>
              </View>
            </MotionView>

            {/* SECTION 5: Entry Preview */}
            <MotionView delay={110} duration={240} translateY={4}>
              <View style={s.previewCard}>
                <View style={s.previewHeader}>
                  <View style={s.previewHeaderLeft}>
                    <ClipboardCheck size={17} color="#0D8A58" strokeWidth={2.2} />
                    <Text style={s.previewTitle}>
                      {t('expenses.entryPreview', { defaultValue: 'Entry preview' })}
                    </Text>
                  </View>
                  <View style={s.previewBadge}>
                    <Text style={s.previewBadgeText}>Live Summary</Text>
                  </View>
                </View>

                {/* Hero Amount Display */}
                <View style={s.previewHeroBox}>
                  <Text style={s.previewHeroLabel}>Expense amount</Text>
                  <Text style={s.previewHeroAmount}>
                    {parsedAmount > 0 ? formatCurrencyINR(parsedAmount, locale) : '₹0.00'}
                  </Text>
                </View>

                {/* Summary Key-Value Rows */}
                <View style={s.previewRowsList}>
                  <PreviewDetailRow
                    label={t('expenses.category', { defaultValue: 'Category' })}
                    value={selectedCategory?.name ?? 'Not selected'}
                  />
                  <PreviewDetailRow
                    label={t('management.plant', { defaultValue: 'Plant' })}
                    value={currentPlant.name}
                  />
                  <PreviewDetailRow
                    label={t('expenses.date', { defaultValue: 'Expense date' })}
                    value={formatDate(expenseDate, locale)}
                  />
                  <PreviewDetailRow
                    label={t('expenses.source', { defaultValue: 'Payment source' })}
                    value={
                      source === 'OTHER'
                        ? 'Direct / General Expense'
                        : `Cashier Account (${selectedCashier?.user.fullName ?? 'Not selected'})`
                    }
                  />
                  <PreviewDetailRow
                    label={t('inventory.paymentMethod', { defaultValue: 'Payment method' })}
                    value={selectedMethodOption?.label ?? method}
                  />
                  {paymentNotes.trim() ? (
                    <PreviewDetailRow
                      label={t('expenses.paymentNote', { defaultValue: 'Payment note' })}
                      value={paymentNotes.trim()}
                    />
                  ) : null}
                  {notes.trim() ? (
                    <PreviewDetailRow
                      label={t('production.notes', { defaultValue: 'Notes' })}
                      value={notes.trim()}
                    />
                  ) : null}
                </View>
              </View>
            </MotionView>

            {/* SECTION 6: Save Expense CTA */}
            <MotionView delay={130} duration={240} translateY={4}>
              <PressableMotion
                scaleOnPress={0.98}
                style={[
                  s.submitBtn,
                  (!isFormValid || busy) && s.submitBtnDisabled,
                ]}
                onPress={() => void save()}
                disabled={!isFormValid || busy}
              >
                {busy ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={s.submitBtnText}>
                    {t('common.save', { defaultValue: 'Save expense' })}
                  </Text>
                )}
              </PressableMotion>
            </MotionView>

            <View style={s.bottomSpacer} />
          </ScrollView>
        </KeyboardAvoidingView>
      </Screen>

      {/* Date Picker Modal */}
      <BrickDatePickerModal
        visible={showDatePicker}
        onClose={() => setShowDatePicker(false)}
        title={t('expenses.selectDate', { defaultValue: 'Select Expense Date' })}
        selectedDate={expenseDate}
        maxDate={todayStr}
        onSelectDate={(newDate) => {
          setExpenseDate(newDate);
          setShowDatePicker(false);
        }}
      />

      {/* Plant Switcher Modal */}
      {showPlantModal ? (
        <Modal
          visible={showPlantModal}
          transparent
          animationType="fade"
          onRequestClose={() => setShowPlantModal(false)}
          statusBarTranslucent
        >
          <Pressable style={s.modalBackdrop} onPress={() => setShowPlantModal(false)}>
            <Pressable style={s.modalCard} onPress={(e) => e.stopPropagation()}>
              <View style={s.modalHeader}>
                <View style={s.modalHeaderTitleRow}>
                  <View style={s.modalHeaderIconTile}>
                    <Factory size={18} color="#0D8A58" />
                  </View>
                  <Text style={s.modalHeaderTitle}>
                    {t('management.selectPlant', { defaultValue: 'Select Plant' })}
                  </Text>
                </View>
                <Pressable
                  style={s.modalCloseBtn}
                  onPress={() => setShowPlantModal(false)}
                  hitSlop={8}
                >
                  <X size={16} color="#64748B" />
                </Pressable>
              </View>

              <ScrollView style={s.plantOptionsList}>
                {plantsList.map((pl) => {
                  const isSelected = pl.id === effectivePlantId;
                  return (
                    <PressableMotion
                      key={pl.id}
                      scaleOnPress={0.98}
                      style={[
                        s.plantOptionCard,
                        isSelected && s.plantOptionCardSelected,
                      ]}
                      onPress={() => handlePlantSelect(pl.id)}
                    >
                      <View style={s.plantOptionTextCol}>
                        <Text
                          style={[
                            s.plantOptionName,
                            isSelected && s.plantOptionNameSelected,
                          ]}
                        >
                          {pl.name}
                        </Text>
                      </View>
                      {isSelected ? (
                        <CheckCircle2 size={18} color="#0D8A58" />
                      ) : (
                        <View style={s.plantOptionRadioUnselected} />
                      )}
                    </PressableMotion>
                  );
                })}
              </ScrollView>
            </Pressable>
          </Pressable>
        </Modal>
      ) : null}

      {/* + Add Category Modal */}
      {showAddCategoryModal ? (
        <Modal
          visible={showAddCategoryModal}
          transparent
          animationType="fade"
          onRequestClose={() => setShowAddCategoryModal(false)}
          statusBarTranslucent
        >
          <Pressable style={s.modalBackdrop} onPress={() => setShowAddCategoryModal(false)}>
            <Pressable style={s.modalCard} onPress={(e) => e.stopPropagation()}>
              <View style={s.modalHeader}>
                <View style={s.modalHeaderTitleRow}>
                  <View style={s.modalHeaderIconTile}>
                    <Plus size={18} color="#0D8A58" strokeWidth={2.5} />
                  </View>
                  <Text style={s.modalHeaderTitle}>
                    {t('expenses.newCategory', { defaultValue: 'Add Category' })}
                  </Text>
                </View>
                <Pressable
                  style={s.modalCloseBtn}
                  onPress={() => setShowAddCategoryModal(false)}
                  hitSlop={8}
                >
                  <X size={16} color="#64748B" />
                </Pressable>
              </View>

              {addCategoryError ? (
                <View style={s.categoryModalErrorBanner}>
                  <IconShieldAlert size={16} color="#DC2626" />
                  <Text style={s.categoryModalErrorText}>{addCategoryError}</Text>
                </View>
              ) : null}

              <View style={s.modalBody}>
                <Text style={s.modalFieldLabel}>
                  {t('expenses.categoryName', { defaultValue: 'Category name' })}{' '}
                  <Text style={s.requiredAsterisk}>*</Text>
                </Text>
                <TextInput
                  style={s.textInput}
                  placeholder="e.g. Generator Fuel, Machine Spare Parts…"
                  placeholderTextColor="#94A3B8"
                  value={newCategoryName}
                  onChangeText={setNewCategoryName}
                  autoFocus
                />
              </View>

              <View style={s.modalFooter}>
                <Pressable
                  style={s.modalCancelBtn}
                  onPress={() => setShowAddCategoryModal(false)}
                  disabled={addCategoryBusy}
                >
                  <Text style={s.modalCancelBtnText}>
                    {t('common.cancel', { defaultValue: 'Cancel' })}
                  </Text>
                </Pressable>
                <PressableMotion
                  scaleOnPress={0.96}
                  style={[s.modalSaveBtn, addCategoryBusy && s.submitBtnDisabled]}
                  onPress={() => void handleCreateCategory()}
                  disabled={addCategoryBusy}
                >
                  {addCategoryBusy ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={s.modalSaveBtnText}>
                      {t('common.save', { defaultValue: 'Save category' })}
                    </Text>
                  )}
                </PressableMotion>
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      ) : null}
    </View>
  );
}

function PreviewDetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.previewRow}>
      <Text style={s.previewRowLabel}>{label}</Text>
      <Text style={s.previewRowValue} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  outerContainer: {
    flex: 1,
    backgroundColor: '#C8EAD9',
  },
  screenSafeArea: {
    backgroundColor: '#C8EAD9',
  },
  screenContent: {
    paddingHorizontal: 0,
    paddingTop: 0,
    paddingBottom: 0,
    backgroundColor: '#F8FAFC',
    flex: 1,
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
    paddingTop: 12,
    paddingBottom: 40,
  },
  msgBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    marginBottom: 12,
    gap: 8,
  },
  msgBannerError: {
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  msgBannerSuccess: {
    backgroundColor: '#E8F8F0',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  msgText: {
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  msgTextError: {
    color: '#991B1B',
  },
  msgTextSuccess: {
    color: '#065F46',
  },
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
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 3,
    letterSpacing: -0.2,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginBottom: 12,
  },
  requiredAsterisk: {
    color: '#DC2626',
    fontWeight: '700',
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  fieldHelp: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 1,
  },

  // Compact Row: Plant and Date
  metaPickersRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  metaPickerBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 9,
    gap: 8,
  },
  metaPickerIconTile: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaPickerTextCol: {
    flex: 1,
  },
  metaPickerLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.2,
  },
  metaPickerValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  chevronIcon: {
    marginLeft: 'auto',
  },

  // Category Header Row
  categoryHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  categoryTitleGroup: {
    flex: 1,
  },
  addCategoryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    marginTop: 2,
  },
  addCategoryBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0D8A58',
  },

  // 2-Column Category Grid
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  categoryCard: {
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
  categoryCardSelected: {
    borderColor: '#0D8A58',
    backgroundColor: '#F0FDF4',
  },
  categoryCardIconBox: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryCardText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: '#334155',
  },
  categoryCardTextSelected: {
    color: '#0D8A58',
    fontWeight: '700',
  },
  categorySelectedBadge: {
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

  // Amount
  amountInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingHorizontal: 14,
    height: 54,
  },
  currencyPrefix: {
    fontSize: 22,
    fontWeight: '800',
    color: '#64748B',
    marginRight: 6,
  },
  amountInput: {
    flex: 1,
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
  },
  quickAmountsRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 10,
  },
  quickAmountChip: {
    flex: 1,
    paddingVertical: 8,
    backgroundColor: '#F1F5F9',
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickAmountChipActive: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#86EFAC',
  },
  quickAmountChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  quickAmountChipTextActive: {
    color: '#0D8A58',
  },

  // Payment
  paymentControlBlock: {
    marginBottom: 10,
  },
  helpBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 10,
    marginTop: 8,
  },
  helpText: {
    fontSize: 11.5,
    color: '#64748B',
    lineHeight: 16,
  },
  cashierSelectorWrapper: {
    marginBottom: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  inputLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
  },
  paymentMethodBlock: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  paymentMethodGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  methodCard: {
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
  methodCardSelected: {
    borderColor: '#0D8A58',
    backgroundColor: '#F0FDF4',
  },
  methodIconTile: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  methodIconTileSelected: {
    backgroundColor: '#DCFCE7',
  },
  methodLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#475569',
  },
  methodLabelSelected: {
    color: '#0D8A58',
    fontWeight: '700',
  },
  methodCheckBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 15,
    height: 15,
    borderRadius: 7.5,
    backgroundColor: '#0D8A58',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Additional Details Inputs
  inputFieldGroup: {
    marginBottom: 12,
  },
  inputFieldHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 4,
  },
  inputFieldHeaderIcon: {
    marginBottom: 4,
  },
  textInput: {
    backgroundColor: '#F8FAFC',
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingHorizontal: 12,
    height: 46,
    fontSize: 13.5,
    color: '#0F172A',
  },
  multilineInput: {
    height: 72,
    paddingTop: 10,
    textAlignVertical: 'top',
  },

  // Section 5: Entry Preview
  previewCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#A7F3D0',
    padding: 16,
    marginBottom: 14,
    shadowColor: '#0D8A58',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  previewHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  previewTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.1,
  },
  previewBadge: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  previewBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#0D8A58',
    textTransform: 'uppercase',
  },
  previewHeroBox: {
    backgroundColor: '#F0FDF4',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  previewHeroLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0D8A58',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  previewHeroAmount: {
    fontSize: 22,
    fontWeight: '900',
    color: '#065F46',
    marginTop: 2,
  },
  previewRowsList: {
    gap: 8,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 2,
  },
  previewRowLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  previewRowValue: {
    flex: 1,
    textAlign: 'right',
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0F172A',
  },

  // Submit CTA
  submitBtn: {
    backgroundColor: '#0D8A58',
    height: 52,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0D8A58',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  submitBtnDisabled: {
    opacity: 0.5,
    backgroundColor: '#94A3B8',
    shadowOpacity: 0,
    elevation: 0,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  bottomSpacer: {
    height: 32,
  },

  // Modals
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  modalHeaderTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modalHeaderIconTile: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalHeaderTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  modalCloseBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  plantOptionsList: {
    maxHeight: 260,
  },
  plantOptionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    marginBottom: 8,
    backgroundColor: '#F8FAFC',
  },
  plantOptionCardSelected: {
    borderColor: '#0D8A58',
    backgroundColor: '#F0FDF4',
  },
  plantOptionTextCol: {
    flex: 1,
  },
  plantOptionName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#334155',
  },
  plantOptionNameSelected: {
    color: '#0D8A58',
  },
  plantOptionRadioUnselected: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
  },

  // Add Category Modal Body & Footer
  categoryModalErrorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FEE2E2',
    padding: 8,
    borderRadius: 8,
    marginBottom: 10,
  },
  categoryModalErrorText: {
    color: '#991B1B',
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  modalBody: {
    marginBottom: 16,
  },
  modalFieldLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 6,
  },
  modalFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  modalCancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  modalCancelBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748B',
  },
  modalSaveBtn: {
    backgroundColor: '#0D8A58',
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 9,
    minWidth: 110,
    alignItems: 'center',
  },
  modalSaveBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
