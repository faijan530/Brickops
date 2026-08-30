import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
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
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  Layers,
  Package,
  Plus,
  Receipt,
  RotateCcw,
  Scale,
  Search,
  ShieldCheck,
  Sparkles,
  Tag,
  X,
  Zap,
} from 'lucide-react-native';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { MastersHeaderIllustration } from '@/design-system/components/BrickIcons';
import { Screen } from '@/design-system/components/Screen';
import { MotionView, PressableMotion } from '@/design-system/motion';
import { useAppStore } from '@/core/state/app-store';
import { managementApi, type MasterRow } from './api';

export type Kind = 'bricks' | 'units' | 'materials' | 'expenses';

export interface CategoryConfig {
  id: Kind;
  titleKey: string;
  defaultTitle: string;
  shortLabel: string;
  badgeLabel: string;
  icon: typeof Layers;
  color: string;
  bgColor: string;
  borderColor: string;
  namePlaceholder: string;
  extraLabelKey?: string;
  extraLabelDefault?: string;
  extraPlaceholder?: string;
  description: string;
  presets: Array<{ name: string; extra?: string; unitCode?: string }>;
}

const CATEGORIES: CategoryConfig[] = [
  {
    id: 'bricks',
    titleKey: 'management.bricks',
    defaultTitle: 'Brick sizes',
    shortLabel: 'Bricks',
    badgeLabel: 'Moulding Spec',
    icon: Layers,
    color: '#07833F',
    bgColor: '#E8F8F0',
    borderColor: '#A7F3D0',
    namePlaceholder: 'e.g. 8-inch Standard Mix',
    extraLabelKey: 'management.sizeLabel',
    extraLabelDefault: 'Size specification / label',
    extraPlaceholder: 'e.g. 8 Inch, 9x4x3, 6 Inch',
    description: 'Finished brick dimensions and mix grades for daily plant moulding & dispatch.',
    presets: [
      { name: '8-inch Standard Mix', extra: '8 Inch' },
      { name: '6-inch Solid Brick', extra: '6 Inch' },
      { name: '9x4x3 Fly Ash Modular', extra: '9x4x3' },
      { name: 'Interlocking Paver Block', extra: '80mm' },
    ],
  },
  {
    id: 'units',
    titleKey: 'management.units',
    defaultTitle: 'Measurement units',
    shortLabel: 'Units',
    badgeLabel: 'UOM Standard',
    icon: Scale,
    color: '#4F46E5',
    bgColor: '#EEF2FF',
    borderColor: '#C7D2FE',
    namePlaceholder: 'e.g. Metric Ton',
    extraLabelKey: 'management.code',
    extraLabelDefault: 'Unit code (short symbol)',
    extraPlaceholder: 'e.g. TON, BAG, PCS, KG',
    description: 'Standard units of measure (UOM) for inventory, recipe dosing, and billing.',
    presets: [
      { name: 'Metric Ton', extra: 'TON' },
      { name: 'Standard Bag (50kg)', extra: 'BAG' },
      { name: 'Pieces / Numbers', extra: 'PCS' },
      { name: 'Brass (Volume 100 cu ft)', extra: 'BRS' },
      { name: 'Kilogram', extra: 'KG' },
    ],
  },
  {
    id: 'materials',
    titleKey: 'management.materials',
    defaultTitle: 'Raw materials',
    shortLabel: 'Materials',
    badgeLabel: 'Procurement Silo',
    icon: Package,
    color: '#D97706',
    bgColor: '#FFFBEB',
    borderColor: '#FDE68A',
    namePlaceholder: 'e.g. Fly Ash Grade-1, Cement 53',
    description: 'Core procurement ingredients used in production batching and purchase vouchers.',
    presets: [
      { name: 'Fly Ash (Grade A)', unitCode: 'TON' },
      { name: 'OPC 53 Grade Cement', unitCode: 'BAG' },
      { name: 'River Sand (Washed)', unitCode: 'TON' },
      { name: 'Stone Dust (0-10mm)', unitCode: 'TON' },
      { name: 'Gypsum Chemical Additive', unitCode: 'KG' },
    ],
  },
  {
    id: 'expenses',
    titleKey: 'management.expenses',
    defaultTitle: 'Expense categories',
    shortLabel: 'Expenses',
    badgeLabel: 'P&L Head',
    icon: Receipt,
    color: '#E11D48',
    bgColor: '#FFE4E6',
    borderColor: '#FECDD3',
    namePlaceholder: 'e.g. Diesel & Generator Fuel',
    description: 'Operational cost heads for tracking generator fuel, plant maintenance, and overheads.',
    presets: [
      { name: 'Diesel & Generator Fuel' },
      { name: 'Machinery Maintenance & Spares' },
      { name: 'Electricity & Utility Bills' },
      { name: 'Labour Refreshment & Welfare' },
      { name: 'Vehicle Freight & Transport' },
    ],
  },
];

export function MastersScreen() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const activePlantId = useAppStore((s) => s.activePlantId);

  const [kind, setKind] = useState<Kind>('bricks');
  const [name, setName] = useState('');
  const [extra, setExtra] = useState('');
  const [selectedUnitId, setSelectedUnitId] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successToast, setSuccessToast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const unitsQuery = useQuery({
    queryKey: ['masters', 'units'],
    queryFn: managementApi.units,
  });

  const mastersQuery = useQuery({
    queryKey: ['masters', kind],
    queryFn: () => {
      switch (kind) {
        case 'bricks':
          return managementApi.bricks();
        case 'units':
          return managementApi.units();
        case 'materials':
          return managementApi.materials();
        case 'expenses':
          return managementApi.expenseCategories();
      }
    },
  });

  const activeCategory = CATEGORIES.find((c) => c.id === kind) ?? CATEGORIES[0]!;
  const rawList: MasterRow[] = mastersQuery.data ?? [];
  const availableUnits: MasterRow[] = unitsQuery.data ?? [];

  // Active unit selection fallback for materials
  const effectiveUnitId = selectedUnitId || (availableUnits[0]?.id ?? '');

  const filteredList = useMemo(() => {
    if (!searchQuery.trim()) return rawList;
    const q = searchQuery.toLowerCase().trim();
    return rawList.filter((item) => {
      const n = (item.name ?? '').toLowerCase();
      const c = (item.code ?? '').toLowerCase();
      const s = (item.sizeLabel ?? '').toLowerCase();
      const u = (item.unit?.code ?? item.unit?.name ?? '').toLowerCase();
      return n.includes(q) || c.includes(q) || s.includes(q) || u.includes(q);
    });
  }, [rawList, searchQuery]);

  const handleTabChange = (newKind: Kind) => {
    setKind(newKind);
    setName('');
    setExtra('');
    setError(null);
    setSuccessToast(null);
    setSearchQuery('');
  };

  const applyPreset = (preset: { name: string; extra?: string; unitCode?: string }) => {
    setName(preset.name);
    if (preset.extra) {
      setExtra(preset.extra);
    }
    if (preset.unitCode && availableUnits.length > 0) {
      const match = availableUnits.find(
        (u) => u.code?.toUpperCase() === preset.unitCode?.toUpperCase()
      );
      if (match) {
        setSelectedUnitId(match.id);
      }
    }
    setError(null);
  };

  const handleResetForm = () => {
    setName('');
    setExtra('');
    setError(null);
  };

  const handleCreate = async () => {
    const cleanName = name.trim();
    if (cleanName.length < 2) {
      setError(t('management.masterValidation', { defaultValue: 'Enter a valid name with at least 2 characters.' }));
      return;
    }

    setBusy(true);
    setError(null);
    setSuccessToast(null);

    try {
      if (kind === 'bricks') {
        const cleanExtra = extra.trim() || cleanName;
        await managementApi.createBrick(cleanName, cleanExtra);
      } else if (kind === 'units') {
        const cleanCode = extra.trim().toUpperCase() || cleanName.substring(0, 4).toUpperCase();
        await managementApi.createUnit(cleanName, cleanCode);
      } else if (kind === 'materials') {
        const unitToUse = effectiveUnitId;
        if (!unitToUse) {
          throw new Error('Please define or select a valid measurement unit first.');
        }
        await managementApi.createMaterial(cleanName, unitToUse);
      } else {
        await managementApi.createExpenseCategory(cleanName);
      }

      setName('');
      setExtra('');
      setError(null);
      setSuccessToast(`Successfully added "${cleanName}" to ${activeCategory.shortLabel}`);

      await qc.invalidateQueries({ queryKey: ['masters'] });

      // Auto clear success toast after 3.5 seconds
      setTimeout(() => {
        setSuccessToast(null);
      }, 3500);
    } catch (err: any) {
      const msg = err?.message || t('management.masterSaveFailed', { defaultValue: 'Could not save master record.' });
      setError(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      style={styles.screenSafeArea}
      contentStyle={styles.screenContent}
      refreshing={mastersQuery.isRefetching || unitsQuery.isRefetching}
      onRefresh={async () => {
        await Promise.all([mastersQuery.refetch(), unitsQuery.refetch()]);
      }}
    >
      {/* 1. Mint Screen Header */}
      <BrickScreenHeader
        title={t('management.masters', { defaultValue: 'Masters & Catalog' })}
        subtitle={t('management.mastersSubtitle', {
          defaultValue: 'Enterprise masters for brick sizes, measurement units, raw materials, and expense heads.',
        })}
        illustration={<MastersHeaderIllustration width={120} height={96} />}
        showBack={true}
        onBack={() => router.back()}
        delay={0}
      />

      {/* 2. Main Body Content */}
      <View style={styles.bodyContainer}>
        {/* Multi-Tenant Context & Cloud Sync Header Strip */}
        <MasterTenantBanner activePlantId={activePlantId} totalCount={rawList.length} category={activeCategory} />

        {/* Category Segmented Navigation Bar */}
        <MotionView delay={30} duration={240} translateY={6}>
          <MasterCategoryNav
            categories={CATEGORIES}
            activeKind={kind}
            onSelectCategory={handleTabChange}
          />
        </MotionView>

        {/* Success Toast Callout */}
        {successToast ? (
          <MotionView delay={10} duration={200} translateY={-4}>
            <View style={styles.successToastCard}>
              <View style={styles.successToastIconWrap}>
                <Check size={14} color="#07833F" />
              </View>
              <Text style={styles.successToastText}>{successToast}</Text>
            </View>
          </MotionView>
        ) : null}

        {/* DIRECTLY RENDERED MASTER CREATION FORM CARD */}
        <MotionView delay={60} duration={240} translateY={6}>
          <MasterCreatePanel
            kind={kind}
            category={activeCategory}
            name={name}
            setName={setName}
            extra={extra}
            setExtra={setExtra}
            selectedUnitId={effectiveUnitId}
            setSelectedUnitId={setSelectedUnitId}
            availableUnits={availableUnits}
            error={error}
            busy={busy}
            onSave={handleCreate}
            onReset={handleResetForm}
            onApplyPreset={applyPreset}
          />
        </MotionView>

        {/* Section List Header & Search Bar */}
        <MotionView delay={90} duration={240} translateY={6}>
          <View style={styles.recordsHeaderContainer}>
            <View style={styles.sectionHeaderRow}>
              <View style={styles.sectionTitleLeft}>
                <View style={[styles.sectionDot, { backgroundColor: activeCategory.color }]} />
                <Text style={styles.sectionTitle}>
                  {t(activeCategory.titleKey, { defaultValue: activeCategory.defaultTitle })}
                </Text>
              </View>
              <View style={styles.countBadge}>
                <Text style={styles.countBadgeText}>
                  {filteredList.length} {filteredList.length === 1 ? 'record' : 'records'}
                  {searchQuery ? ' found' : ''}
                </Text>
              </View>
            </View>

            {/* Quick Search Input */}
            {rawList.length > 0 ? (
              <View style={styles.searchBarContainer}>
                <Search size={14} color="#94A3B8" style={styles.searchIcon} />
                <TextInput
                  style={styles.searchInput}
                  placeholder={`Search ${activeCategory.shortLabel.toLowerCase()} by name, code or spec...`}
                  placeholderTextColor="#94A3B8"
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  returnKeyType="search"
                  autoCapitalize="none"
                />
                {searchQuery.length > 0 ? (
                  <PressableMotion
                    scaleOnPress={0.9}
                    onPress={() => setSearchQuery('')}
                    style={styles.searchClearBtn}
                  >
                    <X size={14} color="#64748B" />
                  </PressableMotion>
                ) : null}
              </View>
            ) : null}
          </View>
        </MotionView>

        {/* Master Records / Skeleton / Empty State */}
        <MotionView delay={110} duration={260} translateY={8}>
          {mastersQuery.isLoading ? (
            <MasterSkeletonList />
          ) : filteredList.length === 0 ? (
            <MasterEmptyState
              category={activeCategory}
              searchQuery={searchQuery}
              onClearSearch={() => setSearchQuery('')}
            />
          ) : (
            <View style={styles.cardsGrid}>
              {filteredList.map((row: MasterRow, idx: number) => {
                const metaText = row.sizeLabel ?? row.code ?? row.unit?.code ?? row.unit?.name ?? '';

                return (
                  <MasterRecordCard
                    key={row.id}
                    item={row}
                    metaText={metaText}
                    category={activeCategory}
                    delay={idx * 25}
                  />
                );
              })}
            </View>
          )}
        </MotionView>

        {/* Multi-Tenant SaaS Guardrail Notice */}
        <MotionView delay={140} duration={240} translateY={8}>
          <MasterSaaSFoots category={activeCategory} />
        </MotionView>
      </View>
    </Screen>
  );
}

/**
 * 1. Top Enterprise Multi-Tenant & Cloud Sync Banner
 */
function MasterTenantBanner({
  activePlantId,
  totalCount,
  category,
}: {
  activePlantId: string | null;
  totalCount: number;
  category: CategoryConfig;
}) {
  return (
    <MotionView delay={15} duration={220} translateY={4}>
      <View style={styles.tenantBanner}>
        <View style={styles.tenantBannerLeft}>
          <View style={styles.tenantIconCircle}>
            <Building2 size={15} color="#07833F" />
          </View>
          <View>
            <Text style={styles.tenantLabel}>Enterprise Master Catalog</Text>
            <Text style={styles.tenantSub}>
              {activePlantId ? 'Multi-Plant Active' : 'Global Workspace Scope'} • {totalCount} {category.shortLabel}
            </Text>
          </View>
        </View>

        <View style={styles.syncStatusBadge}>
          <ShieldCheck size={12} color="#07833F" style={{ marginRight: 4 }} />
          <Text style={styles.syncStatusText}>Active Sync</Text>
        </View>
      </View>
    </MotionView>
  );
}

/**
 * 2. Segmented Category Navigation Tabs
 */
function MasterCategoryNav({
  categories,
  activeKind,
  onSelectCategory,
}: {
  categories: CategoryConfig[];
  activeKind: Kind;
  onSelectCategory: (kind: Kind) => void;
}) {
  const { t } = useTranslation();

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.navScrollViewContent}
      style={styles.navScrollView}
    >
      {categories.map((cat) => {
        const isSelected = activeKind === cat.id;
        const IconComponent = cat.icon;

        return (
          <PressableMotion
            key={cat.id}
            scaleOnPress={0.96}
            onPress={() => onSelectCategory(cat.id)}
            accessibilityRole="tab"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={t(cat.titleKey, { defaultValue: cat.defaultTitle })}
            style={[
              styles.navTabItem,
              isSelected
                ? [styles.navTabItemSelected, { borderColor: cat.color }]
                : styles.navTabItemUnselected,
            ]}
          >
            <View
              style={[
                styles.navTabIconWrap,
                isSelected ? { backgroundColor: cat.color } : { backgroundColor: cat.bgColor },
              ]}
            >
              <IconComponent size={14} color={isSelected ? '#FFFFFF' : cat.color} />
            </View>

            <Text
              style={[
                styles.navTabLabel,
                isSelected ? [styles.navTabLabelSelected, { color: '#07152F' }] : styles.navTabLabelUnselected,
              ]}
              numberOfLines={1}
            >
              {cat.shortLabel}
            </Text>

            {isSelected ? (
              <View style={[styles.activeIndicatorDot, { backgroundColor: cat.color }]} />
            ) : null}
          </PressableMotion>
        );
      })}
    </ScrollView>
  );
}

/**
 * 3. Direct Master Creation Form Panel
 */
function MasterCreatePanel({
  kind,
  category,
  name,
  setName,
  extra,
  setExtra,
  selectedUnitId,
  setSelectedUnitId,
  availableUnits,
  error,
  busy,
  onSave,
  onReset,
  onApplyPreset,
}: {
  kind: Kind;
  category: CategoryConfig;
  name: string;
  setName: (v: string) => void;
  extra: string;
  setExtra: (v: string) => void;
  selectedUnitId: string;
  setSelectedUnitId: (v: string) => void;
  availableUnits: MasterRow[];
  error: string | null;
  busy: boolean;
  onSave: () => void;
  onReset: () => void;
  onApplyPreset: (preset: { name: string; extra?: string; unitCode?: string }) => void;
}) {
  const IconComponent = category.icon;
  const hasInput = Boolean(name || extra);

  return (
    <View style={[styles.createPanelCard, { borderColor: category.borderColor }]}>
      {/* Form Header */}
      <View style={styles.createPanelHeader}>
        <View style={[styles.createPanelIconTile, { backgroundColor: category.bgColor }]}>
          <IconComponent size={18} color={category.color} />
        </View>
        <View style={styles.createPanelHeaderTextCol}>
          <View style={styles.createTitleRow}>
            <Text style={styles.createPanelTitle}>Add {category.shortLabel}</Text>
            <View style={[styles.categoryBadgePill, { backgroundColor: category.bgColor }]}>
              <Text style={[styles.categoryBadgePillText, { color: category.color }]}>
                {category.badgeLabel}
              </Text>
            </View>
          </View>
          <Text style={styles.createPanelSub}>{category.description}</Text>
        </View>
      </View>

      {/* Preset Suggestions */}
      {category.presets && category.presets.length > 0 ? (
        <View style={styles.presetSection}>
          <View style={styles.presetHeaderRow}>
            <Sparkles size={12} color="#07833F" />
            <Text style={styles.presetSectionLabel}>Quick Presets & Templates</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.presetChipsRow}>
            {category.presets.map((preset, idx) => (
              <PressableMotion
                key={idx}
                scaleOnPress={0.95}
                onPress={() => onApplyPreset(preset)}
                style={styles.presetChip}
              >
                <Plus size={11} color="#475569" style={{ marginRight: 3 }} />
                <Text style={styles.presetChipText} numberOfLines={1}>
                  {preset.name}
                </Text>
              </PressableMotion>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {/* Form Fields Box */}
      <View style={styles.formFieldsBox}>
        {/* Name Input */}
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>
            {category.shortLabel} Name <Text style={styles.requiredStar}>*</Text>
          </Text>
          <View style={styles.inputWrapper}>
            <TextInput
              style={styles.textInput}
              value={name}
              onChangeText={setName}
              placeholder={category.namePlaceholder}
              placeholderTextColor="#94A3B8"
              autoCapitalize="words"
            />
          </View>
        </View>

        {/* Extra Field for Bricks (Size label) or Units (Code) */}
        {kind === 'bricks' ? (
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>
              {category.extraLabelDefault} <Text style={styles.requiredStar}>*</Text>
            </Text>
            <View style={styles.inputWrapper}>
              <TextInput
                style={styles.textInput}
                value={extra}
                onChangeText={setExtra}
                placeholder={category.extraPlaceholder}
                placeholderTextColor="#94A3B8"
              />
            </View>
          </View>
        ) : kind === 'units' ? (
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>
              {category.extraLabelDefault} <Text style={styles.requiredStar}>*</Text>
            </Text>
            <View style={styles.inputWrapper}>
              <TextInput
                style={[styles.textInput, styles.codeFont]}
                value={extra}
                onChangeText={(v) => setExtra(v.toUpperCase())}
                placeholder={category.extraPlaceholder}
                placeholderTextColor="#94A3B8"
                autoCapitalize="characters"
              />
            </View>
          </View>
        ) : null}

        {/* Unit Selector Chips for Raw Materials */}
        {kind === 'materials' ? (
          <View style={styles.fieldGroup}>
            <View style={styles.unitHeaderRow}>
              <Text style={styles.fieldLabel}>
                Base Measurement Unit <Text style={styles.requiredStar}>*</Text>
              </Text>
              <Text style={styles.unitHelperHint}>Used for silo stock & procurement</Text>
            </View>

            {availableUnits.length > 0 ? (
              <View style={styles.unitChipsGrid}>
                {availableUnits.map((u) => {
                  const isUnitSelected = selectedUnitId === u.id;
                  const unitDisplay = u.code ?? u.name;

                  return (
                    <PressableMotion
                      key={u.id}
                      scaleOnPress={0.95}
                      onPress={() => setSelectedUnitId(u.id)}
                      style={[
                        styles.unitSelectChip,
                        isUnitSelected ? styles.unitSelectChipActive : styles.unitSelectChipInactive,
                      ]}
                    >
                      <Scale size={12} color={isUnitSelected ? '#D97706' : '#64748B'} style={{ marginRight: 4 }} />
                      <Text
                        style={[
                          styles.unitSelectChipText,
                          isUnitSelected ? styles.unitSelectChipTextActive : styles.unitSelectChipTextInactive,
                        ]}
                      >
                        {unitDisplay}
                      </Text>
                      {isUnitSelected ? (
                        <Check size={12} color="#D97706" style={{ marginLeft: 4 }} />
                      ) : null}
                    </PressableMotion>
                  );
                })}
              </View>
            ) : (
              <View style={styles.noUnitsAlert}>
                <AlertCircle size={14} color="#D97706" style={{ marginRight: 6 }} />
                <Text style={styles.noUnitsAlertText}>
                  No measurement units found. Default unit (TON) will be linked automatically.
                </Text>
              </View>
            )}
          </View>
        ) : null}

        {/* Error Callout */}
        {error ? (
          <View style={styles.errorBox}>
            <AlertCircle size={15} color="#E11D48" style={{ marginRight: 6, marginTop: 1 }} />
            <Text style={styles.errorBoxText}>{error}</Text>
          </View>
        ) : null}

        {/* Action Button Row */}
        <View style={styles.formActionButtonsRow}>
          {hasInput ? (
            <PressableMotion
              scaleOnPress={0.96}
              onPress={onReset}
              disabled={busy}
              style={styles.resetBtn}
            >
              <RotateCcw size={13} color="#64748B" style={{ marginRight: 4 }} />
              <Text style={styles.resetBtnText}>Clear</Text>
            </PressableMotion>
          ) : null}

          <PressableMotion
            scaleOnPress={0.97}
            onPress={onSave}
            disabled={busy}
            style={[styles.saveMasterBtn, { backgroundColor: category.color }]}
          >
            {busy ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <Check size={15} color="#FFFFFF" style={{ marginRight: 6 }} />
                <Text style={styles.saveMasterBtnText}>
                  Save {category.shortLabel}
                </Text>
              </>
            )}
          </PressableMotion>
        </View>
      </View>
    </View>
  );
}

/**
 * 4. Enterprise Master Record Card
 */
function MasterRecordCard({
  item,
  metaText,
  category,
  delay = 0,
}: {
  item: MasterRow;
  metaText: string;
  category: CategoryConfig;
  delay?: number;
}) {
  const IconComponent = category.icon;

  return (
    <MotionView delay={delay} duration={220} translateY={6}>
      <View style={styles.masterCard}>
        {/* Category Thematic Icon Tile */}
        <View style={[styles.masterIconTile, { backgroundColor: category.bgColor }]}>
          <IconComponent size={18} color={category.color} />
        </View>

        {/* Master Details */}
        <View style={styles.masterInfoCol}>
          <View style={styles.masterTitleRow}>
            <Text style={styles.masterNameText} numberOfLines={1}>
              {item.name}
            </Text>
          </View>

          {/* Secondary Metadata Badges */}
          <View style={styles.masterMetaBadgesRow}>
            {metaText ? (
              <View style={styles.specBadge}>
                <Tag size={10} color="#475569" style={{ marginRight: 3 }} />
                <Text style={styles.specBadgeText}>{metaText}</Text>
              </View>
            ) : null}

            <View style={styles.cloudSyncPill}>
              <View style={styles.cloudSyncDot} />
              <Text style={styles.cloudSyncText}>Synced</Text>
            </View>
          </View>
        </View>

        {/* Active Checkmark Pill */}
        <View style={styles.masterStatusPill}>
          <CheckCircle2 size={15} color="#07833F" />
        </View>
      </View>
    </MotionView>
  );
}

/**
 * 5. Minimalist Empty State Card
 */
function MasterEmptyState({
  category,
  searchQuery,
  onClearSearch,
}: {
  category: CategoryConfig;
  searchQuery: string;
  onClearSearch: () => void;
}) {
  const IconComponent = category.icon;

  return (
    <View style={styles.emptyStateCard}>
      <View style={[styles.emptyIconCircle, { backgroundColor: category.bgColor }]}>
        <IconComponent size={26} color={category.color} />
      </View>

      <Text style={styles.emptyStateTitle}>
        {searchQuery ? `No ${category.shortLabel.toLowerCase()} matching "${searchQuery}"` : `No ${category.shortLabel.toLowerCase()} added yet`}
      </Text>

      <Text style={styles.emptyStateDesc}>
        {searchQuery
          ? 'Check spelling or clear search query to view all available master entries.'
          : `Use the form above to add your first standard ${category.shortLabel.toLowerCase()} entry.`}
      </Text>

      {searchQuery ? (
        <PressableMotion
          scaleOnPress={0.96}
          onPress={onClearSearch}
          style={styles.emptyClearBtn}
        >
          <RotateCcw size={14} color="#07833F" style={{ marginRight: 6 }} />
          <Text style={styles.emptyClearBtnText}>Reset search</Text>
        </PressableMotion>
      ) : null}
    </View>
  );
}

/**
 * 6. Skeleton Loader
 */
function MasterSkeletonList() {
  return (
    <View style={styles.skeletonContainer}>
      {[0, 1, 2].map((k) => (
        <View key={k} style={styles.skeletonCard}>
          <View style={styles.skeletonIconTile} />
          <View style={styles.skeletonTextCol}>
            <View style={styles.skeletonLinePrimary} />
            <View style={styles.skeletonLineSecondary} />
          </View>
          <View style={styles.skeletonCheckBadge} />
        </View>
      ))}
    </View>
  );
}

/**
 * 7. Multi-Tenant SaaS Synchronization Notice
 */
function MasterSaaSFoots({ category }: { category: CategoryConfig }) {
  return (
    <View style={styles.footerNoteCard}>
      <View style={styles.footerNoteHeader}>
        <Zap size={14} color="#07833F" style={{ marginRight: 6 }} />
        <Text style={styles.footerNoteTitle}>Automatic Cross-Module Availability</Text>
      </View>
      <Text style={styles.footerNoteBody}>
        Any {category.shortLabel.toLowerCase()} configured here sync instantly to active plant production batches,
        raw material silo stocks, sales dispatch vouchers, and expense logs.
      </Text>
    </View>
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
    paddingBottom: 48,
  },
  bodyContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 24,
    gap: 12,
  },

  // Multi-Tenant Top Strip
  tenantBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    paddingVertical: 9,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  tenantBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    flex: 1,
  },
  tenantIconCircle: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#E8F8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tenantLabel: {
    color: '#07152F',
    fontSize: 12.5,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  tenantSub: {
    color: '#64748B',
    fontSize: 11,
    fontWeight: '500',
    marginTop: 0.5,
  },
  syncStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  syncStatusText: {
    color: '#07833F',
    fontSize: 10.5,
    fontWeight: '700',
  },

  // Category Navigation
  navScrollView: {
    marginHorizontal: -4,
  },
  navScrollViewContent: {
    paddingHorizontal: 4,
    gap: 8,
  },
  navTabItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 7,
    paddingHorizontal: 11,
    borderRadius: 12,
    borderWidth: 1.2,
    gap: 7,
  },
  navTabItemSelected: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  navTabItemUnselected: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
  },
  navTabIconWrap: {
    width: 24,
    height: 24,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navTabLabel: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  navTabLabelSelected: {
    color: '#07152F',
  },
  navTabLabelUnselected: {
    color: '#64748B',
  },
  activeIndicatorDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },

  // Success Toast
  successToastCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  successToastIconWrap: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#D1FAE5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  successToastText: {
    color: '#065F46',
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },

  // Direct Creation Form Panel
  createPanelCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1.2,
    padding: 14,
    gap: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  createPanelHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  createPanelIconTile: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  createPanelHeaderTextCol: {
    flex: 1,
  },
  createTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  createPanelTitle: {
    color: '#07152F',
    fontSize: 15,
    fontWeight: '700',
  },
  categoryBadgePill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  categoryBadgePillText: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  createPanelSub: {
    color: '#64748B',
    fontSize: 11.5,
    lineHeight: 16,
  },

  // Presets
  presetSection: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 8,
    gap: 6,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  presetHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  presetSectionLabel: {
    color: '#475569',
    fontSize: 10.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.2,
  },
  presetChipsRow: {
    gap: 6,
  },
  presetChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  presetChipText: {
    color: '#334155',
    fontSize: 11,
    fontWeight: '600',
  },

  // Form Fields
  formFieldsBox: {
    gap: 10,
  },
  fieldGroup: {
    gap: 4,
  },
  fieldLabel: {
    color: '#334155',
    fontSize: 12,
    fontWeight: '600',
  },
  requiredStar: {
    color: '#E11D48',
  },
  inputWrapper: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 10,
    height: 40,
    justifyContent: 'center',
  },
  textInput: {
    fontSize: 13,
    color: '#07152F',
    paddingVertical: 0,
  },
  codeFont: {
    fontWeight: '700',
    letterSpacing: 1,
  },

  // Unit Chips Grid
  unitHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
  },
  unitHelperHint: {
    color: '#94A3B8',
    fontSize: 10.5,
  },
  unitChipsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  unitSelectChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  unitSelectChipActive: {
    backgroundColor: '#FFFBEB',
    borderColor: '#F59E0B',
  },
  unitSelectChipInactive: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
  },
  unitSelectChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  unitSelectChipTextActive: {
    color: '#B45309',
  },
  unitSelectChipTextInactive: {
    color: '#64748B',
  },
  noUnitsAlert: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFBEB',
    borderRadius: 8,
    padding: 8,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  noUnitsAlertText: {
    color: '#B45309',
    fontSize: 11,
    flex: 1,
    lineHeight: 15,
  },

  // Error Box
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FEF2F2',
    borderColor: '#FECDD3',
    borderWidth: 1,
    borderRadius: 8,
    padding: 8,
  },
  errorBoxText: {
    color: '#991B1B',
    fontSize: 11.5,
    fontWeight: '600',
    flex: 1,
    lineHeight: 16,
  },

  // Form Buttons
  formActionButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 40,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
  },
  resetBtnText: {
    color: '#64748B',
    fontSize: 12.5,
    fontWeight: '600',
  },
  saveMasterBtn: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  saveMasterBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },

  // Records Section & Search Bar
  recordsHeaderContainer: {
    gap: 8,
    marginTop: 2,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  sectionTitle: {
    color: '#07152F',
    fontSize: 14.5,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  countBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 6,
  },
  countBadgeText: {
    color: '#475569',
    fontSize: 11,
    fontWeight: '700',
  },
  searchBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 10,
    height: 36,
  },
  searchIcon: {
    marginRight: 6,
  },
  searchInput: {
    flex: 1,
    fontSize: 12.5,
    color: '#07152F',
    paddingVertical: 0,
  },
  searchClearBtn: {
    padding: 4,
  },

  // Master Cards Grid
  cardsGrid: {
    gap: 8,
  },
  masterCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    paddingVertical: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.02,
    shadowRadius: 4,
    elevation: 1,
  },
  masterIconTile: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  masterInfoCol: {
    flex: 1,
    marginRight: 8,
  },
  masterTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  masterNameText: {
    color: '#07152F',
    fontSize: 14,
    fontWeight: '700',
  },
  masterMetaBadgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  specBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  specBadgeText: {
    color: '#334155',
    fontSize: 11,
    fontWeight: '600',
  },
  cloudSyncPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3.5,
  },
  cloudSyncDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#10B981',
  },
  cloudSyncText: {
    color: '#10B981',
    fontSize: 10.5,
    fontWeight: '600',
  },
  masterStatusPill: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Empty State
  emptyStateCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 28,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.02,
    shadowRadius: 6,
    elevation: 1,
  },
  emptyIconCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  emptyStateTitle: {
    color: '#07152F',
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 4,
    textAlign: 'center',
  },
  emptyStateDesc: {
    color: '#64748B',
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center',
    maxWidth: 260,
    marginBottom: 14,
  },
  emptyClearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E8F8F0',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  emptyClearBtnText: {
    color: '#07833F',
    fontSize: 12,
    fontWeight: '700',
  },

  // Skeleton
  skeletonContainer: {
    gap: 8,
  },
  skeletonCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  skeletonIconTile: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    marginRight: 10,
  },
  skeletonTextCol: {
    flex: 1,
    gap: 5,
  },
  skeletonLinePrimary: {
    width: '55%',
    height: 12,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
  },
  skeletonLineSecondary: {
    width: '30%',
    height: 9,
    borderRadius: 4,
    backgroundColor: '#F8FAFC',
  },
  skeletonCheckBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#F1F5F9',
  },

  // Footer Note
  footerNoteCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 4,
  },
  footerNoteHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  footerNoteTitle: {
    color: '#334155',
    fontSize: 11.5,
    fontWeight: '700',
  },
  footerNoteBody: {
    color: '#64748B',
    fontSize: 11,
    lineHeight: 16,
  },
});
