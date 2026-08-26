import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  Boxes,
  CheckCircle2,
  Layers,
  Package,
  Plus,
  Receipt,
  Scale,
  Sparkles,
  Tag,
} from 'lucide-react-native';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { MastersHeaderIllustration } from '@/design-system/components/BrickIcons';
import { PrimaryButton } from '@/design-system/components/PrimaryButton';
import { Screen } from '@/design-system/components/Screen';
import { TextField } from '@/design-system/components/TextField';
import { MotionView, PressableMotion } from '@/design-system/motion';
import { managementApi, type MasterRow } from './api';

type Kind = 'bricks' | 'units' | 'materials' | 'expenses';

interface CategoryConfig {
  id: Kind;
  titleKey: string;
  defaultTitle: string;
  icon: typeof Layers;
  color: string;
  bgColor: string;
  namePlaceholder: string;
  extraLabelKey?: string;
  extraPlaceholder?: string;
}

const CATEGORIES: CategoryConfig[] = [
  {
    id: 'bricks',
    titleKey: 'management.bricks',
    defaultTitle: 'Brick sizes',
    icon: Layers,
    color: '#1473E6',
    bgColor: '#EFF6FF',
    namePlaceholder: 'e.g. 8-inch Standard Mix',
    extraLabelKey: 'management.sizeLabel',
    extraPlaceholder: 'e.g. 8 Inch, 9 Inch',
  },
  {
    id: 'units',
    titleKey: 'management.units',
    defaultTitle: 'Units',
    icon: Scale,
    color: '#7C3AED',
    bgColor: '#F5F3FF',
    namePlaceholder: 'e.g. Metric Ton',
    extraLabelKey: 'management.code',
    extraPlaceholder: 'e.g. TON, BAG, PCS',
  },
  {
    id: 'materials',
    titleKey: 'management.materials',
    defaultTitle: 'Materials',
    icon: Package,
    color: '#EA580C',
    bgColor: '#FFF7ED',
    namePlaceholder: 'e.g. Fly Ash, Sand, Cement',
  },
  {
    id: 'expenses',
    titleKey: 'management.expenses',
    defaultTitle: 'Expense categories',
    icon: Receipt,
    color: '#E11D48',
    bgColor: '#FFE4E6',
    namePlaceholder: 'e.g. Fuel & Diesel, Maintenance',
  },
];

export function MastersScreen() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [kind, setKind] = useState<Kind>('bricks');
  const [name, setName] = useState('');
  const [extra, setExtra] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const units = useQuery({
    queryKey: ['masters', 'units'],
    queryFn: managementApi.units,
  });

  const q = useQuery({
    queryKey: ['masters', kind],
    queryFn: () =>
      kind === 'bricks'
        ? managementApi.bricks()
        : kind === 'units'
        ? managementApi.units()
        : kind === 'materials'
        ? managementApi.materials()
        : managementApi.expenseCategories(),
  });

  const activeCategory = CATEGORIES.find((c) => c.id === kind) ?? CATEGORIES[0]!;
  const currentList = q.data ?? [];

  const handleTabChange = (newKind: Kind) => {
    setKind(newKind);
    setName('');
    setExtra('');
    setError(null);
  };

  const create = async () => {
    if (name.trim().length < 2) {
      setError(t('management.masterValidation', { defaultValue: 'Enter a valid name.' }));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (kind === 'bricks') {
        if (extra.trim().length < 1) throw new Error();
        await managementApi.createBrick(name.trim(), extra.trim());
      } else if (kind === 'units') {
        if (extra.trim().length < 1) throw new Error();
        await managementApi.createUnit(name.trim(), extra.trim().toUpperCase());
      } else if (kind === 'materials') {
        const unit = units.data?.[0];
        if (!unit) throw new Error();
        await managementApi.createMaterial(name.trim(), unit.id);
      } else {
        await managementApi.createExpenseCategory(name.trim());
      }

      setName('');
      setExtra('');
      setError(null);
      await qc.invalidateQueries({ queryKey: ['masters'] });
    } catch {
      setError(t('management.masterSaveFailed', { defaultValue: 'Could not save master.' }));
    } finally {
      setBusy(false);
    }
  };

  const defaultUnitCode = units.data?.[0]?.code ?? units.data?.[0]?.name ?? 'TON';

  return (
    <Screen
      style={styles.screenSafeArea}
      contentStyle={styles.screenContent}
      refreshing={q.isRefetching || units.isRefetching}
      onRefresh={async () => {
        await Promise.all([q.refetch(), units.refetch()]);
      }}
    >
      {/* 1. Mint Screen Header */}
      <BrickScreenHeader
        title={t('management.masters', { defaultValue: 'Masters' })}
        subtitle={t('management.mastersSubtitle', {
          defaultValue: 'Manage plant masters, brick sizes, measurement units, and categories.',
        })}
        illustration={<MastersHeaderIllustration width={128} height={102} />}
        showBack={true}
        onBack={() => router.back()}
        delay={0}
      />

      {/* 2. Main Body Content */}
      <View style={styles.bodyContainer}>
        {/* Category Segmented Tabs */}
        <MotionView delay={30} duration={240} translateY={6}>
          <View style={styles.tabsWrapper}>
            {CATEGORIES.map((cat) => {
              const isSelected = kind === cat.id;
              const IconComponent = cat.icon;

              return (
                <PressableMotion
                  key={cat.id}
                  scaleOnPress={0.96}
                  onPress={() => handleTabChange(cat.id)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={t(cat.titleKey, { defaultValue: cat.defaultTitle })}
                  style={[
                    styles.tabItem,
                    isSelected ? styles.tabItemSelected : styles.tabItemUnselected,
                  ]}
                >
                  <View
                    style={[
                      styles.tabIconWrap,
                      isSelected ? { backgroundColor: '#FFFFFF' } : { backgroundColor: cat.bgColor },
                    ]}
                  >
                    <IconComponent size={16} color={isSelected ? cat.color : '#64748B'} />
                  </View>
                  <Text
                    style={[
                      styles.tabLabel,
                      isSelected ? styles.tabLabelSelected : styles.tabLabelUnselected,
                    ]}
                  >
                    {t(cat.titleKey, { defaultValue: cat.defaultTitle })}
                  </Text>
                </PressableMotion>
              );
            })}
          </View>
        </MotionView>

        {/* Add Master Creation Card */}
        <MotionView delay={60} duration={260} translateY={8}>
          <View style={styles.formCard}>
            <View style={styles.formHeaderRow}>
              <View style={[styles.formIconWrap, { backgroundColor: activeCategory.bgColor }]}>
                <Plus size={18} color={activeCategory.color} />
              </View>
              <View style={styles.formHeaderTextCol}>
                <Text style={styles.formHeading}>
                  {t(`management.add_${kind}`, {
                    defaultValue: `Add ${t(activeCategory.titleKey, { defaultValue: activeCategory.defaultTitle })}`,
                  })}
                </Text>
                <Text style={styles.formSubheading}>
                  {t('management.addSubtitle', {
                    defaultValue: 'Define a new master entry for daily plant operations.',
                  })}
                </Text>
              </View>
            </View>

            <View style={styles.formFieldsContainer}>
              <TextField
                label={t('management.name', { defaultValue: 'Name' })}
                value={name}
                onChangeText={setName}
                placeholder={activeCategory.namePlaceholder}
              />

              {kind === 'bricks' ? (
                <TextField
                  label={t('management.sizeLabel', { defaultValue: 'Size label' })}
                  value={extra}
                  onChangeText={setExtra}
                  placeholder={activeCategory.extraPlaceholder}
                />
              ) : kind === 'units' ? (
                <TextField
                  label={t('management.code', { defaultValue: 'Code' })}
                  value={extra}
                  onChangeText={setExtra}
                  placeholder={activeCategory.extraPlaceholder}
                  autoCapitalize="characters"
                />
              ) : null}

              {kind === 'materials' && units.data?.[0] ? (
                <View style={styles.unitInfoRow}>
                  <Scale size={14} color="#EA580C" style={{ marginRight: 6 }} />
                  <Text style={styles.unitInfoText}>
                    {t('management.defaultUnit', { unit: defaultUnitCode })}
                  </Text>
                </View>
              ) : null}

              {error ? (
                <View style={styles.errorContainer}>
                  <AlertCircle size={16} color="#E11D48" style={{ marginRight: 8, marginTop: 1 }} />
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              ) : null}

              <PrimaryButton
                label={busy ? t('common.saving', { defaultValue: 'Saving…' }) : t('common.save', { defaultValue: 'Save Master' })}
                onPress={() => void create()}
                disabled={busy}
              />
            </View>
          </View>
        </MotionView>

        {/* Existing Masters List Header */}
        <MotionView delay={90} duration={260} translateY={8}>
          <View style={styles.sectionHeaderRow}>
            <View style={styles.sectionTitleWithIcon}>
              <Boxes size={18} color="#07152F" />
              <Text style={styles.sectionTitle}>
                {t(activeCategory.titleKey, { defaultValue: activeCategory.defaultTitle })}
              </Text>
            </View>
            <View style={styles.countBadge}>
              <Text style={styles.countBadgeText}>
                {currentList.length} {currentList.length === 1 ? 'item' : 'items'}
              </Text>
            </View>
          </View>
        </MotionView>

        {/* Master Records / Skeleton / Empty State */}
        <MotionView delay={120} duration={280} translateY={8}>
          {q.isLoading ? (
            <View style={styles.listContainer}>
              <MasterSkeletonCard />
              <MasterSkeletonCard />
            </View>
          ) : currentList.length === 0 ? (
            <View style={styles.emptyStateCard}>
              <View style={styles.emptyIconOuter}>
                <Boxes size={28} color="#64748B" />
              </View>
              <Text style={styles.emptyTitle}>
                {t('management.noMastersTitle', { defaultValue: 'No Records Found' })}
              </Text>
              <Text style={styles.emptyBody}>
                {t('management.noMastersDesc', {
                  defaultValue: 'Use the form above to add your first master entry for this category.',
                })}
              </Text>
            </View>
          ) : (
            <View style={styles.listContainer}>
              {currentList.map((row: MasterRow, idx: number) => {
                const metaText = row.sizeLabel ?? row.code ?? row.unit?.code ?? row.status ?? '';

                return (
                  <MasterCard
                    key={row.id}
                    item={row}
                    metaText={metaText}
                    category={activeCategory}
                    delay={idx * 30}
                  />
                );
              })}
            </View>
          )}
        </MotionView>

        {/* Admin note footer */}
        <MotionView delay={150} duration={260} translateY={8}>
          <View style={styles.adminNoteCard}>
            <Sparkles size={16} color="#07833F" style={{ marginRight: 8, marginTop: 2 }} />
            <Text style={styles.adminNoteText}>
              {t('management.mastersAdminNote', {
                defaultValue:
                  'Masters defined here are instantly available in Production, Sales, Purchasing & Expense vouchers.',
              })}
            </Text>
          </View>
        </MotionView>
      </View>
    </Screen>
  );
}

/**
 * Individual Master Record Card
 */
function MasterCard({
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
    <MotionView delay={delay} duration={240} translateY={6}>
      <View style={styles.masterCard}>
        <View style={[styles.masterIconWrap, { backgroundColor: category.bgColor }]}>
          <IconComponent size={20} color={category.color} />
        </View>

        <View style={styles.masterTextCol}>
          <Text style={styles.masterName} numberOfLines={1}>
            {item.name}
          </Text>
          {metaText ? (
            <View style={styles.masterBadgeRow}>
              <Tag size={11} color="#64748B" style={{ marginRight: 4 }} />
              <Text style={styles.masterMetaText}>{metaText}</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.activeCheckBadge}>
          <CheckCircle2 size={16} color="#07833F" />
        </View>
      </View>
    </MotionView>
  );
}

/**
 * Skeleton Card for loading state
 */
function MasterSkeletonCard() {
  return (
    <View style={styles.skeletonCard}>
      <View style={styles.skeletonIcon} />
      <View style={styles.skeletonTextCol}>
        <View style={styles.skeletonLineLong} />
        <View style={styles.skeletonLineShort} />
      </View>
    </View>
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
    gap: 0,
    paddingBottom: 60,
  },
  bodyContainer: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 24,
    flexGrow: 1,
  },

  // Category Tabs
  tabsWrapper: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  tabItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
    gap: 6,
  },
  tabItemSelected: {
    backgroundColor: '#07833F',
    borderColor: '#07833F',
    shadowColor: '#07833F',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 2,
  },
  tabItemUnselected: {
    backgroundColor: '#FFFFFF',
    borderColor: 'rgba(15, 23, 42, 0.08)',
  },
  tabIconWrap: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  tabLabelSelected: {
    color: '#FFFFFF',
  },
  tabLabelUnselected: {
    color: '#334155',
  },

  // Form Card
  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.06)',
    padding: 18,
    marginBottom: 20,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.03,
    shadowRadius: 10,
    elevation: 2,
  },
  formHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  formIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  formHeaderTextCol: {
    flex: 1,
  },
  formHeading: {
    color: '#07152F',
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 2,
  },
  formSubheading: {
    color: '#64748B',
    fontSize: 12.5,
    fontWeight: '400',
  },
  formFieldsContainer: {
    gap: 12,
  },
  unitInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF7ED',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FED7AA',
  },
  unitInfoText: {
    color: '#C2410C',
    fontSize: 12.5,
    fontWeight: '600',
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FEF2F2',
    borderColor: '#FECDD3',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
  },
  errorText: {
    flex: 1,
    color: '#991B1B',
    fontSize: 12.5,
    fontWeight: '600',
    lineHeight: 17,
  },

  // Section Header
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitleWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    color: '#07152F',
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  countBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  countBadgeText: {
    color: '#475569',
    fontSize: 12,
    fontWeight: '700',
  },

  // List & Cards
  listContainer: {
    gap: 10,
    marginBottom: 20,
  },
  masterCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.06)',
    padding: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.02,
    shadowRadius: 6,
    elevation: 1,
  },
  masterIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  masterTextCol: {
    flex: 1,
    marginRight: 8,
  },
  masterName: {
    color: '#07152F',
    fontSize: 15.5,
    fontWeight: '700',
    marginBottom: 3,
  },
  masterBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  masterMetaText: {
    color: '#64748B',
    fontSize: 12.5,
    fontWeight: '500',
  },
  activeCheckBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Skeleton
  skeletonCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.06)',
  },
  skeletonIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    marginRight: 12,
  },
  skeletonTextCol: {
    flex: 1,
    gap: 6,
  },
  skeletonLineLong: {
    width: '60%',
    height: 13,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
  },
  skeletonLineShort: {
    width: '35%',
    height: 9,
    borderRadius: 5,
    backgroundColor: '#F8FAFC',
  },

  // Empty State
  emptyStateCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.05)',
    paddingVertical: 32,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.02,
    shadowRadius: 10,
    elevation: 1,
    marginBottom: 20,
  },
  emptyIconOuter: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    color: '#07152F',
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 4,
    textAlign: 'center',
  },
  emptyBody: {
    color: '#64748B',
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    maxWidth: 260,
  },

  // Admin note footer
  adminNoteCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 16,
  },
  adminNoteText: {
    flex: 1,
    color: '#64748B',
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: '500',
  },
});
